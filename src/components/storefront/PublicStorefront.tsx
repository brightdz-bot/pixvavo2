import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import { Store, LandingPage, OrderStatus, StorefrontLocale } from '../../types';
import {
  HEADING_FONTS,
  BODY_FONTS,
  DEFAULT_HEADING_FONT,
  DEFAULT_BODY_FONT,
  findFont,
  loadFonts
} from '../../data/fonts';
import { storage } from '../../services/storage';
import { useAuth } from '../../services/authContext';
import {
  captureMetaAttributionCookies,
  fetchOrderFromGoogleSheet,
  trackMetaPixelStorefrontVisit
} from '../../services/integrations';
import { formatDZD } from '../../data/wilayas';
import { applyBrowserBranding } from '../../services/branding';
import { buildLandingPagePath, isPlatformDefaultHost, normalizeSlug } from '../../utils/urlRouting';
import {
  STOREFRONT_STRINGS,
  getSavedStorefrontLocale,
  saveStorefrontLocale
} from '../../utils/storefrontI18n';
import { SmartImage } from '../common/SmartImage';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { resolveLocalWebpVariant } from '../../data/defaultAssets';
import type { StorefrontCartItem } from './StorefrontCartDrawer';
import {
  Search,
  ShoppingBag,
  ArrowLeft,
  Clock,
  Check,
  Truck,
  PackageOpen,
  AlertCircle,
  X,
  ImageOff,
  Eye,
  ShieldCheck,
  RefreshCw,
  Phone,
  MessageCircle,
  SlidersHorizontal
} from 'lucide-react';

const LandingPageView = React.lazy(() =>
  import('./LandingPageView').then(m => ({ default: m.LandingPageView }))
);

const StorefrontQuickViewModal = React.lazy(() =>
  import('./StorefrontQuickViewModal').then(m => ({ default: m.StorefrontQuickViewModal }))
);

const StorefrontCartDrawer = React.lazy(() =>
  import('./StorefrontCartDrawer').then(m => ({ default: m.StorefrontCartDrawer }))
);

type StorefrontStyle = 'editorial' | 'minimal' | 'bold' | 'noir';
type CatalogSort = 'featured' | 'newest' | 'price_asc' | 'price_desc' | 'discount';

interface Props {
  subdomain: string;
  initialStore?: Store | null;
  initialSlug?: string | null;
}

interface StorefrontSnapshotCache {
  savedAt: number;
  store: Store;
  pages: LandingPage[];
  storefrontStyle?: StorefrontStyle;
  faviconUrl?: string;
  socialLinks?: { instagram: string; tiktok: string; facebook: string };
}

const SNAPSHOT_TTL_MS = 15 * 60 * 1000;

function getStorefrontSnapshotKey(subdomainHint: string): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : 'local';
  const normSub = subdomainHint && subdomainHint !== 'bright-dz' ? subdomainHint : 'primary';
  return `brightdz_sf_snap_v2::${host}::${normSub}`;
}

function getCardPrimaryImage(lp?: LandingPage | null, full?: LandingPage | null): string {
  if (!lp && !full) return '';
  const direct = (lp?.mainImage || full?.mainImage || '').trim();
  if (direct) return direct;
  const fromGallery =
    (lp?.galleryImages || []).find(Boolean) ||
    (full?.galleryImages || []).find(Boolean) ||
    '';
  if (fromGallery) return fromGallery;
  const pickVariantImg = (variants?: LandingPage['variants']): string => {
    if (!Array.isArray(variants)) return '';
    for (const v of variants) {
      if (v?.optionImages) {
        const img = Object.values(v.optionImages).find(u => Boolean((u || '').trim()));
        if (img) return img.trim();
      }
    }
    return '';
  };
  const fromVariant = pickVariantImg(lp?.variants) || pickVariantImg(full?.variants);
  if (fromVariant) return fromVariant;
  return (lp?.detailImages || []).find(Boolean) || (full?.detailImages || []).find(Boolean) || '';
}

