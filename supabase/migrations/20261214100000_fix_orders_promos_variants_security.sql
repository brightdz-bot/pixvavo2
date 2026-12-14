-- ==============================================================================
-- FIXES: Server-side Promo Codes, Atomic Variant Stock Deduction, Hidden Form
-- Fields, Safe UUID Casting on Order Cancellation/Sync, & Order Edit Hardening
-- Safe, idempotent migration — run in Supabase > SQL Editor
-- ==============================================================================
BEGIN;

-- Drop legacy 12-arg place_order overload so RPC resolution is unambiguous
DROP FUNCTION IF EXISTS public.place_order(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.place_order(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.place_order(
    p_store_id UUID,
    p_customer_name TEXT,
    p_customer_phone TEXT,
    p_wilaya_id TEXT,
    p_wilaya_name TEXT,
    p_address TEXT,
    p_items JSONB DEFAULT '[]'::jsonb,
    p_notes TEXT DEFAULT NULL,
    p_landing_page_id UUID DEFAULT NULL,
    p_offer_id TEXT DEFAULT NULL,
    p_commune TEXT DEFAULT NULL,
    p_delivery_type TEXT DEFAULT 'home',
    p_promo_code TEXT DEFAULT NULL,
    p_variant_label TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_store RECORD;
    v_wilaya RECORD;
    v_page RECORD;
    v_offer JSONB;
    v_found_offer BOOLEAN := false;
    v_item JSONB;
    v_product RECORD;
    v_qty INTEGER;
    v_variant TEXT;
    v_subtotal NUMERIC := 0;
    v_discount NUMERIC := 0;
    v_shipping NUMERIC := 0;
    v_total NUMERIC;
    v_phone TEXT;
    v_wilaya_id TEXT;
    v_delivery TEXT;
    v_commune TEXT;
    v_bundle_label TEXT;
    v_order_number TEXT;
    v_order_id UUID;
    v_verified JSONB := '[]'::jsonb;
    v_hide_phone BOOLEAN := false;
    v_hide_wilaya BOOLEAN := false;
    v_store_cfg JSONB;
    v_coupons JSONB;
    v_coupon JSONB;
    v_clean_promo TEXT;
    v_coupon_type TEXT;
    v_coupon_val NUMERIC;
    v_coupon_min NUMERIC;
    v_variants JSONB;
    v_updated_variants JSONB := '[]'::jsonb;
    v_variant_obj JSONB;
    v_variant_name TEXT;
    v_variant_stocks JSONB;
    v_selected_opt TEXT;
    v_opt_stock INTEGER;
    v_part TEXT;
    v_colon_pos INTEGER;
    v_part_key TEXT;
    v_part_val TEXT;
    v_selected_map JSONB := '{}'::jsonb;
    v_variants_changed BOOLEAN := false;
    i INTEGER;
BEGIN
    SELECT * INTO v_store FROM public.stores WHERE id = p_store_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'المتجر غير موجود'; END IF;
    IF v_store.status = 'suspended' THEN RAISE EXCEPTION 'هذا المتجر غير متاح لتلقي الطلبات حالياً'; END IF;

    IF p_landing_page_id IS NOT NULL THEN
        SELECT * INTO v_page
        FROM public.landing_pages
        WHERE id = p_landing_page_id AND store_id = p_store_id
        FOR UPDATE;

        IF NOT FOUND THEN RAISE EXCEPTION 'صفحة المنتج غير موجودة في هذا المتجر'; END IF;
        IF NOT v_page.is_published THEN RAISE EXCEPTION 'هذا العرض غير متاح حالياً'; END IF;

        v_hide_phone := COALESCE((v_page.integrations -> 'orderFormConfig' -> 'fields' ->> 'phone')::BOOLEAN, true) = false;
        v_hide_wilaya := COALESCE((v_page.integrations -> 'orderFormConfig' -> 'fields' ->> 'wilaya')::BOOLEAN, true) = false;
    END IF;

    IF p_customer_name IS NULL OR char_length(trim(p_customer_name)) NOT BETWEEN 2 AND 100 THEN
        RAISE EXCEPTION 'يرجى إدخال اسم الزبون بشكل صحيح';
    END IF;

    IF v_hide_phone AND (p_customer_phone IS NULL OR trim(p_customer_phone) = '' OR trim(p_customer_phone) = 'غير مطلوب') THEN
        v_phone := 'غير مطلوب';
    ELSE
        v_phone := regexp_replace(COALESCE(p_customer_phone, ''), '[\s\-\.]', '', 'g');
        IF v_phone !~ '^(\+213|00213|0)[0-9]{8,9}$' THEN
            RAISE EXCEPTION 'يرجى إدخال رقم هاتف جزائري صحيح';
        END IF;
    END IF;

    v_delivery := CASE WHEN p_delivery_type = 'stop' THEN 'stop' ELSE 'home' END;
    v_commune := NULLIF(left(trim(COALESCE(p_commune, '')), 100), '');

    IF p_address IS NULL OR char_length(trim(p_address)) NOT BETWEEN 2 AND 250 THEN
        RAISE EXCEPTION 'يرجى إدخال العنوان أو البلدية بشكل صحيح';
    END IF;
    IF p_notes IS NOT NULL AND char_length(p_notes) > 500 THEN
        RAISE EXCEPTION 'الملاحظات طويلة جداً';
    END IF;

    v_wilaya_id := COALESCE(NULLIF(trim(COALESCE(p_wilaya_id, '')), ''), CASE WHEN v_hide_wilaya THEN '16' ELSE '' END);
    SELECT * INTO v_wilaya FROM public.wilayas WHERE id = v_wilaya_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'الولاية غير صحيحة'; END IF;

    IF p_landing_page_id IS NOT NULL THEN
        IF jsonb_typeof(v_page.offers) = 'array' AND jsonb_array_length(v_page.offers) > 0 THEN
            FOR i IN 0 .. jsonb_array_length(v_page.offers) - 1 LOOP
                v_offer := v_page.offers -> i;
                IF p_offer_id IS NULL OR (v_offer ->> 'id') = p_offer_id THEN
                    v_found_offer := true;
                    EXIT;
                END IF;
            END LOOP;
        END IF;

        IF NOT v_found_offer THEN
            RAISE EXCEPTION 'الباقة المختارة غير موجودة';
        END IF;

        v_qty := GREATEST(1, COALESCE((v_offer ->> 'quantity')::INTEGER, 1));
        IF v_page.stock < v_qty THEN
            RAISE EXCEPTION 'عذراً، الكمية المتوفرة من "%" هي % قطع فقط', v_page.title, v_page.stock;
        END IF;

        -- Atomic per-variant option stock validation and deduction (inside SECURITY DEFINER transaction)
        IF p_variant_label IS NOT NULL AND trim(p_variant_label) <> ''
           AND jsonb_typeof(v_page.integrations -> 'variants') = 'array'
           AND jsonb_array_length(v_page.integrations -> 'variants') > 0 THEN
            FOR v_part IN
                SELECT trim(seg)
                FROM regexp_split_to_table(trim(p_variant_label), '[•·\|]+') AS seg
            LOOP
                v_colon_pos := strpos(v_part, ':');
                IF v_colon_pos > 1 THEN
                    v_part_key := trim(substr(v_part, 1, v_colon_pos - 1));
                    v_part_val := trim(substr(v_part, v_colon_pos + 1));
                    IF v_part_key <> '' AND v_part_val <> '' THEN
                        v_selected_map := v_selected_map || jsonb_build_object(v_part_key, v_part_val);
                    END IF;
                END IF;
            END LOOP;

            v_variants := v_page.integrations -> 'variants';
            v_updated_variants := '[]'::jsonb;
            FOR i IN 0 .. jsonb_array_length(v_variants) - 1 LOOP
                v_variant_obj := v_variants -> i;
                v_variant_name := trim(COALESCE(v_variant_obj ->> 'name', ''));
                v_selected_opt := v_selected_map ->> v_variant_name;
                v_variant_stocks := v_variant_obj -> 'optionStocks';

                IF v_selected_opt IS NOT NULL
                   AND jsonb_typeof(v_variant_stocks) = 'object'
                   AND v_variant_stocks ? v_selected_opt
                   AND (v_variant_stocks ->> v_selected_opt) ~ '^[0-9]+$' THEN
                    v_opt_stock := (v_variant_stocks ->> v_selected_opt)::INTEGER;
                    IF v_opt_stock < v_qty THEN
                        RAISE EXCEPTION 'عذراً، الكمية المتوفرة من "%: %" هي % قطع فقط', v_variant_name, v_selected_opt, v_opt_stock;
                    END IF;
                    v_variant_stocks := jsonb_set(
                        v_variant_stocks,
                        ARRAY[v_selected_opt],
                        to_jsonb(GREATEST(0, v_opt_stock - v_qty)),
                        true
                    );
                    v_variant_obj := jsonb_set(v_variant_obj, '{optionStocks}', v_variant_stocks, true);
                    v_variants_changed := true;
                END IF;
                v_updated_variants := v_updated_variants || jsonb_build_array(v_variant_obj);
            END LOOP;
        END IF;

        IF v_variants_changed THEN
            UPDATE public.landing_pages
            SET stock = stock - v_qty,
                integrations = jsonb_set(COALESCE(integrations, '{}'::jsonb), '{variants}', v_updated_variants, true)
            WHERE id = v_page.id;
        ELSE
            UPDATE public.landing_pages SET stock = stock - v_qty WHERE id = v_page.id;
        END IF;

        v_subtotal := GREATEST(0, COALESCE((v_offer ->> 'price')::NUMERIC, 0));
        v_bundle_label := COALESCE(v_offer ->> 'title', v_page.title)
            || CASE WHEN p_variant_label IS NOT NULL AND trim(p_variant_label) <> '' THEN ' [' || left(trim(p_variant_label), 140) || ']' ELSE '' END
            || ' (الكمية: ' || v_qty || ')';
        v_verified := jsonb_build_array(jsonb_build_object(
            'productId', v_page.id,
            'title', v_page.title,
            'price', v_subtotal,
            'quantity', 1,
            'bundleQuantity', v_qty,
            'variantText', v_bundle_label,
            'imageUrl', v_page.main_image
        ));
    ELSE
        IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
            RAISE EXCEPTION 'السلة فارغة، يرجى اختيار منتج واحد على الأقل';
        END IF;
        IF jsonb_array_length(p_items) > 50 THEN
            RAISE EXCEPTION 'عدد المنتجات في السلة كبير جداً';
        END IF;

        FOR i IN 0 .. jsonb_array_length(p_items) - 1 LOOP
            v_item := p_items -> i;
            v_qty := COALESCE((v_item ->> 'quantity')::INTEGER, 1);
            v_variant := left(COALESCE(v_item ->> 'variantText', ''), 200);

            IF v_qty <= 0 OR v_qty > 100 THEN RAISE EXCEPTION 'الكمية المطلوبة غير صحيحة'; END IF;

            SELECT * INTO v_product
            FROM public.products
            WHERE id = (v_item ->> 'productId')::UUID AND store_id = p_store_id
            FOR UPDATE;

            IF NOT FOUND THEN RAISE EXCEPTION 'المنتج غير موجود في هذا المتجر'; END IF;
            IF NOT v_product.is_active THEN RAISE EXCEPTION 'المنتج "%" غير متاح للبيع حالياً', v_product.title; END IF;
            IF v_product.stock < v_qty THEN
                RAISE EXCEPTION 'عذراً، الكمية المتوفرة من "%" هي % قطع فقط', v_product.title, v_product.stock;
            END IF;

            UPDATE public.products SET stock = stock - v_qty WHERE id = v_product.id;

            v_subtotal := v_subtotal + (v_product.price * v_qty);
            v_verified := v_verified || jsonb_build_object(
                'productId', v_product.id,
                'title', v_product.title,
                'price', v_product.price,
                'quantity', v_qty,
                'variantText', v_variant,
                'imageUrl', v_product.image_url
            );
        END LOOP;
    END IF;

    -- Server-side Promo Coupon verification & discount calculation
    v_clean_promo := upper(trim(COALESCE(p_promo_code, '')));
    IF v_clean_promo <> '' THEN
        SELECT config INTO v_store_cfg
        FROM public.store_api_configs
        WHERE store_id = p_store_id;

        IF v_store_cfg IS NOT NULL
           AND COALESCE((v_store_cfg ->> 'promoCodesEnabled')::BOOLEAN, true) = true
           AND jsonb_typeof(v_store_cfg -> 'promoCoupons') = 'array' THEN
            v_coupons := v_store_cfg -> 'promoCoupons';
            FOR i IN 0 .. jsonb_array_length(v_coupons) - 1 LOOP
                v_coupon := v_coupons -> i;
                IF upper(trim(COALESCE(v_coupon ->> 'code', ''))) = v_clean_promo
                   AND COALESCE((v_coupon ->> 'isActive')::BOOLEAN, false) = true THEN
                    v_coupon_min := GREATEST(0, COALESCE((v_coupon ->> 'minOrder')::NUMERIC, 0));
                    IF v_subtotal >= v_coupon_min THEN
                        v_coupon_type := COALESCE(v_coupon ->> 'type', 'fixed');
                        v_coupon_val := GREATEST(0, COALESCE((v_coupon ->> 'value')::NUMERIC, 0));
                        IF v_coupon_type = 'percent' THEN
                            v_discount := LEAST(v_subtotal, round((v_subtotal * LEAST(100, v_coupon_val)) / 100.0));
                        ELSE
                            v_discount := LEAST(v_subtotal, v_coupon_val);
                        END IF;
                    END IF;
                    EXIT;
                END IF;
            END LOOP;
        END IF;
    END IF;

    IF v_discount > 0 THEN
        v_subtotal := GREATEST(0, v_subtotal - v_discount);
        IF p_landing_page_id IS NOT NULL AND jsonb_array_length(v_verified) > 0 THEN
            v_verified := jsonb_set(v_verified, '{0,price}', to_jsonb(v_subtotal), true);
        END IF;
    END IF;

    IF v_hide_wilaya THEN
        v_shipping := 0;
    ELSIF v_store.custom_wilaya_rates ? v_wilaya_id
       AND (v_store.custom_wilaya_rates -> v_wilaya_id) ? v_delivery THEN
        v_shipping := ((v_store.custom_wilaya_rates -> v_wilaya_id) ->> v_delivery)::NUMERIC;
    ELSIF v_delivery = 'home' AND v_store.custom_wilaya_fees ? v_wilaya_id THEN
        v_shipping := (v_store.custom_wilaya_fees ->> v_wilaya_id)::NUMERIC;
    ELSE
        v_shipping := CASE WHEN v_delivery = 'stop' THEN v_wilaya.stop_fee ELSE v_wilaya.home_fee END;
    END IF;

    IF v_store.free_shipping_threshold > 0 AND v_subtotal >= v_store.free_shipping_threshold THEN
        v_shipping := 0;
    END IF;
    v_total := v_subtotal + v_shipping;

    LOOP
        v_order_number := 'DZ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE order_number = v_order_number);
    END LOOP;

    INSERT INTO public.orders (
        order_number, store_id, landing_page_id, bundle_label, customer_name, customer_phone,
        wilaya_id, wilaya_name, commune, delivery_type, address,
        items, subtotal, shipping_fee, total, status, status_history, payment_method, notes
    ) VALUES (
        v_order_number, p_store_id, p_landing_page_id, v_bundle_label, trim(p_customer_name), v_phone,
        v_wilaya_id, CASE WHEN v_hide_wilaya THEN 'غير محدد' ELSE v_wilaya.name_ar END, v_commune, v_delivery, trim(p_address),
        v_verified, v_subtotal, v_shipping, v_total, 'new',
        jsonb_build_array(jsonb_build_object(
            'status', 'new', 'timestamp', now(), 'note', 'تم تسجيل الطلب عبر المتجر والدفع عند الاستلام'
        )),
        'cod', p_notes
    ) RETURNING id INTO v_order_id;

    RETURN jsonb_build_object(
        'id', v_order_id,
        'orderNumber', v_order_number,
        'storeId', p_store_id,
        'landingPageId', p_landing_page_id,
        'bundleLabel', v_bundle_label,
        'customerName', trim(p_customer_name),
        'wilayaName', CASE WHEN v_hide_wilaya THEN 'غير محدد' ELSE v_wilaya.name_ar END,
        'commune', v_commune,
        'deliveryType', v_delivery,
        'subtotal', v_subtotal,
        'discount', v_discount,
        'shippingFee', v_shipping,
        'total', v_total,
        'status', 'new'
    );
END;
$$;

-- Harden update_order_details so anonymous shoppers can only edit within 30 minutes of order creation
CREATE OR REPLACE FUNCTION public.update_order_details(
    p_order_number TEXT,
    p_offer_id TEXT DEFAULT NULL,
    p_bundle_label TEXT DEFAULT NULL,
    p_wilaya_id TEXT DEFAULT NULL,
    p_commune TEXT DEFAULT NULL,
    p_delivery_type TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_order RECORD;
    v_store RECORD;
    v_page RECORD;
    v_wilaya RECORD;
    v_offer JSONB;
    v_found_offer BOOLEAN := false;
    v_is_owner_or_admin BOOLEAN := false;
    v_old_qty INTEGER := 1;
    v_new_qty INTEGER := 1;
    v_delta INTEGER := 0;
    v_subtotal NUMERIC;
    v_bundle_label TEXT;
    v_items JSONB;
    v_wilaya_id TEXT;
    v_commune TEXT;
    v_delivery TEXT;
    v_shipping NUMERIC;
    v_total NUMERIC;
    v_address TEXT;
    v_history JSONB;
    i INTEGER;
BEGIN
    SELECT * INTO v_order
    FROM public.orders
    WHERE order_number = upper(trim(COALESCE(p_order_number, '')))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الطلب غير موجود';
    END IF;

    v_is_owner_or_admin := public.owns_store(v_order.store_id) OR public.is_admin();

    IF v_is_owner_or_admin THEN
        IF v_order.status IN ('delivered', 'cancelled') THEN
            RAISE EXCEPTION 'لا يمكن تعديل طلب مسلم أو ملغي';
        END IF;
    ELSE
        IF v_order.status <> 'new' THEN
            RAISE EXCEPTION 'يمكن تعديل العرض أو الوجهة فقط عندما يكون الطلب قيد التأكيد';
        END IF;
        IF v_order.created_at < now() - interval '30 minutes' THEN
            RAISE EXCEPTION 'انتهت مهلة التعديل الذاتي للطلب (30 دقيقة). يرجى التواصل مع المتجر مباشرة.';
        END IF;
    END IF;

    SELECT * INTO v_store FROM public.stores WHERE id = v_order.store_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'المتجر غير موجود';
    END IF;

    v_subtotal := v_order.subtotal;
    v_bundle_label := COALESCE(v_order.bundle_label, v_order.items -> 0 ->> 'title', '');
    v_items := v_order.items;

    IF p_offer_id IS NOT NULL AND trim(p_offer_id) <> '' AND v_order.landing_page_id IS NOT NULL THEN
        SELECT * INTO v_page
        FROM public.landing_pages
        WHERE id = v_order.landing_page_id AND store_id = v_order.store_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'صفحة المنتج غير موجودة';
        END IF;

        IF jsonb_typeof(v_page.offers) = 'array' AND jsonb_array_length(v_page.offers) > 0 THEN
            FOR i IN 0 .. jsonb_array_length(v_page.offers) - 1 LOOP
                v_offer := v_page.offers -> i;
                IF (v_offer ->> 'id') = trim(p_offer_id) THEN
                    v_found_offer := true;
                    EXIT;
                END IF;
            END LOOP;
        END IF;

        IF NOT v_found_offer THEN
            RAISE EXCEPTION 'العرض المختار غير موجود';
        END IF;

        v_old_qty := GREATEST(1, COALESCE(
            (v_order.items -> 0 ->> 'bundleQuantity')::INTEGER,
            (v_order.items -> 0 ->> 'quantity')::INTEGER,
            1
        ));
        v_new_qty := GREATEST(1, COALESCE((v_offer ->> 'quantity')::INTEGER, 1));
        v_delta := v_new_qty - v_old_qty;

        IF v_delta > 0 AND v_page.stock < v_delta THEN
            RAISE EXCEPTION 'عذراً، الكمية المتوفرة من "%" هي % قطع فقط', v_page.title, v_page.stock;
        END IF;

        IF v_delta <> 0 THEN
            UPDATE public.landing_pages
            SET stock = GREATEST(0, stock - v_delta)
            WHERE id = v_page.id;
        END IF;

        v_subtotal := GREATEST(0, COALESCE((v_offer ->> 'price')::NUMERIC, 0));
        v_bundle_label := COALESCE(v_offer ->> 'title', v_page.title) || ' (الكمية: ' || v_new_qty || ')';
        v_items := jsonb_build_array(jsonb_build_object(
            'productId', v_page.id,
            'title', v_page.title,
            'price', v_subtotal,
            'quantity', 1,
            'bundleQuantity', v_new_qty,
            'variantText', v_bundle_label,
            'imageUrl', v_page.main_image
        ));
    ELSIF v_is_owner_or_admin AND p_bundle_label IS NOT NULL AND trim(p_bundle_label) <> '' THEN
        v_bundle_label := left(trim(p_bundle_label), 200);
        IF jsonb_typeof(v_items) = 'array' AND jsonb_array_length(v_items) > 0 THEN
            v_items := jsonb_set(v_items, '{0,variantText}', to_jsonb(v_bundle_label), true);
        END IF;
    END IF;

    v_wilaya_id := COALESCE(NULLIF(trim(COALESCE(p_wilaya_id, '')), ''), v_order.wilaya_id);
    SELECT * INTO v_wilaya FROM public.wilayas WHERE id = v_wilaya_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'الولاية غير صحيحة';
    END IF;

    v_commune := COALESCE(NULLIF(left(trim(COALESCE(p_commune, '')), 120), ''), v_order.commune, '');
    v_delivery := CASE
        WHEN COALESCE(NULLIF(trim(COALESCE(p_delivery_type, '')), ''), v_order.delivery_type, 'home') = 'stop'
        THEN 'stop'
        ELSE 'home'
    END;

    IF v_store.custom_wilaya_rates ? v_wilaya_id
       AND (v_store.custom_wilaya_rates -> v_wilaya_id) ? v_delivery THEN
        v_shipping := ((v_store.custom_wilaya_rates -> v_wilaya_id) ->> v_delivery)::NUMERIC;
    ELSIF v_delivery = 'home' AND v_store.custom_wilaya_fees ? v_wilaya_id THEN
        v_shipping := (v_store.custom_wilaya_fees ->> v_wilaya_id)::NUMERIC;
    ELSE
        v_shipping := CASE WHEN v_delivery = 'stop' THEN v_wilaya.stop_fee ELSE v_wilaya.home_fee END;
    END IF;

    IF v_store.free_shipping_threshold > 0 AND v_subtotal >= v_store.free_shipping_threshold THEN
        v_shipping := 0;
    END IF;

    v_total := v_subtotal + v_shipping;
    v_address := v_wilaya.name_ar
        || CASE WHEN v_commune <> '' THEN ' - ' || v_commune ELSE '' END
        || CASE WHEN v_delivery = 'stop' THEN ' (مكتب الشحن Stop Desk)' ELSE '' END;

    v_history := v_order.status_history || jsonb_build_object(
        'status', v_order.status,
        'timestamp', now(),
        'note', 'تعديل العرض/الوجهة: ' || v_bundle_label || ' | ' || v_wilaya.name_ar || CASE WHEN v_commune <> '' THEN ' - ' || v_commune ELSE '' END
    );

    UPDATE public.orders
    SET bundle_label = v_bundle_label,
        items = v_items,
        subtotal = v_subtotal,
        wilaya_id = v_wilaya_id,
        wilaya_name = v_wilaya.name_ar,
        commune = v_commune,
        delivery_type = v_delivery,
        address = v_address,
        shipping_fee = v_shipping,
        total = v_total,
        status_history = v_history
    WHERE id = v_order.id;

    RETURN jsonb_build_object(
        'orderNumber', v_order.order_number,
        'landingPageId', v_order.landing_page_id,
        'bundleLabel', v_bundle_label,
        'wilayaId', v_wilaya_id,
        'wilayaName', v_wilaya.name_ar,
        'commune', v_commune,
        'deliveryType', v_delivery,
        'subtotal', v_subtotal,
        'shippingFee', v_shipping,
        'total', v_total,
        'status', v_order.status,
        'statusHistory', v_history
    );
END;
$$;

-- Safe UUID guard in update_order_status (prevents crashes on sheet_import / addon items)
CREATE OR REPLACE FUNCTION public.update_order_status(
    p_order_id UUID,
    p_new_status TEXT,
    p_note TEXT DEFAULT NULL,
    p_tracking_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_order RECORD;
    v_item JSONB;
    v_history JSONB;
    v_label TEXT;
    v_qty INTEGER;
    v_pid TEXT;
    i INTEGER;
BEGIN
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;

    IF NOT (public.owns_store(v_order.store_id) OR public.is_admin()) THEN
        RAISE EXCEPTION 'غير مصرح لك بتعديل هذا الطلب';
    END IF;
    IF p_new_status NOT IN ('new', 'confirmed', 'shipping', 'delivered', 'cancelled') THEN
        RAISE EXCEPTION 'حالة الطلب غير صحيحة';
    END IF;
    IF p_note IS NOT NULL AND char_length(p_note) > 300 THEN
        RAISE EXCEPTION 'الملاحظة طويلة جداً';
    END IF;

    IF v_order.status <> 'cancelled' AND p_new_status = 'cancelled' THEN
        FOR i IN 0 .. jsonb_array_length(COALESCE(v_order.items, '[]'::jsonb)) - 1 LOOP
            v_item := v_order.items -> i;
            IF (v_item ->> 'addonKind') IS NOT NULL THEN CONTINUE; END IF;
            v_qty := GREATEST(0, COALESCE((v_item ->> 'bundleQuantity')::INTEGER, (v_item ->> 'quantity')::INTEGER, 1));
            IF v_qty <= 0 THEN CONTINUE; END IF;
            IF v_order.landing_page_id IS NOT NULL THEN
                UPDATE public.landing_pages SET stock = stock + v_qty WHERE id = v_order.landing_page_id;
            ELSE
                v_pid := COALESCE(v_item ->> 'productId', '');
                IF v_pid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
                    UPDATE public.products SET stock = stock + v_qty WHERE id = v_pid::UUID;
                END IF;
            END IF;
        END LOOP;
    ELSIF v_order.status = 'cancelled' AND p_new_status <> 'cancelled' THEN
        FOR i IN 0 .. jsonb_array_length(COALESCE(v_order.items, '[]'::jsonb)) - 1 LOOP
            v_item := v_order.items -> i;
            IF (v_item ->> 'addonKind') IS NOT NULL THEN CONTINUE; END IF;
            v_qty := GREATEST(0, COALESCE((v_item ->> 'bundleQuantity')::INTEGER, (v_item ->> 'quantity')::INTEGER, 1));
            IF v_qty <= 0 THEN CONTINUE; END IF;
            IF v_order.landing_page_id IS NOT NULL THEN
                UPDATE public.landing_pages SET stock = GREATEST(0, stock - v_qty) WHERE id = v_order.landing_page_id;
            ELSE
                v_pid := COALESCE(v_item ->> 'productId', '');
                IF v_pid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
                    UPDATE public.products SET stock = GREATEST(0, stock - v_qty) WHERE id = v_pid::UUID;
                END IF;
            END IF;
        END LOOP;
    END IF;

    v_label := CASE p_new_status
        WHEN 'new' THEN 'قيد التأكيد'
        WHEN 'confirmed' THEN 'التأكيد'
        WHEN 'shipping' THEN 'في شركة التوصيل'
        WHEN 'delivered' THEN 'التسليم'
        ELSE 'ملغي' END;

    v_history := v_order.status_history || jsonb_build_object(
        'status', p_new_status, 'timestamp', now(), 'note', COALESCE(p_note, 'تغيير الحالة إلى ' || v_label)
    );

    UPDATE public.orders
    SET status = p_new_status,
        status_history = v_history,
        tracking_code = COALESCE(NULLIF(trim(COALESCE(p_tracking_code, '')), ''), tracking_code)
    WHERE id = p_order_id;

    RETURN jsonb_build_object('id', p_order_id, 'status', p_new_status, 'statusHistory', v_history);
END;
$$;

-- Safe UUID guard in sync_order_from_sheet (prevents crashes on sheet_import / addon items)
CREATE OR REPLACE FUNCTION public.sync_order_from_sheet(
    p_order_id UUID,
    p_status TEXT DEFAULT NULL,
    p_tracking_code TEXT DEFAULT NULL,
    p_bundle_label TEXT DEFAULT NULL,
    p_wilaya_id TEXT DEFAULT NULL,
    p_wilaya_name TEXT DEFAULT NULL,
    p_commune TEXT DEFAULT NULL,
    p_delivery_type TEXT DEFAULT NULL,
    p_subtotal NUMERIC DEFAULT NULL,
    p_shipping_fee NUMERIC DEFAULT NULL,
    p_total NUMERIC DEFAULT NULL,
    p_customer_name TEXT DEFAULT NULL,
    p_customer_phone TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_order RECORD;
    v_item JSONB;
    v_qty INTEGER;
    v_pid TEXT;
    v_new_status TEXT;
    v_new_wilaya_id TEXT;
    v_new_wilaya_name TEXT;
    v_new_commune TEXT;
    v_new_delivery TEXT;
    v_new_bundle TEXT;
    v_new_subtotal NUMERIC;
    v_new_shipping NUMERIC;
    v_new_total NUMERIC;
    v_new_tracking TEXT;
    v_new_name TEXT;
    v_new_phone TEXT;
    v_new_address TEXT;
    v_items JSONB;
    v_history JSONB;
    i INTEGER;
BEGIN
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'الطلب غير موجود';
    END IF;

    IF NOT (public.owns_store(v_order.store_id) OR public.is_admin()) THEN
        RAISE EXCEPTION 'غير مصرح لك بمزامنة هذا الطلب';
    END IF;

    v_new_status := COALESCE(NULLIF(trim(COALESCE(p_status, '')), ''), v_order.status);
    IF v_new_status NOT IN ('new', 'confirmed', 'shipping', 'delivered', 'cancelled') THEN
        v_new_status := v_order.status;
    END IF;

    IF v_order.status <> 'cancelled' AND v_new_status = 'cancelled' THEN
        FOR i IN 0 .. jsonb_array_length(COALESCE(v_order.items, '[]'::jsonb)) - 1 LOOP
            v_item := v_order.items -> i;
            IF (v_item ->> 'addonKind') IS NOT NULL THEN CONTINUE; END IF;
            v_qty := GREATEST(0, COALESCE((v_item ->> 'bundleQuantity')::INTEGER, (v_item ->> 'quantity')::INTEGER, 1));
            IF v_qty <= 0 THEN CONTINUE; END IF;
            IF v_order.landing_page_id IS NOT NULL THEN
                UPDATE public.landing_pages SET stock = stock + v_qty WHERE id = v_order.landing_page_id;
            ELSE
                v_pid := COALESCE(v_item ->> 'productId', '');
                IF v_pid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
                    UPDATE public.products SET stock = stock + v_qty WHERE id = v_pid::UUID;
                END IF;
            END IF;
        END LOOP;
    ELSIF v_order.status = 'cancelled' AND v_new_status <> 'cancelled' THEN
        FOR i IN 0 .. jsonb_array_length(COALESCE(v_order.items, '[]'::jsonb)) - 1 LOOP
            v_item := v_order.items -> i;
            IF (v_item ->> 'addonKind') IS NOT NULL THEN CONTINUE; END IF;
            v_qty := GREATEST(0, COALESCE((v_item ->> 'bundleQuantity')::INTEGER, (v_item ->> 'quantity')::INTEGER, 1));
            IF v_qty <= 0 THEN CONTINUE; END IF;
            IF v_order.landing_page_id IS NOT NULL THEN
                UPDATE public.landing_pages SET stock = GREATEST(0, stock - v_qty) WHERE id = v_order.landing_page_id;
            ELSE
                v_pid := COALESCE(v_item ->> 'productId', '');
                IF v_pid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
                    UPDATE public.products SET stock = GREATEST(0, stock - v_qty) WHERE id = v_pid::UUID;
                END IF;
            END IF;
        END LOOP;
    END IF;

    v_new_wilaya_id := COALESCE(NULLIF(trim(COALESCE(p_wilaya_id, '')), ''), v_order.wilaya_id);
    v_new_wilaya_name := COALESCE(NULLIF(left(trim(COALESCE(p_wilaya_name, '')), 100), ''), v_order.wilaya_name);
    v_new_commune := COALESCE(left(trim(COALESCE(p_commune, v_order.commune, '')), 120), '');
    v_new_delivery := CASE
        WHEN COALESCE(NULLIF(trim(COALESCE(p_delivery_type, '')), ''), v_order.delivery_type, 'home') = 'stop'
        THEN 'stop'
        ELSE 'home'
    END;
    v_new_bundle := COALESCE(NULLIF(left(trim(COALESCE(p_bundle_label, '')), 200), ''), v_order.bundle_label);
    v_new_subtotal := GREATEST(0, COALESCE(p_subtotal, v_order.subtotal));
    v_new_shipping := GREATEST(0, COALESCE(p_shipping_fee, v_order.shipping_fee));
    v_new_total := GREATEST(0, COALESCE(p_total, v_new_subtotal + v_new_shipping));
    v_new_tracking := CASE
        WHEN p_tracking_code IS NULL THEN v_order.tracking_code
        ELSE NULLIF(left(trim(p_tracking_code), 120), '')
    END;
    v_new_name := COALESCE(NULLIF(left(trim(COALESCE(p_customer_name, '')), 100), ''), v_order.customer_name);
    v_new_phone := COALESCE(NULLIF(left(trim(COALESCE(p_customer_phone, '')), 30), ''), v_order.customer_phone);
    v_new_address := v_new_wilaya_name
        || CASE WHEN v_new_commune <> '' THEN ' - ' || v_new_commune ELSE '' END
        || CASE WHEN v_new_delivery = 'stop' THEN ' (مكتب الشحن Stop Desk)' ELSE '' END;

    v_items := v_order.items;
    IF jsonb_typeof(v_items) = 'array' AND jsonb_array_length(v_items) > 0 THEN
        IF v_new_bundle IS NOT NULL THEN
            v_items := jsonb_set(v_items, '{0,variantText}', to_jsonb(v_new_bundle), true);
        END IF;
        v_items := jsonb_set(v_items, '{0,price}', to_jsonb(v_new_subtotal), true);
    END IF;

    v_history := v_order.status_history || jsonb_build_object(
        'status', v_new_status,
        'timestamp', now(),
        'note', 'مزامنة التعديلات من Google Sheet'
    );

    UPDATE public.orders
    SET status = v_new_status,
        tracking_code = v_new_tracking,
        bundle_label = v_new_bundle,
        items = v_items,
        wilaya_id = v_new_wilaya_id,
        wilaya_name = v_new_wilaya_name,
        commune = v_new_commune,
        delivery_type = v_new_delivery,
        address = v_new_address,
        subtotal = v_new_subtotal,
        shipping_fee = v_new_shipping,
        total = v_new_total,
        customer_name = v_new_name,
        customer_phone = v_new_phone,
        status_history = v_history
    WHERE id = v_order.id;

    RETURN jsonb_build_object('id', v_order.id, 'status', v_new_status, 'total', v_new_total);
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_order(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_order_details(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_order_status(UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_order_from_sheet(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT) TO authenticated, service_role;

COMMIT;
