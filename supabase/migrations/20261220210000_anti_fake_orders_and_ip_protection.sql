-- ==============================================================================
-- ANTI-FAKE ORDERS & PERSISTENT IP PROTECTION MIGRATION
-- 1. Adds client_ip_hash, client_ip_masked, fraud_flags columns to public.orders
-- 2. Creates persistent store_blocked_ips & order_submission_attempts tables
--    (survives Vercel serverless cold starts)
-- 3. Hardens public.place_order() inside PostgreSQL with:
--    - Strict Algerian mobile validation (05/06/07 + anti-fake digit patterns)
--    - Server-side blacklistedPhones enforcement (cannot be bypassed via RPC)
--    - Per-phone 24h order limit & repeated-cancelled spammer guard
-- Safe, idempotent migration — run in Supabase > SQL Editor
-- ==============================================================================
BEGIN;

-- 1. Order IP & Fraud Metadata Columns
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS client_ip_hash TEXT,
  ADD COLUMN IF NOT EXISTS client_ip_masked TEXT,
  ADD COLUMN IF NOT EXISTS fraud_flags JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_orders_store_ip_hash_created
  ON public.orders (store_id, client_ip_hash, created_at DESC)
  WHERE client_ip_hash IS NOT NULL;

-- 2. Persistent Store Blocked IPs Table
CREATE TABLE IF NOT EXISTS public.store_blocked_ips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  ip_hash TEXT NOT NULL,
  ip_masked TEXT,
  blocked_phone TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (store_id, ip_hash)
);

CREATE INDEX IF NOT EXISTS idx_store_blocked_ips_lookup
  ON public.store_blocked_ips (store_id, ip_hash);

