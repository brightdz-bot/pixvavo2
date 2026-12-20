import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Store,
  LandingPage,
  DeliveryType,
  OrderStatus,
  LandingPageSectionKey,
  LandingPageHeroBlockKey,
  LandingPageBandKey,
  ProductVariant,
  StorefrontLocale
} from '../../types';
import { resolveLocalWebpVariant } from '../../data/defaultAssets';
import { ALGERIA_WILAYAS, formatDZD } from '../../data/wilayas';
import { parseProductVideo } from '../../utils/videoMedia';
import {
  STOREFRONT_STRINGS,
  getSavedStorefrontLocale,
  saveStorefrontLocale
} from '../../utils/storefrontI18n';
import {
  getOptionStock,
  getSelectedVariantsMaxStock,
  isOptionOutOfStock,
  pickDefaultVariantSelections
} from '../../utils/variantStock';
import {
  resolveLandingLayoutStyle,
  isLandingSectionVisible,
  resolveOrderFormConfig,
  resolveHeroBlockOrder,
  resolvePageBandOrder,
  resolveTextAlign,
  textAlignClass,
  rtlFlexJustifyClass
} from '../../data/landingTemplates';
import {
  HEADING_FONTS,
  BODY_FONTS,
  findFont,
  loadFonts
} from '../../data/fonts';
import { storage } from '../../services/storage';
import { platformApi } from '../../services/platformApi';
import { applyBrowserBranding } from '../../services/branding';
import {
  captureMetaAttributionCookies,
  trackMetaPixelPage,
  trackMetaPixelInitiateCheckout,
  trackMetaPixelPurchase,
  sendOrderToGoogleSheet,
  updateOrderInGoogleSheet,
  fetchOrderFromGoogleSheet,
  buildOrderConfirmationWhatsAppUrl,
  buildOrderTrackingWhatsAppUrl,
  triggerAutoOrderWhatsApp,
  triggerMerchantOrderAlert
} from '../../services/integrations';
import { validateAlgerianPhone, validateCustomerName } from '../../utils/orderValidation';
import { SmartImage } from '../common/SmartImage';
import {
  Search,
  ShoppingCart,
  ShoppingBag,
  Star,
  Flame,
  Check,
  Clock,
  Truck,
  PackageOpen,
  User as UserIcon,
  Phone,
  Home,
  Building2,
  CheckCircle2,
  Copy,
  ArrowRight,
  Receipt,
  AlertCircle,
  MessageCircle,
  X,
  ImageOff,
  Pencil,
  Tag,
  TicketPercent,
  MapPin,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Gift,
  Sparkles,
  Loader2,
  CreditCard,
  Wallet,
  Upload,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  RefreshCw,
  Play,
  Bell,
  Image as ImageIcon
} from 'lucide-react';