function readStorefrontSnapshot(subdomainHint: string): StorefrontSnapshotCache | null {
  if (typeof window === 'undefined') return null;
  try {
    // Clean up legacy v1 snapshots that stripped uploaded base64 product images
    const host = window.location.hostname;
    const normSub = subdomainHint && subdomainHint !== 'bright-dz' ? subdomainHint : 'primary';
    try {
      localStorage.removeItem(`brightdz_sf_snap_v1::${host}::${normSub}`);
      localStorage.removeItem(`brightdz_sf_snap_v1::${host}::primary`);
    } catch {
      // ignore
    }

    const raw =
      localStorage.getItem(getStorefrontSnapshotKey(subdomainHint)) ||
      (subdomainHint !== 'bright-dz'
        ? localStorage.getItem(getStorefrontSnapshotKey('primary'))
        : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StorefrontSnapshotCache;
    if (!parsed?.store?.id || !Array.isArray(parsed.pages)) return null;
    if (Date.now() - Number(parsed.savedAt || 0) > SNAPSHOT_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStorefrontSnapshot(
  subdomainHint: string,
  payload: Omit<StorefrontSnapshotCache, 'savedAt'>
): void {
  if (typeof window === 'undefined') return;
  try {
    const buildSlim = (maxDataImgBytes: number) => {
      const slimPages = payload.pages.slice(0, 24).map(p => {
        const primary = getCardPrimaryImage(p);
        return {
          ...p,
          mainImage:
            primary && primary.startsWith('data:') && primary.length > maxDataImgBytes
              ? ''
              : primary,
          galleryImages: [],
          detailImages: [],
          reviews: [],
          faqs: []
        };
      });
      const slimStore: Store = {
        ...payload.store,
        logoUrl:
          payload.store.logoUrl &&
          payload.store.logoUrl.startsWith('data:') &&
          payload.store.logoUrl.length > 120_000
            ? ''
            : payload.store.logoUrl
      };
      return JSON.stringify({
        savedAt: Date.now(),
        store: slimStore,
        pages: slimPages,
        storefrontStyle: payload.storefrontStyle,
        faviconUrl: payload.faviconUrl,
        socialLinks: payload.socialLinks
      });
    };

    // Preserve uploaded data-URL images up to 280KB each when total stays within 1.4MB
    let serialized = buildSlim(280_000);
    if (serialized.length > 1_400_000) {
      serialized = buildSlim(80_000);
    }
    if (serialized.length < 1_500_000) {
      localStorage.setItem(getStorefrontSnapshotKey(subdomainHint), serialized);
      localStorage.setItem(getStorefrontSnapshotKey('primary'), serialized);
    }
  } catch {
    // ignore storage quota errors
  }
}

const safeExternalUrl = (raw?: string): string => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return '';
};

const normalizeWhatsappLink = (raw?: string): string => {
  const digits = (raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) return `https://wa.me/213${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
};

const getLowestOfferPrice = (lp: LandingPage): number => {
  if (!lp.offers || lp.offers.length === 0) return 0;
  return lp.offers.reduce((min, o) => (o.price < min ? o.price : min), lp.offers[0].price);
};

const getDiscountPercent = (lp: LandingPage): number => {
  const defaultOffer = lp.offers?.find(o => o.isDefault) || lp.offers?.[0];
  if (!defaultOffer) return 0;
  const price = Number(defaultOffer.price || 0);
  const compare = Number(defaultOffer.comparePrice || 0);
  if (compare <= price || price <= 0) return 0;
  return Math.round(((compare - price) / compare) * 100);
};

export const PublicStorefront: React.FC<Props> = ({
  subdomain,
  initialStore,
  initialSlug
}) => {
  const { isSupabaseMode } = useAuth();
  const initialSnapRef = useRef<StorefrontSnapshotCache | null>(
    !initialSlug ? readStorefrontSnapshot(subdomain) : null
  );
  const initialSnap = initialSnapRef.current;

  const [store, setStore] = useState<Store | null>(() => initialStore || initialSnap?.store || null);
  const [pages, setPages] = useState<LandingPage[]>(() => initialSnap?.pages || []);
  const [activePageSlug, setActivePageSlug] = useState<string | null>(initialSlug || null);
  const [activeFullPage, setActiveFullPage] = useState<LandingPage | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !(initialSnap?.store && initialSnap.pages.length > 0 && !initialSlug)
  );
  const [isRevalidating, setIsRevalidating] = useState<boolean>(
    () => Boolean(initialSnap?.store && initialSnap.pages.length > 0 && !initialSlug)
  );
  const [isLoadingLandingPage, setIsLoadingLandingPage] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);

  const fullPagesBySlugRef = useRef<Record<string, LandingPage>>({});
  // Start null so snapshot preview STILL revalidates fresh catalog & full images in background
  const catalogLoadedStoreIdRef = useRef<string | null>(null);
  const loadedStoreRef = useRef<Store | null>(initialStore || initialSnap?.store || null);

  // Storefront style preset & social links
  const [storefrontStyle, setStorefrontStyle] = useState<StorefrontStyle>(
    () => initialSnap?.storefrontStyle || 'editorial'
  );
  const [socialLinks, setSocialLinks] = useState<{
    instagram: string;
    tiktok: string;
    facebook: string;
  }>(() => initialSnap?.socialLinks || { instagram: '', tiktok: '', facebook: '' });

  // Bilingual AR / FR Storefront Locale
  const [locale, setLocale] = useState<StorefrontLocale>(() => getSavedStorefrontLocale());
  const tr = STOREFRONT_STRINGS[locale];
  const isLtr = locale === 'fr';
  const handleChangeLocale = (next: StorefrontLocale) => {
    setLocale(next);
    saveStorefrontLocale(next);
  };

  // Catalog discovery state
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('الكل');
  const [sortBy, setSortBy] = useState<CatalogSort>('featured');
  const [heroIdx, setHeroIdx] = useState(0);

  // Persistent multi-product Cart state
  const [cartItems, setCartItems] = useState<StorefrontCartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartToast, setCartToast] = useState<string | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const cartToastTimerRef = useRef<number | null>(null);

  // Quick View state
  const [quickViewPage, setQuickViewPage] = useState<LandingPage | null>(null);
  const [isLoadingQuickView, setIsLoadingQuickView] = useState(false);

  // Track Order modal state
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackQuery, setTrackQuery] = useState('');
  const [trackedResult, setTrackedResult] = useState<any | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [isTrackingLoading, setIsTrackingLoading] = useState(false);

  const [faviconUrl, setFaviconUrl] = useState(() => initialSnap?.faviconUrl || '');
  const [logoImgError, setLogoImgError] = useState(false);
  const [storeSuspended, setStoreSuspended] = useState(false);
  const [suspendedReason, setSuspendedReason] = useState('');

  useEffect(() => {
    setActivePageSlug(initialSlug || null);
  }, [initialSlug]);

  // Load persisted cart per store
  useEffect(() => {
    if (!store?.id) return;
    try {
      const raw = localStorage.getItem(`brightdz_cart_${store.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCartItems(parsed);
          return;
        }
      }
    } catch {
      // ignore localStorage read errors
    }
    setCartItems([]);
  }, [store?.id]);

  // Persist cart per store
  const persistCart = useCallback(
    (next: StorefrontCartItem[]) => {
      if (!store?.id) return;
      try {
        localStorage.setItem(`brightdz_cart_${store.id}`, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    },
    [store?.id]
  );

  const handleAddToCart = useCallback(
    (item: StorefrontCartItem, openDrawerAfter = false) => {
      setCartItems(prev => {
        const existingIdx = prev.findIndex(i => i.key === item.key);
        let next: StorefrontCartItem[];
        if (existingIdx >= 0) {
          next = prev.map((existing, idx) =>
            idx === existingIdx
              ? { ...existing, quantity: Math.min(20, existing.quantity + item.quantity) }
              : existing
          );
        } else {
          next = [...prev, item];
        }
        persistCart(next);
        return next;
      });
      setRecentlyAddedId(item.landingPageId);
      window.setTimeout(() => {
        setRecentlyAddedId(curr => (curr === item.landingPageId ? null : curr));
      }, 1400);

      if (openDrawerAfter) {
        setCartOpen(true);
      } else {
        setCartToast(`تمت إضافة «${item.title}» إلى السلة`);
        if (cartToastTimerRef.current) window.clearTimeout(cartToastTimerRef.current);
        cartToastTimerRef.current = window.setTimeout(() => {
          setCartToast(null);
        }, 3200);
      }
    },
    [persistCart]
  );

  const handleQuickAddProduct = useCallback(
    (lp: LandingPage, e?: React.MouseEvent, openDrawerAfter = false) => {
      if (e) e.stopPropagation();
      const defaultOffer = lp.offers?.find(o => o.isDefault) || lp.offers?.[0];
      const offerId = defaultOffer?.id || 'default';
      const unitPrice = Number(defaultOffer?.price || getLowestOfferPrice(lp));
      handleAddToCart(
        {
          key: `${lp.id}__${offerId}__`,
          landingPageId: lp.id,
          slug: lp.slug,
          offerId,
          offerTitle: defaultOffer?.title || lp.title,
          title: lp.title,
          unitPrice,
          quantity: 1,
          imageUrl: getCardPrimaryImage(lp, fullPagesBySlugRef.current[normalizeSlug(lp.slug)])
        },
        openDrawerAfter
      );
    },
    [handleAddToCart]
  );

  const handleUpdateCartQty = useCallback(
    (key: string, nextQty: number) => {
      setCartItems(prev => {
        const next =
          nextQty <= 0
            ? prev.filter(i => i.key !== key)
            : prev.map(i => (i.key === key ? { ...i, quantity: Math.min(20, nextQty) } : i));
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const handleRemoveCartItem = useCallback(
    (key: string) => {
      setCartItems(prev => {
        const next = prev.filter(i => i.key !== key);
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const handleClearCart = useCallback(() => {
    setCartItems([]);
    persistCart([]);
  }, [persistCart]);

  const openQuickView = useCallback(
    (lp: LandingPage, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      const norm = normalizeSlug(lp.slug);
      const cached = fullPagesBySlugRef.current[norm];
      if (cached) {
        setQuickViewPage(cached);
        setIsLoadingQuickView(false);
        return;
      }
      setQuickViewPage(lp);
      if (!store?.id) return;
      setIsLoadingQuickView(true);
      storage
        .getPublishedLandingPageBySlug(store.id, norm)
        .then(full => {
          if (full) {
            fullPagesBySlugRef.current[norm] = full;
            setQuickViewPage(curr => (curr && curr.id === lp.id ? full : curr));
          }
        })
        .catch(() => {})
        .finally(() => {
          setIsLoadingQuickView(false);
        });
    },
    [store?.id]
  );

  const resolveAbVariant = async (
    storeId: string,
    basePage: LandingPage
  ): Promise<LandingPage> => {
    const abCfg = basePage.integrations?.ab;
    if (!abCfg?.variantSlug) return basePage;
    const variantNorm = normalizeSlug(abCfg.variantSlug);
    if (!variantNorm || variantNorm === normalizeSlug(basePage.slug)) return basePage;

    const abKey = `ab_${basePage.id}`;
    let side: string | null = null;
    try {
      side = localStorage.getItem(abKey);
      if (side !== 'A' && side !== 'B') {
        const share = Math.min(100, Math.max(0, Number(abCfg?.splitToB ?? 50)));
        side = Math.random() * 100 < share ? 'B' : 'A';
        localStorage.setItem(abKey, side);
      }
    } catch {
      side = 'A';
    }
    if (side !== 'B') return basePage;

    const cachedVariant = fullPagesBySlugRef.current[variantNorm];
    if (cachedVariant && cachedVariant.id !== basePage.id) return cachedVariant;

    const fetchedVariant = await storage.getPublishedLandingPageBySlug(storeId, variantNorm);
    if (fetchedVariant && fetchedVariant.id !== basePage.id) {
      fullPagesBySlugRef.current[variantNorm] = fetchedVariant;
      return fetchedVariant;
    }
    return basePage;
  };

  useEffect(() => {
    captureMetaAttributionCookies();
    let mounted = true;
    const normSub = (subdomain || '').trim().toLowerCase();
    const alreadyLoadedSameStore =
      Boolean(loadedStoreRef.current?.id) &&
      (normSub === 'bright-dz' ||
        loadedStoreRef.current?.subdomain?.toLowerCase() === normSub) &&
      catalogLoadedStoreIdRef.current === loadedStoreRef.current?.id &&
      !initialSlug &&
      pages.length > 0 &&
      !isLoading;

    // Avoid redundant full reload & spinner flash when AuthProvider resolves the exact same store
    if (alreadyLoadedSameStore) {
      return () => {
        mounted = false;
      };
    }

    const hasInstantPreview = Boolean(store && pages.length > 0 && !initialSlug);

    async function load() {
      if (!hasInstantPreview) {
        setIsLoading(true);
      }
      setLoadError(null);
      try {
        const resolved = await storage.resolveStoreForRequest({
          hostname: typeof window !== 'undefined' ? window.location.hostname : '',
          subdomainHint: subdomain
        });
        if (resolved.error) {
          if (mounted && !hasInstantPreview) {
            setLoadError(
              'تعذر الاتصال بقاعدة البيانات أو الجداول غير محدثة. تأكد من تنفيذ ملف السكيمة/الترحيل في Supabase SQL Editor.'
            );
          }
          return;
        }
        const s = resolved.store;
        if (!mounted) return;
        if (!s) {
          setStore(null);
          return;
        }
        loadedStoreRef.current = s;
        setStore(s);
        setStoreSuspended(s.status === 'suspended');
        setSuspendedReason(s.suspendedReason || '');
        setLogoImgError(false);

        const localCfg = storage.getLocalStoreApiConfig(s.id);
        let resolvedStyle: StorefrontStyle =
          (localCfg?.storefrontStyle as StorefrontStyle) || storefrontStyle;
        let resolvedFavicon = localCfg?.faviconUrl || faviconUrl;
        let resolvedSocial = {
          instagram: localCfg?.instagramUrl || socialLinks.instagram,
          tiktok: localCfg?.tiktokUrl || socialLinks.tiktok,
          facebook: localCfg?.facebookUrl || socialLinks.facebook
        };
        if (mounted && localCfg) {
          if (localCfg.faviconUrl) setFaviconUrl(localCfg.faviconUrl);
          if (localCfg.storefrontStyle) setStorefrontStyle(localCfg.storefrontStyle);
          setSocialLinks(resolvedSocial);
        }

        const initialPixel = s.defaultPixelId?.trim() || localCfg?.metaPixelId?.trim() || '';
        if (initialPixel && !initialSlug) {
          trackMetaPixelStorefrontVisit(initialPixel);
        }

        // Fetch public store settings in parallel (non-blocking)
        const settingsPromise = fetch(
          `/api/store/public-settings?storeId=${encodeURIComponent(s.id)}`
        )
          .then(r => (r.ok ? r.json() : null))
          .then(data => {
            if (!mounted || !data?.ok) return;
            if (typeof data.storeSuspended === 'boolean') {
              setStoreSuspended(data.storeSuspended || s.status === 'suspended');
              setSuspendedReason(data.suspendedReason || s.suspendedReason || '');
            }
            if (data.faviconUrl) {
              resolvedFavicon = data.faviconUrl;
              setFaviconUrl(data.faviconUrl);
            }
            if (
              data.storefrontStyle === 'editorial' ||
              data.storefrontStyle === 'minimal' ||
              data.storefrontStyle === 'bold' ||
              data.storefrontStyle === 'noir'
            ) {
              resolvedStyle = data.storefrontStyle;
              setStorefrontStyle(data.storefrontStyle);
            }
            if (data.instagramUrl || data.tiktokUrl || data.facebookUrl) {
              resolvedSocial = {
                instagram: data.instagramUrl || resolvedSocial.instagram,
                tiktok: data.tiktokUrl || resolvedSocial.tiktok,
                facebook: data.facebookUrl || resolvedSocial.facebook
              };
              setSocialLinks(resolvedSocial);
            }
            if (!initialPixel && data.metaPixelId && !initialSlug) {
              trackMetaPixelStorefrontVisit(data.metaPixelId);
            }
          })
          .catch(() => {});

        const targetNorm = normalizeSlug(initialSlug);
        if (targetNorm) {
          const directPage = await storage.getPublishedLandingPageBySlug(s.id, targetNorm);
          if (!mounted) return;
          if (directPage) {
            fullPagesBySlugRef.current[normalizeSlug(directPage.slug)] = directPage;
            const resolvedPage = await resolveAbVariant(s.id, directPage);
            if (mounted) {
              setActiveFullPage(resolvedPage);
            }
            return;
          }
        }

        const catalogPages = await storage.getPublishedCatalogPages(s.id);
        if (mounted) {
          catalogLoadedStoreIdRef.current = s.id;
          setPages(catalogPages);
          setHeroIdx(0);
          void settingsPromise.finally(() => {
            writeStorefrontSnapshot(s.subdomain || subdomain, {
              store: s,
              pages: catalogPages,
              storefrontStyle: resolvedStyle,
              faviconUrl: resolvedFavicon,
              socialLinks: resolvedSocial
            });
          });
        }
      } catch (err) {
        console.error('Failed to load storefront:', err);
        if (mounted && !hasInstantPreview) {
          setLoadError('تعذر تحميل واجهة المتجر. تحقق من الاتصال ومن تنفيذ الترحيل في Supabase وأعد المحاولة.');
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
          setIsRevalidating(false);
        }
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [subdomain, isSupabaseMode]);

  // Synchronize activePageSlug transitions
  useEffect(() => {
    if (!store) return;
    let mounted = true;
    const targetNorm = normalizeSlug(activePageSlug);

    if (!targetNorm) {
      setActiveFullPage(null);
      setIsLoadingLandingPage(false);
      if (catalogLoadedStoreIdRef.current !== store.id) {
        storage
          .getPublishedCatalogPages(store.id)
          .then(catalogPages => {
            if (!mounted) return;
            catalogLoadedStoreIdRef.current = store.id;
            setPages(catalogPages);
          })
          .catch(() => {});
      }
      return () => {
        mounted = false;
      };
    }

    if (activeFullPage && normalizeSlug(activeFullPage.slug) === targetNorm) {
      return () => {
        mounted = false;
      };
    }

    const cached = fullPagesBySlugRef.current[targetNorm];
    if (cached) {
      resolveAbVariant(store.id, cached).then(resolvedPage => {
        if (mounted) {
          setActiveFullPage(resolvedPage);
          setIsLoadingLandingPage(false);
        }
      });
      return () => {
        mounted = false;
      };
    }

    setIsLoadingLandingPage(true);
    storage
      .getPublishedLandingPageBySlug(store.id, targetNorm)
      .then(async fetched => {
        if (!mounted) return;
        if (fetched) {
          fullPagesBySlugRef.current[normalizeSlug(fetched.slug)] = fetched;
          const resolvedPage = await resolveAbVariant(store.id, fetched);
          if (mounted) {
            setActiveFullPage(resolvedPage);
          }
        } else {
          setActiveFullPage(null);
          if (catalogLoadedStoreIdRef.current !== store.id) {
            const catalogPages = await storage.getPublishedCatalogPages(store.id);
            if (mounted) {
              catalogLoadedStoreIdRef.current = store.id;
              setPages(catalogPages);
            }
          }
        }
      })
      .catch(() => {
        if (mounted) setActiveFullPage(null);
      })
      .finally(() => {
        if (mounted) setIsLoadingLandingPage(false);
      });

    return () => {
      mounted = false;
    };
  }, [store, activePageSlug]);

  // Preload catalog LCP image in <head> when catalog is active
  const firstCatalogImage =
    !activeFullPage && !activePageSlug ? getCardPrimaryImage(pages[0]) : '';
  useEffect(() => {
    if (!firstCatalogImage || typeof document === 'undefined') return;
    if (firstCatalogImage.startsWith('data:')) return;
    const preferredHref = resolveLocalWebpVariant(firstCatalogImage) || firstCatalogImage;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = preferredHref;
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [firstCatalogImage]);

  useEffect(() => {
    if (!store) return;
    const targetSlug = normalizeSlug(activePageSlug);
    const activeLp =
      activeFullPage ||
      (targetSlug ? pages.find(p => normalizeSlug(p.slug) === targetSlug) : null);
    applyBrowserBranding({
      title: activeLp ? `${activeLp.title} | ${store.name}` : store.name,
      iconUrl: faviconUrl || store.logoUrl
    });
  }, [store, faviconUrl, activePageSlug, activeFullPage, pages]);

  const prefetchLandingChunk = (slug?: string) => {
    void import('./LandingPageView');
    if (slug && store?.id) {
      const norm = normalizeSlug(slug);
      if (norm && !fullPagesBySlugRef.current[norm]) {
        storage
          .getPublishedLandingPageBySlug(store.id, norm)
          .then(full => {
            if (full) {
              fullPagesBySlugRef.current[norm] = full;
            }
          })
          .catch(() => {});
      }
    }
  };

  const openLandingPage = (slug: string) => {
    setQuickViewPage(null);
    setActivePageSlug(slug);
    try {
      const url = new URL(window.location.href);
      url.pathname = buildLandingPagePath(slug);
      url.searchParams.delete('p');
      window.history.pushState({}, '', url.toString());
    } catch {
      // ignore history errors inside sandboxed iframes
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeLandingPage = () => {
    setActivePageSlug(null);
    setActiveFullPage(null);
    try {
      const url = new URL(window.location.href);
      url.pathname = '/';
      url.searchParams.delete('p');
      window.history.pushState({}, '', url.toString());
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleTrackSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackedResult(null);
    const clean = trackQuery.trim().toUpperCase();
    if (!clean) {
      setTrackError('يرجى إدخال رقم الطلب');
      return;
    }
    setIsTrackingLoading(true);
    const sheetWebhook = store?.googleSheetWebhook;
    const [data, sheetData] = await Promise.all([
      storage.trackOrder(clean),
      sheetWebhook ? fetchOrderFromGoogleSheet(sheetWebhook, clean) : Promise.resolve(null)
    ]);
    setIsTrackingLoading(false);
    if (!data && !sheetData) {
      setTrackError('لم يتم العثور على طلب بهذا الرقم');
    } else {
      const hasDbEditAfterCreate =
        Boolean(data?.updatedAt && data?.createdAt) &&
        new Date(data.updatedAt).getTime() - new Date(data.createdAt).getTime() > 2500;
      const preferDb = hasDbEditAfterCreate && Boolean(data);
      setTrackedResult({
        orderNumber: data?.orderNumber || sheetData?.orderNumber || clean,
        customerFirstName: data?.customerFirstName || sheetData?.customerFirstName,
        wilayaName: preferDb
          ? data?.wilayaName || sheetData?.wilayaName || ''
          : sheetData?.wilayaName || data?.wilayaName || '',
        commune: preferDb ? data?.commune ?? sheetData?.commune : sheetData?.commune ?? data?.commune,
        deliveryType: preferDb
          ? data?.deliveryType || sheetData?.deliveryType || 'home'
          : sheetData?.deliveryType || data?.deliveryType || 'home',
        bundleLabel: preferDb
          ? data?.bundleLabel || sheetData?.bundleLabel || ''
          : sheetData?.bundleLabel || data?.bundleLabel || '',
        total: preferDb
          ? Number(data?.total || sheetData?.total || 0)
          : Number(sheetData?.total || data?.total || 0),
        status: sheetData?.status || data?.status || 'new',
        trackingCode: sheetData?.trackingCode || data?.trackingCode
      });
    }
  };

  const headFontId = store?.storefrontHeadingFont;
  const bodyFontId = store?.storefrontBodyFont;
  const hasStore = Boolean(store);
  useEffect(() => {
    if (!hasStore) return;
    loadFonts([
      findFont(HEADING_FONTS, headFontId, DEFAULT_HEADING_FONT),
      findFont(BODY_FONTS, bodyFontId, DEFAULT_BODY_FONT)
    ]);
  }, [hasStore, headFontId, bodyFontId]);

  const categories = useMemo(
    () => ['الكل', ...Array.from(new Set(pages.map(p => p.category).filter(Boolean)))],
    [pages]
  );

  const featuredPages = useMemo(() => pages.slice(0, 3), [pages]);
  const safeHeroIdx = heroIdx < featuredPages.length ? heroIdx : 0;
  const heroPage = featuredPages[safeHeroIdx] || null;

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = pages.filter(p => {
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.highlightTitle || '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      const matchesCat = selectedCat === 'الكل' || p.category === selectedCat;
      return matchesSearch && matchesCat;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => getLowestOfferPrice(a) - getLowestOfferPrice(b));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => getLowestOfferPrice(b) - getLowestOfferPrice(a));
    }
    if (sortBy === 'discount') {
      return [...list].sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a));
    }
    if (sortBy === 'newest') {
      return [...list].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    }
    return list;
  }, [pages, search, selectedCat, sortBy]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  if (isLoading || isLoadingLandingPage) {
    return (
      <div
        dir={isLtr ? 'ltr' : 'rtl'}
        className="min-h-screen w-full bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] sf-dark sf-storefront flex flex-col"
      >
        {/* Lightweight Skeleton Header */}
        <div className="h-8 bg-[var(--sf-panel-2)] border-b border-[color:var(--sf-line)]" />
        <div className="h-16 border-b border-[color:var(--sf-line)] px-4 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--sf-panel-2)] animate-pulse" />
            <div className="w-28 h-5 rounded bg-[var(--sf-panel-2)] animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-16 h-8 rounded bg-[var(--sf-panel-2)] animate-pulse" />
            <div className="w-20 h-8 rounded bg-[var(--sf-panel-2)] animate-pulse" />
          </div>
        </div>
        {/* Lightweight Skeleton Hero + Catalog Grid */}
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="w-32 h-3 rounded bg-[var(--sf-panel-2)] animate-pulse" />
              <div className="w-3/4 h-10 rounded bg-[var(--sf-panel-2)] animate-pulse" />
              <div className="w-full h-4 rounded bg-[var(--sf-panel-2)] animate-pulse" />
              <div className="w-40 h-11 rounded bg-[var(--sf-panel-2)] animate-pulse pt-2" />
            </div>
            <div className="lg:col-span-6 aspect-[4/3] rounded-xl bg-[var(--sf-panel)] border border-[color:var(--sf-line)] animate-pulse" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[0, 1, 2].map(idx => (
              <div key={idx} className="space-y-3">
                <div className="aspect-[4/5] rounded-xl bg-[var(--sf-panel)] border border-[color:var(--sf-line)] animate-pulse" />
                <div className="w-2/3 h-4 rounded bg-[var(--sf-panel-2)] animate-pulse" />
                <div className="w-1/3 h-4 rounded bg-[var(--sf-panel-2)] animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--sf-ink)] p-6 text-center sf-dark sf-storefront">
        <div className="max-w-md w-full bg-[var(--sf-panel)] rounded-md p-8 border border-[color:var(--sf-line)] space-y-4 text-[color:var(--sf-ivory)]">
          <AlertCircle className="w-12 h-12 text-[color:var(--sf-gold)] mx-auto" />
          <h1 className="text-xl font-bold text-[color:var(--sf-ivory)]">
            {loadError ? 'تعذر تحميل المتجر' : 'المتجر قيد التجهيز حالياً'}
          </h1>
          <p className="text-xs text-[color:var(--sf-mute)] leading-relaxed">
            {loadError || 'نعمل حالياً على تجهيز المنتجات والعروض، يرجى العودة لاحقاً.'}
          </p>
        </div>
      </div>
    );
  }

  if (storeSuspended || store.status === 'suspended') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-center" dir="rtl">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-xl p-8 border border-slate-200 dark:border-slate-800 space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            هذا المتجر غير متاح مؤقتاً
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {suspendedReason || 'تم إيقاف هذا المتجر مؤقتاً من طرف إدارة المنصة. يرجى المحاولة لاحقاً.'}
          </p>
        </div>
      </div>
    );
  }

  const sfHeadFont = findFont(HEADING_FONTS, store.storefrontHeadingFont, DEFAULT_HEADING_FONT);
  const sfBodyFont = findFont(BODY_FONTS, store.storefrontBodyFont, DEFAULT_BODY_FONT);
  const sfIsDark = storefrontStyle === 'noir' ? true : store.storefrontTheme !== 'light';
  const sfThemeClass = sfIsDark ? 'sf-dark' : 'sf-light';
  const rawAccent = /^#[0-9a-fA-F]{6}$/.test(store.brandColor || '') ? store.brandColor : '';
  const customAccent = rawAccent && rawAccent.toLowerCase() !== '#754b2d' ? rawAccent : '';
  const sfAccent = customAccent || (sfIsDark ? '#c8a15b' : '#754b2d');
  const sfLuma =
    (0.299 * parseInt(sfAccent.slice(1, 3), 16) +
      0.587 * parseInt(sfAccent.slice(3, 5), 16) +
      0.114 * parseInt(sfAccent.slice(5, 7), 16)) /
    255;
  const sfVars = {
    '--sf-gold': sfAccent,
    '--sf-on-accent': sfLuma > 0.6 ? '#0d0f0e' : '#ffffff',
    '--sf-font-head': sfHeadFont.family,
    '--sf-font-body': sfBodyFont.family
  } as React.CSSProperties;

  const statusStageIndex = (st: OrderStatus) => {
    if (st === 'new') return 0;
    if (st === 'confirmed') return 1;
    if (st === 'shipping') return 2;
    if (st === 'delivered') return 3;
    return -1;
  };

  if (activeFullPage) {
    return (
      <div key={`lp-${activeFullPage.id}`}>
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] sf-dark sf-storefront">
              <div className="text-center space-y-3">
                <div className="w-8 h-8 border-2 border-[color:var(--sf-gold)] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-sm font-semibold">جارٍ تحميل الصفحة...</p>
              </div>
            </div>
          }
        >
          <LandingPageView
            store={store}
            page={activeFullPage}
            onBackToCatalog={closeLandingPage}
          />
        </Suspense>
      </div>
    );
  }

  const showHero = !search.trim() && selectedCat === 'الكل' && Boolean(heroPage);
  const heroDefaultOffer = heroPage
    ? heroPage.offers?.find(o => o.isDefault) || heroPage.offers?.[0]
    : null;
  const heroLowestPrice = heroPage ? getLowestOfferPrice(heroPage) : 0;
  const heroDiscount = heroPage ? getDiscountPercent(heroPage) : 0;

  const whatsappHref = normalizeWhatsappLink(store.defaultWhatsapp || store.phone);
  const igHref = safeExternalUrl(socialLinks.instagram);
  const ttHref = safeExternalUrl(socialLinks.tiktok);
  const fbHref = safeExternalUrl(socialLinks.facebook);

  return (
    <div
      key="catalog-view"
      dir={isLtr ? 'ltr' : 'rtl'}
      className={`min-h-screen w-full max-w-full overflow-x-clip bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] flex flex-col sf-storefront ${sfThemeClass} sf-style-${storefrontStyle}`}
      style={sfVars}
    >
      {/* Slim Top Announcement Bar */}
      <div
        className="text-[color:var(--sf-on-accent)] text-[11px] sm:text-xs py-2 px-4 text-center font-semibold tracking-wide"
        style={{ backgroundColor: 'var(--sf-gold)' }}
      >
        {store.announcementText || tr.announcementDefault}
      </div>

      {/* Clean 3-Zone Sticky Storefront Header */}
      <header className="sticky top-0 z-30 bg-[var(--sf-ink)]/95 border-b border-[color:var(--sf-line)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Mark + Wordmark */}
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCat('الكل');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex items-center gap-3 min-w-0 cursor-pointer ${isLtr ? 'text-left' : 'text-right'} shrink-0`}
          >
            <div
              className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center text-[color:var(--sf-on-accent)] font-black text-sm shrink-0 border border-[color:var(--sf-line)]"
              style={{ backgroundColor: 'var(--sf-gold)' }}
            >
              {store.logoUrl && !logoImgError ? (
                <SmartImage
                  src={store.logoUrl}
                  alt={store.name}
                  eager
                  priority="auto"
                  width={36}
                  height={36}
                  onFinalError={() => setLogoImgError(true)}
                  fallback={<span>{store.name.slice(0, 1)}</span>}
                  className="w-full h-full object-cover"
                />
              ) : (
                store.name.slice(0, 1)
              )}
            </div>
            <span className="font-bold text-lg sm:text-xl leading-none tracking-tight whitespace-nowrap truncate max-w-[160px] sm:max-w-[240px]">
              {store.name}
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Navigation */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-8 text-xs font-semibold text-[color:var(--sf-mute)]"
          >
            {featuredPages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCat('الكل');
                  window.setTimeout(() => scrollToSection('hero-spotlight'), 20);
                }}
                className="hover:text-[color:var(--sf-ivory)] transition-colors whitespace-nowrap cursor-pointer"
              >
                {tr.sortFeatured}
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollToSection('catalog-collection')}
              className="hover:text-[color:var(--sf-ivory)] transition-colors whitespace-nowrap cursor-pointer"
            >
              {tr.featuredCollection}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('store-guarantees')}
              className="hover:text-[color:var(--sf-ivory)] transition-colors whitespace-nowrap cursor-pointer"
            >
              {isLtr ? 'Garanties' : 'ضماناتنا'}
            </button>
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="hover:text-[color:var(--sf-ivory)] transition-colors whitespace-nowrap cursor-pointer"
            >
              {tr.trackOrder}
            </button>
          </nav>

          {/* Zone 3: Language Switcher + Primary Action (Cart Bag) + Mobile Track Button */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center p-0.5 border border-[color:var(--sf-line)] bg-[var(--sf-panel)] text-[11px] font-bold shrink-0"
              style={{ borderRadius: 'var(--sf-radius-btn)' }}
            >
              <button
                type="button"
                onClick={() => handleChangeLocale('ar')}
                className="px-2 py-1 transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  borderRadius: 'calc(var(--sf-radius-btn) - 2px)',
                  backgroundColor: locale === 'ar' ? 'var(--sf-gold)' : 'transparent',
                  color: locale === 'ar' ? 'var(--sf-on-accent)' : 'var(--sf-mute)'
                }}
              >
                AR
              </button>
              <button
                type="button"
                onClick={() => handleChangeLocale('fr')}
                className="px-2 py-1 transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  borderRadius: 'calc(var(--sf-radius-btn) - 2px)',
                  backgroundColor: locale === 'fr' ? 'var(--sf-gold)' : 'transparent',
                  color: locale === 'fr' ? 'var(--sf-on-accent)' : 'var(--sf-mute)'
                }}
              >
                FR
              </button>
            </div>

            <PWAInstallButton
              context="storefront"
              variant="storefront_header"
              appName={store.name}
              locale={locale}
            />

            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              aria-label={tr.trackOrder}
              className="md:hidden px-3 py-2 text-xs font-semibold text-[color:var(--sf-mute)] hover:text-[color:var(--sf-ivory)] border border-[color:var(--sf-line)] transition-colors whitespace-nowrap cursor-pointer"
              style={{ borderRadius: 'var(--sf-radius-btn)' }}
            >
              {tr.trackOrder}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={tr.cartTitle}
              className="relative px-4 py-2 text-xs font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all hover:opacity-95 active:scale-[0.97]"
              style={{
                backgroundColor: cartCount > 0 ? 'var(--sf-gold)' : 'var(--sf-panel)',
                color: cartCount > 0 ? 'var(--sf-on-accent)' : 'var(--sf-ivory)',
                border: cartCount > 0 ? '1px solid transparent' : '1px solid var(--sf-line)',
                borderRadius: 'var(--sf-radius-btn)'
              }}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>{tr.cartTitle}</span>
              <span
                className="tabular-nums text-[11px] font-black px-1.5 py-0.5 rounded-full min-w-[20px] text-center"
                style={{
                  backgroundColor:
                    cartCount > 0 ? 'rgba(0,0,0,0.16)' : 'var(--sf-panel-2)',
                  color: cartCount > 0 ? 'var(--sf-on-accent)' : 'var(--sf-mute)'
                }}
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Editorial Campaign Hero Spotlight */}
      {showHero && heroPage && (
        <section
          id="hero-spotlight"
          className="border-b border-[color:var(--sf-line)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
              {/* Editorial Narrative & CTA Column */}
              <div className="lg:col-span-6 space-y-6 order-2 lg:order-1">
                <div className="flex items-center gap-2.5 text-xs font-semibold text-[color:var(--sf-mute)] tracking-wide">
                  <span
                    className="inline-block w-6 h-[2px]"
                    style={{ backgroundColor: 'var(--sf-gold)' }}
                  />
                  <span>{heroPage.category}</span>
                  <span>·</span>
                  <span>{heroPage.badgeText || 'إصدار مختار'}</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.16] tracking-tight text-balance text-[color:var(--sf-ivory)]">
                  {heroPage.title}
                  {heroPage.highlightTitle && (
                    <>
                      {' '}
                      <span style={{ color: 'var(--sf-gold)' }}>{heroPage.highlightTitle}</span>
                    </>
                  )}
                </h1>

                <p className="text-sm sm:text-base text-[color:var(--sf-mute)] leading-relaxed max-w-xl line-clamp-3">
                  {heroPage.description || store.description || 'منتجات منتقاة بعناية بجودة مضمونة وتوصيل سريع لـ 58 ولاية.'}
                </p>

                {/* Price & Savings Line */}
                <div className="flex items-baseline flex-wrap gap-x-4 gap-y-1 pt-1 tabular-nums">
                  <span
                    className="text-2xl sm:text-3xl font-extrabold"
                    style={{ color: 'var(--sf-gold)' }}
                  >
                    {formatDZD(heroLowestPrice)}
                  </span>
                  {heroDefaultOffer?.comparePrice && heroDefaultOffer.comparePrice > heroLowestPrice && (
                    <span className="text-sm text-[color:var(--sf-mute)] line-through">
                      {formatDZD(heroDefaultOffer.comparePrice)}
                    </span>
                  )}
                  {heroDiscount > 0 && (
                    <span className="text-xs font-bold text-[color:var(--sf-ivory)]">
                      وفر {heroDiscount}%
                    </span>
                  )}
                </div>

                {/* Primary & Secondary Actions */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => openLandingPage(heroPage.slug)}
                    onMouseEnter={() => prefetchLandingChunk(heroPage.slug)}
                    className="px-7 py-3.5 text-sm font-bold flex items-center gap-2.5 cursor-pointer transition-all hover:opacity-95 active:scale-[0.98]"
                    style={{
                      backgroundColor: 'var(--sf-gold)',
                      color: 'var(--sf-on-accent)',
                      borderRadius: 'var(--sf-radius-btn)'
                    }}
                  >
                    <span>{tr.orderNow}</span>
                    <ArrowLeft className={`w-4 h-4 ${isLtr ? 'rotate-180' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={e => handleQuickAddProduct(heroPage, e, false)}
                    className="px-6 py-3.5 text-sm font-semibold border border-[color:var(--sf-line-strong)] text-[color:var(--sf-ivory)] hover:border-[color:var(--sf-gold)] flex items-center gap-2 cursor-pointer transition-colors"
                    style={{ borderRadius: 'var(--sf-radius-btn)' }}
                  >
                    {recentlyAddedId === heroPage.id ? (
                      <>
                        <Check className="w-4 h-4" style={{ color: 'var(--sf-gold)' }} />
                        <span>{isLtr ? 'Ajouté' : 'أُضيف للسلة'}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        <span>{tr.addToCart}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Subtle Featured Drop Switcher */}
                {featuredPages.length > 1 && (
                  <div className="pt-5 border-t border-[color:var(--sf-line)] flex items-center gap-6 overflow-x-auto">
                    {featuredPages.map((fp, i) => {
                      const active = i === safeHeroIdx;
                      return (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => setHeroIdx(i)}
                          className={`group flex items-center gap-2 pb-2 border-b-2 transition-colors whitespace-nowrap cursor-pointer text-right ${
                            active
                              ? 'border-[color:var(--sf-gold)] text-[color:var(--sf-ivory)]'
                              : 'border-transparent text-[color:var(--sf-mute)] hover:text-[color:var(--sf-ivory)]'
                          }`}
                        >
                          <span className="font-mono text-[11px] font-bold opacity-70">
                            0{i + 1}
                          </span>
                          <span className="text-xs font-semibold truncate max-w-[140px]">
                            {fp.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Hero Product Frame (LCP Priority) */}
              <div className="lg:col-span-6 order-1 lg:order-2">
                <div
                  onClick={() => openLandingPage(heroPage.slug)}
                  onMouseEnter={() => prefetchLandingChunk(heroPage.slug)}
                  className="group relative aspect-[4/3] sm:aspect-[5/4] overflow-hidden bg-[var(--sf-panel)] border border-[color:var(--sf-line)] cursor-pointer"
                  style={{ borderRadius: 'var(--sf-radius-card)' }}
                >
                  {(() => {
                    const heroImg = getCardPrimaryImage(
                      heroPage,
                      fullPagesBySlugRef.current[normalizeSlug(heroPage.slug)]
                    );
                    if (heroImg) {
                      return (
                        <SmartImage
                          src={heroImg}
                          alt={heroPage.title}
                          eager
                          priority="high"
                          sizes="(max-width: 1024px) 100vw, 50vw"
                          fallback={
                            <div className="w-full h-full flex items-center justify-center text-[color:var(--sf-line)]">
                              <ImageOff className="w-12 h-12" />
                            </div>
                          }
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                        />
                      );
                    }
                    if (isRevalidating) {
                      return <div className="w-full h-full bg-[var(--sf-panel-2)] animate-pulse" />;
                    }
                    return (
                      <div className="w-full h-full flex items-center justify-center text-[color:var(--sf-line)]">
                        <ImageOff className="w-12 h-12" />
                      </div>
                    );
                  })()}

                  {/* Single quiet Quick View trigger */}
                  <button
                    type="button"
                    onClick={e => openQuickView(heroPage, e)}
                    aria-label={tr.quickView}
                    className="absolute bottom-4 left-4 px-3.5 py-2 bg-[var(--sf-ink)]/92 border border-[color:var(--sf-line-strong)] text-[color:var(--sf-ivory)] hover:border-[color:var(--sf-gold)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    style={{ borderRadius: 'var(--sf-radius-btn)' }}
                  >
                    <Eye className="w-3.5 h-3.5" style={{ color: 'var(--sf-gold)' }} />
                    <span>{tr.quickView}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog Discovery & Product Grid */}
      <main
        id="catalog-collection"
        className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14 flex-1 space-y-8"
      >
        {/* Collection Header & Discovery Controls */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[color:var(--sf-ivory)]">
                {selectedCat === 'الكل' ? tr.featuredCollection : selectedCat}
              </h2>
              {store.description && !showHero && (
                <p className="text-xs text-[color:var(--sf-mute)] mt-1 max-w-xl">
                  {store.description}
                </p>
              )}
            </div>
            <span className="text-xs font-medium text-[color:var(--sf-mute)] tabular-nums">
              {tr.productsCount(filteredPages.length)}
            </span>
          </div>

          {/* Segmented Category Tabs + Sort + Search */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[color:var(--sf-line)] pb-4">
            {/* Clean Underline Category Tabs */}
            <div className="flex items-center gap-6 overflow-x-auto pb-1 -mb-1">
              {categories.map(cat => {
                const isSelected = selectedCat === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCat(cat)}
                    className={`pb-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[color:var(--sf-gold)] text-[color:var(--sf-ivory)]'
                        : 'border-transparent text-[color:var(--sf-mute)] hover:text-[color:var(--sf-ivory)]'
                    }`}
                  >
                    {cat === 'الكل' ? tr.allCategories : cat}
                  </button>
                );
              })}
            </div>

            {/* Sort Selector + Search Input */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <div className="relative flex items-center">
                <SlidersHorizontal
                  className={`w-3.5 h-3.5 text-[color:var(--sf-mute)] absolute ${
                    isLtr ? 'left-3' : 'right-3'
                  } pointer-events-none`}
                />
                <select
                  aria-label="Sort"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as CatalogSort)}
                  className={`w-full sm:w-auto ${
                    isLtr ? 'pl-9 pr-4' : 'pr-9 pl-4'
                  } py-2.5 border border-[color:var(--sf-line)] bg-[var(--sf-panel)] text-[color:var(--sf-ivory)] text-xs font-semibold focus:outline-none focus:border-[color:var(--sf-gold)] cursor-pointer`}
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                >
                  <option value="featured">{tr.sortFeatured}</option>
                  <option value="newest">{tr.sortNewest}</option>
                  <option value="price_asc">{tr.sortPriceAsc}</option>
                  <option value="price_desc">{tr.sortPriceDesc}</option>
                  <option value="discount">{tr.sortDiscount}</option>
                </select>
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  className={`w-4 h-4 text-[color:var(--sf-mute)] absolute ${
                    isLtr ? 'left-3.5' : 'right-3.5'
                  } top-1/2 -translate-y-1/2 pointer-events-none`}
                />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder={tr.searchProductsPlaceholder}
                  className={`w-full ${
                    isLtr ? 'pl-10 pr-9' : 'pr-10 pl-9'
                  } py-2.5 border border-[color:var(--sf-line)] bg-[var(--sf-panel)] text-[color:var(--sf-ivory)] placeholder:text-[color:var(--sf-mute)] text-xs focus:outline-none focus:border-[color:var(--sf-gold)] transition-colors`}
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className={`absolute ${
                      isLtr ? 'right-3' : 'left-3'
                    } top-1/2 -translate-y-1/2 text-[color:var(--sf-mute)] hover:text-[color:var(--sf-ivory)] cursor-pointer`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {filteredPages.length === 0 ? (
          <div
            className="p-14 border border-[color:var(--sf-line)] bg-[var(--sf-panel)]/40 text-center space-y-3 sf-fade-in"
            style={{ borderRadius: 'var(--sf-radius-card)' }}
          >
            <ShoppingBag className="w-10 h-10 text-[color:var(--sf-mute)] mx-auto opacity-50" />
            <h3 className="text-base font-bold text-[color:var(--sf-ivory)]">
              لا توجد منتجات مطابقة لبحثك
            </h3>
            <p className="text-xs text-[color:var(--sf-mute)]">
              جرّب تغيير كلمة البحث أو استعراض جميع التصنيفات المتاحة.
            </p>
            {(search || selectedCat !== 'الكل') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCat('الكل');
                }}
                className="mt-2 px-5 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--sf-gold)',
                  color: 'var(--sf-on-accent)',
                  borderRadius: 'var(--sf-radius-btn)'
                }}
              >
                عرض جميع المنتجات
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
            {filteredPages.map((lp, idx) => {
              const lowestOffer = getLowestOfferPrice(lp);
              const defaultOffer = lp.offers?.find(o => o.isDefault) || lp.offers?.[0];
              const discountPct = getDiscountPercent(lp);
              const cornerTag = discountPct > 0 ? `-${discountPct}%` : lp.badgeText || '';
              const cachedFull = fullPagesBySlugRef.current[normalizeSlug(lp.slug)];
              const primaryImage = getCardPrimaryImage(lp, cachedFull);
              const secondaryImage =
                (cachedFull?.galleryImages || lp.galleryImages || []).find(
                  img => img && img !== primaryImage
                ) || '';
              const isPrimaryLcp = !showHero && idx === 0;
              const isAboveFold = !showHero && idx <= 2;
              const isJustAdded = recentlyAddedId === lp.id;

              return (
                <article
                  key={lp.id}
                  onClick={() => openLandingPage(lp.slug)}
                  onMouseEnter={() => {
                    setHoveredCardId(lp.id);
                    prefetchLandingChunk(lp.slug);
                  }}
                  onMouseLeave={() => setHoveredCardId(curr => (curr === lp.id ? null : curr))}
                  onFocus={() => prefetchLandingChunk(lp.slug)}
                  className={`group cursor-pointer flex flex-col ${idx >= 3 ? 'sf-card-cv' : ''}`}
                >
                  {/* 4:5 Architectural Product Image Frame */}
                  <div
                    className="relative aspect-[4/5] bg-[var(--sf-panel)] overflow-hidden border border-[color:var(--sf-line)] group-hover:border-[color:var(--sf-line-strong)] transition-colors duration-300"
                    style={{ borderRadius: 'var(--sf-radius-card)' }}
                  >
                    {/* Max 1 quiet corner badge */}
                    {cornerTag && (
                      <span
                        className="absolute top-3 right-3 z-10 text-[color:var(--sf-on-accent)] text-[11px] font-bold px-2.5 py-1 tabular-nums tracking-wide"
                        style={{
                          backgroundColor: 'var(--sf-gold)',
                          borderRadius: 'var(--sf-radius-card)'
                        }}
                      >
                        {cornerTag}
                      </span>
                    )}

                    {primaryImage ? (
                      <>
                        <SmartImage
                          src={primaryImage}
                          alt={lp.title}
                          eager={isAboveFold}
                          priority={isPrimaryLcp ? 'high' : isAboveFold ? 'auto' : 'low'}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          fallback={
                            <div className="w-full h-full flex items-center justify-center text-[color:var(--sf-line)]">
                              <ImageOff className="w-10 h-10" />
                            </div>
                          }
                          className={`w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] ${
                            secondaryImage && hoveredCardId === lp.id
                              ? 'md:group-hover:opacity-0 transition-opacity'
                              : ''
                          }`}
                        />
                        {secondaryImage && hoveredCardId === lp.id && (
                          <img
                            src={secondaryImage}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            aria-hidden="true"
                            className="hidden md:block absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 group-hover:scale-[1.04] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
                          />
                        )}
                      </>
                    ) : isRevalidating ? (
                      <div className="w-full h-full bg-[var(--sf-panel-2)] animate-pulse" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[color:var(--sf-line)]">
                        <ImageOff className="w-10 h-10" />
                      </div>
                    )}

                    {/* Interactive Quick-Action Strip */}
                    <div className="absolute inset-x-3 bottom-3 z-10 flex items-center gap-1.5 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 sm:focus-within:opacity-100 sm:focus-within:translate-y-0 transition-all duration-200">
                      <button
                        type="button"
                        onClick={e => openQuickView(lp, e)}
                        className="flex-1 py-2.5 px-3 bg-[var(--sf-ink)]/95 border border-[color:var(--sf-line-strong)] hover:border-[color:var(--sf-gold)] text-[color:var(--sf-ivory)] text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        style={{ borderRadius: 'var(--sf-radius-btn)' }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{tr.quickView}</span>
                      </button>

                      <button
                        type="button"
                        onClick={e => handleQuickAddProduct(lp, e, false)}
                        className="flex-1 py-2.5 px-3 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.97]"
                        style={{
                          backgroundColor: 'var(--sf-gold)',
                          color: 'var(--sf-on-accent)',
                          borderRadius: 'var(--sf-radius-btn)'
                        }}
                      >
                        {isJustAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{isLtr ? 'Ajouté' : 'أُضيف للسلة'}</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>+ {tr.cartTitle}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Clean Unboxed Typography & Price Row */}
                  <div className="pt-4 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-[color:var(--sf-mute)] font-medium">
                        {lp.category} · {lp.offers.length} {lp.offers.length === 1 ? 'باقة' : 'باقات'}
                      </div>
                      <h3 className="font-bold text-base sm:text-lg leading-snug text-[color:var(--sf-ivory)] group-hover:text-[color:var(--sf-gold)] transition-colors">
                        {lp.title}
                        {lp.highlightTitle && (
                          <>
                            {' '}
                            <span style={{ color: 'var(--sf-gold)' }}>{lp.highlightTitle}</span>
                          </>
                        )}
                      </h3>
                      {lp.description && (
                        <p className="text-xs text-[color:var(--sf-mute)] line-clamp-2 leading-relaxed">
                          {lp.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[color:var(--sf-line)] flex items-baseline justify-between gap-3">
                      <div className="tabular-nums flex items-baseline gap-2 flex-wrap">
                        <span
                          className="text-base sm:text-lg font-extrabold"
                          style={{ color: 'var(--sf-gold)' }}
                        >
                          {formatDZD(lowestOffer)}
                        </span>
                        {defaultOffer?.comparePrice && defaultOffer.comparePrice > lowestOffer && (
                          <span className="text-xs text-[color:var(--sf-mute)] line-through">
                            {formatDZD(defaultOffer.comparePrice)}
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-semibold text-[color:var(--sf-mute)] group-hover:text-[color:var(--sf-ivory)] flex items-center gap-1 shrink-0 transition-colors">
                        <span>التفاصيل</span>
                        <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-x-1" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Brand Guarantees Architectural Strip */}
      <section
        id="store-guarantees"
        className="border-t border-[color:var(--sf-line)] bg-[var(--sf-panel)]/35"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
            {tr.guarantees.map((g, idx) => {
              const IconComp = [Truck, ShieldCheck, RefreshCw][idx] || ShieldCheck;
              return (
                <div key={g.title} className="space-y-2.5">
                  <IconComp className="w-5 h-5" style={{ color: 'var(--sf-gold)' }} />
                  <h3 className="text-base font-bold text-[color:var(--sf-ivory)]">{g.title}</h3>
                  <p className="text-xs text-[color:var(--sf-mute)] leading-relaxed">{g.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Complete Modern Store Footer */}
      <footer className="border-t border-[color:var(--sf-line)] bg-[var(--sf-panel)]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
            {/* Brand Column */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-[color:var(--sf-on-accent)] font-black text-xs shrink-0"
                  style={{ backgroundColor: 'var(--sf-gold)' }}
                >
                  {store.logoUrl && !logoImgError ? (
                    <img src={store.logoUrl} alt={store.name} className="w-full h-full object-cover" />
                  ) : (
                    store.name.slice(0, 1)
                  )}
                </div>
                <span className="font-bold text-lg text-[color:var(--sf-ivory)]">
                  {store.name}
                </span>
              </div>
              <p className="text-xs text-[color:var(--sf-mute)] leading-relaxed max-w-sm">
                {store.description || 'متجر إلكتروني متخصص في تقديم منتجات مختارة بعناية مع الدفع عند الاستلام والتوصيل لكافة الولايات.'}
              </p>
            </div>

            {/* Quick Links Column */}
            <div className="md:col-span-3 space-y-3">
              <h4 className="text-xs font-bold text-[color:var(--sf-ivory)] tracking-wide">
                روابط سريعة
              </h4>
              <ul className="space-y-2 text-xs text-[color:var(--sf-mute)]">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('catalog-collection')}
                    className="hover:text-[color:var(--sf-ivory)] transition-colors cursor-pointer"
                  >
                    تصفح المجموعة
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setTrackOpen(true)}
                    className="hover:text-[color:var(--sf-ivory)] transition-colors cursor-pointer"
                  >
                    تتبع حالة طلبك
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setCartOpen(true)}
                    className="hover:text-[color:var(--sf-ivory)] transition-colors cursor-pointer"
                  >
                    سلة المشتريات ({cartCount})
                  </button>
                </li>
                <li>
                  <a
                    href={
                      store.subdomain &&
                      store.subdomain !== 'bright-dz' &&
                      typeof window !== 'undefined' &&
                      isPlatformDefaultHost(window.location.hostname)
                        ? `/privacy?store=${encodeURIComponent(store.subdomain)}`
                        : '/privacy'
                    }
                    onClick={e => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      const href = e.currentTarget.getAttribute('href') || '/privacy';
                      window.history.pushState({}, '', href);
                      window.dispatchEvent(new PopStateEvent('popstate'));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-[color:var(--sf-ivory)] transition-colors"
                  >
                    {locale === 'fr' ? 'Politique de confidentialité' : 'سياسة الخصوصية'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Contact & Social Column */}
            <div className="md:col-span-4 space-y-3">
              <h4 className="text-xs font-bold text-[color:var(--sf-ivory)] tracking-wide">
                التواصل وحسابات المتجر
              </h4>
              <div className="space-y-2 text-xs text-[color:var(--sf-mute)]">
                {store.phone && (
                  <a
                    href={`tel:${store.phone}`}
                    className="flex items-center gap-2 hover:text-[color:var(--sf-ivory)] transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" style={{ color: 'var(--sf-gold)' }} />
                    <span dir="ltr" className="font-mono">{store.phone}</span>
                  </a>
                )}
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 hover:text-[color:var(--sf-ivory)] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" style={{ color: 'var(--sf-gold)' }} />
                    <span>تواصل عبر واتساب</span>
                  </a>
                )}
              </div>

              {(igHref || ttHref || fbHref) && (
                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-semibold text-[color:var(--sf-mute)]">
                  {igHref && (
                    <a
                      href={igHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[color:var(--sf-gold)] transition-colors"
                    >
                      Instagram
                    </a>
                  )}
                  {ttHref && (
                    <a
                      href={ttHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[color:var(--sf-gold)] transition-colors"
                    >
                      TikTok
                    </a>
                  )}
                  {fbHref && (
                    <a
                      href={fbHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[color:var(--sf-gold)] transition-colors"
                    >
                      Facebook
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-[color:var(--sf-line)] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[color:var(--sf-mute)]">
            <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4">
              <span>{tr.rightsReserved(new Date().getFullYear(), store.name)}</span>
              <span className="hidden sm:inline opacity-40">·</span>
              <a
                href={
                  store.subdomain &&
                  store.subdomain !== 'bright-dz' &&
                  typeof window !== 'undefined' &&
                  isPlatformDefaultHost(window.location.hostname)
                    ? `/privacy?store=${encodeURIComponent(store.subdomain)}`
                    : '/privacy'
                }
                onClick={e => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  const href = e.currentTarget.getAttribute('href') || '/privacy';
                  window.history.pushState({}, '', href);
                  window.dispatchEvent(new PopStateEvent('popstate'));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="font-semibold hover:text-[color:var(--sf-ivory)] underline underline-offset-4 transition-colors"
              >
                {locale === 'fr' ? 'Politique de confidentialité' : 'سياسة الخصوصية'}
              </a>
              <span className="hidden sm:inline opacity-40">·</span>
              <span>{tr.announcementDefault}</span>
              {typeof window !== 'undefined' && isPlatformDefaultHost(window.location.hostname) && (
                <>
                  <span className="hidden sm:inline opacity-40">·</span>
                  <a
                    href="/start"
                    className="font-semibold hover:text-[color:var(--sf-gold)] transition-colors"
                  >
                    افتح متجرك الإلكتروني مجاناً
                  </a>
                </>
              )}
            </div>
            <PWAInstallButton
              context="storefront"
              variant="storefront_footer"
              appName={store.name}
              locale={locale}
              showManualGuideFallback
            />
          </div>
        </div>
      </footer>

      {/* Non-intrusive Add-to-Cart Toast */}
      {cartToast && !cartOpen && (
        <div
          className="fixed bottom-5 right-5 left-5 sm:left-auto sm:min-w-[320px] z-40 px-4 py-3 bg-[var(--sf-panel)] border border-[color:var(--sf-gold)] shadow-2xl flex items-center justify-between gap-4 sf-slide-up"
          style={{ borderRadius: 'var(--sf-radius-card)' }}
        >
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[color:var(--sf-ivory)] min-w-0">
            <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--sf-gold)' }} />
            <span className="truncate">{cartToast}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCartToast(null);
              setCartOpen(true);
            }}
            className="text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 underline underline-offset-4"
            style={{ color: 'var(--sf-gold)' }}
          >
            {tr.cartTitle}
          </button>
        </div>
      )}

      {/* Lazy Quick View Modal */}
      {quickViewPage && (
        <Suspense fallback={null}>
          <StorefrontQuickViewModal
            page={quickViewPage}
            locale={locale}
            isLoadingDetails={isLoadingQuickView}
            onClose={() => setQuickViewPage(null)}
            onAddToCart={item => handleAddToCart(item, false)}
            onOpenFullPage={slug => openLandingPage(slug)}
          />
        </Suspense>
      )}

      {/* Lazy Multi-Product Slide-Over Cart Drawer */}
      {cartOpen && (
        <Suspense fallback={null}>
          <StorefrontCartDrawer
            isOpen={cartOpen}
            store={store}
            items={cartItems}
            onClose={() => setCartOpen(false)}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
          />
        </Suspense>
      )}

      {/* Track Order Modal */}
      {trackOpen && (
        <div
          onClick={e => {
            if (e.target === e.currentTarget) setTrackOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 sf-fade-in"
        >
          <div
            className="bg-[var(--sf-panel)] text-[color:var(--sf-ivory)] p-6 sm:p-8 max-w-lg w-full space-y-5 border border-[color:var(--sf-line)] sf-modal-in"
            style={{ borderRadius: 'var(--sf-radius-card)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">تتبع حالة طلبك</h3>
              <button
                type="button"
                onClick={() => setTrackOpen(false)}
                className="p-1.5 rounded-lg text-[color:var(--sf-mute)] hover:bg-[color:var(--sf-line)] active:scale-90 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTrackSearch} className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={trackQuery}
                onChange={e => setTrackQuery(e.target.value)}
                placeholder="DZ-9821A4B2"
                className="flex-1 p-3 border border-[color:var(--sf-line)] bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] text-center font-mono font-bold text-sm focus:outline-none focus:border-[color:var(--sf-gold)]"
                style={{ borderRadius: 'var(--sf-radius-btn)' }}
              />
              <button
                type="submit"
                disabled={isTrackingLoading}
                className="px-5 py-3 text-[color:var(--sf-on-accent)] font-bold text-sm cursor-pointer disabled:opacity-60 active:scale-[0.96] transition-all"
                style={{
                  backgroundColor: 'var(--sf-gold)',
                  borderRadius: 'var(--sf-radius-btn)'
                }}
              >
                {isTrackingLoading ? 'بحث...' : 'تتبع'}
              </button>
            </form>

            {trackError && (
              <p className="text-xs font-bold text-rose-500 text-center sf-fade-in">
                {trackError}
              </p>
            )}

            {trackedResult && (
              <div className="space-y-4 pt-2 border-t border-[color:var(--sf-line)] sf-slide-up">
                <div
                  className="bg-[var(--sf-ink)] p-3.5 text-xs space-y-1.5 border border-[color:var(--sf-line)]"
                  style={{ borderRadius: 'var(--sf-radius-card)' }}
                >
                  <div className="flex justify-between">
                    <span className="text-[color:var(--sf-mute)]">رقم الطلب:</span>
                    <strong className="font-mono">{trackedResult.orderNumber}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[color:var(--sf-mute)]">الطلب:</span>
                    <strong>{trackedResult.bundleLabel}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[color:var(--sf-mute)]">الوجهة والتوصيل:</span>
                    <strong>
                      {trackedResult.wilayaName}
                      {trackedResult.commune ? ` - ${trackedResult.commune}` : ''} (
                      {trackedResult.deliveryType === 'stop' ? 'مكتب الشحن' : 'للمنزل'})
                    </strong>
                  </div>
                  {trackedResult.trackingCode && (
                    <div className="flex justify-between">
                      <span className="text-[color:var(--sf-mute)]">رمز الشحن:</span>
                      <strong className="font-mono">{trackedResult.trackingCode}</strong>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[color:var(--sf-mute)]">الإجمالي:</span>
                    <strong className="tabular-nums">{formatDZD(trackedResult.total)}</strong>
                  </div>
                </div>

                {trackedResult.status === 'cancelled' ? (
                  <div className="p-3 rounded-xl bg-rose-950/50 text-rose-300 text-xs font-bold text-center">
                    تم إلغاء هذا الطلب
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { label: 'قيد التأكيد', icon: Clock },
                      { label: 'التأكيد', icon: Check },
                      { label: 'في التوصيل', icon: Truck },
                      { label: 'التسليم', icon: PackageOpen }
                    ].map((s, i) => {
                      const active = i <= statusStageIndex(trackedResult.status);
                      const Icon = s.icon;
                      return (
                        <div key={s.label} className="flex flex-col items-center gap-1.5">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors duration-200 ${
                              active
                                ? 'text-[color:var(--sf-on-accent)]'
                                : 'bg-[var(--sf-ink)] text-[color:var(--sf-mute)]'
                            }`}
                            style={active ? { backgroundColor: 'var(--sf-gold)' } : undefined}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <span
                            className={`text-[11px] font-bold ${
                              active ? 'text-[color:var(--sf-ivory)]' : 'text-[color:var(--sf-mute)]'
                            }`}
                          >
                            {s.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
