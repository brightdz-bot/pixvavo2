-- ==============================================================================
-- ATOMIC VARIANT STOCK RESTORATION / RE-DEDUCTION ON ORDER CANCEL & UN-CANCEL
-- 1. Adds internal helper public.adjust_landing_page_variant_stock()
-- 2. Updates public.update_order_status() & public.sync_order_from_sheet() to
--    atomically restore / re-deduct per-variant optionStocks inside the same
--    transaction as landing_pages.stock.
-- 3. Authorizes service_role inside update_order_status() so server-side staff
--    updates (/api/staff/orders/status) and customer self-cancellations
--    (/confirm-order / WhatsApp) also restore both general & variant stock.
-- Safe, idempotent migration — run in Supabase > SQL Editor
-- ==============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.adjust_landing_page_variant_stock(
    p_landing_page_id UUID,
    p_variant_source TEXT,
    p_delta INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_page RECORD;
    v_source TEXT;
    v_match TEXT[];
    v_part TEXT;
    v_colon_pos INTEGER;
    v_part_key TEXT;
    v_part_val TEXT;
    v_selected_map JSONB := '{}'::jsonb;
    v_variants JSONB;
    v_updated_variants JSONB := '[]'::jsonb;
    v_variant_obj JSONB;
    v_variant_name TEXT;
    v_variant_stocks JSONB;
    v_selected_opt TEXT;
    v_opt_stock INTEGER;
    v_changed BOOLEAN := false;
    i INTEGER;
BEGIN
    IF p_landing_page_id IS NULL OR p_delta IS NULL OR p_delta = 0 THEN
        RETURN false;
    END IF;
    IF p_variant_source IS NULL OR trim(p_variant_source) = '' THEN
        RETURN false;
    END IF;

    v_source := trim(p_variant_source);

    -- Prefer bracketed variant summary: e.g. "باقة 1 [اللون: أسود • المقاس: L] (الكمية: 1)"
    v_match := regexp_match(v_source, '\[([^\]]+)\]');
    IF v_match IS NOT NULL AND v_match[1] IS NOT NULL AND trim(v_match[1]) <> '' THEN
        v_source := trim(v_match[1]);
    ELSE
        -- Fallback to "المواصفات: ..." section inside order notes
        v_match := regexp_match(v_source, 'المواصفات:\s*([^|]+)');
        IF v_match IS NOT NULL AND v_match[1] IS NOT NULL AND trim(v_match[1]) <> '' THEN
            v_source := trim(v_match[1]);
        END IF;
    END IF;

    FOR v_part IN
        SELECT trim(seg)
        FROM regexp_split_to_table(v_source, '[•·\|]+') AS seg
    LOOP
        v_colon_pos := strpos(v_part, ':');
        IF v_colon_pos > 1 THEN
            v_part_key := trim(substr(v_part, 1, v_colon_pos - 1));
            v_part_val := trim(regexp_replace(substr(v_part, v_colon_pos + 1), '\(الكمية:\s*\d+\)', '', 'g'));
            IF v_part_key <> '' AND v_part_val <> '' THEN
                v_selected_map := v_selected_map || jsonb_build_object(v_part_key, v_part_val);
            END IF;
        END IF;
    END LOOP;

    IF v_selected_map = '{}'::jsonb THEN
        RETURN false;
    END IF;

    SELECT id, integrations INTO v_page
    FROM public.landing_pages
    WHERE id = p_landing_page_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    v_variants := v_page.integrations -> 'variants';
    IF jsonb_typeof(v_variants) <> 'array' OR jsonb_array_length(v_variants) = 0 THEN
        RETURN false;
    END IF;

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
            v_variant_stocks := jsonb_set(
                v_variant_stocks,
                ARRAY[v_selected_opt],
                to_jsonb(GREATEST(0, v_opt_stock + p_delta)),
                true
            );
            v_variant_obj := jsonb_set(v_variant_obj, '{optionStocks}', v_variant_stocks, true);
            v_changed := true;
        END IF;

        v_updated_variants := v_updated_variants || jsonb_build_array(v_variant_obj);
    END LOOP;

    IF v_changed THEN
        UPDATE public.landing_pages
        SET integrations = jsonb_set(COALESCE(integrations, '{}'::jsonb), '{variants}', v_updated_variants, true),
            updated_at = now()
        WHERE id = v_page.id;
    END IF;

    RETURN v_changed;
END;
$$;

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
    v_delta INTEGER := 0;
    v_pid TEXT;
    v_variant_adjusted BOOLEAN := false;
    i INTEGER;
BEGIN
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;

    IF NOT (public.owns_store(v_order.store_id) OR public.is_admin() OR auth.role() = 'service_role') THEN
        RAISE EXCEPTION 'غير مصرح لك بتعديل هذا الطلب';
    END IF;
    IF p_new_status NOT IN ('new', 'confirmed', 'shipping', 'delivered', 'cancelled') THEN
        RAISE EXCEPTION 'حالة الطلب غير صحيحة';
    END IF;
    IF p_note IS NOT NULL AND char_length(p_note) > 300 THEN
        RAISE EXCEPTION 'الملاحظة طويلة جداً';
    END IF;

    IF v_order.status <> 'cancelled' AND p_new_status = 'cancelled' THEN
        v_delta := 1;
    ELSIF v_order.status = 'cancelled' AND p_new_status <> 'cancelled' THEN
        v_delta := -1;
    END IF;

    IF v_delta <> 0 THEN
        FOR i IN 0 .. jsonb_array_length(COALESCE(v_order.items, '[]'::jsonb)) - 1 LOOP
            v_item := v_order.items -> i;
            IF (v_item ->> 'addonKind') IS NOT NULL THEN CONTINUE; END IF;
            v_qty := GREATEST(0, COALESCE((v_item ->> 'bundleQuantity')::INTEGER, (v_item ->> 'quantity')::INTEGER, 1));
            IF v_qty <= 0 THEN CONTINUE; END IF;

            IF v_order.landing_page_id IS NOT NULL THEN
                UPDATE public.landing_pages
                SET stock = GREATEST(0, stock + (v_delta * v_qty))
                WHERE id = v_order.landing_page_id;

                v_variant_adjusted := public.adjust_landing_page_variant_stock(
                    v_order.landing_page_id,
                    COALESCE(v_item ->> 'variantText', ''),
                    v_delta * v_qty
                );
                IF NOT v_variant_adjusted AND COALESCE(v_order.bundle_label, '') <> '' THEN
                    v_variant_adjusted := public.adjust_landing_page_variant_stock(
                        v_order.landing_page_id,
                        v_order.bundle_label,
                        v_delta * v_qty
                    );
                END IF;
                IF NOT v_variant_adjusted AND COALESCE(v_order.notes, '') <> '' THEN
                    v_variant_adjusted := public.adjust_landing_page_variant_stock(
                        v_order.landing_page_id,
                        v_order.notes,
                        v_delta * v_qty
                    );
                END IF;
            ELSE
                v_pid := COALESCE(v_item ->> 'productId', '');
                IF v_pid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
                    UPDATE public.products
                    SET stock = GREATEST(0, stock + (v_delta * v_qty))
                    WHERE id = v_pid::UUID;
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

    RETURN jsonb_build_object(
        'id', p_order_id,
        'status', p_new_status,
        'statusHistory', v_history,
        'variantStockHandled', true,
        'variantStockAdjusted', v_variant_adjusted
    );
END;
$$;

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
    v_delta INTEGER := 0;
    v_pid TEXT;
    v_variant_adjusted BOOLEAN := false;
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

    IF NOT (public.owns_store(v_order.store_id) OR public.is_admin() OR auth.role() = 'service_role') THEN
        RAISE EXCEPTION 'غير مصرح لك بمزامنة هذا الطلب';
    END IF;

    v_new_status := COALESCE(NULLIF(trim(COALESCE(p_status, '')), ''), v_order.status);
    IF v_new_status NOT IN ('new', 'confirmed', 'shipping', 'delivered', 'cancelled') THEN
        v_new_status := v_order.status;
    END IF;

    IF v_order.status <> 'cancelled' AND v_new_status = 'cancelled' THEN
        v_delta := 1;
    ELSIF v_order.status = 'cancelled' AND v_new_status <> 'cancelled' THEN
        v_delta := -1;
    END IF;

    IF v_delta <> 0 THEN
        FOR i IN 0 .. jsonb_array_length(COALESCE(v_order.items, '[]'::jsonb)) - 1 LOOP
            v_item := v_order.items -> i;
            IF (v_item ->> 'addonKind') IS NOT NULL THEN CONTINUE; END IF;
            v_qty := GREATEST(0, COALESCE((v_item ->> 'bundleQuantity')::INTEGER, (v_item ->> 'quantity')::INTEGER, 1));
            IF v_qty <= 0 THEN CONTINUE; END IF;

            IF v_order.landing_page_id IS NOT NULL THEN
                UPDATE public.landing_pages
                SET stock = GREATEST(0, stock + (v_delta * v_qty))
                WHERE id = v_order.landing_page_id;

                v_variant_adjusted := public.adjust_landing_page_variant_stock(
                    v_order.landing_page_id,
                    COALESCE(v_item ->> 'variantText', ''),
                    v_delta * v_qty
                );
                IF NOT v_variant_adjusted AND COALESCE(v_order.bundle_label, '') <> '' THEN
                    v_variant_adjusted := public.adjust_landing_page_variant_stock(
                        v_order.landing_page_id,
                        v_order.bundle_label,
                        v_delta * v_qty
                    );
                END IF;
                IF NOT v_variant_adjusted AND COALESCE(v_order.notes, '') <> '' THEN
                    v_variant_adjusted := public.adjust_landing_page_variant_stock(
                        v_order.landing_page_id,
                        v_order.notes,
                        v_delta * v_qty
                    );
                END IF;
            ELSE
                v_pid := COALESCE(v_item ->> 'productId', '');
                IF v_pid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
                    UPDATE public.products
                    SET stock = GREATEST(0, stock + (v_delta * v_qty))
                    WHERE id = v_pid::UUID;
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

    RETURN jsonb_build_object(
        'id', v_order.id,
        'status', v_new_status,
        'total', v_new_total,
        'variantStockHandled', true,
        'variantStockAdjusted', v_variant_adjusted
    );
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_landing_page_variant_stock(UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_landing_page_variant_stock(UUID, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_order_status(UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_order_from_sheet(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT) TO authenticated, service_role;

COMMIT;