const UrgencyCountdown: React.FC<{ endsAt?: string; text?: string; accent: string; onAccent: string }> = ({
  endsAt,
  text,
  accent,
  onAccent
}) => {
  const end = endsAt ? new Date(endsAt).getTime() : NaN;
  const [left, setLeft] = useState(() => end - Date.now());
  useEffect(() => {
    if (!Number.isFinite(end)) return;
    const id = setInterval(() => setLeft(end - Date.now()), 1000);
    return () => clearInterval(id);
  }, [end]);
  if (!Number.isFinite(end) || left <= 0) return null;
  const total = Math.floor(left / 1000);
  const days = Math.floor(total / 86400);
  const parts = [
    ...(days > 0 ? [{ v: days, l: 'يوم' }] : []),
    { v: Math.floor((total % 86400) / 3600), l: 'ساعة' },
    { v: Math.floor((total % 3600) / 60), l: 'دقيقة' },
    { v: total % 60, l: 'ثانية' }
  ];
  return (
    <div
      role="timer"
      className="rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      style={{ backgroundColor: accent, color: onAccent }}
    >
      <span className="text-xs sm:text-sm font-bold">{text || 'ينتهي العرض خلال'}</span>
      <div className="flex items-center gap-2 tabular-nums" dir="ltr">
        {parts.map(pt => (
          <div key={pt.l} className="text-center min-w-[2.75rem]">
            <div className="text-lg font-black leading-none">{String(pt.v).padStart(2, '0')}</div>
            <div className="text-[10px] opacity-80 mt-0.5">{pt.l}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface Props {
  store: Store;
  page: LandingPage;
  onBackToCatalog?: () => void;
}

interface TrackedOrderState {
  orderNumber: string;
  landingPageId?: string;
  customerFirstName: string;
  wilayaId?: string;
  wilayaName: string;
  commune?: string;
  deliveryType?: DeliveryType;
  bundleLabel: string;
  total: number;
  status: OrderStatus;
  trackingCode?: string;
}

export const LandingPageView: React.FC<Props> = ({
  store,
  page,
  onBackToCatalog
}) => {
  const scrollProgressBarRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const bar = scrollProgressBarRef.current;
      if (!bar) return;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio})`;
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    const heroSrc = page.mainImage || '';
    if (!heroSrc || heroSrc.startsWith('data:') || typeof document === 'undefined') return;
    const preferredHref = resolveLocalWebpVariant(heroSrc) || heroSrc;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = preferredHref;
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [page.mainImage]);

  const theme = page.theme;
  const offers = page.offers && page.offers.length > 0 ? page.offers : [];
  const defaultOffer = offers.find(o => o.isDefault) || offers[0];

  const frenchSwitchEnabled = page.integrations?.enableFrenchSwitch !== false;
  const [locale, setLocale] = useState<StorefrontLocale>(() =>
    page.integrations?.enableFrenchSwitch === false ? 'ar' : getSavedStorefrontLocale()
  );
  const tr = STOREFRONT_STRINGS[locale];
  const isLtr = locale === 'fr';

  const handleChangeLocale = (next: StorefrontLocale) => {
    setLocale(next);
    saveStorefrontLocale(next);
  };

  useEffect(() => {
    if (!frenchSwitchEnabled && locale !== 'ar') {
      setLocale('ar');
    }
  }, [frenchSwitchEnabled, locale]);

  const parsedProductVideo = useMemo(
    () => parseProductVideo(page.integrations?.productVideoUrl),
    [page.integrations?.productVideoUrl]
  );
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);

  const allGallery = useMemo(() => {
    const baseImgs = [page.mainImage, ...(page.galleryImages || [])].filter(Boolean);
    const variantImgs = (page.variants || []).flatMap(v =>
      Object.values(v.optionImages || {}).filter(Boolean)
    );
    return Array.from(new Set([...baseImgs, ...variantImgs])).slice(0, 8);
  }, [page.mainImage, page.galleryImages, page.variants]);

  const [activeImage, setActiveImage] = useState<string>(page.mainImage || allGallery[0] || '');
  const [imgError, setImgError] = useState(false);

  // Interactive hero swipe/drag & fullscreen zoom/pan lightbox
  const [galleryDragX, setGalleryDragX] = useState(0);
  const [isGalleryDragging, setIsGalleryDragging] = useState(false);
  const gallerySwipeRef = useRef<{ pointerId: number; startX: number; startY: number; moved: boolean } | null>(null);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxPan, setLightboxPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isLightboxDragging, setIsLightboxDragging] = useState(false);
  const lightboxDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panStartX: number;
    panStartY: number;
  } | null>(null);
  const lightboxSwipeDeltaRef = useRef(0);

  const activeGalleryIndex = useMemo(() => {
    const idx = allGallery.indexOf(activeImage);
    return idx >= 0 ? idx : 0;
  }, [allGallery, activeImage]);

  const selectGalleryIndex = (targetIdx: number) => {
    if (allGallery.length === 0) return;
    const normalized = ((targetIdx % allGallery.length) + allGallery.length) % allGallery.length;
    setIsPlayingVideo(false);
    setActiveImage(allGallery[normalized]);
    setImgError(false);
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
  };

  const clampLightboxPan = (x: number, y: number, zoom: number) => {
    const maxOffset = Math.max(0, (zoom - 1) * 240);
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, x)),
      y: Math.max(-maxOffset, Math.min(maxOffset, y))
    };
  };

  const updateLightboxZoom = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3, Math.round(nextZoom * 20) / 20));
    setLightboxZoom(clamped);
    setLightboxPan(prev => clampLightboxPan(prev.x, prev.y, clamped));
  };

  const nudgeLightboxPan = (dx: number, dy: number) => {
    setLightboxPan(prev => clampLightboxPan(prev.x + dx, prev.y + dy, lightboxZoom));
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setLightboxZoom(z => {
          const next = Math.min(3, Math.round((z + 0.25) * 20) / 20);
          setLightboxPan(p => clampLightboxPan(p.x, p.y, next));
          return next;
        });
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setLightboxZoom(z => {
          const next = Math.max(1, Math.round((z - 0.25) * 20) / 20);
          setLightboxPan(p => clampLightboxPan(p.x, p.y, next));
          return next;
        });
      } else if (lightboxZoom > 1) {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setLightboxPan(p => clampLightboxPan(p.x, p.y + 36, lightboxZoom));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setLightboxPan(p => clampLightboxPan(p.x, p.y - 36, lightboxZoom));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setLightboxPan(p => clampLightboxPan(p.x + 36, p.y, lightboxZoom));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setLightboxPan(p => clampLightboxPan(p.x - 36, p.y, lightboxZoom));
        }
      } else if (allGallery.length > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          selectGalleryIndex(activeGalleryIndex + 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          selectGalleryIndex(activeGalleryIndex - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, lightboxZoom, allGallery.length, activeGalleryIndex]);

  const [selectedOfferId, setSelectedOfferId] = useState<string>(defaultOffer?.id || '');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>(() =>
    pickDefaultVariantSelections(page.variants)
  );

  const handleSelectVariantOption = (variant: ProductVariant, opt: string) => {
    if (isOptionOutOfStock(variant, opt)) return;
    setSelectedVariants(prev => ({ ...prev, [variant.name]: opt }));
    const linkedImg = variant.optionImages?.[opt];
    if (linkedImg) {
      setIsPlayingVideo(false);
      setImgError(false);
      setActiveImage(linkedImg);
    }
  };

  // Order Form Fields, Delivery Mode, Block Ordering & Text Alignment Config
  const orderFormCfg = useMemo(() => resolveOrderFormConfig(page), [page]);
  const showFieldName = orderFormCfg.fields.fullName;
  const showFieldPhone = orderFormCfg.fields.phone;
  const showFieldWilaya = orderFormCfg.fields.wilaya;
  const showFieldCommune = orderFormCfg.fields.commune;
  const showFieldDeliveryType = orderFormCfg.fields.deliveryType;
  const deliveryMode = orderFormCfg.deliveryMode;

  // Checkout state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedWilayaId, setSelectedWilayaId] = useState('16');
  const [selectedCommune, setSelectedCommune] = useState('الجزائر الوسطى');
  const [customCommuneText, setCustomCommuneText] = useState('');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>(() =>
    orderFormCfg.deliveryMode === 'stop_only' ? 'stop' : 'home'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [botTrapField, setBotTrapField] = useState('');
  const formMountedAtRef = useRef<number>(Date.now());
  const submitLockRef = useRef<boolean>(false);

  useEffect(() => {
    if (deliveryMode === 'home_only' && deliveryType !== 'home') {
      setDeliveryType('home');
    } else if (deliveryMode === 'stop_only' && deliveryType !== 'stop') {
      setDeliveryType('stop');
    }
  }, [deliveryMode, deliveryType]);

  // Automatic Abandoned Checkout Capture Session Refs
  const createAbandonedSessionId = () =>
    `AB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const abandonedSessionIdRef = useRef<string>(createAbandonedSessionId());
  const orderCompletedForSessionRef = useRef<boolean>(false);
  const lastAbandonedFingerprintRef = useRef<string>('');
  const abandonedTimerRef = useRef<number | null>(null);

  // Promo Coupon State
  const [promoCodesEnabled, setPromoCodesEnabled] = useState<boolean>(
    () => storage.getLocalStoreApiConfig(store.id)?.promoCodesEnabled !== false
  );
  const [requirePhoneConfirm, setRequirePhoneConfirm] = useState<boolean>(
    () => Boolean(storage.getLocalStoreApiConfig(store.id)?.requirePhoneConfirm)
  );
  const [pixelPurchaseOnlyOnConfirmed, setPixelPurchaseOnlyOnConfirmed] = useState<boolean>(
    () => Boolean(storage.getLocalStoreApiConfig(store.id)?.pixelPurchaseOnlyOnConfirmed)
  );
  const [phoneConfirmModalOpen, setPhoneConfirmModalOpen] = useState(false);
  const confirmedPhoneForSubmitRef = useRef<string>('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    type: 'fixed' | 'percent';
    value: number;
    minOrder?: number;
    discount: number;
    reason: string;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);

  // Custom Store WhatsApp Templates & Public Pixel IDs Fallback
  const [waTemplates, setWaTemplates] = useState<{ confirm: string; shipping: string }>({
    confirm: '',
    shipping: ''
  });
  const [publicPixelIds, setPublicPixelIds] = useState<{ meta: string; tiktok: string }>({
    meta: '',
    tiktok: ''
  });
  const trackedPageViewKeyRef = useRef<string>('');
  const trackedInitiateCheckoutRef = useRef<boolean>(false);

  // Modals & Tracking Mode
  const [isTrackingMode, setIsTrackingMode] = useState(false);
  const [reviewLightboxPhoto, setReviewLightboxPhoto] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearchingOrder, setIsSearchingOrder] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrderState | null>(null);

  const [successModalData, setSuccessModalData] = useState<{
    orderNumber: string;
    bundleDetails: string;
    whatsappUrl: string;
    tracked: TrackedOrderState;
  } | null>(null);
  const [lastOrderWhatsappUrl, setLastOrderWhatsappUrl] = useState<string>('');

  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);
  const [orderPromptModalOpen, setOrderPromptModalOpen] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  // Order Bump, Post-Purchase Upsell, FAQ Accordion & Slim Mobile Sticky Bar
  const [orderBumpSelected, setOrderBumpSelected] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [showMobileStickyBar, setShowMobileStickyBar] = useState(false);
  const detailImagesSectionRef = useRef<HTMLElement | null>(null);
  const [upsellOfferModalData, setUpsellOfferModalData] = useState<{
    orderNumber: string;
    bundleDetails: string;
    subtotal: number;
    shippingFee: number;
    total: number;
    customerName: string;
    wilayaName: string;
    commune: string;
    deliveryType: DeliveryType;
    whatsappUrl: string;
    tracked: TrackedOrderState;
  } | null>(null);
  const [isApplyingUpsell, setIsApplyingUpsell] = useState(false);
  const [upsellError, setUpsellError] = useState<string | null>(null);
  const [upsellAppliedBanner, setUpsellAppliedBanner] = useState<string | null>(null);

  // Inline editing of bundle & destination in tracking view (for pending orders)
  const [isEditingTrackedOrder, setIsEditingTrackedOrder] = useState(false);
  const [editOfferChoices, setEditOfferChoices] = useState(offers);
  const [editOfferId, setEditOfferId] = useState('');
  const [editWilayaId, setEditWilayaId] = useState('16');
  const [editCommune, setEditCommune] = useState('');
  const [editDeliveryType, setEditDeliveryType] = useState<DeliveryType>('home');
  const [isSavingTrackedEdit, setIsSavingTrackedEdit] = useState(false);
  const [trackedEditError, setTrackedEditError] = useState<string | null>(null);
  const [trackedEditSuccess, setTrackedEditSuccess] = useState<string | null>(null);
  const [dbEditedInSession, setDbEditedInSession] = useState(false);
  const lastSheetSnapshotRef = useRef<{
    bundleLabel?: string;
    wilayaName?: string;
    commune?: string;
    deliveryType?: DeliveryType;
    total?: number;
  } | null>(null);

  // Customer electronic payment options (Chargily Pay v2 + BaridiMob manual transfer)
  const [paymentOptions, setPaymentOptions] = useState<{
    chargilyEnabled: boolean;
    baridimobEnabled: boolean;
    baridimobRip: string;
    baridimobAccountName: string;
    baridimobInstructions: string;
  }>({
    chargilyEnabled: false,
    baridimobEnabled: false,
    baridimobRip: '',
    baridimobAccountName: '',
    baridimobInstructions: ''
  });
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'chargily' | 'baridimob'>('cod');
  const [baridimobReceiptUrl, setBaridimobReceiptUrl] = useState<string>('');
  const [baridimobTxRef, setBaridimobTxRef] = useState<string>('');
  const [copiedRip, setCopiedRip] = useState(false);
  const [paymentReturnBanner, setPaymentReturnBanner] = useState<{
    kind: 'success' | 'failed';
    orderNumber: string;
    message: string;
  } | null>(null);

  const handleBaridimobReceiptUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setBaridimobReceiptUrl(canvas.toDataURL('image/jpeg', 0.78));
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const effectivePixelId =
    page.integrations?.pixelId?.trim() ||
    store.defaultPixelId?.trim() ||
    publicPixelIds.meta.trim();
  const effectiveTiktokPixelId =
    page.integrations?.tiktokPixelId?.trim() ||
    store.tiktokPixelId?.trim() ||
    publicPixelIds.tiktok.trim();
  const effectiveWhatsapp =
    page.integrations?.whatsappNumber?.trim() || store.defaultWhatsapp?.trim() || store.phone?.trim();
  const effectiveWebhook =
    page.integrations?.googleSheetWebhook?.trim() || store.googleSheetWebhook?.trim();

  useEffect(() => {
    setActiveImage(page.mainImage || allGallery[0] || '');
    setImgError(false);
  }, [page.id, page.mainImage, allGallery]);

  // Sync on page switch
  useEffect(() => {
    captureMetaAttributionCookies();
    setIsPlayingVideo(false);
    setActiveImage(page.mainImage || allGallery[0] || '');
    setImgError(false);
    const def = page.offers.find(o => o.isDefault) || page.offers[0];
    setSelectedOfferId(def?.id || '');
    setSelectedVariants(pickDefaultVariantSelections(page.variants));
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError(null);
    setIsTrackingMode(false);
    setSuccessModalData(null);
    setUpsellOfferModalData(null);
    setUpsellError(null);
    setUpsellAppliedBanner(null);
    setOrderBumpSelected(false);
    setOpenFaqId(null);
    setLastOrderWhatsappUrl('');
    setFormError(null);
    setIsEditingTrackedOrder(false);
    setTrackedEditError(null);
    setTrackedEditSuccess(null);
    trackedPageViewKeyRef.current = '';
    trackedInitiateCheckoutRef.current = false;
    formMountedAtRef.current = Date.now();
    setBotTrapField('');
    abandonedSessionIdRef.current = createAbandonedSessionId();
    orderCompletedForSessionRef.current = false;
    lastAbandonedFingerprintRef.current = '';
    if (abandonedTimerRef.current) {
      window.clearTimeout(abandonedTimerRef.current);
      abandonedTimerRef.current = null;
    }
  }, [page.id]);

  // Fire PageView + ViewContent once per page/pixel resolution (supports async public-settings fallback)
  useEffect(() => {
    const def = page.offers.find(o => o.isDefault) || page.offers[0];
    const trackKey = `${page.id}|${effectivePixelId}|${effectiveTiktokPixelId}`;
    if (trackedPageViewKeyRef.current === trackKey) return;
    if (!effectivePixelId && !effectiveTiktokPixelId && trackedPageViewKeyRef.current) return;
    trackedPageViewKeyRef.current = trackKey;
    trackMetaPixelPage(effectivePixelId, page.title, page.category, def?.price || 0, {
      storeId: store.id,
      contentId: page.id,
      tiktokPixelId: effectiveTiktokPixelId
    });
  }, [page.id, page.title, page.category, store.id, effectivePixelId, effectiveTiktokPixelId]);

  // Fetch non-secret custom WhatsApp templates, browser favicon & public Pixel IDs for store
  useEffect(() => {
    let active = true;
    const localCfg = storage.getLocalStoreApiConfig(store.id);
    if (localCfg) {
      setPromoCodesEnabled(localCfg.promoCodesEnabled !== false);
      setRequirePhoneConfirm(Boolean(localCfg.requirePhoneConfirm));
      setPixelPurchaseOnlyOnConfirmed(Boolean(localCfg.pixelPurchaseOnlyOnConfirmed));
      setWaTemplates({
        confirm: localCfg.whatsappConfirmTemplate || '',
        shipping: localCfg.whatsappShippingTemplate || ''
      });
      setPublicPixelIds(prev => ({
        meta: localCfg.metaPixelId || prev.meta,
        tiktok: localCfg.tiktokPixelId || prev.tiktok
      }));
      setPaymentOptions(prev => ({
        chargilyEnabled: Boolean(localCfg.chargilyEnabled),
        baridimobEnabled: Boolean(localCfg.baridimobEnabled && localCfg.baridimobRip),
        baridimobRip: localCfg.baridimobRip || prev.baridimobRip,
        baridimobAccountName: localCfg.baridimobAccountName || prev.baridimobAccountName,
        baridimobInstructions: localCfg.baridimobInstructions || prev.baridimobInstructions
      }));
    }
    applyBrowserBranding({
      title: `${page.title} | ${store.name}`,
      iconUrl: localCfg?.faviconUrl || store.logoUrl
    });
    fetch(`/api/store/public-settings?storeId=${encodeURIComponent(store.id)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (!active || !data?.ok) return;
        if (typeof data.promoCodesEnabled === 'boolean') {
          setPromoCodesEnabled(data.promoCodesEnabled);
          if (!data.promoCodesEnabled) {
            setAppliedPromo(null);
            setPromoInput('');
            setPromoError(null);
          }
        }
        if (typeof data.requirePhoneConfirm === 'boolean') {
          setRequirePhoneConfirm(data.requirePhoneConfirm);
        }
        if (typeof data.pixelPurchaseOnlyOnConfirmed === 'boolean') {
          setPixelPurchaseOnlyOnConfirmed(data.pixelPurchaseOnlyOnConfirmed);
        }
        setWaTemplates(prev => ({
          confirm: data.whatsappConfirmTemplate || prev.confirm,
          shipping: data.whatsappShippingTemplate || prev.shipping
        }));
        if (data.metaPixelId || data.tiktokPixelId) {
          setPublicPixelIds(prev => ({
            meta: data.metaPixelId || prev.meta,
            tiktok: data.tiktokPixelId || prev.tiktok
          }));
        }
        setPaymentOptions(prev => ({
          chargilyEnabled:
            typeof data.chargilyEnabled === 'boolean' ? data.chargilyEnabled : prev.chargilyEnabled,
          baridimobEnabled:
            typeof data.baridimobEnabled === 'boolean'
              ? Boolean(data.baridimobEnabled && (data.baridimobRip || prev.baridimobRip))
              : prev.baridimobEnabled,
          baridimobRip: data.baridimobRip || prev.baridimobRip,
          baridimobAccountName: data.baridimobAccountName || prev.baridimobAccountName,
          baridimobInstructions: data.baridimobInstructions || prev.baridimobInstructions
        }));
        if (data.faviconUrl || store.logoUrl) {
          applyBrowserBranding({
            title: `${page.title} | ${store.name}`,
            iconUrl: data.faviconUrl || store.logoUrl
          });
        }
      })
      .catch(() => {});

    // Check return from Chargily Pay redirect (?payment=success|failed&order=...)
    try {
      const sp = new URLSearchParams(window.location.search);
      const payState = sp.get('payment');
      const payOrder = sp.get('order');
      if ((payState === 'success' || payState === 'failed') && payOrder) {
        setPaymentReturnBanner({
          kind: payState,
          orderNumber: payOrder,
          message:
            payState === 'success'
              ? `تم استلام عملية الدفع الإلكتروني للطلب #${payOrder} بنجاح! سنتواصل معك قريباً لتأكيد التوصيل.`
              : `لم تكتمل عملية الدفع الإلكتروني للطلب #${payOrder}. طلبك ما زال مسجلاً ويمكنك تأكيده بالدفع عند الاستلام أو التواصل معنا.`
        });
      }
    } catch {
      // ignore
    }

    return () => {
      active = false;
    };
  }, [store.id, store.name, store.logoUrl, page.title]);

  // Sync commune list when wilaya changes
  const selectedWilaya = useMemo(
    () => ALGERIA_WILAYAS.find(w => w.id === selectedWilayaId) || ALGERIA_WILAYAS[15],
    [selectedWilayaId]
  );

  useEffect(() => {
    if (selectedWilaya.communes.length > 0 && !selectedWilaya.communes.includes(selectedCommune)) {
      setSelectedCommune(selectedWilaya.communes[0]);
    }
  }, [selectedWilaya]);

  const selectedOffer = useMemo(
    () => offers.find(o => o.id === selectedOfferId) || offers[0],
    [offers, selectedOfferId]
  );

  // Compute home and stop desk fee for selected wilaya considering store overrides
  const getDeliveryFeeForWilaya = (wilayaId: string, type: DeliveryType, subtotal: number) => {
    const w = ALGERIA_WILAYAS.find(x => x.id === wilayaId) || ALGERIA_WILAYAS[15];
    let fee = type === 'stop' ? w.stopFee : w.homeFee;
    const customRate = store.customWilayaRates?.[wilayaId];
    if (customRate && customRate[type] !== undefined) {
      fee = customRate[type];
    } else if (type === 'home' && store.customWilayaFees?.[wilayaId] !== undefined) {
      fee = store.customWilayaFees[wilayaId];
    }
    if (store.freeShippingThreshold > 0 && subtotal >= store.freeShippingThreshold) {
      fee = 0;
    }
    return fee;
  };

  const activeOrderBump = useMemo(() => {
    const b = page.orderBump || page.integrations?.orderBump;
    if (!b || !b.enabled || !b.title?.trim() || !(Number(b.price) > 0)) return null;
    return {
      ...b,
      title: b.title.trim(),
      price: Math.round(Number(b.price))
    };
  }, [page.orderBump, page.integrations?.orderBump]);

  const activePostPurchaseUpsell = useMemo(() => {
    const u = page.postPurchaseUpsell || page.integrations?.postPurchaseUpsell;
    if (!u || !u.enabled || !u.title?.trim() || !(Number(u.price) > 0)) return null;
    return {
      ...u,
      title: u.title.trim(),
      price: Math.round(Number(u.price))
    };
  }, [page.postPurchaseUpsell, page.integrations?.postPurchaseUpsell]);

  const activeFaqs = useMemo(() => {
    const list = page.faqs && page.faqs.length > 0 ? page.faqs : page.integrations?.faqs || [];
    return list.filter(f => f && f.question?.trim() && f.answer?.trim());
  }, [page.faqs, page.integrations?.faqs]);

  const detailImages = useMemo(() => {
    const raw =
      Array.isArray(page.detailImages) && page.detailImages.length > 0
        ? page.detailImages
        : Array.isArray(page.integrations?.detailImages)
        ? page.integrations.detailImages
        : [];
    return raw.map(u => String(u || '').trim()).filter(Boolean);
  }, [page.detailImages, page.integrations?.detailImages]);

  const productPrice = selectedOffer?.price || 0;
  const orderBumpPrice = activeOrderBump && orderBumpSelected ? activeOrderBump.price : 0;
  const combinedProductPrice = productPrice + orderBumpPrice;
  const activeDiscountAmount = useMemo(() => {
    if (!promoCodesEnabled || !appliedPromo) return 0;
    if (appliedPromo.minOrder && combinedProductPrice < appliedPromo.minOrder) return 0;
    const raw =
      appliedPromo.type === 'percent'
        ? Math.round((combinedProductPrice * Math.min(100, Math.max(0, appliedPromo.value))) / 100)
        : Math.max(0, appliedPromo.value);
    return Math.min(combinedProductPrice, raw);
  }, [promoCodesEnabled, appliedPromo, combinedProductPrice]);

  const discountedProductPrice = Math.max(0, combinedProductPrice - activeDiscountAmount);
  const effectiveDeliveryType: DeliveryType =
    deliveryMode === 'home_only'
      ? 'home'
      : deliveryMode === 'stop_only'
      ? 'stop'
      : deliveryType;
  const homeFee = getDeliveryFeeForWilaya(selectedWilaya.id, 'home', discountedProductPrice);
  const stopFee = getDeliveryFeeForWilaya(selectedWilaya.id, 'stop', discountedProductPrice);
  const shippingCost = showFieldWilaya
    ? effectiveDeliveryType === 'stop'
      ? stopFee
      : homeFee
    : 0;
  const grandTotal = discountedProductPrice + shippingCost;

  // Slim Sticky Quick-Order Bar visibility: show ONLY when the bottom detail images section is visible
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      isTrackingMode ||
      Boolean(upsellOfferModalData) ||
      detailImages.length === 0
    ) {
      setShowMobileStickyBar(false);
      return;
    }
    const detailEl = detailImagesSectionRef.current;
    if (!detailEl || typeof IntersectionObserver === 'undefined') {
      setShowMobileStickyBar(false);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0];
        if (!entry) return;
        setShowMobileStickyBar(entry.isIntersecting);
      },
      { threshold: 0 }
    );
    observer.observe(detailEl);
    return () => observer.disconnect();
  }, [isTrackingMode, upsellOfferModalData, page.id, detailImages.length]);

  const variantSummary = useMemo(() => {
    const vars = page.variants || [];
    if (vars.length === 0) return '';
    return vars
      .map(v => {
        const picked = selectedVariants[v.name] || v.options?.[0] || '';
        return picked ? `${v.name}: ${picked}` : '';
      })
      .filter(Boolean)
      .join(' • ');
  }, [page.variants, selectedVariants]);

  const buildAbandonedPayload = () => {
    const phoneCheck = validateAlgerianPhone(phone);
    if (
      !phoneCheck.valid ||
      isTrackingMode ||
      isSubmitting ||
      orderCompletedForSessionRef.current ||
      botTrapField.trim().length > 0
    ) {
      return null;
    }
    return {
      storeId: store.id,
      sessionId: abandonedSessionIdRef.current,
      customerPhone: phoneCheck.normalized,
      customerName: fullName.trim() || undefined,
      landingPageId: page.id,
      landingPageTitle: page.title,
      offerId: selectedOffer?.id,
      bundleLabel: selectedOffer?.title || page.title,
      variantLabel: variantSummary || undefined,
      wilayaId: selectedWilaya.id,
      wilayaName: selectedWilaya.nameAr,
      commune: selectedCommune || undefined,
      deliveryType,
      subtotal: discountedProductPrice,
      shippingFee: shippingCost,
      total: grandTotal,
      honeypot: botTrapField
    };
  };

  const triggerImmediateAbandonedCapture = () => {
    const payload = buildAbandonedPayload();
    if (!payload) return;
    const fingerprint = JSON.stringify([
      payload.customerPhone,
      payload.customerName || '',
      payload.offerId || '',
      payload.variantLabel || '',
      payload.wilayaId || '',
      payload.commune || '',
      payload.deliveryType,
      payload.total
    ]);
    if (fingerprint === lastAbandonedFingerprintRef.current) return;
    lastAbandonedFingerprintRef.current = fingerprint;
    void storage.captureAbandonedOrder(payload, effectiveWebhook);
  };

  // Debounced silent capture whenever customer enters a valid Algerian mobile number or updates form fields
  useEffect(() => {
    if (abandonedTimerRef.current) {
      window.clearTimeout(abandonedTimerRef.current);
      abandonedTimerRef.current = null;
    }
    const payload = buildAbandonedPayload();
    if (!payload) return;

    abandonedTimerRef.current = window.setTimeout(() => {
      triggerImmediateAbandonedCapture();
    }, 1800);

    return () => {
      if (abandonedTimerRef.current) {
        window.clearTimeout(abandonedTimerRef.current);
        abandonedTimerRef.current = null;
      }
    };
  }, [
    phone,
    fullName,
    selectedWilayaId,
    selectedCommune,
    deliveryType,
    selectedOfferId,
    variantSummary,
    discountedProductPrice,
    shippingCost,
    grandTotal,
    isTrackingMode,
    isSubmitting,
    botTrapField,
    effectiveWebhook
  ]);

  // Beacon fallback if customer closes tab or switches apps immediately after typing their phone
  const latestAbandonedPayloadRef = useRef<ReturnType<typeof buildAbandonedPayload>>(null);
  latestAbandonedPayloadRef.current = buildAbandonedPayload();

  useEffect(() => {
    const handleLeave = () => {
      const payload = latestAbandonedPayloadRef.current;
      if (!payload) return;
      storage.captureAbandonedOrderBeacon(payload);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleLeave();
      }
    };
    window.addEventListener('pagehide', handleLeave);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handleLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const handleApplyPromo = async () => {
    setPromoError(null);
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setPromoError('يرجى إدخال رمز الكوبون أولاً');
      return;
    }

    const validateLocally = () => {
      const localCfg = storage.getLocalStoreApiConfig(store.id);
      const list = localCfg?.promoCoupons || [];
      const found = list.find(c => String(c.code || '').trim().toUpperCase() === clean);
      if (!found) {
        return { valid: false, message: 'كود الخصم غير صحيح أو منتهي الصلاحية' };
      }
      if (!found.isActive) {
        return { valid: false, message: 'هذا الكوبون متوقف حالياً' };
      }
      if (found.minOrder && found.minOrder > 0 && productPrice < found.minOrder) {
        return {
          valid: false,
          message: `هذا الكوبون يتطلب حداً أدنى للطلب قدره ${formatDZD(found.minOrder)}`
        };
      }
      const discount =
        found.type === 'percent'
          ? Math.min(productPrice, Math.round((productPrice * found.value) / 100))
          : Math.min(productPrice, found.value);
      return {
        valid: true,
        code: found.code,
        type: found.type,
        value: found.value,
        minOrder: found.minOrder || 0,
        discount,
        reason:
          found.type === 'percent'
            ? `كوبون ${found.code} (${found.value}%)`
            : `كوبون ${found.code} (-${found.value} دج)`
      };
    };

    setIsValidatingPromo(true);
    try {
      const res = await fetch('/api/store/validate-promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: store.id, code: clean, subtotal: productPrice })
      });
      const data = await res.json();
      if (data?.valid) {
        setAppliedPromo({
          code: data.code,
          type: data.type,
          value: Number(data.value) || 0,
          discount: Number(data.discount) || 0,
          reason: data.reason || `كوبون ${data.code}`
        });
        setIsValidatingPromo(false);
        return;
      }
      if (data?.notFoundOnServer) {
        const localRes = validateLocally();
        if (localRes.valid && localRes.code) {
          setAppliedPromo({
            code: localRes.code,
            type: localRes.type!,
            value: localRes.value!,
            minOrder: localRes.minOrder,
            discount: localRes.discount!,
            reason: localRes.reason!
          });
          setIsValidatingPromo(false);
          return;
        }
        setPromoError(localRes.message || 'كود الخصم غير صحيح');
        setIsValidatingPromo(false);
        return;
      }
      setPromoError(data?.message || 'كود الخصم غير صالح');
    } catch {
      const localRes = validateLocally();
      if (localRes.valid && localRes.code) {
        setAppliedPromo({
          code: localRes.code,
          type: localRes.type!,
          value: localRes.value!,
          minOrder: localRes.minOrder,
          discount: localRes.discount!,
          reason: localRes.reason!
        });
      } else {
        setPromoError(localRes.message || 'تعذر التحقق من الكوبون حالياً');
      }
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const scrollToElement = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const offset = 88;
    const y = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  };

  const scrollToElementWhenReady = (id: string) => {
    if (typeof window === 'undefined') return;
    const startedAt = Date.now();
    const attempt = () => {
      const el = document.getElementById(id);
      if (el) {
        const offset = 88;
        const y = el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        window.setTimeout(() => {
          const settled = document.getElementById(id);
          if (!settled) return;
          const nextY = settled.getBoundingClientRect().top + window.scrollY - offset;
          if (Math.abs(window.scrollY - nextY) > 24) {
            window.scrollTo({ top: Math.max(0, nextY), behavior: 'smooth' });
          }
        }, 260);
        return;
      }
      if (Date.now() - startedAt < 1000) {
        window.requestAnimationFrame(attempt);
      }
    };
    window.requestAnimationFrame(attempt);
  };

  useEffect(() => {
    if (isTrackingMode && trackedOrder?.orderNumber) {
      scrollToElementWhenReady('tracking-container');
    }
  }, [isTrackingMode, trackedOrder?.orderNumber]);

  const handleHeaderOrderClick = () => {
    if (isTrackingMode) {
      setNewOrderModalOpen(true);
    } else {
      scrollToElement('form-container');
    }
  };

  const resetToNewOrder = (targetSection: 'form-container' | 'offers-section' = 'form-container') => {
    setIsTrackingMode(false);
    setTrackedOrder(null);
    setUpsellOfferModalData(null);
    setUpsellError(null);
    setUpsellAppliedBanner(null);
    setOrderBumpSelected(false);
    setLastOrderWhatsappUrl('');
    setNewOrderModalOpen(false);
    setOrderPromptModalOpen(false);
    setFullName('');
    setPhone('');
    setFormError(null);
    abandonedSessionIdRef.current = createAbandonedSessionId();
    orderCompletedForSessionRef.current = false;
    lastAbandonedFingerprintRef.current = '';
    scrollToElementWhenReady(targetSection);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setFormError(null);

    // 1. Silent bot honeypot check
    if (botTrapField.trim().length > 0) {
      setFormError('تعذر تأكيد الطلب، يرجى إعادة تحميل الصفحة والمحاولة مجدداً');
      return;
    }

    // 2. Minimum human fill-time guard (blocks instant auto-submit bots)
    const fillTimeMs = Date.now() - formMountedAtRef.current;
    if (fillTimeMs < 1800) {
      setFormError('يرجى مراجعة بياناتك والتأكد منها ثم الضغط على تأكيد الطلب');
      return;
    }

    if (!selectedOffer) {
      setFormError('لا يوجد عرض متاح لهذه الصفحة حالياً');
      return;
    }

    const variantStockCheck = getSelectedVariantsMaxStock(page.variants, selectedVariants);
    const requestedQty = Math.max(1, selectedOffer.quantity || 1);
    if (variantStockCheck.maxStock !== null && variantStockCheck.maxStock < requestedQty) {
      setFormError(
        variantStockCheck.maxStock <= 0
          ? `عذراً، الخيار المحدد (${variantStockCheck.limitingLabel || ''}) نفد من المخزون. يرجى اختيار خيار آخر.`
          : `عذراً، المتبقي من (${variantStockCheck.limitingLabel || ''}) هو ${variantStockCheck.maxStock} قطع فقط.`
      );
      return;
    }

    // 3. Strict validation for visible fields only (respects merchant show/hide settings)
    let cleanName = 'زبون سريع';
    if (showFieldName) {
      const nameCheck = validateCustomerName(fullName);
      if (!nameCheck.valid) {
        setFormError(nameCheck.error || 'يرجى إدخال الاسم الكامل بشكل صحيح');
        return;
      }
      cleanName = nameCheck.cleaned;
    }

    let cleanPhone = 'غير مطلوب';
    if (showFieldPhone) {
      const phoneCheck = validateAlgerianPhone(phone);
      if (!phoneCheck.valid) {
        setFormError(
          phoneCheck.error || 'يرجى إدخال رقم هاتف جزائري حقيقي (10 أرقام يبدأ بـ 05 أو 06 أو 07)'
        );
        return;
      }
      cleanPhone = phoneCheck.normalized;
    }

    const finalWilayaId = showFieldWilaya ? selectedWilaya.id : selectedWilaya?.id || '16';
    const finalWilayaName = showFieldWilaya ? selectedWilaya.nameAr : 'غير محدد';
    const finalCommune = showFieldCommune
      ? showFieldWilaya
        ? selectedCommune
        : customCommuneText.trim()
      : '';

    if (showFieldCommune && !finalCommune) {
      setFormError(showFieldWilaya ? 'يرجى اختيار البلدية' : 'يرجى إدخال البلدية أو المنطقة');
      return;
    }

    // 4. Browser-side duplicate / rapid-spam cooldown guard (3 min per phone+page, max 4 per 30 min per store)
    const cooldownKey = `brightdz_order_cd_${store.id}`;
    const nowTs = Date.now();
    try {
      const rawHistory = localStorage.getItem(cooldownKey);
      const parsedHistory: Array<{ phone: string; pageId: string; ts: number }> = rawHistory
        ? JSON.parse(rawHistory)
        : [];
      const recent30m = Array.isArray(parsedHistory)
        ? parsedHistory.filter(item => item && nowTs - Number(item.ts || 0) < 30 * 60 * 1000)
        : [];
      if (showFieldPhone) {
        const duplicateSamePhone = recent30m.find(
          item => item.phone === cleanPhone && item.pageId === page.id && nowTs - item.ts < 3 * 60 * 1000
        );
        if (duplicateSamePhone) {
          setFormError(
            'تم تسجيل طلبك بالفعل بهذا الرقم قبل قليل! لا حاجة لإعادة الإرسال، ويمكنك متابعة طلبك من خانة التتبع أعلاه.'
          );
          return;
        }
      }
      if (recent30m.length >= 4) {
        setFormError(
          'تم إرسال عدة طلبات متتالية من هذا الجهاز خلال فترة قصيرة. يرجى الانتظار قليلاً أو التواصل معنا عبر واتساب.'
        );
        return;
      }
    } catch {
      // ignore storage errors
    }

    // 5. Optional 1-tap phone confirmation shield (blocks accidental clicks & typos)
    if (
      requirePhoneConfirm &&
      showFieldPhone &&
      confirmedPhoneForSubmitRef.current !== cleanPhone
    ) {
      setPhoneConfirmModalOpen(true);
      return;
    }

    confirmedPhoneForSubmitRef.current = '';
    setPhoneConfirmModalOpen(false);
    submitLockRef.current = true;
    setIsSubmitting(true);
    let res: Awaited<ReturnType<typeof storage.placeOrder>>;
    const chosenBump =
      activeOrderBump && orderBumpSelected
        ? {
            title: activeOrderBump.title,
            price: activeOrderBump.price,
            imageUrl: activeOrderBump.imageUrl
          }
        : undefined;
    const addressParts = [
      showFieldWilaya ? finalWilayaName : '',
      finalCommune
    ].filter(Boolean);
    const formattedAddress = `${addressParts.join(' - ') || 'طلب سريع'}${
      effectiveDeliveryType === 'stop' ? ' (مكتب الشحن Stop Desk)' : ''
    }`;
    try {
      res = await storage.placeOrder({
        storeId: store.id,
        landingPageId: page.id,
        offerId: selectedOffer.id,
        customerName: cleanName,
        customerPhone: cleanPhone,
        wilayaId: finalWilayaId,
        wilayaName: finalWilayaName,
        commune: finalCommune,
        deliveryType: effectiveDeliveryType,
        address: formattedAddress,
        variantLabel: variantSummary || undefined,
        promoCode: promoCodesEnabled ? appliedPromo?.code : undefined,
        discount: activeDiscountAmount,
        discountReason: appliedPromo?.reason,
        orderBump: chosenBump,
        paymentMethod,
        paymentReference: paymentMethod === 'baridimob' ? baridimobTxRef.trim() || undefined : undefined,
        paymentReceiptUrl: paymentMethod === 'baridimob' ? baridimobReceiptUrl || undefined : undefined,
        antiBot: { honeypot: botTrapField, fillTimeMs },
        skipValidation: {
          name: !showFieldName,
          phone: !showFieldPhone
        }
      });
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }

    if (!res.success || !res.order) {
      setFormError(res.error || 'تعذر تسجيل الطلب، يرجى التحقق من البيانات والمحاولة مجدداً');
      return;
    }

    // Record successful submission in browser cooldown cache
    try {
      const rawHistory = localStorage.getItem(cooldownKey);
      const parsedHistory: Array<{ phone: string; pageId: string; ts: number }> = rawHistory
        ? JSON.parse(rawHistory)
        : [];
      const recent = (Array.isArray(parsedHistory) ? parsedHistory : []).filter(
        item => item && nowTs - Number(item.ts || 0) < 30 * 60 * 1000
      );
      recent.push({ phone: cleanPhone, pageId: page.id, ts: nowTs });
      localStorage.setItem(cooldownKey, JSON.stringify(recent.slice(-10)));
    } catch {
      // ignore storage errors
    }

    const orderNum = res.order.orderNumber;
    // Mark current abandoned session as recovered & clean up from "الطلبات المتروكة" sheet
    if (abandonedTimerRef.current) {
      window.clearTimeout(abandonedTimerRef.current);
      abandonedTimerRef.current = null;
    }
    orderCompletedForSessionRef.current = true;
    void storage.markAbandonedOrderRecovered(
      store.id,
      abandonedSessionIdRef.current,
      orderNum,
      effectiveWebhook
    );

    const bumpSuffix = chosenBump ? ` + ${chosenBump.title}` : '';
    const bundleDetails = `${selectedOffer.title}${variantSummary ? ` (${variantSummary})` : ''} (الكمية: ${selectedOffer.quantity})${bumpSuffix}`;
    const finalTotalDisplay =
      activeDiscountAmount > 0 || chosenBump ? grandTotal : res.order.total;

    trackMetaPixelPurchase(effectivePixelId, bundleDetails, finalTotalDisplay, orderNum, {
      storeId: store.id,
      contentId: page.id,
      numItems: (selectedOffer.quantity || 1) + (chosenBump ? 1 : 0),
      tiktokPixelId: effectiveTiktokPixelId,
      customerPhone: cleanPhone,
      customerName: cleanName,
      wilayaName: finalWilayaName,
      eventMode: pixelPurchaseOnlyOnConfirmed ? 'lead' : 'purchase',
      skipTracking: Boolean(res.order.fraudFlags && res.order.fraudFlags.length > 0)
    });

    if (showFieldPhone) {
      triggerAutoOrderWhatsApp({
        storeId: store.id,
        storeName: store.name,
        phone: cleanPhone,
        orderNumber: orderNum,
        customerName: cleanName,
        bundleDetails,
        total: finalTotalDisplay,
        wilayaName: finalWilayaName,
        commune: finalCommune,
        deliveryType: effectiveDeliveryType,
        paymentMethod
      });
    }

    triggerMerchantOrderAlert({
      storeId: store.id,
      storeName: store.name,
      eventType: 'new_order',
      dedupeKey: `${store.id}:order:${orderNum}`,
      orderNumber: orderNum,
      customerName: cleanName,
      customerPhone: cleanPhone,
      wilayaName: finalWilayaName,
      commune: finalCommune,
      deliveryType: effectiveDeliveryType,
      bundleDetails,
      total: finalTotalDisplay,
      paymentMethod
    });

    sendOrderToGoogleSheet(
      effectiveWebhook,
      {
        orderId: orderNum,
        fullName: cleanName,
        phone: cleanPhone,
        wilaya: finalWilayaName,
        commune: finalCommune,
        deliveryType: effectiveDeliveryType,
        orderDetails: bundleDetails,
        statusLabel: 'قيد التأكيد',
        shippingCost: res.order.shippingFee,
        productPrice: combinedProductPrice,
        totalPrice: finalTotalDisplay,
        discount: activeDiscountAmount,
        discountReason: appliedPromo?.reason || '',
        trackingCode: ''
      },
      { storeId: store.id, landingPageId: page.id }
    );

    // Record BaridiMob receipt or redirect to Chargily Pay v2 hosted checkout
    if (paymentMethod === 'baridimob') {
      void platformApi.recordBaridimobOrderPayment({
        storeId: store.id,
        orderNumber: orderNum,
        amountDZD: finalTotalDisplay,
        receiptImageUrl: baridimobReceiptUrl || undefined,
        transactionRef: baridimobTxRef.trim() || undefined
      });
    } else if (paymentMethod === 'chargily') {
      try {
        const baseReturn = `${window.location.origin}${window.location.pathname}`;
        const checkoutRes = await platformApi.createChargilyCheckout({
          storeId: store.id,
          orderNumber: orderNum,
          amountDZD: finalTotalDisplay,
          description: `${store.name} - ${bundleDetails}`,
          successUrl: `${baseReturn}?payment=success&order=${encodeURIComponent(orderNum)}`,
          failureUrl: `${baseReturn}?payment=failed&order=${encodeURIComponent(orderNum)}`
        });
        if (checkoutRes.ok && checkoutRes.checkoutUrl) {
          window.location.href = checkoutRes.checkoutUrl;
          return;
        }
        setFormError(
          checkoutRes.message ||
            `تم تسجيل طلبك رقم #${orderNum} بنجاح، لكن تعذر فتح بوابة الدفع الإلكتروني حالياً. سنتواصل معك لتأكيد التوصيل.`
        );
      } catch {
        setFormError(
          `تم تسجيل طلبك رقم #${orderNum}، وتعذر الاتصال ببوابة الدفع الإلكتروني حالياً.`
        );
      }
    }

    const whatsappUrl = buildOrderConfirmationWhatsAppUrl(
      effectiveWhatsapp,
      store.name,
      {
        orderNumber: orderNum,
        customerName: cleanName,
        bundleDetails,
        deliveryType: effectiveDeliveryType,
        shippingCost: res.order.shippingFee,
        total: finalTotalDisplay,
        wilayaName: finalWilayaName,
        commune: finalCommune
      },
      waTemplates.confirm
    );

    const initialTracked: TrackedOrderState = {
      orderNumber: orderNum,
      landingPageId: page.id,
      customerFirstName: cleanName.split(' ')[0],
      wilayaId: finalWilayaId,
      wilayaName: finalWilayaName,
      commune: finalCommune,
      deliveryType: effectiveDeliveryType,
      bundleLabel: bundleDetails,
      total: finalTotalDisplay,
      status: 'new'
    };

    lastSheetSnapshotRef.current = null;
    setDbEditedInSession(false);
    setIsEditingTrackedOrder(false);
    setTrackedEditError(null);
    setTrackedEditSuccess(null);
    setSuccessModalData(null);
    setUpsellError(null);
    setUpsellAppliedBanner(null);

    if (activePostPurchaseUpsell) {
      setUpsellOfferModalData({
        orderNumber: orderNum,
        bundleDetails,
        subtotal: discountedProductPrice,
        shippingFee: res.order.shippingFee,
        total: finalTotalDisplay,
        customerName: cleanName,
        wilayaName: finalWilayaName,
        commune: finalCommune,
        deliveryType: effectiveDeliveryType,
        whatsappUrl,
        tracked: initialTracked
      });
      return;
    }

    setLastOrderWhatsappUrl(whatsappUrl);
    setTrackedOrder(initialTracked);
    setIsTrackingMode(true);
    scrollToElementWhenReady('tracking-container');
  };

  const handleAcceptPostPurchaseUpsell = async () => {
    if (!upsellOfferModalData || !activePostPurchaseUpsell || isApplyingUpsell) return;
    setUpsellError(null);
    setIsApplyingUpsell(true);
    const res = await storage.appendOrderAddon({
      storeId: store.id,
      orderNumber: upsellOfferModalData.orderNumber,
      kind: 'upsell',
      title: activePostPurchaseUpsell.title,
      price: activePostPurchaseUpsell.price,
      imageUrl: activePostPurchaseUpsell.imageUrl,
      targetLandingPageId: activePostPurchaseUpsell.targetLandingPageId,
      fallbackOrder: {
        bundleLabel: upsellOfferModalData.bundleDetails,
        subtotal: upsellOfferModalData.subtotal,
        shippingFee: upsellOfferModalData.shippingFee,
        total: upsellOfferModalData.total,
        status: 'new'
      }
    });
    setIsApplyingUpsell(false);

    if (!res.success || !res.updated) {
      setUpsellError(res.error || 'تعذر إضافة العرض الإضافي حالياً، يمكنك متابعة طلبك مباشرة');
      return;
    }

    const updatedBundle = res.updated.bundleLabel;
    const updatedSubtotal = res.updated.subtotal;
    const updatedShipping = res.updated.shippingFee;
    const updatedTotal = res.updated.total;

    updateOrderInGoogleSheet(effectiveWebhook, {
      orderId: upsellOfferModalData.orderNumber,
      wilaya: upsellOfferModalData.wilayaName,
      commune: upsellOfferModalData.commune,
      deliveryType: upsellOfferModalData.deliveryType,
      orderDetails: updatedBundle,
      shippingCost: updatedShipping,
      productPrice: updatedSubtotal
    });

    const refreshedWa = buildOrderConfirmationWhatsAppUrl(
      effectiveWhatsapp,
      store.name,
      {
        orderNumber: upsellOfferModalData.orderNumber,
        customerName: upsellOfferModalData.customerName,
        bundleDetails: updatedBundle,
        deliveryType: upsellOfferModalData.deliveryType,
        shippingCost: updatedShipping,
        total: updatedTotal,
        wilayaName: upsellOfferModalData.wilayaName,
        commune: upsellOfferModalData.commune
      },
      waTemplates.confirm
    );

    setDbEditedInSession(true);
    setLastOrderWhatsappUrl(refreshedWa);
    setTrackedOrder({
      ...upsellOfferModalData.tracked,
      bundleLabel: updatedBundle,
      total: updatedTotal
    });
    setUpsellOfferModalData(null);
    setUpsellAppliedBanner('تمت إضافة العرض الإضافي إلى طلبك بنجاح بدون أي مصاريف شحن إضافية');
    setIsTrackingMode(true);
    scrollToElementWhenReady('tracking-container');
  };

  const handleDeclinePostPurchaseUpsell = () => {
    if (!upsellOfferModalData) return;
    setLastOrderWhatsappUrl(upsellOfferModalData.whatsappUrl);
    setTrackedOrder(upsellOfferModalData.tracked);
    setUpsellOfferModalData(null);
    setIsTrackingMode(true);
    scrollToElementWhenReady('tracking-container');
  };

  const handleSearchOrder = async () => {
    setSearchError(null);
    const clean = searchInput.trim().toUpperCase();
    if (!clean) {
      setSearchError('يرجى إدخال رقم الطلب أولاً');
      return;
    }

    setIsSearchingOrder(true);
    const [dbData, sheetData] = await Promise.all([
      storage.trackOrder(clean),
      effectiveWebhook ? fetchOrderFromGoogleSheet(effectiveWebhook, clean) : Promise.resolve(null)
    ]);
    setIsSearchingOrder(false);

    if (!dbData && !sheetData) {
      setSearchError('لم يتم العثور على طلب بهذا الرقم، تأكد من كتابته بشكل صحيح');
      return;
    }

    const hasDbEditAfterCreate =
      Boolean(dbData?.updatedAt && dbData?.createdAt) &&
      new Date(dbData.updatedAt).getTime() - new Date(dbData.createdAt).getTime() > 2500;

    const sheetUpdatedTs = sheetData?.sheetUpdatedAt ? new Date(sheetData.sheetUpdatedAt).getTime() : 0;
    const dbUpdatedTs = dbData?.updatedAt ? new Date(dbData.updatedAt).getTime() : 0;
    const sheetIsNewerThanDb = sheetUpdatedTs > 0 && sheetUpdatedTs > dbUpdatedTs + 1000;

    if (sheetData) {
      lastSheetSnapshotRef.current = {
        bundleLabel: sheetData.bundleLabel,
        wilayaName: sheetData.wilayaName,
        commune: sheetData.commune,
        deliveryType: sheetData.deliveryType,
        total: sheetData.total
      };
    } else {
      lastSheetSnapshotRef.current = null;
    }

    const preferDbDetails = !sheetIsNewerThanDb && hasDbEditAfterCreate && Boolean(dbData);
    const resolvedWilayaName = preferDbDetails
      ? dbData?.wilayaName || sheetData?.wilayaName || ''
      : sheetData?.wilayaName || dbData?.wilayaName || '';
    const matchedWilaya =
      ALGERIA_WILAYAS.find(w => w.id === dbData?.wilayaId) ||
      ALGERIA_WILAYAS.find(w => w.nameAr === resolvedWilayaName);

    setDbEditedInSession(!sheetIsNewerThanDb && hasDbEditAfterCreate);
    setIsEditingTrackedOrder(false);
    setTrackedEditError(null);
    setTrackedEditSuccess(null);
    setTrackedOrder({
      orderNumber: dbData?.orderNumber || sheetData?.orderNumber || clean,
      landingPageId: dbData?.landingPageId || undefined,
      customerFirstName: dbData?.customerFirstName || sheetData?.customerFirstName || 'الزبون الكريم',
      wilayaId: matchedWilaya?.id || dbData?.wilayaId,
      wilayaName: resolvedWilayaName,
      commune: preferDbDetails ? dbData?.commune ?? sheetData?.commune : sheetData?.commune ?? dbData?.commune,
      deliveryType: preferDbDetails
        ? dbData?.deliveryType || sheetData?.deliveryType || 'home'
        : sheetData?.deliveryType || dbData?.deliveryType || 'home',
      bundleLabel: preferDbDetails
        ? dbData?.bundleLabel || sheetData?.bundleLabel || page.title
        : sheetData?.bundleLabel || dbData?.bundleLabel || page.title,
      total: preferDbDetails
        ? Number(dbData?.total || sheetData?.total || 0)
        : Number(sheetData?.total || dbData?.total || 0),
      status: (sheetData?.status || dbData?.status || 'new') as OrderStatus,
      trackingCode: sheetData?.trackingCode || dbData?.trackingCode
    });
    setIsTrackingMode(true);
    scrollToElementWhenReady('tracking-container');
  };

  const handleProceedToTrackingFromSuccess = () => {
    if (!successModalData) return;
    lastSheetSnapshotRef.current = null;
    setDbEditedInSession(false);
    setIsEditingTrackedOrder(false);
    setTrackedEditError(null);
    setTrackedEditSuccess(null);
    setLastOrderWhatsappUrl(successModalData.whatsappUrl);
    setTrackedOrder(successModalData.tracked);
    setSuccessModalData(null);
    setIsTrackingMode(true);
    scrollToElementWhenReady('tracking-container');
  };

  // Poll order status periodically while in tracking mode so DB or Google Sheet updates show live
  useEffect(() => {
    if (!isTrackingMode || !trackedOrder?.orderNumber) return;
    const timer = setInterval(async () => {
      const [fresh, sheetFresh] = await Promise.all([
        storage.trackOrder(trackedOrder.orderNumber),
        effectiveWebhook
          ? fetchOrderFromGoogleSheet(effectiveWebhook, trackedOrder.orderNumber)
          : Promise.resolve(null)
      ]);
      if (fresh || sheetFresh) {
        const prevSheet = lastSheetSnapshotRef.current;
        const sheetDetailsChanged = Boolean(
          sheetFresh &&
            prevSheet &&
            (sheetFresh.bundleLabel !== prevSheet.bundleLabel ||
              sheetFresh.wilayaName !== prevSheet.wilayaName ||
              sheetFresh.commune !== prevSheet.commune ||
              sheetFresh.deliveryType !== prevSheet.deliveryType ||
              sheetFresh.total !== prevSheet.total)
        );
        const sheetFreshTs = sheetFresh?.sheetUpdatedAt ? new Date(sheetFresh.sheetUpdatedAt).getTime() : 0;
        const dbFreshTs = fresh?.updatedAt ? new Date(fresh.updatedAt).getTime() : 0;
        const sheetStrictlyNewer = sheetFreshTs > 0 && sheetFreshTs > dbFreshTs + 1000;

        if (sheetFresh) {
          lastSheetSnapshotRef.current = {
            bundleLabel: sheetFresh.bundleLabel,
            wilayaName: sheetFresh.wilayaName,
            commune: sheetFresh.commune,
            deliveryType: sheetFresh.deliveryType,
            total: sheetFresh.total
          };
        }
        const useDbDetails =
          (!sheetStrictlyNewer && !sheetDetailsChanged && dbEditedInSession && Boolean(fresh)) || !sheetFresh;

        setTrackedOrder(prev => {
          if (!prev) return prev;
          const nextWilayaName = useDbDetails
            ? fresh?.wilayaName || sheetFresh?.wilayaName || prev.wilayaName
            : sheetFresh?.wilayaName || fresh?.wilayaName || prev.wilayaName;
          const matchedW =
            ALGERIA_WILAYAS.find(w => w.id === fresh?.wilayaId) ||
            ALGERIA_WILAYAS.find(w => w.nameAr === nextWilayaName);
          return {
            ...prev,
            landingPageId: fresh?.landingPageId || prev.landingPageId,
            bundleLabel: useDbDetails
              ? fresh?.bundleLabel || sheetFresh?.bundleLabel || prev.bundleLabel
              : sheetFresh?.bundleLabel || fresh?.bundleLabel || prev.bundleLabel,
            wilayaId: matchedW?.id || prev.wilayaId,
            wilayaName: nextWilayaName,
            commune: useDbDetails
              ? fresh?.commune ?? sheetFresh?.commune ?? prev.commune
              : sheetFresh?.commune ?? fresh?.commune ?? prev.commune,
            deliveryType: useDbDetails
              ? fresh?.deliveryType || sheetFresh?.deliveryType || prev.deliveryType
              : sheetFresh?.deliveryType || fresh?.deliveryType || prev.deliveryType,
            status: (sheetFresh?.status || fresh?.status || prev.status) as OrderStatus,
            trackingCode: sheetFresh?.trackingCode || fresh?.trackingCode || prev.trackingCode,
            total: useDbDetails
              ? Number(fresh?.total || sheetFresh?.total || prev.total)
              : Number(sheetFresh?.total || fresh?.total || prev.total)
          };
        });
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [isTrackingMode, trackedOrder?.orderNumber, effectiveWebhook, dbEditedInSession]);

  const editSelectedWilaya = useMemo(
    () => ALGERIA_WILAYAS.find(w => w.id === editWilayaId) || ALGERIA_WILAYAS[15],
    [editWilayaId]
  );

  const editSelectedOffer = useMemo(
    () => editOfferChoices.find(o => o.id === editOfferId) || editOfferChoices[0],
    [editOfferChoices, editOfferId]
  );

  const openTrackedOrderEditor = async () => {
    if (!trackedOrder) return;
    setTrackedEditError(null);
    setTrackedEditSuccess(null);

    let availableOffers = offers;
    if (trackedOrder.landingPageId && trackedOrder.landingPageId !== page.id) {
      const storePages = await storage.getLandingPages(store.id);
      const matchedPage = storePages.find(lp => lp.id === trackedOrder.landingPageId);
      availableOffers = matchedPage?.offers || [];
    }
    setEditOfferChoices(availableOffers);

    const matchedOffer =
      availableOffers.find(o => trackedOrder.bundleLabel === `${o.title} (الكمية: ${o.quantity})`) ||
      availableOffers.find(o => trackedOrder.bundleLabel.includes(o.title)) ||
      availableOffers[0];
    setEditOfferId(matchedOffer?.id || '');

    const matchedWilaya =
      ALGERIA_WILAYAS.find(w => w.id === trackedOrder.wilayaId) ||
      ALGERIA_WILAYAS.find(w => w.nameAr === trackedOrder.wilayaName) ||
      ALGERIA_WILAYAS[15];
    setEditWilayaId(matchedWilaya.id);
    setEditCommune(trackedOrder.commune || matchedWilaya.communes[0] || '');
    setEditDeliveryType(trackedOrder.deliveryType === 'stop' ? 'stop' : 'home');
    setIsEditingTrackedOrder(true);
  };

  const handleSaveTrackedOrderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackedOrder) return;
    setTrackedEditError(null);
    setIsSavingTrackedEdit(true);

    const res = await storage.updateOrderDetails({
      orderNumber: trackedOrder.orderNumber,
      offerId: editOfferId || undefined,
      wilayaId: editWilayaId,
      commune: editCommune,
      deliveryType: editDeliveryType
    });

    setIsSavingTrackedEdit(false);
    if (!res.success || !res.updated) {
      setTrackedEditError(res.error || 'تعذر حفظ التعديلات، حاول مرة أخرى');
      return;
    }

    const u = res.updated;
    setDbEditedInSession(true);
    if (lastSheetSnapshotRef.current) {
      lastSheetSnapshotRef.current = {
        bundleLabel: u.bundleLabel,
        wilayaName: u.wilayaName,
        commune: u.commune,
        deliveryType: u.deliveryType,
        total: u.total
      };
    }

    updateOrderInGoogleSheet(effectiveWebhook, {
      orderId: u.orderNumber,
      wilaya: u.wilayaName,
      commune: u.commune,
      deliveryType: u.deliveryType,
      orderDetails: u.bundleLabel,
      shippingCost: u.shippingFee,
      productPrice: u.subtotal
    });

    setTrackedOrder(prev =>
      prev
        ? {
            ...prev,
            bundleLabel: u.bundleLabel,
            wilayaId: u.wilayaId,
            wilayaName: u.wilayaName,
            commune: u.commune,
            deliveryType: u.deliveryType,
            total: u.total,
            status: u.status
          }
        : prev
    );
    setIsEditingTrackedOrder(false);
    setTrackedEditSuccess('تم تعديل العرض والوجهة بنجاح');
    setTimeout(() => setTrackedEditSuccess(null), 4000);
  };

  const handleCopyOrderNumber = () => {
    if (!trackedOrder?.orderNumber) return;
    navigator.clipboard?.writeText(trackedOrder.orderNumber).then(() => {
      setCopiedOrderId(true);
      setTimeout(() => setCopiedOrderId(false), 2000);
    });
  };

  const trackingStageIndex = (status: OrderStatus): number => {
    if (status === 'new') return 0;
    if (status === 'confirmed') return 1;
    if (status === 'shipping') return 2;
    if (status === 'delivered') return 3;
    return -1;
  };

  useEffect(() => {
    try {
      const key = `viewed_${page.id}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* private mode: count anyway */
    }
    void storage.trackLandingPageView(page.id);
  }, [page.id]);

  const lpHeadFont = useMemo(
    () => findFont(HEADING_FONTS, theme.headingFont || store.storefrontHeadingFont, 'tajawal'),
    [theme.headingFont, store.storefrontHeadingFont]
  );
  const lpBodyFont = useMemo(
    () => findFont(BODY_FONTS, theme.bodyFont || store.storefrontBodyFont, 'tajawal'),
    [theme.bodyFont, store.storefrontBodyFont]
  );

  useEffect(() => {
    loadFonts([lpHeadFont, lpBodyFont]);
  }, [lpHeadFont, lpBodyFont]);

  const mutedTextClass = theme.isDark ? 'text-slate-300' : 'text-slate-600';
  const subtleInputBg = theme.isDark ? 'bg-slate-800 text-white border-slate-700' : 'bg-white text-slate-900 border-slate-300';

  const layoutStyle = resolveLandingLayoutStyle(page);
  const show = (key: LandingPageSectionKey) => isLandingSectionVisible(page, key);
  const isEditorial = layoutStyle === 'editorial_luxury';
  const isDirectSplit = layoutStyle === 'direct_split';
  const isVisualStory = layoutStyle === 'visual_story';

  const heroBlockOrder = useMemo(() => resolveHeroBlockOrder(page), [page]);
  const pageBandOrder = useMemo(() => resolvePageBandOrder(page), [page]);
  const textAlignments = page.integrations?.textAlignments;
  const defaultHeroAlign = isVisualStory ? 'center' : 'right';
  const announcementAlign = resolveTextAlign(textAlignments, 'announcement', 'center');
  const heroMetaAlign = resolveTextAlign(textAlignments, 'heroMeta', defaultHeroAlign);
  const heroTitleAlign = resolveTextAlign(textAlignments, 'heroTitle', defaultHeroAlign);
  const heroDescAlign = resolveTextAlign(textAlignments, 'heroDescription', defaultHeroAlign);
  const orderFormHeaderAlign = resolveTextAlign(textAlignments, 'orderFormHeader', 'center');
  const reviewsHeaderAlign = resolveTextAlign(
    textAlignments,
    'reviewsHeader',
    isEditorial ? 'right' : 'center'
  );
  const faqHeaderAlign = resolveTextAlign(textAlignments, 'faqHeader', 'center');
  const footerAlign = resolveTextAlign(textAlignments, 'footer', 'center');

  const showAnnouncement = show('announcementBar');
  const showHeader = show('header');
  const showBadge = show('badge');
  const showHeroRating = show('heroRating');
  const showUrgencyBar = show('urgencyBar');
  const showGalleryThumbnails = show('galleryThumbnails');
  const showOffersSection = show('offersSection');
  const showHeroCta = show('heroCta');
  const showReviewsSection = show('reviewsSection') && (page.reviews || []).length > 0;
  const showOrderTracker = show('orderTracker');
  const showOrderForm = show('orderForm');
  const showFaqSection = show('faqSection') && activeFaqs.length > 0;
  const showDetailImages = show('detailImagesSection') && !isTrackingMode && detailImages.length > 0;
  const showFooter = show('footer');
  const showStickyBar = show('stickyOrderBar') && showOrderForm;

  const hasOrderBandContent =
    isTrackingMode ||
    isDirectSplit ||
    showOrderForm ||
    showOrderTracker ||
    showFaqSection ||
    (isVisualStory && showOffersSection);

  // Subtle Live Social Proof Toast State (respects >=10s dwell, dismissible, never an arrival popup)
  const socialProofCfg = page.integrations?.socialProof;
  const socialProofEntries = useMemo(() => {
    if (!socialProofCfg?.enabled) return [];
    const list: Array<{ id: string; name: string; wilaya: string; timeAgo: string }> = [];
    try {
      const localOrders = storage.getLocalOrders(store.id) || [];
      const recentValid = localOrders
        .filter(o => o && o.status !== 'cancelled' && (!o.landingPageId || o.landingPageId === page.id))
        .slice(0, 5);
      recentValid.forEach(o => {
        const firstName = (o.customerName || '').trim().split(/\s+/)[0] || '';
        if (!firstName || firstName === 'زبون') return;
        const mins = Math.max(2, Math.round((Date.now() - new Date(o.createdAt).getTime()) / 60000));
        const timeAgo =
          mins < 60
            ? locale === 'fr'
              ? `il y a ${mins} min`
              : `منذ ${mins} دقيقة`
            : mins < 1440
            ? locale === 'fr'
              ? `il y a ${Math.floor(mins / 60)} h`
              : `منذ ${Math.floor(mins / 60)} ساعة`
            : locale === 'fr'
            ? 'récemment'
            : 'مؤخراً';
        const wObj = ALGERIA_WILAYAS.find(w => w.id === o.wilayaId || w.nameAr === o.wilayaName);
        const wLabel = wObj ? (locale === 'fr' ? wObj.nameFr : wObj.nameAr) : o.wilayaName || '';
        if (wLabel) {
          list.push({ id: `real-${o.id}`, name: firstName, wilaya: wLabel, timeAgo });
        }
      });
    } catch {
      // ignore local order read errors
    }
    (socialProofCfg.customEntries || []).forEach(entry => {
      if (!entry?.name?.trim()) return;
      const wObj = ALGERIA_WILAYAS.find(w => w.nameAr === entry.wilaya || w.nameFr === entry.wilaya);
      const wLabel = wObj ? (locale === 'fr' ? wObj.nameFr : wObj.nameAr) : entry.wilaya || '';
      list.push({
        id: entry.id,
        name: entry.name.trim(),
        wilaya: wLabel,
        timeAgo: entry.timeAgo?.trim() || (locale === 'fr' ? 'récemment' : 'منذ دقائق')
      });
    });
    return list;
  }, [socialProofCfg, store.id, page.id, locale]);

  const [socialProofIdx, setSocialProofIdx] = useState(0);
  const [socialProofVisible, setSocialProofVisible] = useState(false);
  const [socialProofDismissed, setSocialProofDismissed] = useState(false);

  useEffect(() => {
    if (!socialProofCfg?.enabled || socialProofEntries.length === 0 || socialProofDismissed) {
      setSocialProofVisible(false);
      return;
    }
    const initialDelayMs = Math.max(10, socialProofCfg.delaySeconds ?? 10) * 1000;
    let hideTimer: number | null = null;
    let cycleTimer: number | null = null;

    const showCycle = () => {
      setSocialProofVisible(true);
      hideTimer = window.setTimeout(() => {
        setSocialProofVisible(false);
        setSocialProofIdx(prev => (prev + 1) % socialProofEntries.length);
      }, 5200);
    };

    const startTimer = window.setTimeout(() => {
      showCycle();
      cycleTimer = window.setInterval(showCycle, 18000);
    }, initialDelayMs);

    return () => {
      window.clearTimeout(startTimer);
      if (hideTimer) window.clearTimeout(hideTimer);
      if (cycleTimer) window.clearInterval(cycleTimer);
    };
  }, [socialProofCfg?.enabled, socialProofCfg?.delaySeconds, socialProofEntries.length, socialProofDismissed]);

  // Reusable Media Gallery Showcase (supports product video + variant-linked photos + editorial vertical rail)
  const renderMediaGallery = () => {
    const hasMediaThumbnails = allGallery.length > 1 || Boolean(parsedProductVideo);
    const useVerticalEditorialRail = isEditorial && showGalleryThumbnails && hasMediaThumbnails;
    const isVideoActive = Boolean(isPlayingVideo && parsedProductVideo);
    const frameHeightClass = isEditorial
      ? 'h-[390px] sm:h-[500px]'
      : isVisualStory
      ? 'h-[320px] sm:h-[460px] lg:h-[520px]'
      : 'h-[360px] sm:h-[440px]';
    const frameRadiusClass = isEditorial ? 'rounded-sm border shadow-md' : 'rounded-2xl border-4 shadow-xl';

    return (
      <div className={useVerticalEditorialRail ? 'flex flex-col sm:flex-row gap-3 items-stretch' : 'space-y-4'}>
        {useVerticalEditorialRail && (
          <div className="flex sm:flex-col items-center justify-center sm:justify-start gap-2 order-2 sm:order-1 sm:w-20 shrink-0 overflow-x-auto sm:overflow-visible">
            {allGallery.map((imgUrl, idx) => {
              const isSelected = !isVideoActive && activeImage === imgUrl;
              return (
                <button
                  key={`ed-thumb-${idx}`}
                  type="button"
                  onClick={() => selectGalleryIndex(idx)}
                  className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-sm overflow-hidden focus:outline-none cursor-pointer shrink-0 border transition-all"
                  style={{
                    backgroundColor: theme.surfaceColor,
                    borderColor: isSelected ? theme.primaryColor : theme.borderColor
                  }}
                >
                  <SmartImage
                    src={imgUrl}
                    alt={`${page.title} ${idx + 1}`}
                    priority="low"
                    sizes="80px"
                    fallback={
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <ImageOff className="w-4 h-4" />
                      </div>
                    }
                    className={`w-full h-full object-cover transition-opacity duration-200 ${
                      isSelected ? 'opacity-100' : 'opacity-65 hover:opacity-100'
                    }`}
                  />
                </button>
              );
            })}
            {parsedProductVideo && (
              <button
                type="button"
                onClick={() => setIsPlayingVideo(true)}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-sm border flex flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer shrink-0 transition-all"
                style={{
                  backgroundColor: isVideoActive ? theme.primaryColor : theme.softTintColor,
                  borderColor: isVideoActive ? theme.primaryColor : theme.borderColor,
                  color: isVideoActive ? '#ffffff' : theme.primaryColor
                }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{tr.videoLabel}</span>
              </button>
            )}
          </div>
        )}

        <div
          tabIndex={0}
          onKeyDown={e => {
            if (isVideoActive || allGallery.length <= 1) return;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              selectGalleryIndex(activeGalleryIndex + 1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              selectGalleryIndex(activeGalleryIndex - 1);
            }
          }}
          onPointerDown={e => {
            if (isVideoActive) return;
            if ((e.target as HTMLElement).closest('button')) return;
            if (!activeImage || imgError) return;
            gallerySwipeRef.current = {
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              moved: false
            };
            setIsGalleryDragging(true);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore capture failure
            }
          }}
          onPointerMove={e => {
            if (isVideoActive) return;
            const swipe = gallerySwipeRef.current;
            if (!swipe || swipe.pointerId !== e.pointerId) return;
            const dx = e.clientX - swipe.startX;
            const dy = e.clientY - swipe.startY;
            if (!swipe.moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
              gallerySwipeRef.current = null;
              setIsGalleryDragging(false);
              setGalleryDragX(0);
              return;
            }
            if (Math.abs(dx) > 8) swipe.moved = true;
            if (allGallery.length > 1) {
              setGalleryDragX(Math.max(-140, Math.min(140, dx)));
            }
          }}
          onPointerUp={e => {
            if (isVideoActive) return;
            const swipe = gallerySwipeRef.current;
            if (!swipe || swipe.pointerId !== e.pointerId) return;
            const dx = e.clientX - swipe.startX;
            const wasMoved = swipe.moved;
            gallerySwipeRef.current = null;
            setIsGalleryDragging(false);
            setGalleryDragX(0);
            if (allGallery.length > 1 && Math.abs(dx) >= 45) {
              if (dx > 0) {
                selectGalleryIndex(activeGalleryIndex + 1);
              } else {
                selectGalleryIndex(activeGalleryIndex - 1);
              }
            } else if (!wasMoved && activeImage && !imgError) {
              setLightboxZoom(1);
              setLightboxPan({ x: 0, y: 0 });
              setLightboxOpen(true);
            }
          }}
          onPointerCancel={() => {
            gallerySwipeRef.current = null;
            setIsGalleryDragging(false);
            setGalleryDragX(0);
          }}
          className={`group relative overflow-hidden w-full flex-1 ${frameHeightClass} ${frameRadiusClass} ${
            useVerticalEditorialRail ? 'order-1 sm:order-2' : ''
          } flex items-center justify-center select-none focus:outline-none focus:ring-2 focus:ring-emerald-500/60 ${
            isVideoActive
              ? 'bg-black'
              : allGallery.length > 1
              ? isGalleryDragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : activeImage && !imgError
              ? 'cursor-zoom-in'
              : ''
          }`}
          style={{
            backgroundColor: isVideoActive ? '#000000' : theme.surfaceColor,
            borderColor: isEditorial ? theme.borderColor : theme.surfaceColor,
            touchAction: isVideoActive ? 'auto' : 'pan-y'
          }}
        >
          {isVideoActive && parsedProductVideo ? (
            <div className="w-full h-full relative bg-black">
              {parsedProductVideo.kind === 'direct' ? (
                <video
                  src={parsedProductVideo.src}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <iframe
                  src={parsedProductVideo.embedUrl}
                  title={page.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              )}
              <button
                type="button"
                onClick={() => setIsPlayingVideo(false)}
                className="absolute top-3 right-3 z-20 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/85 text-white text-xs font-bold flex items-center gap-1.5 backdrop-blur-sm cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{tr.backToPhotos}</span>
              </button>
            </div>
          ) : (
            <>
              {showBadge && page.badgeText && !isVisualStory && !isEditorial && (
                <span
                  className={`absolute top-4 ${isLtr ? 'left-4' : 'right-4'} z-10 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1 pointer-events-none`}
                  style={{ backgroundColor: theme.accentColor }}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{page.badgeText}</span>
                </span>
              )}

              {activeImage && !imgError ? (
                <div
                  className={`w-full h-full ${isGalleryDragging ? '' : 'transition-transform duration-200 ease-out'}`}
                  style={{
                    transform: galleryDragX !== 0 ? `translate3d(${galleryDragX}px, 0, 0)` : undefined
                  }}
                >
                  <SmartImage
                    src={activeImage}
                    alt={page.title}
                    eager
                    priority="high"
                    sizes="(max-width: 1024px) 100vw, 55vw"
                    onFinalError={() => setImgError(true)}
                    fallback={
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <ImageOff className="w-10 h-10" />
                        <span className="text-xs">{tr.productImage}</span>
                      </div>
                    }
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <ImageOff className="w-10 h-10" />
                  <span className="text-xs">{tr.productImage}</span>
                  {activeImage && (
                    <button
                      type="button"
                      onClick={() => setImgError(false)}
                      className="mt-1 px-3 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                      style={{ borderColor: theme.borderColor, color: theme.primaryColor }}
                    >
                      {tr.reloadImage}
                    </button>
                  )}
                </div>
              )}

              {allGallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => selectGalleryIndex(activeGalleryIndex - 1)}
                    aria-label="الصورة السابقة"
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-sm flex items-center justify-center shadow-md transition-all cursor-pointer active:scale-95"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectGalleryIndex(activeGalleryIndex + 1)}
                    aria-label="الصورة التالية"
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-sm flex items-center justify-center shadow-md transition-all cursor-pointer active:scale-95"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </>
              )}

              {activeImage && !imgError && (
                <div className="absolute bottom-3 inset-x-3 z-10 flex items-center justify-between pointer-events-none">
                  {allGallery.length > 1 ? (
                    <span
                      className="px-2.5 py-1 rounded-full bg-black/55 text-white text-[11px] font-bold tabular-nums backdrop-blur-sm"
                      dir="ltr"
                    >
                      {activeGalleryIndex + 1} / {allGallery.length}
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    {parsedProductVideo && (
                      <button
                        type="button"
                        onClick={() => setIsPlayingVideo(true)}
                        className="px-2.5 py-1.5 rounded-full text-white text-[11px] font-bold flex items-center gap-1 shadow-md transition-transform active:scale-95 cursor-pointer"
                        style={{ backgroundColor: theme.primaryColor }}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{tr.videoLabel}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxZoom(1);
                        setLightboxPan({ x: 0, y: 0 });
                        setLightboxOpen(true);
                      }}
                      aria-label={tr.zoom}
                      className="px-2.5 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-[11px] font-bold backdrop-blur-sm flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{tr.zoom}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {!useVerticalEditorialRail && showGalleryThumbnails && hasMediaThumbnails && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {allGallery.map((imgUrl, idx) => {
              const isSelected = !isVideoActive && activeImage === imgUrl;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => selectGalleryIndex(idx)}
                  className={`relative rounded-xl overflow-hidden shadow-sm focus:outline-none cursor-pointer shrink-0 ${
                    allGallery.length >= 5
                      ? 'w-[calc(20%-6.4px)]'
                      : 'w-[calc(25%-6px)] sm:w-[22%] max-w-[120px]'
                  }`}
                  style={{ backgroundColor: theme.surfaceColor }}
                >
                  <SmartImage
                    src={imgUrl}
                    alt={`${page.title} ${idx + 1}`}
                    priority="low"
                    sizes="(max-width: 1024px) 25vw, 12vw"
                    fallback={
                      <div className="w-full h-16 flex items-center justify-center text-slate-300">
                        <ImageOff className="w-4 h-4" />
                      </div>
                    }
                    className={`w-full h-16 object-cover transition-opacity duration-200 ${
                      isSelected ? 'opacity-100' : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                  {isSelected && (
                    <span
                      className="absolute inset-0 rounded-xl border-2 pointer-events-none"
                      style={{ borderColor: theme.primaryColor }}
                    />
                  )}
                </button>
              );
            })}
            {parsedProductVideo && (
              <button
                type="button"
                onClick={() => setIsPlayingVideo(true)}
                className="w-[calc(25%-6px)] sm:w-[22%] max-w-[120px] h-16 rounded-xl border-2 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer shrink-0 transition-all"
                style={{
                  backgroundColor: isVideoActive ? theme.primaryColor : theme.softTintColor,
                  borderColor: isVideoActive ? theme.primaryColor : theme.borderColor,
                  color: isVideoActive ? '#ffffff' : theme.primaryColor
                }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{tr.videoLabel}</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // Reusable Product Variants Selector with Color Swatch, Linked Photo Switching & Per-Option Stock
  const renderVariantSelectors = (compact = false) => {
    const vars = page.variants || [];
    if (vars.length === 0) return null;
    return (
      <div className={compact ? 'space-y-2.5 pt-2' : 'space-y-3'}>
        {vars.map(v => {
          const activeOpt = selectedVariants[v.name] || v.options?.[0] || '';
          const activeOptStock = getOptionStock(v, activeOpt);
          return (
            <div key={v.id} className="space-y-1.5">
              <label className="block text-xs font-bold flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" style={{ color: theme.primaryColor }} />
                  <span>
                    {v.name}:{' '}
                    <span style={{ color: theme.primaryColor }}>{activeOpt}</span>
                  </span>
                </span>
                {activeOptStock !== null && activeOptStock > 0 && activeOptStock <= 5 && (
                  <span className="text-[10px] font-bold text-amber-600 tabular-nums">
                    {tr.optionStockLeft(activeOptStock)}
                  </span>
                )}
              </label>
              <div className="flex flex-wrap gap-2">
                {v.options.map(opt => {
                  const isPicked = activeOpt === opt;
                  const optImg = v.optionImages?.[opt];
                  const optColor = v.optionColors?.[opt];
                  const optStock = getOptionStock(v, opt);
                  const soldOut = optStock !== null && optStock <= 0;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={soldOut}
                      onClick={() => handleSelectVariantOption(v, opt)}
                      className={`${
                        compact ? 'px-2.5 py-1.5 rounded-lg' : 'px-3 py-2 rounded-xl'
                      } border-2 text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                        soldOut
                          ? 'opacity-45 cursor-not-allowed line-through'
                          : 'cursor-pointer active:scale-[0.97]'
                      }`}
                      style={{
                        borderColor: soldOut
                          ? theme.borderColor
                          : isPicked
                            ? theme.primaryColor
                            : theme.borderColor,
                        backgroundColor: soldOut
                          ? theme.surfaceColor
                          : isPicked
                            ? theme.softTintColor
                            : theme.surfaceColor,
                        color: soldOut
                          ? theme.textColor
                          : isPicked
                            ? theme.primaryColor
                            : theme.textColor
                      }}
                    >
                      {optColor && (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0 shadow-xs"
                          style={{ backgroundColor: optColor }}
                        />
                      )}
                      {optImg && (
                        <img
                          src={optImg}
                          alt={opt}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded object-cover border border-black/10 shrink-0"
                        />
                      )}
                      <span>{opt}</span>
                      {soldOut && (
                        <span className="no-underline text-[9px] font-black text-rose-600 px-1 rounded bg-rose-50">
                          {tr.soldOutShort}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Reusable Interactive Bundle / Offers List
  const renderOffersList = () => {
    if (!showOffersSection) return null;
    return (
      <div className="space-y-2.5 pt-1">
        <label className="block text-xs font-bold">{tr.chooseOffer}</label>

        {isEditorial ? (
          <div className="divide-y border-y" style={{ borderColor: theme.borderColor }}>
            {offers.map(offer => {
              const isActive = selectedOffer?.id === offer.id;
              return (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => setSelectedOfferId(offer.id)}
                  className={`w-full py-4 px-2 flex items-center justify-between gap-3 ${
                    isLtr ? 'text-left' : 'text-right'
                  } cursor-pointer transition-colors`}
                  style={{
                    backgroundColor: isActive ? theme.softTintColor : 'transparent'
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0"
                      style={{ borderColor: theme.primaryColor }}
                    >
                      <span
                        className={`w-2 h-2 rounded-full transition-transform ${
                          isActive ? 'scale-100' : 'scale-0'
                        }`}
                        style={{ backgroundColor: theme.primaryColor }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                        <span>{offer.title}</span>
                        {offer.badge && (
                          <span className="text-[11px] font-semibold" style={{ color: theme.accentColor }}>
                            · {offer.badge}
                          </span>
                        )}
                      </div>
                      <p className={`text-xs ${mutedTextClass}`}>{offer.subtitle}</p>
                    </div>
                  </div>
                  <div className={`${isLtr ? 'text-right' : 'text-left'} shrink-0 tabular-nums`}>
                    <span className="font-extrabold text-base block" style={{ color: theme.primaryColor }}>
                      {formatDZD(offer.price)}
                    </span>
                    {offer.comparePrice && offer.comparePrice > offer.price && (
                      <span className="text-xs text-slate-400 line-through block">
                        {formatDZD(offer.comparePrice)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          offers.map(offer => {
            const isActive = selectedOffer?.id === offer.id;
            return (
              <div
                key={offer.id}
                onClick={() => setSelectedOfferId(offer.id)}
                className="p-3.5 rounded-xl border-2 flex items-center justify-between cursor-pointer transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.985] relative overflow-hidden"
                style={{
                  backgroundColor: isActive ? theme.softTintColor : theme.surfaceColor,
                  borderColor: isActive ? theme.primaryColor : theme.borderColor,
                  boxShadow: isActive ? '0 8px 20px -6px rgba(0, 0, 0, 0.12)' : 'none'
                }}
              >
                {offer.badge && (
                  <span
                    className={`absolute top-0 ${
                      isLtr ? 'right-0 rounded-bl-lg' : 'left-0 rounded-br-lg'
                    } text-white text-[10px] px-2.5 py-0.5 font-bold`}
                    style={{ backgroundColor: theme.accentColor }}
                  >
                    {offer.badge}
                  </span>
                )}

                <div className="flex items-center gap-3">
                  <div
                    className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0"
                    style={{ borderColor: theme.primaryColor }}
                  >
                    <div
                      className={`w-2.5 h-2.5 rounded-full transition-transform duration-150 ${
                        isActive ? 'scale-100' : 'scale-0'
                      }`}
                      style={{ backgroundColor: theme.primaryColor }}
                    />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm">{offer.title}</h4>
                    <p className={`text-[11px] ${mutedTextClass}`}>{offer.subtitle}</p>
                  </div>
                </div>

                <div className={`${isLtr ? 'text-right' : 'text-left'} shrink-0 tabular-nums`}>
                  <span className="font-black text-sm sm:text-base block" style={{ color: theme.primaryColor }}>
                    {formatDZD(offer.price)}
                  </span>
                  {offer.comparePrice && offer.comparePrice > offer.price && (
                    <span className="text-[11px] text-slate-400 line-through block">
                      {formatDZD(offer.comparePrice)}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Interactive variant swatches above the fold so shoppers see photos switch immediately */}
        {renderVariantSelectors(true)}
      </div>
    );
  };

  // Reusable Customer Reviews Section
  const renderReviewsSection = () => {
    if (!showReviewsSection) return null;
    return (
      <section
        className="py-12 border-t"
        style={{
          backgroundColor: theme.bgColor,
          borderColor: theme.borderColor
        }}
      >
        <div className="max-w-6xl mx-auto px-4 space-y-6">
          <div
            className={`space-y-1.5 ${isEditorial ? 'border-b pb-5' : ''} ${textAlignClass(reviewsHeaderAlign)}`}
            style={{ borderColor: theme.borderColor }}
          >
            <div className="inline-flex items-center gap-1 text-amber-400">
              {[0, 1, 2, 3, 4].map(i => (
                <Star key={i} className="w-4 h-4 fill-amber-400" />
              ))}
            </div>
            <h2 className="text-xl sm:text-2xl font-black">{tr.reviewsTitle}</h2>
            <p className={`text-xs ${mutedTextClass}`}>{tr.reviewsSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(page.reviews || []).map(rev => (
              <div
                key={rev.id}
                className={`p-5 border space-y-3 ${isEditorial ? 'rounded-sm' : 'rounded-2xl shadow-sm'}`}
                style={{
                  backgroundColor: theme.surfaceColor,
                  borderColor: theme.borderColor
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs text-white shrink-0"
                      style={{ backgroundColor: theme.primaryColor }}
                    >
                      {rev.author.slice(0, 1)}
                    </div>
                    <div>
                      <div className="font-bold text-xs flex items-center gap-1.5 flex-wrap">
                        <span>{rev.author}</span>
                        {rev.verifiedOrderNumber && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold"
                            style={{
                              backgroundColor: theme.softTintColor,
                              color: theme.primaryColor
                            }}
                          >
                            <ShieldCheck className="w-2.5 h-2.5" />
                            <span>{locale === 'fr' ? 'Achat vérifié' : 'مشتري موثّق'}</span>
                          </span>
                        )}
                      </div>
                      {rev.wilaya && (
                        <div className={`text-[10px] flex items-center gap-0.5 ${mutedTextClass}`}>
                          <MapPin className="w-3 h-3" />
                          <span>{rev.wilaya}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-400 shrink-0">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${
                          idx < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs leading-relaxed opacity-90">{rev.comment}</p>
                {rev.photoUrl && (
                  <button
                    type="button"
                    onClick={() => setReviewLightboxPhoto(rev.photoUrl!)}
                    className="block w-full overflow-hidden rounded-xl border group cursor-pointer"
                    style={{ borderColor: theme.borderColor }}
                  >
                    <img
                      src={rev.photoUrl}
                      alt={`${rev.author} - ${page.title}`}
                      loading="lazy"
                      className="w-full h-44 object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Reusable Detail Images Showcase
  const renderDetailImagesSection = () => {
    if (!showDetailImages) return null;
    return (
      <section
        ref={detailImagesSectionRef}
        aria-label={`صور تعريفية لـ ${page.title}`}
        className="w-full max-w-full overflow-x-clip flex flex-col p-0 m-0 leading-none"
        style={{ backgroundColor: theme.bgColor }}
      >
        {detailImages.map((imgUrl, idx) => (
          <div key={`${idx}-${imgUrl.slice(0, 48)}`} className="w-full p-0 m-0 leading-none">
            <SmartImage
              src={imgUrl}
              alt={`${page.title} - صورة تعريفية ${idx + 1}`}
              priority="low"
              className="block w-full h-auto m-0 p-0 select-none"
            />
          </div>
        ))}
      </section>
    );
  };

  // Reusable 3-Guarantees Trust Row (used in Editorial, Direct Split & Visual Story)
  const renderGuaranteesRow = (compact = false) => {
    const icons = [Truck, ShieldCheck, RefreshCw];
    return (
      <div
        className={`grid ${compact ? 'grid-cols-3 gap-2.5 pt-3 border-t' : 'grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t'}`}
        style={{ borderColor: theme.borderColor }}
      >
        {tr.guarantees.map((g, idx) => {
          const GIcon = icons[idx] || ShieldCheck;
          return (
            <div key={g.title} className={compact ? 'space-y-1' : 'flex items-start gap-3'}>
              <GIcon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.primaryColor }} />
              <div>
                <div className="text-xs font-bold">{g.title}</div>
                {!compact && <div className={`text-[11px] mt-0.5 ${mutedTextClass}`}>{g.desc}</div>}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const getBandOrderIndex = (bandKey: LandingPageBandKey) => {
    const idx = pageBandOrder.indexOf(bandKey);
    return idx >= 0 ? idx : 99;
  };

  // Reusable Hero Block Renderer (supports merchant custom vertical order & horizontal text alignment)
  const renderHeroBlock = (
    blockKey: LandingPageHeroBlockKey,
    variant: 'standard' | 'direct_split' | 'visual_story'
  ) => {
    switch (blockKey) {
      case 'rating': {
        if (variant === 'visual_story') {
          if (!showBadge && !showHeroRating) return null;
          return (
            <div key="hero-rating" className="space-y-3">
              {showBadge && (
                <div
                  className={`flex items-center gap-2 text-xs font-bold tracking-wide ${rtlFlexJustifyClass(heroMetaAlign)}`}
                  style={{ color: theme.primaryColor }}
                >
                  <span>{page.category}</span>
                  {page.badgeText && (
                    <>
                      <span>·</span>
                      <span>{page.badgeText}</span>
                    </>
                  )}
                </div>
              )}
              {showHeroRating && (
                <div className={`flex items-center gap-1.5 text-amber-400 ${rtlFlexJustifyClass(heroMetaAlign)}`}>
                  {[0, 1, 2, 3, 4].map(i => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                  <span className={`text-xs font-semibold mr-1 ${mutedTextClass}`}>
                    {tr.excellentRating}
                  </span>
                </div>
              )}
            </div>
          );
        }

        const hasStockWarn =
          showUrgencyBar &&
          page.integrations?.urgency?.showStock !== false &&
          page.stock <= (page.integrations?.urgency?.stockThreshold ?? 5);

        if (!isEditorial && !showHeroRating && !hasStockWarn) return null;
        return (
          <div key="hero-rating" className="space-y-2">
            {isEditorial && variant === 'standard' && (
              <div
                className={`flex items-center gap-2 text-xs font-semibold tracking-wide opacity-80 ${rtlFlexJustifyClass(heroMetaAlign)}`}
              >
                <span className="inline-block w-6 h-[2px]" style={{ backgroundColor: theme.primaryColor }} />
                <span>{page.category}</span>
                {showBadge && page.badgeText && (
                  <>
                    <span>·</span>
                    <span style={{ color: theme.primaryColor }}>{page.badgeText}</span>
                  </>
                )}
              </div>
            )}

            {(showHeroRating || hasStockWarn) && (
              <div
                className={`flex flex-wrap items-center gap-2 ${
                  heroMetaAlign === 'right' && hasStockWarn
                    ? 'justify-between'
                    : rtlFlexJustifyClass(heroMetaAlign)
                }`}
              >
                {showHeroRating && (
                  <div className="flex items-center gap-1 text-amber-500">
                    {[0, 1, 2, 3, 4].map(i => (
                      <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                    {(!isEditorial || variant === 'direct_split') && (
                      <span className={`text-xs font-semibold mr-1 ${mutedTextClass}`}>
                        {page.category}
                      </span>
                    )}
                  </div>
                )}
                {hasStockWarn && (
                  <span className="text-xs font-bold" style={{ color: theme.accentColor }}>
                    {page.stock === 0 ? tr.outOfStock : tr.leftInStock(page.stock)}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'urgency':
        if (!showUrgencyBar || variant === 'visual_story') return null;
        return (
          <div key="hero-urgency">
            <UrgencyCountdown
              endsAt={page.integrations?.urgency?.countdownEndsAt}
              text={page.integrations?.urgency?.countdownText}
              accent={theme.accentColor}
              onAccent="#ffffff"
            />
          </div>
        );

      case 'title':
        return (
          <h1
            key="hero-title"
            className={`${
              variant === 'visual_story'
                ? 'text-3xl sm:text-5xl font-black leading-[1.15] tracking-tight'
                : isEditorial
                ? 'text-3xl sm:text-4xl font-extrabold leading-tight'
                : 'text-2xl sm:text-3xl font-extrabold leading-tight'
            } text-balance ${textAlignClass(heroTitleAlign)}`}
          >
            {page.title}{' '}
            {page.highlightTitle && (
              <span className={variant === 'standard' ? 'block sm:inline' : ''} style={{ color: theme.primaryColor }}>
                {page.highlightTitle}
              </span>
            )}
          </h1>
        );

      case 'description':
        return (
          <p
            key="hero-description"
            className={`${
              variant === 'direct_split' ? 'text-sm' : 'text-sm sm:text-base'
            } leading-relaxed ${mutedTextClass} ${
              variant === 'visual_story' && heroDescAlign === 'center' ? 'max-w-2xl mx-auto' : ''
            } ${textAlignClass(heroDescAlign)}`}
          >
            {page.description}
          </p>
        );

      case 'offers':
        if (variant !== 'standard') return null;
        return <React.Fragment key="hero-offers">{renderOffersList()}</React.Fragment>;

      case 'cta':
        if (!showHeroCta || !showOrderForm || variant === 'direct_split') return null;
        if (variant === 'visual_story') {
          return (
            <div
              key="hero-cta"
              className={`pt-2 flex flex-wrap items-center gap-4 ${rtlFlexJustifyClass(heroTitleAlign)}`}
            >
              <div className={`tabular-nums ${isLtr ? 'text-left' : 'text-right'}`}>
                <span className={`text-[11px] block ${mutedTextClass}`}>{tr.startingFrom}</span>
                <span className="text-2xl sm:text-3xl font-black" style={{ color: theme.primaryColor }}>
                  {formatDZD(productPrice)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => scrollToElement('form-container')}
                className="px-7 py-3.5 rounded-xl text-white font-extrabold text-sm sm:text-base shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: theme.primaryColor }}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{tr.goToOffersCta}</span>
              </button>
            </div>
          );
        }
        return (
          <div
            key="hero-cta"
            className={isEditorial ? 'pt-3 space-y-3' : 'p-4 rounded-2xl border space-y-3'}
            style={
              isEditorial
                ? undefined
                : {
                    backgroundColor: theme.softTintColor,
                    borderColor: theme.borderColor
                  }
            }
          >
            <div className="flex items-baseline justify-between">
              <span className={`text-xs font-bold ${mutedTextClass}`}>{tr.selectedPriceNow}</span>
              <span
                className="text-2xl font-black tabular-nums inline-block"
                style={{ color: theme.primaryColor }}
              >
                {formatDZD(productPrice)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => scrollToElement('form-container')}
              className={`w-full py-3.5 px-6 text-white font-extrabold text-sm sm:text-base text-center shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer ${
                isEditorial ? 'rounded-full' : 'rounded-xl'
              }`}
              style={{ backgroundColor: theme.primaryColor }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{tr.heroOrderCta}</span>
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  // Reusable Dynamic Order Form Fields Renderer (honors show/hide, custom order, and delivery modes)
  const renderDynamicOrderFields = () => {
    const visibleKeys = orderFormCfg.fieldOrder.filter(k => orderFormCfg.fields[k]);
    const nodes: React.ReactNode[] = [];

    for (let i = 0; i < visibleKeys.length; i++) {
      const key = visibleKeys[i];
      const nextKey = visibleKeys[i + 1];

      // Keep Wilaya + Commune side-by-side when both are visible & adjacent
      if (key === 'wilaya' && nextKey === 'commune') {
        nodes.push(
          <div key="wilaya-commune-pair" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr.wilayaLabel} <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={selectedWilayaId}
                onChange={e => setSelectedWilayaId(e.target.value)}
                className={`w-full p-3.5 rounded-xl border text-sm focus:outline-none ${subtleInputBg}`}
              >
                {ALGERIA_WILAYAS.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.code} - {isLtr ? w.nameFr : w.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr.communeLabel} <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={selectedCommune}
                onChange={e => setSelectedCommune(e.target.value)}
                className={`w-full p-3.5 rounded-xl border text-sm focus:outline-none ${subtleInputBg}`}
              >
                {selectedWilaya.communes.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        );
        i++;
        continue;
      }

      if (key === 'fullName') {
        nodes.push(
          <div key="field-fullName">
            <label className="block text-xs font-bold mb-1">
              {tr.fullNameLabel} <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                onBlur={triggerImmediateAbandonedCapture}
                placeholder={tr.fullNamePlaceholder}
                className={`w-full p-3.5 ${isLtr ? 'pl-10' : 'pr-10'} rounded-xl border text-sm focus:outline-none ${subtleInputBg}`}
              />
              <UserIcon
                className={`w-4 h-4 text-slate-400 absolute ${isLtr ? 'left-3.5' : 'right-3.5'} top-4`}
              />
            </div>
          </div>
        );
      } else if (key === 'phone') {
        nodes.push(
          <div key="field-phone">
            <label className="block text-xs font-bold mb-1">
              {tr.phoneLabel} <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                type="tel"
                required
                dir="ltr"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                onBlur={triggerImmediateAbandonedCapture}
                placeholder="06XX XX XX XX"
                className={`w-full p-3.5 ${
                  isLtr ? 'pl-10 text-left' : 'pr-10 text-right'
                } rounded-xl border text-sm font-mono focus:outline-none ${subtleInputBg}`}
              />
              <Phone
                className={`w-4 h-4 text-slate-400 absolute ${isLtr ? 'left-3.5' : 'right-3.5'} top-4`}
              />
            </div>
          </div>
        );
      } else if (key === 'wilaya') {
        nodes.push(
          <div key="field-wilaya">
            <label className="block text-xs font-bold mb-1">
              {tr.wilayaLabel} <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={selectedWilayaId}
              onChange={e => setSelectedWilayaId(e.target.value)}
              className={`w-full p-3.5 rounded-xl border text-sm focus:outline-none ${subtleInputBg}`}
            >
              {ALGERIA_WILAYAS.map(w => (
                <option key={w.id} value={w.id}>
                  {w.code} - {isLtr ? w.nameFr : w.nameAr}
                </option>
              ))}
            </select>
          </div>
        );
      } else if (key === 'commune') {
        nodes.push(
          <div key="field-commune">
            <label className="block text-xs font-bold mb-1">
              {showFieldWilaya ? tr.communeLabel : tr.communeAreaLabel}{' '}
              <span className="text-rose-500">*</span>
            </label>
            {showFieldWilaya ? (
              <select
                required
                value={selectedCommune}
                onChange={e => setSelectedCommune(e.target.value)}
                className={`w-full p-3.5 rounded-xl border text-sm focus:outline-none ${subtleInputBg}`}
              >
                {selectedWilaya.communes.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                required
                value={customCommuneText}
                onChange={e => setCustomCommuneText(e.target.value)}
                placeholder={tr.communePlaceholder}
                className={`w-full p-3.5 rounded-xl border text-sm focus:outline-none ${subtleInputBg}`}
              />
            )}
          </div>
        );
      } else if (key === 'deliveryType') {
        const allowHome = deliveryMode !== 'stop_only';
        const allowStop = deliveryMode !== 'home_only';
        nodes.push(
          <div key="field-deliveryType">
            <label className="block text-xs font-bold mb-2">
              {tr.deliveryMethodLabel} <span className="text-rose-500">*</span>
            </label>
            <div className={`grid grid-cols-1 ${allowHome && allowStop ? 'sm:grid-cols-2' : ''} gap-3`}>
              {allowHome && (
                <label
                  className="flex items-center justify-between gap-2 p-3.5 rounded-xl border-2 cursor-pointer transition-all duration-150 active:scale-[0.985]"
                  style={{
                    backgroundColor: effectiveDeliveryType === 'home' ? theme.softTintColor : theme.surfaceColor,
                    borderColor: effectiveDeliveryType === 'home' ? theme.primaryColor : theme.borderColor
                  }}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="shipping-type"
                      value="home"
                      checked={effectiveDeliveryType === 'home'}
                      onChange={() => setDeliveryType('home')}
                      className="accent-current"
                    />
                    <Home className="w-4 h-4 shrink-0" style={{ color: theme.primaryColor }} />
                    <span className="text-xs font-bold">{tr.homeDelivery}</span>
                  </div>
                  <span className="text-xs font-black tabular-nums" style={{ color: theme.primaryColor }}>
                    {!showFieldWilaya || homeFee === 0 ? tr.free : formatDZD(homeFee)}
                  </span>
                </label>
              )}

              {allowStop && (
                <label
                  className="flex items-center justify-between gap-2 p-3.5 rounded-xl border-2 cursor-pointer transition-all duration-150 active:scale-[0.985]"
                  style={{
                    backgroundColor: effectiveDeliveryType === 'stop' ? theme.softTintColor : theme.surfaceColor,
                    borderColor: effectiveDeliveryType === 'stop' ? theme.primaryColor : theme.borderColor
                  }}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="shipping-type"
                      value="stop"
                      checked={effectiveDeliveryType === 'stop'}
                      onChange={() => setDeliveryType('stop')}
                      className="accent-current"
                    />
                    <Building2 className="w-4 h-4 shrink-0" style={{ color: theme.primaryColor }} />
                    <span className="text-xs font-bold">{tr.stopDeskDelivery}</span>
                  </div>
                  <span className="text-xs font-black tabular-nums" style={{ color: theme.primaryColor }}>
                    {!showFieldWilaya || stopFee === 0 ? tr.free : formatDZD(stopFee)}
                  </span>
                </label>
              )}
            </div>
          </div>
        );
      }
    }

    return nodes;
  };

  return (
    <div
      dir={isLtr ? 'ltr' : 'rtl'}
      className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col transition-colors lp-custom-fonts"
      style={
        {
          backgroundColor: theme.bgColor,
          color: theme.textColor,
          '--lp-font-head': lpHeadFont.family,
          '--lp-font-body': lpBodyFont.family
        } as React.CSSProperties
      }
    >
      {/* Top Announcement Bar */}
      {showAnnouncement && (
        <div
          className={`text-xs sm:text-sm py-2 px-4 font-bold tracking-wide text-white ${textAlignClass(announcementAlign)}`}
          style={{ backgroundColor: theme.primaryHoverColor }}
        >
          <span>{store.announcementText || tr.announcementDefault}</span>
        </div>
      )}

      {/* Header */}
      {showHeader && (
        <header
          className={`sticky top-0 z-40 backdrop-blur-md border-b relative ${isEditorial ? '' : 'shadow-sm'}`}
          style={{
            backgroundColor: theme.isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.92)',
            borderColor: theme.borderColor
          }}
        >
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {onBackToCatalog && (
                <button
                  type="button"
                  onClick={onBackToCatalog}
                  className="p-2 rounded-lg border text-xs font-bold flex items-center gap-1 shrink-0 transition-all duration-150 hover:opacity-80 hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap"
                  style={{ borderColor: theme.borderColor, color: theme.textColor }}
                  title={tr.backToStore}
                >
                  <ArrowRight className={`w-4 h-4 ${isLtr ? 'rotate-180' : ''}`} />
                  <span className="hidden sm:inline">{tr.backToStore}</span>
                </button>
              )}
              <div
                className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-white font-black text-sm shrink-0 shadow-sm"
                style={{ backgroundColor: theme.primaryColor }}
              >
                {store.logoUrl ? (
                  <SmartImage
                    src={store.logoUrl}
                    alt={store.name}
                    eager
                    priority="auto"
                    width={40}
                    height={40}
                    fallback={<span>{store.name.slice(0, 1)}</span>}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  store.name.slice(0, 1)
                )}
              </div>
              <div className="flex flex-col truncate">
                <span className="font-black text-lg sm:text-xl tracking-tight leading-none truncate">
                  {store.name}
                </span>
                <span className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                  {store.description ? store.description.slice(0, 42) : tr.storeTaglineDefault}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {frenchSwitchEnabled && (
                <div
                  role="group"
                  aria-label="Language"
                  className={`inline-flex items-center p-0.5 border text-[11px] font-bold shrink-0 ${
                    isEditorial ? 'rounded-full' : 'rounded-lg'
                  }`}
                  style={{
                    borderColor: theme.borderColor,
                    backgroundColor: theme.softTintColor
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleChangeLocale('ar')}
                    className={`px-2 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isEditorial ? 'rounded-full' : 'rounded-md'
                    }`}
                    style={{
                      backgroundColor: locale === 'ar' ? theme.primaryColor : 'transparent',
                      color: locale === 'ar' ? '#ffffff' : theme.textColor
                    }}
                  >
                    AR
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeLocale('fr')}
                    className={`px-2 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isEditorial ? 'rounded-full' : 'rounded-md'
                    }`}
                    style={{
                      backgroundColor: locale === 'fr' ? theme.primaryColor : 'transparent',
                      color: locale === 'fr' ? '#ffffff' : theme.textColor
                    }}
                  >
                    FR
                  </button>
                </div>
              )}
              {showOrderTracker && (
                <button
                  type="button"
                  onClick={() => scrollToElement('track-search-section')}
                  className={`px-3 py-2 font-bold text-xs transition-all duration-150 flex items-center gap-1.5 border whitespace-nowrap shrink-0 cursor-pointer hover:shadow-sm hover:-translate-y-0.5 active:scale-[0.96] ${
                    isEditorial ? 'rounded-full' : 'rounded-lg'
                  }`}
                  style={{
                    backgroundColor: theme.softTintColor,
                    borderColor: theme.borderColor,
                    color: theme.textColor
                  }}
                >
                  <Search className="w-3.5 h-3.5" style={{ color: theme.primaryColor }} />
                  <span className="hidden sm:inline">{tr.trackOrder}</span>
                </button>
              )}
              {showOrderForm && (
                <button
                  type="button"
                  onClick={handleHeaderOrderClick}
                  className={`text-white px-4 py-2 font-bold text-xs sm:text-sm transition-all duration-150 shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.96] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isEditorial ? 'rounded-full' : 'rounded-lg'
                  }`}
                  style={{ backgroundColor: theme.primaryColor }}
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>{tr.orderNow}</span>
                </button>
              )}
            </div>
          </div>
          <div
            ref={scrollProgressBarRef}
            aria-hidden="true"
            className={`h-[2px] w-full ${isLtr ? 'origin-left' : 'origin-right'} opacity-85 will-change-transform`}
            style={{
              transform: 'scaleX(0)',
              backgroundColor: theme.primaryColor
            }}
          />
        </header>
      )}

      {/* ── MAIN PAGE BANDS (Supports merchant custom vertical ordering) ── */}
      <div className="flex flex-col flex-1">
      {/* ── HERO SECTION: CLASSIC & EDITORIAL LUXURY ── */}
      {!isDirectSplit && !isVisualStory && (
        <section
          id="offers-section"
          className={`relative overflow-hidden ${isEditorial ? 'pt-8 pb-16' : 'pt-6 pb-12'}`}
          style={{ order: getBandOrderIndex('hero') }}
        >
          <div className="max-w-6xl mx-auto px-4">
            <div className={isEditorial ? 'grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start' : 'grid grid-cols-1 lg:grid-cols-2 gap-8 items-start'}>
              {/* Media Showcase */}
              <div className={isEditorial ? 'lg:col-span-7' : ''}>
                {renderMediaGallery()}
              </div>

              {/* Product Details & Interactive Bundle Cards (custom vertical order + text alignment) */}
              <div className={isEditorial ? 'lg:col-span-5 space-y-5 lg:sticky lg:top-24' : 'space-y-4'}>
                {heroBlockOrder.map(blockKey => renderHeroBlock(blockKey, 'standard'))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── HERO SECTION: VISUAL STORY SHOWCASE (Cinematic Hero) ── */}
      {isVisualStory && (
        <section
          id="offers-section"
          className="relative pt-10 pb-12 overflow-hidden"
          style={{ order: getBandOrderIndex('hero') }}
        >
          <div className="max-w-5xl mx-auto px-4 space-y-8">
            <div className="max-w-3xl mx-auto space-y-4">
              {heroBlockOrder.map(blockKey => renderHeroBlock(blockKey, 'visual_story'))}
            </div>

            {renderMediaGallery()}

            {renderGuaranteesRow(false)}
          </div>
        </section>
      )}

      {/* Customer Reviews Band */}
      {showReviewsSection && (
        <div style={{ order: getBandOrderIndex('reviews') }}>
          {renderReviewsSection()}
        </div>
      )}

      {/* Detail Images Band */}
      {showDetailImages && (
        <div style={{ order: getBandOrderIndex('detailImages') }}>
          {renderDetailImagesSection()}
        </div>
      )}

      {/* ── ORDER FORM, DIRECT SPLIT ARENA & TRACKING SECTION ── */}
      {hasOrderBandContent && (
        <section
          id="order-form"
          className={`border-t flex-1 ${isDirectSplit ? 'py-6 lg:py-10' : 'py-12'}`}
          style={{
            order: getBandOrderIndex('order'),
            backgroundColor: isDirectSplit ? theme.bgColor : theme.surfaceColor,
            borderColor: theme.borderColor
          }}
        >
          <div
            className={`mx-auto px-4 min-h-[420px] ${
              isDirectSplit
                ? 'max-w-7xl'
                : isEditorial || isVisualStory
                ? 'max-w-6xl'
                : 'max-w-3xl'
            }`}
          >
            <div
              className={
                isDirectSplit || (isEditorial && !isTrackingMode) || (isVisualStory && !isTrackingMode)
                  ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start'
                  : ''
              }
            >
              {/* Side Context Column for Direct Split, Editorial Luxury & Visual Story */}
              {isDirectSplit && (
                <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-5">
                  {renderMediaGallery()}

                  <div className="space-y-3">
                    {heroBlockOrder.map(blockKey => renderHeroBlock(blockKey, 'direct_split'))}
                    {renderGuaranteesRow(true)}
                  </div>
                </div>
              )}

              {isEditorial && !isTrackingMode && (
                <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
                  <div
                    className="p-6 rounded-sm border space-y-4"
                    style={{ backgroundColor: theme.bgColor, borderColor: theme.borderColor }}
                  >
                    <div className="text-xs font-semibold opacity-70">{tr.yourSelectionSummary}</div>
                    <div className="flex items-center gap-3">
                      {page.mainImage && (
                        <img
                          src={activeImage || page.mainImage}
                          alt={page.title}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-sm object-cover border shrink-0"
                          style={{ borderColor: theme.borderColor }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{page.title}</div>
                        <div className={`text-xs ${mutedTextClass}`}>{selectedOffer?.title}</div>
                        <div className="font-extrabold text-base tabular-nums mt-0.5" style={{ color: theme.primaryColor }}>
                          {formatDZD(grandTotal)}
                        </div>
                      </div>
                    </div>
                    {renderGuaranteesRow(false)}
                  </div>

                  {showOrderTracker && (
                    <div
                      id="track-search-section"
                      className="rounded-sm p-5 border space-y-3"
                      style={{ backgroundColor: theme.bgColor, borderColor: theme.borderColor }}
                    >
                      <div className="flex items-center gap-2 font-bold text-xs">
                        <Search className="w-4 h-4" style={{ color: theme.primaryColor }} />
                        <span>{tr.havePreviousOrder}</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={searchInput}
                          onChange={e => setSearchInput(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleSearchOrder()}
                          placeholder="DZ-9821A4B2"
                          dir="ltr"
                          className={`w-full p-2.5 rounded-sm border text-xs text-center font-bold font-mono focus:outline-none ${subtleInputBg}`}
                        />
                        <button
                          type="button"
                          onClick={handleSearchOrder}
                          disabled={isSearchingOrder}
                          className="text-white px-4 py-2.5 rounded-sm font-bold text-xs shrink-0 cursor-pointer disabled:opacity-60"
                          style={{ backgroundColor: theme.primaryColor }}
                        >
                          {isSearchingOrder ? '...' : tr.trackBtn}
                        </button>
                      </div>
                      {searchError && <p className="text-xs font-bold text-rose-600">{searchError}</p>}
                    </div>
                  )}
                </div>
              )}

              {isVisualStory && !isTrackingMode && (
                <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
                  <div className="space-y-2">
                    <div className="text-xs font-bold" style={{ color: theme.primaryColor }}>
                      {tr.step1ChooseOffer}
                    </div>
                    <h2 className="text-2xl font-black leading-snug">{page.title}</h2>
                  </div>

                  {showUrgencyBar && (
                    <UrgencyCountdown
                      endsAt={page.integrations?.urgency?.countdownEndsAt}
                      text={page.integrations?.urgency?.countdownText}
                      accent={theme.accentColor}
                      onAccent="#ffffff"
                    />
                  )}

                  {renderOffersList()}

                  {showOrderTracker && (
                    <div
                      id="track-search-section"
                      className="rounded-2xl p-5 border space-y-3"
                      style={{ backgroundColor: theme.bgColor, borderColor: theme.borderColor }}
                    >
                      <div className="flex items-center gap-2 font-bold text-xs">
                        <Search className="w-4 h-4" style={{ color: theme.primaryColor }} />
                        <span>{tr.trackPreviousOrder}</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={searchInput}
                          onChange={e => setSearchInput(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleSearchOrder()}
                          placeholder="DZ-9821A4B2"
                          dir="ltr"
                          className={`w-full p-2.5 rounded-xl border text-xs text-center font-bold font-mono focus:outline-none ${subtleInputBg}`}
                        />
                        <button
                          type="button"
                          onClick={handleSearchOrder}
                          disabled={isSearchingOrder}
                          className="text-white px-4 py-2.5 rounded-xl font-bold text-xs shrink-0 cursor-pointer disabled:opacity-60"
                          style={{ backgroundColor: theme.primaryColor }}
                        >
                          {isSearchingOrder ? '...' : tr.searchBtn}
                        </button>
                      </div>
                      {searchError && <p className="text-xs font-bold text-rose-600">{searchError}</p>}
                    </div>
                  )}
                </div>
              )}

              {/* Primary Checkout / Tracking Column */}
              <div
                className={
                  isDirectSplit
                    ? 'lg:col-span-6 space-y-5'
                    : (isEditorial || isVisualStory) && !isTrackingMode
                    ? 'lg:col-span-7'
                    : ''
                }
              >
                {!isTrackingMode ? (
                  <div key="checkout-mode" className="sf-fade-in space-y-6">
                    {/* Direct Split places Offers right above the inline Checkout Form */}
                    {isDirectSplit && renderOffersList()}

                    {/* Inline Order Search Box (Classic & Direct Split) */}
                    {showOrderTracker && !isEditorial && !isVisualStory && (
                      <div
                        id="track-search-section"
                        className="rounded-2xl p-6 border shadow-sm text-center space-y-4"
                        style={{
                          backgroundColor: theme.softTintColor,
                          borderColor: theme.borderColor
                        }}
                      >
                        <div className="flex items-center justify-center gap-2 font-bold text-sm">
                          <Search className="w-4 h-4" style={{ color: theme.primaryColor }} />
                          <span>{tr.havePreviousOrder}</span>
                        </div>
                        <div className="flex gap-2 max-w-md mx-auto">
                          <input
                            type="text"
                            value={searchInput}
                            onChange={e => setSearchInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSearchOrder()}
                            placeholder={tr.searchPlaceholder}
                            dir="ltr"
                            className={`w-full p-3 rounded-xl border text-sm text-center font-bold font-mono focus:outline-none transition-shadow ${subtleInputBg}`}
                          />
                          <button
                            type="button"
                            onClick={handleSearchOrder}
                            disabled={isSearchingOrder}
                            className="text-white px-5 py-3 rounded-xl font-bold text-sm shrink-0 transition-all active:scale-[0.96] cursor-pointer disabled:opacity-60"
                            style={{ backgroundColor: theme.primaryColor }}
                          >
                            {isSearchingOrder ? tr.searchingBtn : tr.searchBtn}
                          </button>
                        </div>
                        {searchError && (
                          <p className="text-xs font-bold text-rose-600 sf-fade-in">
                            {searchError}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Checkout Form Container */}
                    {showOrderForm && (
                      <div
                        id="form-container"
                        className={`p-6 sm:p-8 border-2 shadow-xl ${
                          isEditorial ? 'rounded-sm border shadow-md' : 'rounded-3xl'
                        }`}
                        style={{
                          backgroundColor: isDirectSplit ? theme.surfaceColor : theme.bgColor,
                          borderColor: isDirectSplit ? theme.primaryColor : theme.borderColor
                        }}
                      >
                        <div className={`mb-8 space-y-2 ${textAlignClass(orderFormHeaderAlign)}`}>
                          <span
                            className={`inline-block px-3 py-1 font-extrabold text-xs ${
                              isEditorial ? 'rounded-sm' : 'rounded-full'
                            }`}
                            style={{
                              backgroundColor: theme.softTintColor,
                              color: theme.primaryColor
                            }}
                          >
                            {tr.codBadge}
                          </span>
                  <h2 className="text-2xl sm:text-3xl font-black">{tr.orderFormTitle}</h2>
                  <p className={`text-xs sm:text-sm ${mutedTextClass}`}>
                    {tr.orderFormSubtitle}
                  </p>
                </div>

                {formError && (
                  <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2 sf-fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <form
                  onSubmit={handleCheckoutSubmit}
                  onFocus={() => {
                    if (!trackedInitiateCheckoutRef.current) {
                      trackedInitiateCheckoutRef.current = true;
                      trackMetaPixelInitiateCheckout(
                        effectivePixelId,
                        selectedOffer?.title || page.title,
                        grandTotal,
                        {
                          storeId: store.id,
                          contentId: page.id,
                          numItems: selectedOffer?.quantity || 1
                        }
                      );
                    }
                  }}
                  className="space-y-5"
                >
                  {/* Invisible anti-bot honeypot field (kept inside viewport bounds so RTL mobile never overflows horizontally) */}
                  <div
                    aria-hidden="true"
                    className="sr-only opacity-0 pointer-events-none"
                  >
                    <label htmlFor="order_company_website">Website</label>
                    <input
                      id="order_company_website"
                      name="company_website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={botTrapField}
                      onChange={e => setBotTrapField(e.target.value)}
                    />
                  </div>

                  {/* Synced Offer Dropdown */}
                  <div>
                    <label className="block text-xs font-bold mb-2">{tr.selectedOfferLabel}</label>
                    <select
                      value={selectedOffer?.id || ''}
                      onChange={e => setSelectedOfferId(e.target.value)}
                      className={`w-full p-3.5 rounded-xl border-2 font-bold text-sm focus:outline-none ${subtleInputBg}`}
                      style={{ borderColor: theme.borderColor }}
                    >
                      {offers.map(o => (
                        <option key={o.id} value={o.id}>
                          {o.title} - {formatDZD(o.price)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Product Variants Selector (Colors / Sizes with Swatch & Image Linking) */}
                  {renderVariantSelectors(false)}

                  {/* Dynamic Customer Fields & Delivery Mode (respects merchant show/hide & custom order) */}
                  {renderDynamicOrderFields()}

                  {/* Promo Code / Coupon Field */}
                  {promoCodesEnabled && (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold flex items-center gap-1.5">
                        <TicketPercent className="w-3.5 h-3.5" style={{ color: theme.primaryColor }} />
                        <span>{tr.promoQuestion}</span>
                      </label>
                      {appliedPromo ? (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              {appliedPromo.reason} — -{formatDZD(activeDiscountAmount)}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedPromo(null);
                              setPromoInput('');
                              setPromoError(null);
                            }}
                            className="text-rose-600 hover:underline text-[11px] font-bold cursor-pointer"
                          >
                            {tr.removeBtn}
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={promoInput}
                            onChange={e => setPromoInput(e.target.value.toUpperCase())}
                            placeholder={tr.promoPlaceholder}
                            className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs font-mono font-bold uppercase focus:outline-none ${subtleInputBg}`}
                          />
                          <button
                            type="button"
                            onClick={handleApplyPromo}
                            disabled={isValidatingPromo}
                            className="px-4 py-2.5 rounded-xl text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
                            style={{ backgroundColor: theme.primaryColor }}
                          >
                            {isValidatingPromo ? tr.checkingBtn : tr.applyBtn}
                          </button>
                        </div>
                      )}
                      {promoError && (
                        <p className="text-[11px] font-bold text-rose-600">{promoError}</p>
                      )}
                    </div>
                  )}

                  {/* Optional In-Form Order Bump Card */}
                  {activeOrderBump && (
                    <label
                      className="flex items-start gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: orderBumpSelected ? theme.softTintColor : theme.surfaceColor,
                        borderColor: orderBumpSelected ? theme.primaryColor : theme.borderColor
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={orderBumpSelected}
                        onChange={e => setOrderBumpSelected(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded shrink-0 cursor-pointer"
                        style={{ accentColor: theme.primaryColor }}
                      />
                      {activeOrderBump.imageUrl && (
                        <div className="w-12 h-12 rounded-xl overflow-hidden border shrink-0 bg-white" style={{ borderColor: theme.borderColor }}>
                          <SmartImage
                            src={activeOrderBump.imageUrl}
                            alt={activeOrderBump.title}
                            priority="low"
                            width={48}
                            height={48}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primaryColor }} />
                            <span>{activeOrderBump.title}</span>
                          </span>
                          <div className="flex items-center gap-1.5 tabular-nums shrink-0">
                            {activeOrderBump.comparePrice && activeOrderBump.comparePrice > activeOrderBump.price && (
                              <span className="text-[11px] line-through opacity-55">
                                {formatDZD(activeOrderBump.comparePrice)}
                              </span>
                            )}
                            <span
                              className="text-xs sm:text-sm font-black"
                              style={{ color: theme.primaryColor }}
                            >
                              + {formatDZD(activeOrderBump.price)}
                            </span>
                          </div>
                        </div>
                        {activeOrderBump.subtitle && (
                          <p className={`text-[11px] leading-relaxed ${mutedTextClass}`}>
                            {activeOrderBump.subtitle}
                          </p>
                        )}
                      </div>
                    </label>
                  )}

                  {/* Electronic Payment Return Banner (after Chargily redirect) */}
                  {paymentReturnBanner && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs font-bold flex items-start justify-between gap-2 ${
                        paymentReturnBanner.kind === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      <span>{paymentReturnBanner.message}</span>
                      <button
                        type="button"
                        onClick={() => setPaymentReturnBanner(null)}
                        className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Payment Method Selector (shown when merchant enabled Chargily or BaridiMob) */}
                  {(paymentOptions.chargilyEnabled || paymentOptions.baridimobEnabled) && (
                    <div className="space-y-2.5">
                      <label className="block text-xs font-bold flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5" style={{ color: theme.primaryColor }} />
                        <span>اختر طريقة الدفع المناسبة لك</span>
                      </label>
                      <div className="grid grid-cols-1 gap-2">
                        <label
                          className="p-3 rounded-xl border-2 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                          style={{
                            borderColor:
                              paymentMethod === 'cod' ? theme.primaryColor : theme.borderColor,
                            backgroundColor:
                              paymentMethod === 'cod' ? theme.softTintColor : theme.surfaceColor
                          }}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="paymentMethod"
                              checked={paymentMethod === 'cod'}
                              onChange={() => setPaymentMethod('cod')}
                              style={{ accentColor: theme.primaryColor }}
                            />
                            <div>
                              <div className="text-xs font-bold">الدفع نقداً عند الاستلام</div>
                              <div className={`text-[11px] ${mutedTextClass}`}>
                                تدفع عند استلام الطلب ومعاينته
                              </div>
                            </div>
                          </div>
                          <Truck className="w-4 h-4 shrink-0" style={{ color: theme.primaryColor }} />
                        </label>

                        {paymentOptions.chargilyEnabled && (
                          <label
                            className="p-3 rounded-xl border-2 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                            style={{
                              borderColor:
                                paymentMethod === 'chargily'
                                  ? theme.primaryColor
                                  : theme.borderColor,
                              backgroundColor:
                                paymentMethod === 'chargily'
                                  ? theme.softTintColor
                                  : theme.surfaceColor
                            }}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="paymentMethod"
                                checked={paymentMethod === 'chargily'}
                                onChange={() => setPaymentMethod('chargily')}
                                style={{ accentColor: theme.primaryColor }}
                              />
                              <div>
                                <div className="text-xs font-bold">
                                  الدفع الإلكتروني بالبطاقة الذهبية أو CIB
                                </div>
                                <div className={`text-[11px] ${mutedTextClass}`}>
                                  تحويل آمن وفوري عبر بوابة Chargily Pay
                                </div>
                              </div>
                            </div>
                            <CreditCard
                              className="w-4 h-4 shrink-0"
                              style={{ color: theme.primaryColor }}
                            />
                          </label>
                        )}

                        {paymentOptions.baridimobEnabled && (
                          <label
                            className="p-3 rounded-xl border-2 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                            style={{
                              borderColor:
                                paymentMethod === 'baridimob'
                                  ? theme.primaryColor
                                  : theme.borderColor,
                              backgroundColor:
                                paymentMethod === 'baridimob'
                                  ? theme.softTintColor
                                  : theme.surfaceColor
                            }}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="paymentMethod"
                                checked={paymentMethod === 'baridimob'}
                                onChange={() => setPaymentMethod('baridimob')}
                                style={{ accentColor: theme.primaryColor }}
                              />
                              <div>
                                <div className="text-xs font-bold">
                                  التحويل عبر بريدي موب (BaridiMob / CCP)
                                </div>
                                <div className={`text-[11px] ${mutedTextClass}`}>
                                  تحويل مباشر مع إرفاق صورة الوصل
                                </div>
                              </div>
                            </div>
                            <Wallet
                              className="w-4 h-4 shrink-0"
                              style={{ color: theme.primaryColor }}
                            />
                          </label>
                        )}
                      </div>

                      {paymentMethod === 'baridimob' && paymentOptions.baridimobEnabled && (
                        <div
                          className="p-3.5 rounded-xl border space-y-3 text-xs"
                          style={{
                            backgroundColor: theme.surfaceColor,
                            borderColor: theme.borderColor
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className={`text-[11px] ${mutedTextClass}`}>رقم الـ RIP للتحويل:</div>
                              <div className="font-mono font-black text-sm mt-0.5" dir="ltr">
                                {paymentOptions.baridimobRip}
                              </div>
                              {paymentOptions.baridimobAccountName && (
                                <div className={`text-[11px] mt-0.5 ${mutedTextClass}`}>
                                  باسم: {paymentOptions.baridimobAccountName}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(paymentOptions.baridimobRip);
                                setCopiedRip(true);
                                setTimeout(() => setCopiedRip(false), 2000);
                              }}
                              className="px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                              style={{ borderColor: theme.borderColor }}
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>{copiedRip ? 'تم النسخ' : 'نسخ RIP'}</span>
                            </button>
                          </div>

                          {paymentOptions.baridimobInstructions && (
                            <p className={`text-[11px] leading-relaxed ${mutedTextClass}`}>
                              {paymentOptions.baridimobInstructions}
                            </p>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold mb-1">
                                رقم العملية / المرجع (اختياري)
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={baridimobTxRef}
                                onChange={e => setBaridimobTxRef(e.target.value)}
                                placeholder="مثال: 20261126..."
                                className={`w-full px-3 py-2 rounded-lg border text-xs font-mono ${subtleInputBg}`}
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold mb-1">
                                صورة وصل بريدي موب
                              </label>
                              <label
                                className={`w-full px-3 py-2 rounded-lg border border-dashed text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${subtleInputBg}`}
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>
                                  {baridimobReceiptUrl ? 'تم إرفاق الوصل (تغيير)' : 'رفع صورة الوصل'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={e =>
                                    handleBaridimobReceiptUpload(e.target.files?.[0] || null)
                                  }
                                />
                              </label>
                            </div>
                          </div>

                          {baridimobReceiptUrl && (
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <img
                                src={baridimobReceiptUrl}
                                alt="معاينة وصل الدفع"
                                className="h-16 rounded-lg border object-contain"
                              />
                              <button
                                type="button"
                                onClick={() => setBaridimobReceiptUrl('')}
                                className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer"
                              >
                                إزالة الصورة
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Summary */}
                  <div
                    className="p-4 rounded-xl border space-y-2 text-xs sm:text-sm tabular-nums"
                    style={{
                      backgroundColor: theme.surfaceColor,
                      borderColor: theme.borderColor
                    }}
                  >
                    <div className={`flex justify-between ${mutedTextClass}`}>
                      <span>{tr.productPriceRow}</span>
                      <span className="font-bold inline-block">
                        {formatDZD(productPrice)}
                      </span>
                    </div>
                    {orderBumpPrice > 0 && activeOrderBump && (
                      <div className="flex justify-between font-bold" style={{ color: theme.primaryColor }}>
                        <span>+ {activeOrderBump.title}</span>
                        <span>+ {formatDZD(orderBumpPrice)}</span>
                      </div>
                    )}
                    {activeDiscountAmount > 0 && appliedPromo && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span>({appliedPromo.code})</span>
                        <span>- {formatDZD(activeDiscountAmount)}</span>
                      </div>
                    )}
                    <div className={`flex justify-between ${mutedTextClass}`}>
                      <span>
                        {showFieldWilaya
                          ? `${tr.shippingCostRow} (${isLtr ? selectedWilaya.nameFr : selectedWilaya.nameAr}):`
                          : `${tr.shippingCostRow}:`}
                      </span>
                      <span
                        className="font-bold inline-block"
                        style={{ color: theme.primaryColor }}
                      >
                        {shippingCost === 0 ? tr.free : formatDZD(shippingCost)}
                      </span>
                    </div>
                    <div
                      className="pt-2 border-t flex justify-between text-base font-extrabold"
                      style={{ borderColor: theme.borderColor }}
                    >
                      <span>{tr.grandTotalRow}</span>
                      <span
                        className="text-xl inline-block"
                        style={{ color: theme.primaryColor }}
                      >
                        {formatDZD(grandTotal)}
                      </span>
                    </div>
                  </div>

                  {(() => {
                    const selectedVarStock = getSelectedVariantsMaxStock(
                      page.variants,
                      selectedVariants
                    );
                    const isVarOut =
                      selectedVarStock.maxStock !== null &&
                      selectedVarStock.maxStock < Math.max(1, selectedOffer?.quantity || 1);
                    const isOutOfStockAny = page.stock <= 0 || isVarOut;
                    return (
                      <button
                        type="submit"
                        disabled={isSubmitting || isOutOfStockAny}
                        className="w-full py-4 px-6 rounded-xl text-white font-black text-base sm:text-lg shadow-xl hover:shadow-2xl hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: theme.primaryColor }}
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        <span>
                          {isSubmitting
                            ? tr.submittingBtn
                            : isOutOfStockAny
                            ? tr.unavailableBtn
                            : paymentMethod === 'chargily'
                            ? tr.confirmChargilyBtn
                            : paymentMethod === 'baridimob'
                            ? tr.confirmBaridimobBtn
                            : tr.confirmCodBtn}
                        </span>
                      </button>
                    );
                  })()}
                </form>
                      </div>
                    )}

                    {/* Collapsible Product FAQ Accordion */}
                    {showFaqSection && (
                      <div
                        className={`mt-8 p-6 sm:p-7 border shadow-sm space-y-3 ${
                          isEditorial ? 'rounded-sm' : 'rounded-3xl'
                        }`}
                        style={{
                          backgroundColor: theme.bgColor,
                          borderColor: theme.borderColor
                        }}
                      >
                  <h3 className={`text-base sm:text-lg font-black ${textAlignClass(faqHeaderAlign)}`}>
                    {tr.faqTitle}
                  </h3>
                  <div className="divide-y" style={{ borderColor: theme.borderColor }}>
                    {activeFaqs.map(faq => {
                      const isOpen = openFaqId === faq.id;
                      return (
                        <div key={faq.id} className="py-3 first:pt-1 last:pb-1">
                          <button
                            type="button"
                            onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                            aria-expanded={isOpen}
                            className="w-full flex items-center justify-between gap-3 text-right font-bold text-xs sm:text-sm cursor-pointer"
                          >
                            <span>{faq.question}</span>
                            <ChevronDown
                              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                              style={{ color: theme.primaryColor }}
                            />
                          </button>
                          {isOpen && (
                            <div className="overflow-hidden sf-fade-in">
                              <p className={`pt-2.5 text-xs sm:text-sm leading-relaxed ${mutedTextClass}`}>
                                {faq.answer}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Order Tracking Container */
            trackedOrder && (
              <div
                key={`tracking-mode-${trackedOrder.orderNumber}`}
                id="tracking-container"
                className="rounded-3xl p-6 sm:p-8 border-2 shadow-xl space-y-6 sf-slide-up"
                style={{
                  backgroundColor: theme.bgColor,
                  borderColor: theme.borderColor
                }}
              >
                <div className="text-center space-y-2 border-b pb-6" style={{ borderColor: theme.borderColor }}>
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto sf-modal-in">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  {trackedOrder.status === 'new' && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                      <Check className="w-3.5 h-3.5" />
                      <span>تم تسجيل طلبك بنجاح!</span>
                    </div>
                  )}
                  <h2 className="text-2xl font-black">تفاصيل وتتبع طلبك</h2>
                  <p className={`text-xs ${mutedTextClass}`}>
                    شكراً لثقتك بـ {store.name}. يمكنك متابعة حالة طلبك أدناه
                  </p>
                  {upsellAppliedBanner && (
                    <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                      {upsellAppliedBanner}
                    </div>
                  )}
                </div>

                <div
                  className="p-4 rounded-2xl space-y-2.5 text-xs sm:text-sm border"
                  style={{
                    backgroundColor: theme.softTintColor,
                    borderColor: theme.borderColor
                  }}
                >
                  <div className="flex justify-between items-center border-b pb-2" style={{ borderColor: theme.borderColor }}>
                    <span className={mutedTextClass}>رقم الطلب:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold font-mono" style={{ color: theme.primaryColor }}>
                        {trackedOrder.orderNumber}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyOrderNumber}
                        className="px-2 py-0.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: theme.surfaceColor,
                          borderColor: theme.borderColor,
                          color: theme.primaryColor
                        }}
                      >
                        {copiedOrderId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedOrderId ? 'تم النسخ' : 'نسخ'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center gap-2 border-b pb-2" style={{ borderColor: theme.borderColor }}>
                    <span className={mutedTextClass}>المنتج / العرض:</span>
                    <span className="font-bold text-left">{trackedOrder.bundleLabel}</span>
                  </div>
                  <div className="flex justify-between items-center gap-2 border-b pb-2" style={{ borderColor: theme.borderColor }}>
                    <span className={mutedTextClass}>الوجهة والتوصيل:</span>
                    <span className="font-bold text-left">
                      {trackedOrder.wilayaName}
                      {trackedOrder.commune ? ` - ${trackedOrder.commune}` : ''} (
                      {trackedOrder.deliveryType === 'stop' ? 'مكتب الشحن' : 'للمنزل'})
                    </span>
                  </div>
                  {trackedOrder.trackingCode && (
                    <div className="flex justify-between border-b pb-2" style={{ borderColor: theme.borderColor }}>
                      <span className={mutedTextClass}>رمز تتبع شركة الشحن:</span>
                      <span className="font-bold font-mono" style={{ color: theme.primaryColor }}>
                        {trackedOrder.trackingCode}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span className={mutedTextClass}>المبلغ الإجمالي:</span>
                    <span className="font-bold tabular-nums" style={{ color: theme.primaryColor }}>
                      {formatDZD(trackedOrder.total)}
                    </span>
                  </div>

                  {trackedEditSuccess && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold text-center sf-fade-in">
                      {trackedEditSuccess}
                    </div>
                  )}

                  {trackedOrder.status === 'new' && !isEditingTrackedOrder && (
                    <div
                      key="edit-order-trigger"
                      className="pt-2 border-t sf-fade-in"
                      style={{ borderColor: theme.borderColor }}
                    >
                      <button
                        type="button"
                        onClick={openTrackedOrderEditor}
                        className="w-full py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.985] hover:shadow-xs cursor-pointer"
                        style={{
                          backgroundColor: theme.surfaceColor,
                          borderColor: theme.primaryColor,
                          color: theme.primaryColor
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل المنتج / العرض أو الوجهة والتوصيل</span>
                      </button>
                    </div>
                  )}

                  {trackedOrder.status === 'new' && isEditingTrackedOrder && (
                    <form
                      key="edit-order-form"
                      onSubmit={handleSaveTrackedOrderEdit}
                      className="pt-3 border-t space-y-3 sf-fade-in"
                      style={{ borderColor: theme.borderColor }}
                    >
                      {trackedEditError && (
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                          {trackedEditError}
                        </div>
                      )}

                      {editOfferChoices.length > 0 && (
                        <div>
                          <label className="block text-xs font-bold mb-1">المنتج / العرض</label>
                          <select
                            value={editOfferId}
                            onChange={e => setEditOfferId(e.target.value)}
                            className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold ${subtleInputBg}`}
                          >
                            {editOfferChoices.map(o => (
                              <option key={o.id} value={o.id}>
                                {o.title} (الكمية: {o.quantity}) — {formatDZD(o.price)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold mb-1">الولاية</label>
                          <select
                            value={editWilayaId}
                            onChange={e => {
                              const nextWId = e.target.value;
                              setEditWilayaId(nextWId);
                              const nextW = ALGERIA_WILAYAS.find(w => w.id === nextWId);
                              if (nextW && nextW.communes.length > 0) {
                                setEditCommune(nextW.communes[0]);
                              }
                            }}
                            className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold ${subtleInputBg}`}
                          >
                            {ALGERIA_WILAYAS.map(w => (
                              <option key={w.id} value={w.id}>
                                {w.code} - {w.nameAr}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold mb-1">البلدية</label>
                          <select
                            value={editCommune}
                            onChange={e => setEditCommune(e.target.value)}
                            className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold ${subtleInputBg}`}
                          >
                            {editSelectedWilaya.communes.map(c => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold mb-1">طريقة التوصيل</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setEditDeliveryType('home')}
                            className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer"
                            style={{
                              borderColor: editDeliveryType === 'home' ? theme.primaryColor : theme.borderColor,
                              backgroundColor: editDeliveryType === 'home' ? theme.surfaceColor : 'transparent'
                            }}
                          >
                            <span>للمنزل</span>
                            <span className="tabular-nums" style={{ color: theme.primaryColor }}>
                              {formatDZD(
                                getDeliveryFeeForWilaya(
                                  editSelectedWilaya.id,
                                  'home',
                                  editSelectedOffer?.price ?? trackedOrder.total
                                )
                              )}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditDeliveryType('stop')}
                            className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer"
                            style={{
                              borderColor: editDeliveryType === 'stop' ? theme.primaryColor : theme.borderColor,
                              backgroundColor: editDeliveryType === 'stop' ? theme.surfaceColor : 'transparent'
                            }}
                          >
                            <span>مكتب الشحن</span>
                            <span className="tabular-nums" style={{ color: theme.primaryColor }}>
                              {formatDZD(
                                getDeliveryFeeForWilaya(
                                  editSelectedWilaya.id,
                                  'stop',
                                  editSelectedOffer?.price ?? trackedOrder.total
                                )
                              )}
                            </span>
                          </button>
                        </div>
                      </div>

                      {editSelectedOffer && (
                        <div
                          className="flex justify-between items-center text-xs font-extrabold pt-1"
                          style={{ color: theme.primaryColor }}
                        >
                          <span>المجموع بعد التعديل:</span>
                          <span className="tabular-nums">
                            {formatDZD(
                              editSelectedOffer.price +
                                getDeliveryFeeForWilaya(
                                  editSelectedWilaya.id,
                                  editDeliveryType,
                                  editSelectedOffer.price
                                )
                            )}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={isSavingTrackedEdit}
                          className="flex-1 py-2.5 px-3 rounded-xl text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                          style={{ backgroundColor: theme.primaryColor }}
                        >
                          {isSavingTrackedEdit ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingTrackedOrder(false);
                            setTrackedEditError(null);
                          }}
                          className="px-4 py-2.5 rounded-xl border font-bold text-xs cursor-pointer"
                          style={{
                            backgroundColor: theme.surfaceColor,
                            borderColor: theme.borderColor
                          }}
                        >
                          إلغاء
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {trackedOrder.status === 'cancelled' ? (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold text-center">
                    تم إلغاء هذا الطلب. يمكنك إنشاء طلب جديد في أي وقت.
                  </div>
                ) : (
                  <div className="space-y-6 pt-2 px-2">
                    <h3 className="font-bold text-sm">مراحل سير الطلب:</h3>
                    {[
                      {
                        title: 'قيد التأكيد',
                        desc: 'تم استلام طلبك وبانتظار اتصال فريق المبيعات لتأكيد البيانات.',
                        icon: Clock
                      },
                      {
                        title: 'التأكيد',
                        desc: 'تم تأكيد الطلب بنجاح وتحويله لتجهيز المنتجات.',
                        icon: Check
                      },
                      {
                        title: 'في شركة التوصيل',
                        desc: 'الطلب في طريقه إليك مع شركة الشحن لعنوانك.',
                        icon: Truck
                      },
                      {
                        title: 'التسليم',
                        desc: 'تم استلام طلبك ومعاينته ودفع ثمنه بنجاح.',
                        icon: PackageOpen
                      }
                    ].map((stage, idx) => {
                      const activeIdx = trackingStageIndex(trackedOrder.status);
                      const isDone = idx <= activeIdx;
                      const Icon = stage.icon;
                      return (
                        <div
                          key={stage.title}
                          className="flex items-start gap-4"
                        >
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-sm transition-colors duration-200"
                            style={
                              isDone
                                ? { backgroundColor: theme.primaryColor, color: '#ffffff' }
                                : { backgroundColor: '#e2e8f0', color: '#64748b' }
                            }
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="space-y-0.5">
                            <h4 className={`font-bold text-sm ${isDone ? '' : 'text-slate-400'}`}>
                              {stage.title}
                            </h4>
                            <p className={`text-xs ${isDone ? mutedTextClass : 'text-slate-400'}`}>
                              {stage.desc}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-2 space-y-2.5">
                  {trackedOrder.status === 'new' && effectiveWhatsapp && (
                    <a
                      href={
                        lastOrderWhatsappUrl ||
                        buildOrderConfirmationWhatsAppUrl(
                          effectiveWhatsapp,
                          store.name,
                          {
                            orderNumber: trackedOrder.orderNumber,
                            customerName: trackedOrder.customerFirstName,
                            bundleDetails: trackedOrder.bundleLabel,
                            deliveryType: trackedOrder.deliveryType || 'home',
                            shippingCost: 0,
                            total: trackedOrder.total,
                            wilayaName: trackedOrder.wilayaName,
                            commune: trackedOrder.commune || ''
                          },
                          waTemplates.confirm
                        )
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-3.5 bg-[#25D366] hover:bg-emerald-600 text-white font-extrabold rounded-xl transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.985] flex items-center justify-center gap-2 text-sm shadow-md"
                    >
                      <MessageCircle className="w-5 h-5" />
                      <span>تأكيد الطلب الآن عبر واتساب</span>
                    </a>
                  )}

                  <a
                    href={buildOrderTrackingWhatsAppUrl(
                      effectiveWhatsapp,
                      store.name,
                      {
                        orderNumber: trackedOrder.orderNumber,
                        customerName: trackedOrder.customerFirstName,
                        bundleDetails: trackedOrder.bundleLabel,
                        total: trackedOrder.total,
                        status: trackedOrder.status,
                        trackingCode: trackedOrder.trackingCode
                      },
                      waTemplates.shipping
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className={`w-full py-3 font-bold rounded-xl transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.985] flex items-center justify-center gap-2 text-sm ${
                      trackedOrder.status === 'new'
                        ? 'border hover:shadow-xs'
                        : 'bg-[#25D366] hover:bg-emerald-600 text-white shadow-md'
                    }`}
                    style={
                      trackedOrder.status === 'new'
                        ? {
                            backgroundColor: theme.surfaceColor,
                            borderColor: theme.borderColor,
                            color: theme.textColor
                          }
                        : undefined
                    }
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>تواصل معنا عبر واتساب لمتابعة الطلب</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setOrderPromptModalOpen(true)}
                    className="w-full py-3 rounded-xl font-bold text-sm transition-all active:scale-[0.985] hover:shadow-xs border cursor-pointer"
                    style={{
                      backgroundColor: theme.surfaceColor,
                      borderColor: theme.borderColor
                    }}
                  >
                    إجراء طلب جديد أو بحث آخر
                  </button>
                </div>
              </div>
            )
          )}
              </div>
            </div>
          </div>
        </section>
      )}
      </div>

      {/* Footer */}
      {showFooter && (
        <footer
          className={`py-8 border-t space-y-3 ${textAlignClass(footerAlign)} ${
            showMobileStickyBar && showStickyBar ? 'pb-24' : ''
          }`}
          style={{
            backgroundColor: theme.primaryHoverColor,
            borderColor: theme.primaryColor,
            color: '#f8fafc'
          }}
        >
          <div className="max-w-6xl mx-auto px-4 space-y-2">
            <div className="font-black text-lg">{store.name}</div>
            <p className="text-xs opacity-75">
              {tr.rightsReserved(new Date().getFullYear(), store.name)}
            </p>
          </div>
        </footer>
      )}

      {/* Subtle Live Social Proof Toast (appears only after >=10s dwell, never blocks sticky bar or modals) */}
      {socialProofVisible &&
        !socialProofDismissed &&
        socialProofEntries.length > 0 &&
        !isTrackingMode &&
        !(showStickyBar && showMobileStickyBar && showDetailImages) &&
        !lightboxOpen &&
        !successModalData &&
        !upsellOfferModalData &&
        !newOrderModalOpen &&
        !orderPromptModalOpen &&
        (() => {
          const entry = socialProofEntries[socialProofIdx % socialProofEntries.length];
          if (!entry) return null;
          return (
            <div
              role="status"
              aria-live="polite"
              className={`fixed bottom-4 ${isLtr ? 'left-4' : 'right-4'} z-40 max-w-[300px] sm:max-w-xs rounded-2xl border shadow-xl p-3 flex items-center gap-3 backdrop-blur-md sf-slide-up`}
              style={{
                backgroundColor: theme.isDark
                  ? 'rgba(15, 23, 42, 0.94)'
                  : 'rgba(255, 255, 255, 0.96)',
                borderColor: theme.borderColor
              }}
            >
              {page.mainImage ? (
                <img
                  src={page.mainImage}
                  alt={page.title}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover shrink-0 border"
                  style={{ borderColor: theme.borderColor }}
                />
              ) : (
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: theme.primaryColor }}
                >
                  <Bell className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 flex-1 text-xs leading-snug">
                <div className="font-extrabold truncate flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="truncate">{tr.socialProofOrdered(entry.name, entry.wilaya)}</span>
                </div>
                <div className={`text-[11px] truncate ${mutedTextClass}`}>
                  {tr.socialProofAction} · {entry.timeAgo}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSocialProofDismissed(true)}
                aria-label="إغلاق"
                className="p-1 rounded-lg opacity-60 hover:opacity-100 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

      {/* Slim Sticky Quick-Order Bar (Visible only while the bottom detail images section is in view) */}
      {showStickyBar &&
        showMobileStickyBar &&
        showDetailImages &&
        !isTrackingMode &&
        !upsellOfferModalData &&
        page.stock > 0 && (
          <div
            key="mobile-sticky-cta"
            className="fixed bottom-0 inset-x-0 z-40 border-t px-4 py-2.5 backdrop-blur-md shadow-[0_-6px_24px_rgba(15,23,42,0.12)] sf-slide-up"
            style={{
              backgroundColor: theme.isDark
                ? 'rgba(15, 23, 42, 0.96)'
                : 'rgba(255, 255, 255, 0.96)',
              borderColor: theme.borderColor
            }}
          >
            <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
              <div className="min-w-0 leading-tight">
                <div className={`text-[10px] font-bold truncate ${mutedTextClass}`}>
                  {selectedOffer?.title || page.title}
                </div>
                <div
                  className="text-base font-black tabular-nums"
                  style={{ color: theme.primaryColor }}
                >
                  {formatDZD(discountedProductPrice)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => scrollToElement('form-container')}
                className="px-5 py-2.5 rounded-xl text-white font-black text-xs shadow-md flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.97] transition-transform whitespace-nowrap"
                style={{ backgroundColor: theme.primaryColor }}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>{tr.orderNow}</span>
              </button>
            </div>
          </div>
        )}

      {/* 1-Click Post-Purchase Upsell Modal */}
      {upsellOfferModalData && activePostPurchaseUpsell && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto sf-fade-in">
          <div className="bg-white text-slate-900 rounded-3xl p-6 max-w-md w-full text-right space-y-4 shadow-2xl border border-slate-100 my-6 sf-modal-in">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-emerald-700 text-xs font-extrabold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>تم تسجيل طلبك #{upsellOfferModalData.orderNumber} بنجاح</span>
              </div>
              <button
                type="button"
                onClick={handleDeclinePostPurchaseUpsell}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                title="متابعة طلبي"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: theme.primaryColor }}>
                <Gift className="w-4 h-4" />
                <span>عرض حصري لطلبك الحالي — توصيل مجاني فوق نفس الطرد</span>
              </div>
              <h3 className="text-lg font-black text-slate-900 leading-snug">
                {activePostPurchaseUpsell.title}
              </h3>
              {activePostPurchaseUpsell.subtitle && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {activePostPurchaseUpsell.subtitle}
                </p>
              )}
            </div>

            {activePostPurchaseUpsell.imageUrl && (
              <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[16/10] bg-slate-50">
                <SmartImage
                  src={activePostPurchaseUpsell.imageUrl}
                  alt={activePostPurchaseUpsell.title}
                  priority="auto"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 tabular-nums">
              <div>
                <div className="text-[11px] font-bold text-slate-500">السعر الإضافي الخاص:</div>
                <div className="flex items-baseline gap-2">
                  <span
                    className="text-xl font-black"
                    style={{ color: theme.primaryColor }}
                  >
                    {formatDZD(activePostPurchaseUpsell.price)}
                  </span>
                  {activePostPurchaseUpsell.comparePrice &&
                    activePostPurchaseUpsell.comparePrice > activePostPurchaseUpsell.price && (
                      <span className="text-xs line-through text-slate-400">
                        {formatDZD(activePostPurchaseUpsell.comparePrice)}
                      </span>
                    )}
                </div>
              </div>
              <div className="text-left text-[11px]">
                <div className="text-slate-500">الشحن الإضافي</div>
                <div className="font-black text-emerald-600">0 دج (مجاني)</div>
              </div>
            </div>

            {upsellError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {upsellError}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={isApplyingUpsell}
                onClick={handleAcceptPostPurchaseUpsell}
                className="w-full py-3.5 px-4 rounded-xl text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: theme.primaryColor }}
              >
                {isApplyingUpsell ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الإضافة إلى طلبك...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>إضافة إلى طلبي الحالي بضغطة واحدة</span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={isApplyingUpsell}
                onClick={handleDeclinePostPurchaseUpsell}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                لا شكراً، متابعة طلبي الحالي فقط
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {successModalData && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 sf-fade-in">
          <div className="bg-white text-slate-900 rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 shadow-2xl sf-modal-in">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <Check className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black">تم تسجيل طلبك بنجاح!</h3>

            <div className="bg-slate-50 p-4 rounded-2xl text-right space-y-2 border border-slate-100 text-sm">
              <div className="flex justify-between items-center border-b pb-2">
                <span className="text-slate-500 font-medium">رقم الطلب:</span>
                <span className="font-bold font-mono" style={{ color: theme.primaryColor }}>
                  {successModalData.orderNumber}
                </span>
              </div>
              <div className="flex justify-between items-center border-b pb-2">
                <span className="text-slate-500 font-medium">المنتج / العرض:</span>
                <span className="font-bold text-xs">{successModalData.bundleDetails}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">حالة الطلب:</span>
                <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full text-xs font-bold">
                  قيد التأكيد
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs text-slate-500 font-medium">
                اضغط هنا لإرسال تأكيد الطلب عبر الواتساب:
              </p>
              <a
                href={successModalData.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 bg-[#25D366] hover:bg-emerald-600 text-white font-extrabold rounded-xl transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-center gap-2 text-sm shadow-md"
              >
                <MessageCircle className="w-5 h-5" />
                <span>تأكيد الطلب الآن عبر واتساب</span>
              </a>
            </div>

            <button
              type="button"
              onClick={handleProceedToTrackingFromSuccess}
              className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all active:scale-[0.98] text-sm cursor-pointer"
            >
              الانتقال لمتابعة مراحل التتبع
            </button>
          </div>
        </div>
      )}

      {/* Smart Header New Order Modal */}
      {newOrderModalOpen && (
        <div
          onClick={e => {
            if (e.target === e.currentTarget) setNewOrderModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sf-fade-in"
        >
          <div className="bg-white text-slate-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 text-center space-y-4 sf-modal-in">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center mx-auto"
              style={{ backgroundColor: theme.softTintColor, color: theme.primaryColor }}
            >
              <ShoppingCart className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black">تأكيد طلب جديد</h3>
            <p className="text-sm text-slate-600">
              هل أنت متأكد من رغبتك في الانتقال لطلب منتج جديد وإضافته؟
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => resetToNewOrder('form-container')}
                className="w-full text-white py-2.5 rounded-xl font-bold text-sm shadow-md active:scale-[0.98] transition-transform cursor-pointer"
                style={{ backgroundColor: theme.primaryColor }}
              >
                الانتقال إلى صفحة الطلب
              </button>
              <button
                type="button"
                onClick={() => resetToNewOrder('offers-section')}
                className="w-full py-2.5 rounded-xl font-bold text-sm active:scale-[0.98] transition-transform cursor-pointer"
                style={{ backgroundColor: theme.softTintColor, color: theme.primaryColor }}
              >
                اختر الباقة المناسبة
              </button>
              <button
                type="button"
                onClick={() => setNewOrderModalOpen(false)}
                className="w-full text-slate-500 hover:text-slate-700 py-1.5 text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Prompt Modal (Copy Order Number / New Order / Stay Tracking) */}
      {orderPromptModalOpen && trackedOrder && (
        <div
          onClick={e => {
            if (e.target === e.currentTarget) setOrderPromptModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sf-fade-in"
        >
          <div className="bg-white text-slate-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 text-center space-y-4 sf-modal-in">
            <button
              type="button"
              onClick={() => setOrderPromptModalOpen(false)}
              className="float-left text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center mx-auto"
              style={{ backgroundColor: theme.softTintColor, color: theme.primaryColor }}
            >
              <Receipt className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black">معلومات طلبك الحالي</h3>
            <p className="text-xs text-slate-500">
              رقم الطلب الخاص بك (احتفظ به لتتبع طلبك لاحقاً):
            </p>

            <div
              className="p-3 rounded-xl border flex items-center justify-between"
              style={{ backgroundColor: theme.softTintColor, borderColor: theme.borderColor }}
            >
              <span className="font-black text-base tracking-wider font-mono" style={{ color: theme.primaryColor }}>
                {trackedOrder.orderNumber}
              </span>
              <button
                type="button"
                onClick={handleCopyOrderNumber}
                className="text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer min-w-[82px] justify-center active:scale-95 transition-transform"
                style={{ backgroundColor: theme.primaryColor }}
              >
                <span className="flex items-center gap-1">
                  {copiedOrderId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedOrderId ? 'تم النسخ' : 'نسخ الرقم'}</span>
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => resetToNewOrder('form-container')}
                className="w-full text-white py-2.5 rounded-xl font-bold text-sm shadow-md active:scale-[0.98] transition-transform cursor-pointer"
                style={{ backgroundColor: theme.primaryColor }}
              >
                إجراء طلب جديد
              </button>
              <button
                type="button"
                onClick={() => setOrderPromptModalOpen(false)}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-sm active:scale-[0.98] transition-transform cursor-pointer"
              >
                تتبع طلبه (البقاء على صفحة التتبع)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Interactive Zoom & Pan Lightbox */}
      {lightboxOpen && activeImage && !imgError && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة الصورة بملء الشاشة"
          onClick={e => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-sm flex flex-col justify-between p-3 sm:p-5 sf-fade-in"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 text-white z-20">
            <div className="flex items-center gap-2.5 min-w-0">
              {allGallery.length > 1 && (
                <span
                  className="px-2.5 py-1 rounded-full bg-white/10 text-xs font-bold tabular-nums shrink-0"
                  dir="ltr"
                >
                  {activeGalleryIndex + 1} / {allGallery.length}
                </span>
              )}
              <span className="text-xs sm:text-sm font-bold truncate opacity-90">
                {page.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="إغلاق المعاينة"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center Interactive Viewport */}
          <div
            onWheel={e => {
              e.preventDefault();
              updateLightboxZoom(lightboxZoom + (e.deltaY < 0 ? 0.2 : -0.2));
            }}
            onDoubleClick={() => {
              if (lightboxZoom > 1) {
                setLightboxZoom(1);
                setLightboxPan({ x: 0, y: 0 });
              } else {
                updateLightboxZoom(2);
              }
            }}
            onPointerDown={e => {
              if ((e.target as HTMLElement).closest('button')) return;
              lightboxDragRef.current = {
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                panStartX: lightboxPan.x,
                panStartY: lightboxPan.y
              };
              lightboxSwipeDeltaRef.current = 0;
              setIsLightboxDragging(true);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerMove={e => {
              const drag = lightboxDragRef.current;
              if (!drag || drag.pointerId !== e.pointerId) return;
              const dx = e.clientX - drag.startX;
              const dy = e.clientY - drag.startY;
              if (lightboxZoom > 1) {
                setLightboxPan(clampLightboxPan(drag.panStartX + dx, drag.panStartY + dy, lightboxZoom));
              } else {
                lightboxSwipeDeltaRef.current = dx;
              }
            }}
            onPointerUp={e => {
              const drag = lightboxDragRef.current;
              if (!drag || drag.pointerId !== e.pointerId) return;
              const swipeDx = lightboxSwipeDeltaRef.current;
              lightboxDragRef.current = null;
              lightboxSwipeDeltaRef.current = 0;
              setIsLightboxDragging(false);
              if (lightboxZoom === 1 && allGallery.length > 1 && Math.abs(swipeDx) >= 50) {
                if (swipeDx > 0) {
                  selectGalleryIndex(activeGalleryIndex + 1);
                } else {
                  selectGalleryIndex(activeGalleryIndex - 1);
                }
              }
            }}
            onPointerCancel={() => {
              lightboxDragRef.current = null;
              lightboxSwipeDeltaRef.current = 0;
              setIsLightboxDragging(false);
            }}
            className={`relative flex-1 min-h-0 flex items-center justify-center overflow-hidden select-none my-2 ${
              lightboxZoom > 1
                ? isLightboxDragging
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
                : 'cursor-zoom-in'
            }`}
            style={{ touchAction: 'none' }}
          >
            <img
              src={activeImage}
              alt={page.title}
              draggable={false}
              referrerPolicy="no-referrer"
              className={`max-h-[72vh] max-w-[92vw] object-contain rounded-xl shadow-2xl pointer-events-none ${
                isLightboxDragging ? '' : 'transition-transform duration-150 ease-out'
              }`}
              style={{
                transform: `translate3d(${lightboxPan.x}px, ${lightboxPan.y}px, 0) scale(${lightboxZoom})`
              }}
            />

            {allGallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => selectGalleryIndex(activeGalleryIndex - 1)}
                  aria-label="الصورة السابقة"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => selectGalleryIndex(activeGalleryIndex + 1)}
                  aria-label="الصورة التالية"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {/* Bottom Controls: Zoom, Directional Nudge (when zoomed), and Thumbnails */}
          <div className="flex flex-col items-center gap-3 z-20">
            <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-white/10 backdrop-blur-md text-white">
              <button
                type="button"
                onClick={() => updateLightboxZoom(lightboxZoom - 0.25)}
                disabled={lightboxZoom <= 1}
                aria-label="تصغير"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold tabular-nums min-w-[44px] text-center" dir="ltr">
                {Math.round(lightboxZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => updateLightboxZoom(lightboxZoom + 0.25)}
                disabled={lightboxZoom >= 3}
                aria-label="تكبير"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              {lightboxZoom > 1 && (
                <>
                  <span className="w-px h-5 bg-white/20 mx-0.5" />
                  <button
                    type="button"
                    onClick={() => nudgeLightboxPan(0, 40)}
                    aria-label="تحريك للأعلى"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeLightboxPan(0, -40)}
                    aria-label="تحريك للأسفل"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeLightboxPan(-40, 0)}
                    aria-label="تحريك لليمين"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeLightboxPan(40, 0)}
                    aria-label="تحريك لليسار"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLightboxZoom(1);
                      setLightboxPan({ x: 0, y: 0 });
                    }}
                    aria-label="إعادة الضبط"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {allGallery.length > 1 && (
              <div className="flex items-center justify-center gap-2 overflow-x-auto max-w-full pb-1">
                {allGallery.map((imgUrl, idx) => (
                  <button
                    key={`lb-thumb-${idx}`}
                    type="button"
                    onClick={() => selectGalleryIndex(idx)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                      activeGalleryIndex === idx
                        ? 'border-white scale-105 opacity-100'
                        : 'border-transparent opacity-55 hover:opacity-90'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${page.title} ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Customer Review Photo Lightbox */}
      {reviewLightboxPhoto && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReviewLightboxPhoto(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setReviewLightboxPhoto(null)}
              aria-label="إغلاق"
              className="absolute -top-11 left-0 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={reviewLightboxPhoto}
              alt={page.title}
              className="w-full max-h-[82vh] object-contain rounded-2xl bg-slate-900 shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Optional 1-Tap Phone Number Confirmation Shield (Anti-Fake / Anti-Typo) */}
      {phoneConfirmModalOpen && (
        <div
          className="fixed inset-0 z-[98] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPhoneConfirmModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl p-6 shadow-2xl border space-y-4 text-center"
            style={{
              backgroundColor: theme.surfaceColor,
              borderColor: theme.borderColor,
              color: theme.textColor
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <Phone className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black">
                {locale === 'fr' ? 'Confirmez votre numéro de téléphone' : 'تأكيد رقم هاتفك قبل إرسال الطلب'}
              </h3>
              <p className="text-xs opacity-75">
                {locale === 'fr'
                  ? 'Vérifiez que ce numéro est correct pour confirmer la livraison :'
                  : 'تأكد أن هذا الرقم صحيح وشغّال حتى نتمكن من تأكيد طلبك وشحنه لك:'}
              </p>
            </div>
            <div
              className="py-3 px-4 rounded-xl font-mono text-2xl font-black tracking-widest border"
              dir="ltr"
              style={{
                backgroundColor: theme.softTintColor,
                borderColor: theme.borderColor,
                color: theme.primaryColor
              }}
            >
              {(validateAlgerianPhone(phone).normalized || phone).replace(
                /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/,
                '$1 $2 $3 $4 $5'
              )}
            </div>
            <div className="text-xs opacity-80">
              {page.title} · <strong dir="ltr">{formatDZD(grandTotal)}</strong>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  const normalized = validateAlgerianPhone(phone).normalized;
                  confirmedPhoneForSubmitRef.current = normalized || phone.trim();
                  setPhoneConfirmModalOpen(false);
                  void handleCheckoutSubmit({ preventDefault: () => {} } as React.FormEvent);
                }}
                className="w-full py-3.5 px-4 rounded-xl text-white font-black text-sm shadow-lg cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ backgroundColor: theme.primaryColor }}
              >
                {locale === 'fr'
                  ? 'Oui, mon numéro est correct — Confirmer'
                  : 'نعم، رقمي صحيح — أرسل الطلب الآن'}
              </button>
              <button
                type="button"
                onClick={() => setPhoneConfirmModalOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold border cursor-pointer opacity-80 hover:opacity-100"
                style={{ borderColor: theme.borderColor }}
              >
                {locale === 'fr' ? 'Modifier le numéro' : 'تعديل رقم الهاتف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