ALTER TABLE public.store_blocked_ips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS store_blocked_ips_owner_all ON public.store_blocked_ips;
CREATE POLICY store_blocked_ips_owner_all ON public.store_blocked_ips
  FOR ALL TO authenticated
  USING (public.owns_store(store_id) OR public.is_admin())
  WITH CHECK (public.owns_store(store_id) OR public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.store_blocked_ips TO authenticated, service_role;

-- 3. Persistent Order Submission Attempts (Vercel Serverless IP Rate Limiting)
CREATE TABLE IF NOT EXISTS public.order_submission_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  ip_hash TEXT NOT NULL,
  ip_masked TEXT,
  phone_canonical TEXT,
  blocked BOOLEAN NOT NULL DEFAULT false,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_attempts_store_ip_time
  ON public.order_submission_attempts (store_id, ip_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_attempts_store_phone_time
  ON public.order_submission_attempts (store_id, phone_canonical, created_at DESC)
  WHERE phone_canonical IS NOT NULL;

ALTER TABLE public.order_submission_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS order_attempts_owner_read ON public.order_submission_attempts;
CREATE POLICY order_attempts_owner_read ON public.order_submission_attempts
  FOR SELECT TO authenticated
  USING (public.owns_store(store_id) OR public.is_admin());

GRANT SELECT ON TABLE public.order_submission_attempts TO authenticated;
GRANT ALL ON TABLE public.order_submission_attempts TO service_role;

-- 4. Helper to canonicalize Algerian mobile numbers inside SQL
CREATE OR REPLACE FUNCTION public.normalize_dz_phone(p_raw TEXT)
RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  v_digits TEXT;
BEGIN
  v_digits := regexp_replace(
    translate(COALESCE(p_raw, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
    '[^0-9]',
    '',
    'g'
  );
  IF v_digits = '' THEN
    RETURN '';
  END IF;
  IF left(v_digits, 5) = '00213' AND char_length(v_digits) >= 13 THEN
    RETURN '0' || substr(v_digits, 6);
  END IF;
  IF left(v_digits, 3) = '213' AND char_length(v_digits) >= 11 THEN
    RETURN '0' || substr(v_digits, 4);
  END IF;
  IF char_length(v_digits) = 9 AND left(v_digits, 1) IN ('5', '6', '7') THEN
    RETURN '0' || v_digits;
  END IF;
  RETURN v_digits;
END;
$$;

-- 5. Hardened place_order RPC with DB-level Anti-Fake Validation, Blacklist, and Rate Limiting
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
    v_subscriber TEXT;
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
    v_anti_fraud_enabled BOOLEAN := true;
    v_daily_limit INTEGER := 2;
    v_cancel_threshold INTEGER := 2;
    v_bl_list JSONB;
    v_bl_entry JSONB;
    v_recent_active_count INTEGER := 0;
    v_recent_cancelled_count INTEGER := 0;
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

    SELECT config INTO v_store_cfg
    FROM public.store_api_configs
    WHERE store_id = p_store_id;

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
        v_phone := public.normalize_dz_phone(p_customer_phone);
        IF v_phone !~ '^0[567][0-9]{8}$' THEN
            RAISE EXCEPTION 'يرجى إدخال رقم هاتف جزائري حقيقي (10 أرقام يبدأ بـ 05 أو 06 أو 07)';
        END IF;

        v_subscriber := substr(v_phone, 3);
        -- Block repeated / sequential dummy phone numbers right inside DB
        IF v_subscriber ~ '^([0-9])\1{7}$'
           OR v_subscriber ~ '([0-9])\1{5,}'
           OR v_subscriber ~ '^([0-9]{2})\1{3}$'
           OR v_phone ~ '^([0-9]{2})\1{4}$'
           OR position(v_subscriber IN '01234567890') > 0
           OR position(v_subscriber IN '98765432109') > 0
           OR v_subscriber IN ('12341234','00001111','11110000','11112222','22223333','01020304','10203040','00112233','11223344','55667788','66778899') THEN
            RAISE EXCEPTION 'رقم الهاتف المدخل غير حقيقي، يرجى إدخال رقم هاتفك الفعلي لتأكيد الطلب';
        END IF;

        -- Enforce store anti-fraud blacklist & 24h limits inside DB (prevents direct RPC bypass)
        v_anti_fraud_enabled := COALESCE((v_store_cfg ->> 'antiFraudEnabled')::BOOLEAN, true);
        IF v_anti_fraud_enabled THEN
            v_bl_list := COALESCE(v_store_cfg -> 'blacklistedPhones', '[]'::jsonb);
            IF jsonb_typeof(v_bl_list) = 'array' AND jsonb_array_length(v_bl_list) > 0 THEN
                FOR i IN 0 .. jsonb_array_length(v_bl_list) - 1 LOOP
                    v_bl_entry := v_bl_list -> i;
                    IF public.normalize_dz_phone(v_bl_entry ->> 'phone') = v_phone THEN
                        RAISE EXCEPTION 'عذراً، تعذر تأكيد تسجيل الطلب لهذا الرقم حالياً. يرجى التواصل معنا عبر واتساب للمساعدة.';
                    END IF;
                END LOOP;
            END IF;

            v_daily_limit := GREATEST(0, COALESCE((v_store_cfg ->> 'dailyMaxOrdersPerPhone')::INTEGER, 2));
            v_cancel_threshold := GREATEST(2, COALESCE((v_store_cfg ->> 'autoFlagReturnsThreshold')::INTEGER, 2));
            IF v_daily_limit > 0 THEN
                SELECT
                    COUNT(*) FILTER (WHERE status <> 'cancelled'),
                    COUNT(*) FILTER (WHERE status = 'cancelled')
                INTO v_recent_active_count, v_recent_cancelled_count
                FROM public.orders
                WHERE store_id = p_store_id
                  AND created_at >= now() - interval '24 hours'
                  AND public.normalize_dz_phone(customer_phone) = v_phone;

                IF v_recent_active_count >= v_daily_limit THEN
                    RAISE EXCEPTION 'تم بلوغ الحد الأقصى للطلبات المسموح بها لهذا الرقم اليوم (% طلب خلال 24 ساعة).', v_daily_limit;
                END IF;
                IF v_recent_cancelled_count >= v_cancel_threshold THEN
                    RAISE EXCEPTION 'تعذر تسجيل طلب جديد لهذا الرقم حالياً بسبب إلغاء طلبات سابقة اليوم. يرجى التواصل معنا عبر واتساب.';
                END IF;
            END IF;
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
    IF v_clean_promo <> '' AND v_store_cfg IS NOT NULL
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

GRANT EXECUTE ON FUNCTION public.normalize_dz_phone(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.place_order(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

COMMIT;
