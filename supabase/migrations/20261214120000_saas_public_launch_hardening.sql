-- ==============================================================================
-- PUBLIC MULTI-TENANT SAAS LAUNCH HARDENING
-- 1. Hide stores.google_sheet_webhook from anonymous (anon) SELECT access
-- 2. Scope landing_pages.slug uniqueness per store instead of globally
-- 3. Enforce SaaS plan limits (max_landing_pages & max_monthly_orders) in Postgres
-- Safe, idempotent migration — run in Supabase > SQL Editor
-- ==============================================================================
BEGIN;

-- 1. Ensure all public store columns exist before setting column-level anon SELECT privileges
ALTER TABLE public.stores
    ADD COLUMN IF NOT EXISTS tiktok_pixel_id TEXT,
    ADD COLUMN IF NOT EXISTS custom_domain TEXT,
    ADD COLUMN IF NOT EXISTS storefront_theme TEXT NOT NULL DEFAULT 'dark',
    ADD COLUMN IF NOT EXISTS storefront_heading_font TEXT NOT NULL DEFAULT 'reem-kufi',
    ADD COLUMN IF NOT EXISTS storefront_body_font TEXT NOT NULL DEFAULT 'plex-arabic',
    ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS subscription_ends_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS suspended_reason TEXT;

-- Revoke broad SELECT on public.stores from anon and grant ONLY safe public columns
-- (excludes google_sheet_webhook & suspended_reason so anonymous shoppers cannot harvest merchant webhooks)
REVOKE SELECT ON public.stores FROM anon;
GRANT SELECT (
    id,
    owner_id,
    name,
    subdomain,
    custom_domain,
    description,
    announcement_text,
    logo_url,
    brand_color,
    free_shipping_threshold,
    plan_id,
    status,
    phone,
    default_whatsapp,
    default_pixel_id,
    tiktok_pixel_id,
    custom_wilaya_fees,
    custom_wilaya_rates,
    storefront_theme,
    storefront_heading_font,
    storefront_body_font,
    trial_ends_at,
    subscription_ends_at,
    created_at,
    updated_at
) ON public.stores TO anon;

-- Keep full SELECT for authenticated store owners/admins and service_role
GRANT SELECT ON public.stores TO authenticated, service_role;

-- 2. Change landing_pages.slug uniqueness from global to per-store
ALTER TABLE public.landing_pages
    DROP CONSTRAINT IF EXISTS landing_pages_slug_key;

DROP INDEX IF EXISTS public.landing_pages_slug_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_landing_pages_store_slug_unique
    ON public.landing_pages (store_id, lower(slug));

-- 3. Server-side SaaS plan limit enforcement triggers
CREATE OR REPLACE FUNCTION public.enforce_plan_landing_page_limit()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_store RECORD;
    v_plan RECORD;
    v_max_pages INTEGER := 3;
    v_current_count INTEGER := 0;
BEGIN
    SELECT id, plan_id, status INTO v_store
    FROM public.stores
    WHERE id = NEW.store_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'المتجر غير موجود';
    END IF;

    IF v_store.status = 'suspended' THEN
        RAISE EXCEPTION 'تم إيقاف هذا المتجر مؤقتاً ولا يمكن إنشاء صفحات جديدة';
    END IF;

    SELECT max_landing_pages, max_products INTO v_plan
    FROM public.plans
    WHERE id = COALESCE(v_store.plan_id, 'plan_free');

    IF FOUND THEN
        v_max_pages := GREATEST(1, COALESCE(v_plan.max_landing_pages, v_plan.max_products, 3));
    END IF;

    SELECT count(*) INTO v_current_count
    FROM public.landing_pages
    WHERE store_id = NEW.store_id;

    IF v_current_count >= v_max_pages THEN
        RAISE EXCEPTION 'بلغت الحد الأقصى لصفحات الهبوط في باقتك الحالية (% صفحات). يرجى الترقية من قسم الاشتراك.', v_max_pages;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_plan_landing_page_limit ON public.landing_pages;
CREATE TRIGGER trg_enforce_plan_landing_page_limit
    BEFORE INSERT ON public.landing_pages
    FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_landing_page_limit();

CREATE OR REPLACE FUNCTION public.enforce_plan_monthly_order_limit()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_store RECORD;
    v_plan RECORD;
    v_max_orders INTEGER := 50;
    v_month_count INTEGER := 0;
BEGIN
    SELECT id, plan_id, status INTO v_store
    FROM public.stores
    WHERE id = NEW.store_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'المتجر غير موجود';
    END IF;

    IF v_store.status = 'suspended' THEN
        RAISE EXCEPTION 'هذا المتجر موقوف حالياً ولا يمكن استقبال طلبات جديدة';
    END IF;

    SELECT max_monthly_orders INTO v_plan
    FROM public.plans
    WHERE id = COALESCE(v_store.plan_id, 'plan_free');

    IF FOUND THEN
        v_max_orders := GREATEST(1, COALESCE(v_plan.max_monthly_orders, 50));
    END IF;

    SELECT count(*) INTO v_month_count
    FROM public.orders
    WHERE store_id = NEW.store_id
      AND status <> 'cancelled'
      AND created_at >= date_trunc('month', now());

    IF v_month_count >= v_max_orders THEN
        RAISE EXCEPTION 'عذراً، بلغ هذا المتجر الحد الشهري المسموح به للطلبات في باقته الحالية.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_plan_monthly_order_limit ON public.orders;
CREATE TRIGGER trg_enforce_plan_monthly_order_limit
    BEFORE INSERT ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_monthly_order_limit();

COMMIT;
