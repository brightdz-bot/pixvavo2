import React, { useState, useEffect, Suspense } from 'react';
import {
  LandingPage,
  LandingPageLayoutStyle,
  LandingPageOffer,
  LandingPageTheme,
  ProductVariant,
  LandingPageReview,
  LandingPageFaq,
  SocialProofEntry
} from '../../types';
import { ALGERIA_WILAYAS, LANDING_THEME_PRESETS, formatDZD } from '../../data/wilayas';
import { parseProductVideo } from '../../utils/videoMedia';
import {
  findLandingTemplate,
  resolveLandingLayoutStyle,
  isLandingSectionVisible,
  buildAllVisibleSectionVisibility,
  resolveOrderFormConfig,
  resolveHeroBlockOrder,
  resolvePageBandOrder,
  resolveTextAlign,
  textAlignClass,
  rtlFlexJustifyClass
} from '../../data/landingTemplates';
import { DEFAULT_ASSETS } from '../../data/defaultAssets';
import {
  createSmartNeckMassagerLandingPage,
  SMART_NECK_MASSAGER_SLUG,
  createBinfenWalletLandingPage,
  BINFEN_WALLET_SLUG,
  createWordChallengeBoardLandingPage,
  WORD_CHALLENGE_SLUG,
  createStudioRgbLightLandingPage,
  STUDIO_RGB_LIGHT_SLUG,
  createS21FlashlightLandingPage,
  S21_FLASHLIGHT_SLUG,
  createFloatingTeapotLandingPage,
  FLOATING_TEAPOT_SLUG,
  createCampingStringLightLandingPage,
  CAMPING_STRING_LIGHT_SLUG,
  createCarEmergencyLightLandingPage,
  CAR_EMERGENCY_LIGHT_SLUG
} from '../../data/starterTemplates';
import {
  HEADING_FONTS,
  BODY_FONTS,
  DEFAULT_HEADING_FONT,
  DEFAULT_BODY_FONT,
  findFont,
  loadFonts
} from '../../data/fonts';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { MathPriceInput } from '../common/MathPriceInput';
import { evaluateMathExpression } from '../../utils/mathExpression';
import { LandingTemplatePickerModal } from './LandingTemplatePickerModal';
import { LandingSectionVisibilityPanel } from './LandingSectionVisibilityPanel';
import type { ImageAspectPresetId } from '../common/ImageRepositionModal';
import { buildLandingPageUrl } from '../../utils/urlRouting';
import { resizeImageToDataUrl, resizeDetailImageToDataUrl } from '../../services/branding';
import {
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  Palette,
  Type,
  Layers,
  Image as ImageIcon,
  Share2,
  CheckCircle2,
  Copy,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Eye,
  Upload,
  Star,
  Flame,
  Save,
  Globe,
  Tag,
  MessageSquare,
  Sparkles,
  Gift,
  HelpCircle,
  X,
  Move,
  GripVertical,
  LayoutTemplate,
  Video,
  Play,
  Bell,
  Languages
} from 'lucide-react';

const VARIANT_SWATCH_PRESETS = [
  '#111827',
  '#ffffff',
  '#b45309',
  '#d4af37',
  '#dc2626',
  '#059669',
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#64748b'
];

const STARTER_SOCIAL_PROOF: Array<{ name: string; wilaya: string; timeAgo: string }> = [
  { name: 'أمين', wilaya: 'الجزائر', timeAgo: 'منذ 7 دقائق' },
  { name: 'سارة', wilaya: 'وهران', timeAgo: 'منذ 14 دقيقة' },
  { name: 'يوسف', wilaya: 'قسنطينة', timeAgo: 'منذ 23 دقيقة' },
  { name: 'مريم', wilaya: 'سطيف', timeAgo: 'منذ 38 دقيقة' }
];

const ImageRepositionModal = React.lazy(() =>
  import('../common/ImageRepositionModal').then(m => ({ default: m.ImageRepositionModal }))
);

const STARTER_DZ_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'كم تستغرق مدة التوصيل إلى ولايتي؟',
    answer: 'التوصيل سريع لكافة الـ 58 ولاية خلال 24 إلى 48 ساعة للولايات الشمالية، و48 إلى 72 ساعة لولايات الجنوب.'
  },
  {
    question: 'هل يمكنني معاينة المنتج قبل الدفع؟',
    answer: 'نعم بالتأكيد، الدفع يكون عند الاستلام 100% بعد فتح الطرد ومعاينة المنتج والتأكد من جودته.'
  },
  {
    question: 'كيف يتم تأكيد طلبي بعد ملء الاستمارة؟',
    answer: 'بمجرد تسجيل طلبك سيتصل بك فريقنا هاتفياً خلال وقت قصير لتأكيد العنوان وإرسال الطرد مباشرة.'
  },
  {
    question: 'هل يتوفر الاستبدال في حال وجود أي خلل؟',
    answer: 'نعم، نضمن لك حق الاستبدال المجاني في حال وصول المنتج به أي عيب أو عدم تطابق مع الطلب.'
  }
];

interface Props {
  storeId: string;
  storeCustomDomain?: string;
  storeSubdomain?: string;
  landingPages: LandingPage[];
  onSaveLandingPage: (page: LandingPage) => Promise<boolean>;
  onDeleteLandingPage: (pageId: string) => Promise<void>;
  onPreviewPage: (slug: string) => void;
}

function createEmptyPage(
  storeId: string,
  layoutStyle: LandingPageLayoutStyle = 'classic',
  applyDefaultPalette = true
): LandingPage {
  const rand = Math.random().toString(36).substring(2, 6);
  const template = findLandingTemplate(layoutStyle);
  const initialTheme: LandingPageTheme = applyDefaultPalette
    ? { ...template.defaultTheme, layoutStyle }
    : { ...LANDING_THEME_PRESETS[0], layoutStyle };

  return {
    id: 'lp_' + Math.random().toString(36).substring(2, 9),
    storeId,
    slug: `offer-${rand}`,
    title: '',
    highlightTitle: '',
    description: '',
    category: 'الديكور والمنزل',
    stock: 30,
    badgeText: 'الأكثر طلباً',
    mainImage: DEFAULT_ASSETS.towelHolderMain,
    galleryImages: [
      DEFAULT_ASSETS.towelHolderMain,
      DEFAULT_ASSETS.towelHolderBathroom,
      DEFAULT_ASSETS.towelHolderKitchen,
      DEFAULT_ASSETS.towelHolderDetail
    ],
    offers: [
      {
        id: 'pack1',
        title: 'العرض العادي (قطعة واحدة)',
        subtitle: 'مناسب للتجربة والاستخدام الشخصي',
        quantity: 1,
        price: 1900,
        costPrice: 950,
        isDefault: false
      },
      {
        id: 'pack2',
        title: 'عرض القطعتين (الأكثر مبيعاً)',
        subtitle: 'قطعتين بسعر اقتصادي موفر',
        quantity: 2,
        price: 3300,
        costPrice: 1750,
        comparePrice: 3800,
        badge: 'توفير رائع',
        isDefault: true
      },
      {
        id: 'pack4',
        title: 'العرض العائلي الفاخر (4 قطع)',
        subtitle: 'أقصى توفير للعائلات',
        quantity: 4,
        price: 6200,
        costPrice: 3300,
        comparePrice: 7600,
        isDefault: false
      }
    ],
    theme: initialTheme,
    integrations: {
      pixelId: '',
      whatsappNumber: '',
      googleSheetWebhook: '',
      sectionVisibility: buildAllVisibleSectionVisibility()
    },
    isPublished: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export const LandingPagesTab: React.FC<Props> = ({
  storeId,
  storeCustomDomain,
  storeSubdomain,
  landingPages,
  onSaveLandingPage,
  onDeleteLandingPage,
  onPreviewPage
}) => {
  const [editingPage, setEditingPage] = useState<LandingPage | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pageToDelete, setPageToDelete] = useState<LandingPage | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [variantOptionDrafts, setVariantOptionDrafts] = useState<Record<string, string>>({});
  const [quickPricePageId, setQuickPricePageId] = useState<string | null>(null);
  const [quickPriceDrafts, setQuickPriceDrafts] = useState<
    Record<string, { price: string; comparePrice: string }>
  >({});
  const [quickPriceError, setQuickPriceError] = useState<string | null>(null);
  const [isSavingQuickPrice, setIsSavingQuickPrice] = useState(false);
  const [detailImageUrlDraft, setDetailImageUrlDraft] = useState('');
  const [isUploadingDetailImages, setIsUploadingDetailImages] = useState(false);
  const [imageCropState, setImageCropState] = useState<{
    source: File | string;
    title: string;
    subtitle: string;
    defaultAspect: ImageAspectPresetId;
    maxOutputSize: number;
    onApply: (dataUrl: string) => void;
    onUseOriginal?: () => Promise<void> | void;
  } | null>(null);
  const [draggedGallerySlot, setDraggedGallerySlot] = useState<number | null>(null);
  const [dragOverGallerySlot, setDragOverGallerySlot] = useState<number | null>(null);
  const [draggedDetailIdx, setDraggedDetailIdx] = useState<number | null>(null);
  const [dragOverDetailIdx, setDragOverDetailIdx] = useState<number | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewShowVideo, setPreviewShowVideo] = useState(false);
  const [editingVariantMediaKey, setEditingVariantMediaKey] = useState<string | null>(null);
  const [templatePickerMode, setTemplatePickerMode] = useState<'create' | 'switch' | null>(null);
  const [isAddingStarterProduct, setIsAddingStarterProduct] = useState(false);
  const [isAddingBinfenProduct, setIsAddingBinfenProduct] = useState(false);
  const [isAddingWordChallengeProduct, setIsAddingWordChallengeProduct] = useState(false);
  const [isAddingStudioRgbProduct, setIsAddingStudioRgbProduct] = useState(false);
  const [isAddingS21Product, setIsAddingS21Product] = useState(false);
  const [isAddingFloatingTeapotProduct, setIsAddingFloatingTeapotProduct] = useState(false);
  const [isAddingCampingLightProduct, setIsAddingCampingLightProduct] = useState(false);
  const [isAddingCarEmergencyLightProduct, setIsAddingCarEmergencyLightProduct] = useState(false);

  const hasCarEmergencyLightPage = landingPages.some(
    p =>
      p.id === 'lp_car_emergency_light_10m' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(CAR_EMERGENCY_LIGHT_SLUG))
  );

  const handleAddCarEmergencyLightTemplate = async () => {
    if (isAddingCarEmergencyLightProduct) return;
    setIsAddingCarEmergencyLightProduct(true);
    try {
      const randId = 'lp_car_light_' + Math.random().toString(36).substring(2, 8);
      const basePage = createCarEmergencyLightLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${CAR_EMERGENCY_LIGHT_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingCarEmergencyLightProduct(false);
    }
  };

  const hasCampingLightPage = landingPages.some(
    p =>
      p.id === 'lp_camping_string_light_10m' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(CAMPING_STRING_LIGHT_SLUG))
  );

  const handleAddCampingLightTemplate = async () => {
    if (isAddingCampingLightProduct) return;
    setIsAddingCampingLightProduct(true);
    try {
      const randId = 'lp_camping_' + Math.random().toString(36).substring(2, 8);
      const basePage = createCampingStringLightLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${CAMPING_STRING_LIGHT_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingCampingLightProduct(false);
    }
  };

  const hasFloatingTeapotPage = landingPages.some(
    p =>
      p.id === 'lp_floating_teapot_fountain' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(FLOATING_TEAPOT_SLUG))
  );

  const handleAddFloatingTeapotTemplate = async () => {
    if (isAddingFloatingTeapotProduct) return;
    setIsAddingFloatingTeapotProduct(true);
    try {
      const randId = 'lp_teapot_' + Math.random().toString(36).substring(2, 8);
      const basePage = createFloatingTeapotLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${FLOATING_TEAPOT_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingFloatingTeapotProduct(false);
    }
  };

  const hasS21FlashlightPage = landingPages.some(
    p =>
      p.id === 'lp_s21_tactical_flashlight' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(S21_FLASHLIGHT_SLUG))
  );

  const handleAddS21FlashlightTemplate = async () => {
    if (isAddingS21Product) return;
    setIsAddingS21Product(true);
    try {
      const randId = 'lp_s21_' + Math.random().toString(36).substring(2, 8);
      const basePage = createS21FlashlightLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${S21_FLASHLIGHT_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingS21Product(false);
    }
  };

  const hasStudioRgbPage = landingPages.some(
    p =>
      p.id === 'lp_studio_rgb_light_pro' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(STUDIO_RGB_LIGHT_SLUG))
  );

  const handleAddStudioRgbTemplate = async () => {
    if (isAddingStudioRgbProduct) return;
    setIsAddingStudioRgbProduct(true);
    try {
      const randId = 'lp_rgb_' + Math.random().toString(36).substring(2, 8);
      const basePage = createStudioRgbLightLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${STUDIO_RGB_LIGHT_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingStudioRgbProduct(false);
    }
  };

  const hasWordChallengePage = landingPages.some(
    p =>
      p.id === 'lp_word_challenge_board' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(WORD_CHALLENGE_SLUG))
  );

  const handleAddWordChallengeTemplate = async () => {
    if (isAddingWordChallengeProduct) return;
    setIsAddingWordChallengeProduct(true);
    try {
      const randId = 'lp_word_' + Math.random().toString(36).substring(2, 8);
      const basePage = createWordChallengeBoardLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${WORD_CHALLENGE_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingWordChallengeProduct(false);
    }
  };

  const hasBinfenWalletPage = landingPages.some(
    p =>
      p.id === 'lp_binfen_magsafe_wallet' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(BINFEN_WALLET_SLUG))
  );

  const handleAddBinfenWalletTemplate = async () => {
    if (isAddingBinfenProduct) return;
    setIsAddingBinfenProduct(true);
    try {
      const randId = 'lp_binfen_' + Math.random().toString(36).substring(2, 8);
      const basePage = createBinfenWalletLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${BINFEN_WALLET_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingBinfenProduct(false);
    }
  };

  const hasNeckMassagerPage = landingPages.some(
    p =>
      p.id === 'lp_smart_neck_massager' ||
      (typeof p.slug === 'string' && p.slug.toLowerCase().startsWith(SMART_NECK_MASSAGER_SLUG))
  );

  const handleAddSmartNeckMassagerTemplate = async () => {
    if (isAddingStarterProduct) return;
    setIsAddingStarterProduct(true);
    try {
      const randId = 'lp_jt88_' + Math.random().toString(36).substring(2, 8);
      const basePage = createSmartNeckMassagerLandingPage(storeId, { id: randId });
      const saved = await onSaveLandingPage(basePage);
      if (!saved) {
        const suffix = Math.random().toString(36).substring(2, 6);
        await onSaveLandingPage({
          ...basePage,
          slug: `${SMART_NECK_MASSAGER_SLUG}-${suffix}`
        });
      }
    } finally {
      setIsAddingStarterProduct(false);
    }
  };

  const isEditorOpen = Boolean(editingPage);
  const editingPageId = editingPage?.id || null;
  useEffect(() => {
    if (isEditorOpen) {
      loadFonts([...HEADING_FONTS, ...BODY_FONTS]);
    }
  }, [isEditorOpen]);

  useEffect(() => {
    setPreviewImageUrl(null);
    setPreviewShowVideo(false);
    setEditingVariantMediaKey(null);
  }, [editingPageId]);

  const openQuickPriceEditor = (lp: LandingPage) => {
    if (quickPricePageId === lp.id) {
      setQuickPricePageId(null);
      setQuickPriceError(null);
      return;
    }
    const drafts: Record<string, { price: string; comparePrice: string }> = {};
    for (const offer of lp.offers) {
      drafts[offer.id] = {
        price: String(offer.price ?? ''),
        comparePrice: offer.comparePrice ? String(offer.comparePrice) : ''
      };
    }
    setQuickPriceDrafts(drafts);
    setQuickPriceError(null);
    setQuickPricePageId(lp.id);
  };

  const handleSaveQuickPrices = async (lp: LandingPage) => {
    setQuickPriceError(null);
    const updatedOffers: LandingPageOffer[] = [];
    for (const offer of lp.offers) {
      const draft = quickPriceDrafts[offer.id];
      const priceEval = evaluateMathExpression(draft?.price ?? '');
      const nextPrice = priceEval.ok ? priceEval.value : Number(draft?.price);
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        setQuickPriceError(`يرجى إدخال سعر أو عملية حسابية صحيحة أكبر من 0 للباقة "${offer.title}".`);
        return;
      }
      const rawCompare = (draft?.comparePrice || '').trim();
      let nextCompare: number | undefined;
      if (rawCompare) {
        const cmpEval = evaluateMathExpression(rawCompare);
        nextCompare = cmpEval.ok ? cmpEval.value : Number(rawCompare);
        if (!Number.isFinite(nextCompare) || nextCompare <= 0) {
          setQuickPriceError(`سعر الشطب غير صحيح للباقة "${offer.title}".`);
          return;
        }
      }
      updatedOffers.push({
        ...offer,
        price: Math.round(nextPrice),
        comparePrice: nextCompare ? Math.round(nextCompare) : undefined
      });
    }

    setIsSavingQuickPrice(true);
    try {
      const ok = await onSaveLandingPage({
        ...lp,
        offers: updatedOffers,
        updatedAt: new Date().toISOString()
      });
      if (ok) {
        setQuickPricePageId(null);
        setQuickPriceError(null);
      }
    } finally {
      setIsSavingQuickPrice(false);
    }
  };

  const handleCopyLink = (slug: string) => {
    try {
      const cleanUrl = buildLandingPageUrl(slug, undefined, {
        customDomain: storeCustomDomain,
        storeSubdomain
      });
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(cleanUrl).catch(() => {
          const ta = document.createElement('textarea');
          ta.value = cleanUrl;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        });
      } else {
        const ta = document.createElement('textarea');
        ta.value = cleanUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const processRawFileFallback = async (
    file: File,
    onResult: (dataUrl: string) => void,
    isDetailImage = false
  ) => {
    try {
      const optimized = isDetailImage
        ? await resizeDetailImageToDataUrl(file, 1440, 3600)
        : await resizeImageToDataUrl(file, 1200, false);
      onResult(optimized);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onResult(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void,
    options?: {
      title?: string;
      subtitle?: string;
      defaultAspect?: ImageAspectPresetId;
      maxOutputSize?: number;
    }
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setEditorError('حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 8 ميغابايت.');
      return;
    }
    setEditorError(null);
    setImageCropState({
      source: file,
      title: options?.title || 'تحريك وضبط الصورة',
      subtitle: options?.subtitle || 'اسحب الصورة وحرّكها أو استخدم أزرار التقريب والتوجيه لضبط الإطار',
      defaultAspect: options?.defaultAspect || '4:5',
      maxOutputSize: options?.maxOutputSize || 1080,
      onApply: dataUrl => {
        onResult(dataUrl);
        setImageCropState(null);
      },
      onUseOriginal: async () => {
        await processRawFileFallback(file, onResult, false);
        setImageCropState(null);
      }
    });
  };

  const openImageEditorForUrl = (
    url: string,
    onResult: (dataUrl: string) => void,
    options: {
      title: string;
      subtitle?: string;
      defaultAspect: ImageAspectPresetId;
      maxOutputSize: number;
    }
  ) => {
    const clean = url.trim();
    if (!clean) return;
    setEditorError(null);
    setImageCropState({
      source: clean,
      title: options.title,
      subtitle: options.subtitle || 'اسحب الصورة وحرّكها أو استخدم أزرار التقريب والتوجيه لضبط الإطار',
      defaultAspect: options.defaultAspect,
      maxOutputSize: options.maxOutputSize,
      onApply: dataUrl => {
        onResult(dataUrl);
        setImageCropState(null);
      }
    });
  };

  // Slot -1 = mainImage, slots 0..3 = galleryImages[0..3]
  const handleSwapProductImageSlots = (fromSlot: number, toSlot: number) => {
    if (!editingPage || fromSlot === toSlot) return;
    setEditingPage(prev => {
      if (!prev) return prev;
      const gallery = [0, 1, 2, 3].map(i => prev.galleryImages[i] || '');
      const getVal = (slot: number) => (slot === -1 ? prev.mainImage || '' : gallery[slot] || '');
      const fromVal = getVal(fromSlot);
      const toVal = getVal(toSlot);
      let nextMain = prev.mainImage;
      if (fromSlot === -1) {
        nextMain = toVal;
      } else {
        gallery[fromSlot] = toVal;
      }
      if (toSlot === -1) {
        nextMain = fromVal;
      } else {
        gallery[toSlot] = fromVal;
      }
      return { ...prev, mainImage: nextMain, galleryImages: gallery };
    });
  };

  const getEditingDetailImages = (page: LandingPage): string[] =>
    Array.isArray(page.detailImages)
      ? page.detailImages
      : Array.isArray(page.integrations?.detailImages)
      ? page.integrations.detailImages
      : [];

  const handleDetailImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!editingPage || files.length === 0) return;

    setEditorError(null);

    // Single detail image upload opens interactive reposition/crop modal directly
    if (files.length === 1) {
      const file = files[0];
      if (file.size > 10 * 1024 * 1024) {
        setEditorError(`حجم الصورة "${file.name}" كبير جداً (الحد الأقصى 10 ميغابايت).`);
        return;
      }
      setImageCropState({
        source: file,
        title: 'تحريك وضبط الصورة التعريفية',
        subtitle: 'اضبط موضع الصورة أو اختر "استخدام كما هي" لعرضها بالكامل أسفل الاستمارة',
        defaultAspect: 'original',
        maxOutputSize: 1200,
        onApply: dataUrl => {
          setEditingPage(prev =>
            prev
              ? { ...prev, detailImages: [...getEditingDetailImages(prev), dataUrl] }
              : prev
          );
          setImageCropState(null);
        },
        onUseOriginal: async () => {
          setIsUploadingDetailImages(true);
          try {
            await processRawFileFallback(
              file,
              dataUrl => {
                setEditingPage(prev =>
                  prev
                    ? { ...prev, detailImages: [...getEditingDetailImages(prev), dataUrl] }
                    : prev
                );
              },
              true
            );
          } finally {
            setIsUploadingDetailImages(false);
            setImageCropState(null);
          }
        }
      });
      return;
    }

    setIsUploadingDetailImages(true);
    try {
      const added: string[] = [];
      for (const file of files) {
        if (file.size > 10 * 1024 * 1024) {
          setEditorError(`حجم الصورة "${file.name}" كبير جداً (الحد الأقصى 10 ميغابايت).`);
          continue;
        }
        try {
          const dataUrl = await resizeDetailImageToDataUrl(file, 1440, 3600);
          if (dataUrl) added.push(dataUrl);
        } catch {
          setEditorError(`تعذر معالجة الصورة "${file.name}".`);
        }
      }
      if (added.length > 0) {
        setEditingPage(prev =>
          prev
            ? { ...prev, detailImages: [...getEditingDetailImages(prev), ...added] }
            : prev
        );
      }
    } finally {
      setIsUploadingDetailImages(false);
    }
  };

  const handleAddDetailImageUrl = () => {
    if (!editingPage) return;
    const clean = detailImageUrlDraft.trim();
    if (!clean) return;
    if (!/^https?:\/\/|^\/|^data:image\//i.test(clean)) {
      setEditorError('يرجى إدخال رابط صورة صالح يبدأ بـ https:// أو رفع الصورة مباشرة من جهازك.');
      return;
    }
    setEditorError(null);
    setEditingPage({
      ...editingPage,
      detailImages: [...getEditingDetailImages(editingPage), clean]
    });
    setDetailImageUrlDraft('');
  };

  const handleMoveDetailImage = (idx: number, direction: -1 | 1) => {
    if (!editingPage) return;
    const list = [...getEditingDetailImages(editingPage)];
    const target = idx + direction;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    setEditingPage({ ...editingPage, detailImages: list });
  };

  const handleReorderDetailImages = (fromIdx: number, toIdx: number) => {
    if (!editingPage || fromIdx === toIdx) return;
    setEditingPage(prev => {
      if (!prev) return prev;
      const list = [...getEditingDetailImages(prev)];
      if (fromIdx < 0 || fromIdx >= list.length || toIdx < 0 || toIdx >= list.length) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, detailImages: list };
    });
  };

  const handleRemoveDetailImage = (idx: number) => {
    if (!editingPage) return;
    const next = getEditingDetailImages(editingPage).filter((_, i) => i !== idx);
    setEditingPage({ ...editingPage, detailImages: next });
  };

  const handleClearDetailImages = () => {
    if (!editingPage) return;
    setEditingPage({ ...editingPage, detailImages: [] });
  };

  const handleOfferChange = (idx: number, field: keyof LandingPageOffer, value: any) => {
    if (!editingPage) return;
    const nextOffers = editingPage.offers.map((o, i) => {
      if (field === 'isDefault') {
        return { ...o, isDefault: i === idx };
      }
      if (i !== idx) return o;
      return { ...o, [field]: value };
    });
    setEditingPage({ ...editingPage, offers: nextOffers });
  };

  const handleAddOffer = () => {
    if (!editingPage) return;
    const newOffer: LandingPageOffer = {
      id: 'pack_' + Math.random().toString(36).substring(2, 7),
      title: `باقة جديدة (${editingPage.offers.length + 1})`,
      subtitle: 'وصف مختصر للباقة',
      quantity: editingPage.offers.length + 1,
      price: 2500,
      costPrice: 1200,
      isDefault: editingPage.offers.length === 0
    };
    setEditingPage({ ...editingPage, offers: [...editingPage.offers, newOffer] });
  };

  const handleRemoveOffer = (idx: number) => {
    if (!editingPage || editingPage.offers.length <= 1) return;
    const filtered = editingPage.offers.filter((_, i) => i !== idx);
    if (!filtered.some(o => o.isDefault) && filtered[0]) {
      filtered[0].isDefault = true;
    }
    setEditingPage({ ...editingPage, offers: filtered });
  };

  const handleThemePreset = (preset: LandingPageTheme) => {
    if (!editingPage) return;
    setEditingPage({
      ...editingPage,
      theme: {
        ...preset,
        layoutStyle: editingPage.theme.layoutStyle || 'classic',
        headingFont: editingPage.theme.headingFont,
        bodyFont: editingPage.theme.bodyFont
      }
    });
  };

  const handleConfirmTemplatePicker = (
    style: LandingPageLayoutStyle,
    applyDefaultPalette: boolean
  ) => {
    const mode = templatePickerMode;
    setTemplatePickerMode(null);
    if (mode === 'create') {
      setEditingPage(createEmptyPage(storeId, style, applyDefaultPalette));
      return;
    }
    if (mode === 'switch' && editingPage) {
      const tpl = findLandingTemplate(style);
      setEditingPage({
        ...editingPage,
        theme: applyDefaultPalette
          ? { ...tpl.defaultTheme, layoutStyle: style }
          : { ...editingPage.theme, layoutStyle: style },
        integrations: {
          ...editingPage.integrations,
          pageSectionOrder: undefined
        }
      });
    }
  };

  const handleAddVariantPreset = (preset: 'color' | 'size' | 'custom') => {
    if (!editingPage) return;
    const current = editingPage.variants || [];
    const newVar: ProductVariant =
      preset === 'color'
        ? { id: 'var_' + Math.random().toString(36).substring(2, 7), name: 'اللون', options: ['أسود', 'أبيض', 'بني'] }
        : preset === 'size'
        ? { id: 'var_' + Math.random().toString(36).substring(2, 7), name: 'المقاس', options: ['M', 'L', 'XL'] }
        : { id: 'var_' + Math.random().toString(36).substring(2, 7), name: 'الخيار', options: ['قياسي'] };
    setEditingPage({ ...editingPage, variants: [...current, newVar] });
  };

  const handleUpdateVariantName = (idx: number, name: string) => {
    if (!editingPage) return;
    const next = (editingPage.variants || []).map((v, i) => (i === idx ? { ...v, name } : v));
    setEditingPage({ ...editingPage, variants: next });
  };

  const handleRemoveVariant = (idx: number) => {
    if (!editingPage) return;
    setEditingPage({
      ...editingPage,
      variants: (editingPage.variants || []).filter((_, i) => i !== idx)
    });
  };

  const handleAddVariantOption = (idx: number, varId: string) => {
    if (!editingPage) return;
    const draft = (variantOptionDrafts[varId] || '').trim();
    if (!draft) return;
    const tokens = draft
      .split(/[،,]/)
      .map(s => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const next = (editingPage.variants || []).map((v, i) => {
      if (i !== idx) return v;
      const merged = Array.from(new Set([...(v.options || []), ...tokens]));
      return { ...v, options: merged };
    });
    setEditingPage({ ...editingPage, variants: next });
    setVariantOptionDrafts(prev => ({ ...prev, [varId]: '' }));
  };

  const handleRemoveVariantOption = (varIdx: number, optIdx: number) => {
    if (!editingPage) return;
    const next = (editingPage.variants || []).map((v, i) =>
      i === varIdx ? { ...v, options: v.options.filter((_, oi) => oi !== optIdx) } : v
    );
    setEditingPage({ ...editingPage, variants: next });
  };

  const handleAddReview = () => {
    if (!editingPage) return;
    const current = editingPage.reviews || [];
    const sampleNames = ['أمين ب.', 'سارة م.', 'يوسف ق.', 'نهاد ل.', 'كريم د.'];
    const newRev: LandingPageReview = {
      id: 'rev_' + Math.random().toString(36).substring(2, 7),
      author: sampleNames[current.length % sampleNames.length],
      wilaya: 'الجزائر العاصمة',
      rating: 5,
      comment: 'منتج ممتاز وجودة عالية، التوصيل كان سريعاً والدفع عند الاستلام مريح جداً.',
      createdAt: new Date().toISOString()
    };
    setEditingPage({ ...editingPage, reviews: [...current, newRev] });
  };

  const handleUpdateReview = (idx: number, field: keyof LandingPageReview, value: any) => {
    if (!editingPage) return;
    const next = (editingPage.reviews || []).map((r, i) => (i === idx ? { ...r, [field]: value } : r));
    setEditingPage({ ...editingPage, reviews: next });
  };

  const handleRemoveReview = (idx: number) => {
    if (!editingPage) return;
    setEditingPage({
      ...editingPage,
      reviews: (editingPage.reviews || []).filter((_, i) => i !== idx)
    });
  };

  const handleSetVariantOptionImage = (vIdx: number, option: string, imageUrl: string) => {
    if (!editingPage) return;
    const next = (editingPage.variants || []).map((v, i) => {
      if (i !== vIdx) return v;
      const map = { ...(v.optionImages || {}) };
      if (imageUrl.trim()) {
        map[option] = imageUrl.trim();
      } else {
        delete map[option];
      }
      return { ...v, optionImages: map };
    });
    setEditingPage({ ...editingPage, variants: next });
    if (imageUrl.trim()) {
      setPreviewImageUrl(imageUrl.trim());
      setPreviewShowVideo(false);
    }
  };

  const handleSetVariantOptionColor = (vIdx: number, option: string, colorHex: string) => {
    if (!editingPage) return;
    const next = (editingPage.variants || []).map((v, i) => {
      if (i !== vIdx) return v;
      const map = { ...(v.optionColors || {}) };
      if (colorHex.trim()) {
        map[option] = colorHex.trim();
      } else {
        delete map[option];
      }
      return { ...v, optionColors: map };
    });
    setEditingPage({ ...editingPage, variants: next });
  };

  const handleSetVariantOptionStock = (vIdx: number, option: string, stockRaw: string) => {
    if (!editingPage) return;
    const next = (editingPage.variants || []).map((v, i) => {
      if (i !== vIdx) return v;
      const map = { ...(v.optionStocks || {}) };
      if (stockRaw.trim() === '') {
        delete map[option];
      } else {
        const parsed = Math.max(0, Math.floor(Number(stockRaw) || 0));
        map[option] = parsed;
      }
      return { ...v, optionStocks: map };
    });
    setEditingPage({ ...editingPage, variants: next });
  };

  const handleAddSocialProofEntry = () => {
    if (!editingPage) return;
    const sp = editingPage.integrations.socialProof || {};
    const list = sp.customEntries || [];
    const nextEntry: SocialProofEntry = {
      id: 'sp_' + Math.random().toString(36).substring(2, 7),
      name: '',
      wilaya: 'الجزائر',
      timeAgo: 'منذ 10 دقائق'
    };
    setEditingPage({
      ...editingPage,
      integrations: {
        ...editingPage.integrations,
        socialProof: { ...sp, enabled: true, customEntries: [...list, nextEntry] }
      }
    });
  };

  const handleLoadStarterSocialProof = () => {
    if (!editingPage) return;
    const sp = editingPage.integrations.socialProof || {};
    setEditingPage({
      ...editingPage,
      integrations: {
        ...editingPage.integrations,
        socialProof: {
          ...sp,
          enabled: true,
          customEntries: STARTER_SOCIAL_PROOF.map((item, idx) => ({
            id: `sp_init_${idx}_${Date.now()}`,
            ...item
          }))
        }
      }
    });
  };

  const handleUpdateSocialProofEntry = (
    idx: number,
    field: keyof SocialProofEntry,
    value: string
  ) => {
    if (!editingPage) return;
    const sp = editingPage.integrations.socialProof || {};
    const next = (sp.customEntries || []).map((e, i) => (i === idx ? { ...e, [field]: value } : e));
    setEditingPage({
      ...editingPage,
      integrations: {
        ...editingPage.integrations,
        socialProof: { ...sp, customEntries: next }
      }
    });
  };

  const handleRemoveSocialProofEntry = (idx: number) => {
    if (!editingPage) return;
    const sp = editingPage.integrations.socialProof || {};
    const next = (sp.customEntries || []).filter((_, i) => i !== idx);
    setEditingPage({
      ...editingPage,
      integrations: {
        ...editingPage.integrations,
        socialProof: { ...sp, customEntries: next }
      }
    });
  };

  const handleSubmitEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    setEditorError(null);

    if (!editingPage.title.trim()) {
      setEditorError('يرجى إدخال عنوان المنتج الرئيسي');
      return;
    }
    if (!editingPage.slug.trim()) {
      setEditorError('يرجى إدخال رابط الصفحة (Slug) بالأحرف الإنجليزية');
      return;
    }
    if (editingPage.offers.length === 0) {
      setEditorError('يجب إضافة باقة عرض واحدة على الأقل');
      return;
    }
    const trimmedVideoUrl = (editingPage.integrations?.productVideoUrl || '').trim();
    if (trimmedVideoUrl && !parseProductVideo(trimmedVideoUrl)) {
      setEditorError(
        'رابط الفيديو غير صالح. يرجى إدخال رابط YouTube أو TikTok أو Vimeo أو MP4 صالح (أو مسار محلي مثل /assets/videos/...)'
      );
      return;
    }

    setIsSaving(true);
    const cleanVariants = (editingPage.variants || [])
      .map(v => {
        const cleanOpts = (v.options || []).map(o => o.trim()).filter(Boolean);
        const optSet = new Set(cleanOpts);
        const cleanOptionImages: Record<string, string> = {};
        if (v.optionImages) {
          for (const [k, url] of Object.entries(v.optionImages)) {
            if (optSet.has(k) && String(url || '').trim()) {
              cleanOptionImages[k] = String(url).trim();
            }
          }
        }
        const cleanOptionColors: Record<string, string> = {};
        if (v.optionColors) {
          for (const [k, hex] of Object.entries(v.optionColors)) {
            if (optSet.has(k) && String(hex || '').trim()) {
              cleanOptionColors[k] = String(hex).trim();
            }
          }
        }
        const cleanOptionStocks: Record<string, number> = {};
        if (v.optionStocks) {
          for (const [k, qty] of Object.entries(v.optionStocks)) {
            if (optSet.has(k) && qty !== undefined && qty !== null && !Number.isNaN(Number(qty))) {
              cleanOptionStocks[k] = Math.max(0, Math.floor(Number(qty)));
            }
          }
        }
        return {
          ...v,
          name: v.name.trim(),
          options: cleanOpts,
          optionImages: Object.keys(cleanOptionImages).length > 0 ? cleanOptionImages : undefined,
          optionColors: Object.keys(cleanOptionColors).length > 0 ? cleanOptionColors : undefined,
          optionStocks: Object.keys(cleanOptionStocks).length > 0 ? cleanOptionStocks : undefined
        };
      })
      .filter(v => v.name && v.options.length > 0);
    const cleanReviews = (editingPage.reviews || [])
      .map(r => ({
        ...r,
        author: r.author.trim() || 'زبون الكريم',
        rating: Math.min(5, Math.max(1, Number(r.rating) || 5)),
        comment: r.comment.trim()
      }))
      .filter(r => r.comment.length > 0);

    const cleanFaqs: LandingPageFaq[] = (editingPage.faqs || [])
      .map(f => ({
        id: f.id || 'faq_' + Math.random().toString(36).substring(2, 7),
        question: f.question.trim(),
        answer: f.answer.trim()
      }))
      .filter(f => f.question.length > 0 && f.answer.length > 0);

    const cleanOrderBump = editingPage.orderBump
      ? {
          ...editingPage.orderBump,
          title: editingPage.orderBump.title.trim(),
          subtitle: editingPage.orderBump.subtitle?.trim() || '',
          price: Math.max(0, Math.round(Number(editingPage.orderBump.price) || 0)),
          comparePrice: editingPage.orderBump.comparePrice
            ? Math.max(0, Math.round(Number(editingPage.orderBump.comparePrice) || 0))
            : undefined,
          costPrice: editingPage.orderBump.costPrice
            ? Math.max(0, Math.round(Number(editingPage.orderBump.costPrice) || 0))
            : undefined,
          imageUrl: editingPage.orderBump.imageUrl?.trim() || ''
        }
      : undefined;

    const cleanPostPurchaseUpsell = editingPage.postPurchaseUpsell
      ? {
          ...editingPage.postPurchaseUpsell,
          title: editingPage.postPurchaseUpsell.title.trim(),
          subtitle: editingPage.postPurchaseUpsell.subtitle?.trim() || '',
          price: Math.max(0, Math.round(Number(editingPage.postPurchaseUpsell.price) || 0)),
          comparePrice: editingPage.postPurchaseUpsell.comparePrice
            ? Math.max(0, Math.round(Number(editingPage.postPurchaseUpsell.comparePrice) || 0))
            : undefined,
          costPrice: editingPage.postPurchaseUpsell.costPrice
            ? Math.max(0, Math.round(Number(editingPage.postPurchaseUpsell.costPrice) || 0))
            : undefined,
          imageUrl: editingPage.postPurchaseUpsell.imageUrl?.trim() || ''
        }
      : undefined;

    const cleanSlug = editingPage.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!cleanSlug) {
      setEditorError('يرجى إدخال رابط الصفحة بالأحرف الإنجليزية والأرقام فقط');
      setIsSaving(false);
      return;
    }

    const cleanDetailImages = getEditingDetailImages(editingPage)
      .map(u => String(u || '').trim())
      .filter(Boolean);

    const ok = await onSaveLandingPage({
      ...editingPage,
      slug: cleanSlug,
      integrations: {
        ...editingPage.integrations,
        productVideoUrl: trimmedVideoUrl
      },
      variants: cleanVariants,
      reviews: cleanReviews,
      orderBump: cleanOrderBump,
      postPurchaseUpsell: cleanPostPurchaseUpsell,
      faqs: cleanFaqs,
      detailImages: cleanDetailImages,
      galleryImages: editingPage.galleryImages.filter(Boolean)
    });
    setIsSaving(false);
    if (ok) {
      setEditingPage(null);
    }
  };

  // --- EDITOR MODE ---
  if (editingPage) {
    const t = editingPage.theme;
    const activeLayoutStyle = resolveLandingLayoutStyle(editingPage);
    const activeTemplate = findLandingTemplate(activeLayoutStyle);
    const previewOffer = editingPage.offers.find(o => o.isDefault) || editingPage.offers[0];
    const showBlock = (key: Parameters<typeof isLandingSectionVisible>[1]) =>
      isLandingSectionVisible(editingPage, key);

    return (
      <div className="space-y-6">
        <LandingTemplatePickerModal
          isOpen={templatePickerMode === 'switch'}
          mode="switch"
          currentStyle={activeLayoutStyle}
          onClose={() => setTemplatePickerMode(null)}
          onConfirm={handleConfirmTemplatePicker}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setEditingPage(null)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                {landingPages.some(p => p.id === editingPage.id)
                  ? `تعديل صفحة الهبوط: ${editingPage.title || editingPage.slug}`
                  : 'إنشاء صفحة هبوط جديدة'}
              </h2>
              <p className="text-xs text-slate-500">
                الستايل الحالي: <strong className="text-slate-800 dark:text-slate-200">{activeTemplate.name}</strong> · خصّص المحتوى وأظهر أو أخفِ أي مربع كما تشاء
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTemplatePickerMode('switch')}
            className="px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
          >
            <LayoutTemplate className="w-4 h-4" />
            <span>تغيير ستايل الصفحة ({activeTemplate.name})</span>
          </button>
        </div>

        {editorError && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs font-bold">
            {editorError}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <form onSubmit={handleSubmitEditor} className="xl:col-span-7 space-y-5">
            {/* 0. Section Visibility, Form Fields & Text Positioning Hub */}
            <LandingSectionVisibilityPanel
              layoutStyle={activeLayoutStyle}
              visibility={editingPage.integrations.sectionVisibility}
              orderFormConfig={editingPage.integrations.orderFormConfig}
              heroElementOrder={editingPage.integrations.heroElementOrder}
              pageSectionOrder={editingPage.integrations.pageSectionOrder}
              textAlignments={editingPage.integrations.textAlignments}
              onChangeVisibility={nextVis =>
                setEditingPage({
                  ...editingPage,
                  integrations: {
                    ...editingPage.integrations,
                    sectionVisibility: nextVis
                  }
                })
              }
              onChangeOrderFormConfig={nextCfg =>
                setEditingPage({
                  ...editingPage,
                  integrations: {
                    ...editingPage.integrations,
                    orderFormConfig: nextCfg
                  }
                })
              }
              onChangeHeroElementOrder={nextOrder =>
                setEditingPage({
                  ...editingPage,
                  integrations: {
                    ...editingPage.integrations,
                    heroElementOrder: nextOrder
                  }
                })
              }
              onChangePageSectionOrder={nextBands =>
                setEditingPage({
                  ...editingPage,
                  integrations: {
                    ...editingPage.integrations,
                    pageSectionOrder: nextBands
                  }
                })
              }
              onChangeTextAlignments={nextAlign =>
                setEditingPage({
                  ...editingPage,
                  integrations: {
                    ...editingPage.integrations,
                    textAlignments: nextAlign
                  }
                })
              }
            />

            {/* 1. Basic Info */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  <span>معلومات المنتج والرابط</span>
                </h3>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingPage.isPublished}
                    onChange={e => setEditingPage({ ...editingPage, isPublished: e.target.checked })}
                    className="rounded accent-emerald-600"
                  />
                  <span>منشورة للزبائن</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1">اسم المنتج الرئيسي *</label>
                  <input
                    type="text"
                    required
                    value={editingPage.title}
                    onChange={e => setEditingPage({ ...editingPage, title: e.target.value })}
                    placeholder="حامل المناشف الخشبي الفاخر"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">العنوان المميز (بلون الصفحة)</label>
                  <input
                    type="text"
                    value={editingPage.highlightTitle || ''}
                    onChange={e => setEditingPage({ ...editingPage, highlightTitle: e.target.value })}
                    placeholder="بنظام القفل بالجاذبية"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1">رابط الصفحة (Slug) *</label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={editingPage.slug}
                    onChange={e => setEditingPage({ ...editingPage, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })}
                    placeholder="towel-holder"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">التصنيف</label>
                  <input
                    type="text"
                    value={editingPage.category}
                    onChange={e => setEditingPage({ ...editingPage, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">المخزون المتوفر</label>
                  <input
                    type="number"
                    min="0"
                    value={editingPage.stock}
                    onChange={e => setEditingPage({ ...editingPage, stock: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">الوصف التسويقي المقنع</label>
                  <textarea
                    rows={3}
                    value={editingPage.description}
                    onChange={e => setEditingPage({ ...editingPage, description: e.target.value })}
                    placeholder="اشرح مزايا المنتج وفوائده للعميل..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">شارة الصورة (اختياري)</label>
                  <input
                    type="text"
                    value={editingPage.badgeText || ''}
                    onChange={e => setEditingPage({ ...editingPage, badgeText: e.target.value })}
                    placeholder="الأكثر طلباً"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 2. Images */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  <span>الصورة الرئيسية ومعرض الصور (4 مصغرات)</span>
                </h3>
                <span className="text-[11px] text-slate-500">
                  يمكنك سحب الصور لتبديل ترتيبها أو النقر على «تحريك» لضبط الكادر
                </span>
              </div>

              {/* Main Image Slot (slot = -1) */}
              <div
                draggable={Boolean(editingPage.mainImage)}
                onDragStart={e => {
                  setDraggedGallerySlot(-1);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={e => {
                  if (draggedGallerySlot !== null) {
                    e.preventDefault();
                    setDragOverGallerySlot(-1);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverGallerySlot === -1) setDragOverGallerySlot(null);
                }}
                onDrop={e => {
                  e.preventDefault();
                  if (draggedGallerySlot !== null && draggedGallerySlot !== -1) {
                    handleSwapProductImageSlots(draggedGallerySlot, -1);
                  }
                  setDraggedGallerySlot(null);
                  setDragOverGallerySlot(null);
                }}
                onDragEnd={() => {
                  setDraggedGallerySlot(null);
                  setDragOverGallerySlot(null);
                }}
                className={`p-3 rounded-xl border transition-all space-y-2.5 ${
                  dragOverGallerySlot === -1
                    ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={!editingPage.mainImage}
                    onClick={() => {
                      if (editingPage.mainImage) setPreviewImageUrl(editingPage.mainImage);
                    }}
                    title={editingPage.mainImage ? 'اضغط لمعاينة الصورة الرئيسية' : undefined}
                    className={`relative w-20 h-24 rounded-xl overflow-hidden border bg-white dark:bg-slate-900 shrink-0 flex items-center justify-center transition-all ${
                      editingPage.mainImage
                        ? (previewImageUrl || editingPage.mainImage) === editingPage.mainImage
                          ? 'border-emerald-500 ring-2 ring-emerald-500/40 cursor-pointer'
                          : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 cursor-pointer'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {editingPage.mainImage ? (
                      <img
                        src={editingPage.mainImage}
                        alt="الصورة الرئيسية"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-slate-300" />
                    )}
                    <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[9px] font-bold">
                      رئيسية
                    </span>
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold flex items-center gap-1.5">
                        {editingPage.mainImage && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab" />
                        )}
                        <span>الصورة الرئيسية للمنتج</span>
                      </label>
                      {editingPage.mainImage && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              openImageEditorForUrl(
                                editingPage.mainImage,
                                url => {
                                  setEditingPage(prev => (prev ? { ...prev, mainImage: url } : prev));
                                  setPreviewImageUrl(url);
                                },
                                {
                                  title: 'تحريك وضبط الصورة الرئيسية',
                                  defaultAspect: '4:5',
                                  maxOutputSize: 1080
                                }
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Move className="w-3.5 h-3.5" />
                            <span>تحريك وضبط</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPage({ ...editingPage, mainImage: '' })}
                            title="مسح الصورة الرئيسية"
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={editingPage.mainImage}
                        onChange={e => setEditingPage({ ...editingPage, mainImage: e.target.value })}
                        placeholder="https://..."
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                      />
                      <label className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1.5 shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>رفع</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={e =>
                            handleImageFileUpload(
                              e,
                              url => {
                                setEditingPage(prev => (prev ? { ...prev, mainImage: url } : prev));
                                setPreviewImageUrl(url);
                              },
                              {
                                title: 'تحريك وضبط الصورة الرئيسية',
                                defaultAspect: '4:5',
                                maxOutputSize: 1080
                              }
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Gallery Thumbnail Slots (slots 0..3) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[0, 1, 2, 3].map(idx => {
                  const slotUrl = editingPage.galleryImages[idx] || '';
                  const isDropTarget = dragOverGallerySlot === idx;
                  return (
                    <div
                      key={idx}
                      draggable={Boolean(slotUrl)}
                      onDragStart={e => {
                        setDraggedGallerySlot(idx);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={e => {
                        if (draggedGallerySlot !== null) {
                          e.preventDefault();
                          setDragOverGallerySlot(idx);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverGallerySlot === idx) setDragOverGallerySlot(null);
                      }}
                      onDrop={e => {
                        e.preventDefault();
                        if (draggedGallerySlot !== null && draggedGallerySlot !== idx) {
                          handleSwapProductImageSlots(draggedGallerySlot, idx);
                        }
                        setDraggedGallerySlot(null);
                        setDragOverGallerySlot(null);
                      }}
                      onDragEnd={() => {
                        setDraggedGallerySlot(null);
                        setDragOverGallerySlot(null);
                      }}
                      className={`p-2.5 rounded-xl border transition-all space-y-2 ${
                        isDropTarget
                          ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/25'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={!slotUrl}
                          onClick={() => {
                            if (slotUrl) setPreviewImageUrl(slotUrl);
                          }}
                          title={slotUrl ? `اضغط لمعاينة الصورة المصغرة #${idx + 1}` : undefined}
                          className={`w-12 h-14 rounded-lg overflow-hidden border bg-white dark:bg-slate-900 shrink-0 flex items-center justify-center transition-all ${
                            slotUrl
                              ? previewImageUrl === slotUrl
                                ? 'border-emerald-500 ring-2 ring-emerald-500/40 cursor-pointer'
                                : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 cursor-pointer'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {slotUrl ? (
                            <img
                              src={slotUrl}
                              alt={`صورة مصغرة ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-slate-300" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                              {slotUrl && (
                                <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab shrink-0" />
                              )}
                              <span>مصغرة #{idx + 1}</span>
                            </span>
                            {slotUrl && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSwapProductImageSlots(idx, -1)}
                                  title="تعيين كصورة رئيسية"
                                  className="px-1.5 py-1 rounded-md border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Star className="w-3 h-3" />
                                  <span>رئيسية</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openImageEditorForUrl(
                                      slotUrl,
                                      url => {
                                        setEditingPage(prev => {
                                          if (!prev) return prev;
                                          const next = [...prev.galleryImages];
                                          next[idx] = url;
                                          return { ...prev, galleryImages: next };
                                        });
                                        setPreviewImageUrl(url);
                                      },
                                      {
                                        title: `تحريك وضبط الصورة المصغرة #${idx + 1}`,
                                        defaultAspect: '4:5',
                                        maxOutputSize: 1080
                                      }
                                    )
                                  }
                                  title="تحريك وضبط الصورة"
                                  className="p-1 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                                >
                                  <Move className="w-3 h-3" />
                                </button>
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleSwapProductImageSlots(idx, idx - 1)}
                                    title="تبديل مع السابقة"
                                    className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                                {idx < 3 && (
                                  <button
                                    type="button"
                                    onClick={() => handleSwapProductImageSlots(idx, idx + 1)}
                                    title="تبديل مع التالية"
                                    className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...editingPage.galleryImages];
                                    next[idx] = '';
                                    setEditingPage({ ...editingPage, galleryImages: next });
                                  }}
                                  title="مسح الصورة"
                                  className="p-1 rounded-md border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              dir="ltr"
                              value={slotUrl}
                              onChange={e => {
                                const next = [...editingPage.galleryImages];
                                next[idx] = e.target.value;
                                setEditingPage({ ...editingPage, galleryImages: next });
                              }}
                              placeholder="رابط الصورة..."
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-mono"
                            />
                            <label className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold cursor-pointer shrink-0 flex items-center gap-1">
                              <Upload className="w-3 h-3" />
                              <span>رفع</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={e =>
                                  handleImageFileUpload(
                                    e,
                                    url => {
                                      setEditingPage(prev => {
                                        if (!prev) return prev;
                                        const next = [...prev.galleryImages];
                                        next[idx] = url;
                                        return { ...prev, galleryImages: next };
                                      });
                                      setPreviewImageUrl(url);
                                    },
                                    {
                                      title: `تحريك وضبط الصورة المصغرة #${idx + 1}`,
                                      defaultAspect: '4:5',
                                      maxOutputSize: 1080
                                    }
                                  )
                                }
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Product Video in Gallery */}
              {(() => {
                const videoRaw = editingPage.integrations.productVideoUrl || '';
                const parsedVid = parseProductVideo(videoRaw);
                return (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                        <Video className="w-4 h-4 text-emerald-600" />
                        <span>فيديو للمنتج داخل المعرض (اختياري)</span>
                      </label>
                      {videoRaw.trim() && (
                        <span
                          className={`text-[11px] font-bold ${
                            parsedVid
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {parsedVid
                            ? `جاهز للعرض (${parsedVid.label})`
                            : 'يرجى إدخال رابط YouTube أو TikTok أو Vimeo أو MP4 صالح'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="url"
                        dir="ltr"
                        value={videoRaw}
                        onChange={e =>
                          setEditingPage({
                            ...editingPage,
                            integrations: {
                              ...editingPage.integrations,
                              productVideoUrl: e.target.value
                            }
                          })
                        }
                        placeholder="https://youtube.com/shorts/... أو /assets/videos/... أو رابط MP4"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                      />
                      {parsedVid && (
                        <button
                          type="button"
                          onClick={() => setPreviewShowVideo(prev => !prev)}
                          className="px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{previewShowVideo ? 'عرض الصور' : 'معاينة الفيديو'}</span>
                        </button>
                      )}
                      {videoRaw.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPage({
                              ...editingPage,
                              integrations: {
                                ...editingPage.integrations,
                                productVideoUrl: ''
                              }
                            });
                            setPreviewShowVideo(false);
                          }}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 cursor-pointer"
                          title="إزالة الفيديو"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      يظهر زر تشغيل «فيديو» بجانب الصور المصغرة في المعرض، ويمكن للزبون تشغيله مباشرة دون مغادرة صفحة الهبوط.
                    </p>
                  </div>
                );
              })()}
            </div>

            {/* 2b. Optional Full-Width Product Showcase Images Below Order Form */}
            {(() => {
              const currentDetailImages = getEditingDetailImages(editingPage);
              return (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-emerald-600" />
                        <span>صور تعريفية للمنتج أسفل استمارة الطلب (اختياري)</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        أضف صورة واحدة أو عدة صور متتالية تملأ عرض الواجهة بالكامل بدون فراغات، مع إمكانية سحبها لإعادة الترتيب أو تحريك كادر كل صورة.
                      </p>
                    </div>
                    {currentDetailImages.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearDetailImages}
                        className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/70 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        إزالة الكل ({currentDetailImages.length})
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <label className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {isUploadingDetailImages
                          ? 'جاري تجهيز الصور...'
                          : 'رفع صورة أو عدة صور من جهازك'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={isUploadingDetailImages}
                        className="hidden"
                        onChange={handleDetailImagesUpload}
                      />
                    </label>

                    <div className="flex-1 flex gap-1.5">
                      <input
                        type="text"
                        dir="ltr"
                        value={detailImageUrlDraft}
                        onChange={e => setDetailImageUrlDraft(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDetailImageUrl();
                          }
                        }}
                        placeholder="أو الصق رابط صورة مباشر (https://...)"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleAddDetailImageUrl}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer shrink-0"
                      >
                        إضافة رابط
                      </button>
                    </div>
                  </div>

                  {currentDetailImages.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                      لا توجد صور تعريفية مضافة حالياً — لن يظهر أي قسم إضافي أسفل مستطيل الطلب.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {currentDetailImages.map((imgUrl, idx) => (
                        <div
                          key={`${idx}-${imgUrl.slice(0, 32)}`}
                          draggable
                          onDragStart={e => {
                            setDraggedDetailIdx(idx);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragOver={e => {
                            if (draggedDetailIdx !== null) {
                              e.preventDefault();
                              setDragOverDetailIdx(idx);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverDetailIdx === idx) setDragOverDetailIdx(null);
                          }}
                          onDrop={e => {
                            e.preventDefault();
                            if (draggedDetailIdx !== null && draggedDetailIdx !== idx) {
                              handleReorderDetailImages(draggedDetailIdx, idx);
                            }
                            setDraggedDetailIdx(null);
                            setDragOverDetailIdx(null);
                          }}
                          onDragEnd={() => {
                            setDraggedDetailIdx(null);
                            setDragOverDetailIdx(null);
                          }}
                          className={`p-2.5 rounded-xl border transition-all flex items-center gap-3 ${
                            dragOverDetailIdx === idx
                              ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'
                          }`}
                        >
                          <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
                          <img
                            src={imgUrl}
                            alt={`صورة تعريفية ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              صورة تعريفية #{idx + 1}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate font-mono" dir="ltr">
                              {imgUrl.startsWith('data:image/')
                                ? 'صورة مرفوعة من الجهاز (جاهزة بعرض كامل)'
                                : imgUrl}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                openImageEditorForUrl(
                                  imgUrl,
                                  newUrl => {
                                    setEditingPage(prev => {
                                      if (!prev) return prev;
                                      const list = [...getEditingDetailImages(prev)];
                                      list[idx] = newUrl;
                                      return { ...prev, detailImages: list };
                                    });
                                  },
                                  {
                                    title: `تحريك وضبط الصورة التعريفية #${idx + 1}`,
                                    defaultAspect: 'original',
                                    maxOutputSize: 1200
                                  }
                                )
                              }
                              title="تحريك وضبط الصورة"
                              className="px-2 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Move className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">تحريك</span>
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveDetailImage(idx, -1)}
                              title="تحريك للأعلى"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === currentDetailImages.length - 1}
                              onClick={() => handleMoveDetailImage(idx, 1)}
                              title="تحريك للأسفل"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveDetailImage(idx)}
                              title="حذف الصورة"
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 3. Interactive Offers / Bundles */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-600" />
                    <span>عروض الباقات التفاعلية (قطعة / قطعتين / 4 قطع...)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    يمكنك كتابة أي عملية حسابية مباشرة في خانات السعر مثل{' '}
                    <span dir="ltr" className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      1900*2
                    </span>{' '}
                    أو{' '}
                    <span dir="ltr" className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      (1900*3)-15%
                    </span>{' '}
                    وسيحسبها تلقائياً.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddOffer}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة باقة</span>
                </button>
              </div>

              <div className="space-y-3">
                {editingPage.offers.map((offer, idx) => (
                  <div
                    key={offer.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                        <input
                          type="radio"
                          name="defaultOffer"
                          checked={Boolean(offer.isDefault)}
                          onChange={() => handleOfferChange(idx, 'isDefault', true)}
                          className="accent-emerald-600"
                        />
                        <span>العرض الافتراضي المحدد مسبقاً</span>
                      </label>
                      {editingPage.offers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOffer(idx)}
                          className="text-rose-500 hover:text-rose-700 text-xs font-bold flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">عنوان الباقة</label>
                        <input
                          type="text"
                          required
                          value={offer.title}
                          onChange={e => handleOfferChange(idx, 'title', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">وصف فرعي قصير</label>
                        <input
                          type="text"
                          value={offer.subtitle}
                          onChange={e => handleOfferChange(idx, 'subtitle', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">الكمية (مخزون)</label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={offer.quantity}
                          onChange={e => handleOfferChange(idx, 'quantity', Math.max(1, Number(e.target.value) || 1))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">سعر البيع (دج)</label>
                        <MathPriceInput
                          min={0}
                          required
                          value={offer.price}
                          onValueChange={val => handleOfferChange(idx, 'price', Math.max(0, val ?? 0))}
                          placeholder="مثال: 1900*2"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5">
                          سعر التكلفة للباقة (دج)
                        </label>
                        <MathPriceInput
                          min={0}
                          allowEmpty
                          value={offer.costPrice}
                          onValueChange={val => handleOfferChange(idx, 'costPrice', val)}
                          placeholder="مثال: 950*2"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">قبل التخفيض</label>
                        <MathPriceInput
                          min={0}
                          allowEmpty
                          value={offer.comparePrice}
                          onValueChange={val => handleOfferChange(idx, 'comparePrice', val)}
                          placeholder="اختياري"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">شارة التوفير</label>
                        <input
                          type="text"
                          value={offer.badge || ''}
                          onChange={e => handleOfferChange(idx, 'badge', e.target.value)}
                          placeholder="توفير رائع"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px]">
                      {offer.costPrice !== undefined && offer.costPrice > 0 ? (
                        (() => {
                          const grossMargin = offer.price - offer.costPrice;
                          const marginPct = offer.price > 0 ? Math.round((grossMargin / offer.price) * 100) : 0;
                          return (
                            <span
                              className={`font-bold tabular-nums ${
                                grossMargin >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              هامش الربح الإجمالي للباقة: {formatDZD(grossMargin)} ({marginPct}%) — لا يظهر للزبون
                            </span>
                          );
                        })()
                      ) : (
                        <span className="text-slate-400">
                          أدخل سعر التكلفة الإجمالي لهذه الباقة لحساب الربح الصافي الحقيقي في نظرة عامة
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3b. Product Variants (Colors / Sizes) */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Tag className="w-4 h-4 text-emerald-600" />
                    <span>متغيرات المنتج داخل الصفحة (الألوان / المقاسات)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    تظهر كأزرار اختيار أنيقة في استمارة الطلب وتُرفق تلقائياً مع الطلب و Google Sheet.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddVariantPreset('color')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة ألوان</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddVariantPreset('size')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة مقاسات</span>
                  </button>
                </div>
              </div>

              {(editingPage.variants || []).length === 0 ? (
                <div className="p-3.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                  لا توجد متغيرات مفعلة لهذه الصفحة (سيتم طلب الباقة مباشرة بدون لون أو مقاس).
                </div>
              ) : (
                <div className="space-y-3">
                  {(editingPage.variants || []).map((v, vIdx) => (
                    <div
                      key={v.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={v.name}
                          onChange={e => handleUpdateVariantName(vIdx, e.target.value)}
                          placeholder="اسم المتغير (مثال: اللون أو المقاس)"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveVariant(vIdx)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="حذف المتغير"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-2">
                          {v.options.map((opt, optIdx) => {
                            const mediaKey = `${v.id}::${opt}`;
                            const linkedImg = v.optionImages?.[opt];
                            const linkedColor = v.optionColors?.[opt];
                            const linkedStock =
                              v.optionStocks && opt in v.optionStocks ? v.optionStocks[opt] : undefined;
                            const isEditingMedia = editingVariantMediaKey === mediaKey;
                            return (
                              <div
                                key={`${opt}-${optIdx}`}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border text-xs font-bold transition-colors ${
                                  isEditingMedia
                                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                                    : linkedStock === 0
                                      ? 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20'
                                      : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {linkedColor && (
                                  <span
                                    className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                                    style={{ backgroundColor: linkedColor }}
                                  />
                                )}
                                {linkedImg && (
                                  <img
                                    src={linkedImg}
                                    alt={opt}
                                    referrerPolicy="no-referrer"
                                    className="w-4 h-4 rounded object-cover border border-slate-200 shrink-0"
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingVariantMediaKey(isEditingMedia ? null : mediaKey)
                                  }
                                  className={`cursor-pointer ${linkedStock === 0 ? 'line-through text-rose-600 dark:text-rose-400' : ''}`}
                                  title="تعديل المخزون أو الصورة واللون لهذا الخيار"
                                >
                                  {opt}
                                </button>
                                {linkedStock !== undefined && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                                      linkedStock === 0
                                        ? 'bg-rose-600 text-white'
                                        : linkedStock <= 3
                                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    }`}
                                  >
                                    {linkedStock === 0 ? 'نفد' : `${linkedStock}`}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingVariantMediaKey(isEditingMedia ? null : mediaKey)
                                  }
                                  title="تحديد المخزون المستقل أو ربط صورة ولون"
                                  className={`p-0.5 rounded transition-colors cursor-pointer ${
                                    linkedImg || linkedColor || linkedStock !== undefined || isEditingMedia
                                      ? 'text-emerald-600'
                                      : 'text-slate-400 hover:text-emerald-600'
                                  }`}
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveVariantOption(vIdx, optIdx)}
                                  className="text-slate-400 hover:text-rose-500 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {/* Inline Image & Color Linker for Selected Variant Option */}
                        {(() => {
                          const activeOpt = v.options.find(
                            opt => editingVariantMediaKey === `${v.id}::${opt}`
                          );
                          if (!activeOpt) return null;
                          const allSelectableImages = Array.from(
                            new Set(
                              [editingPage.mainImage, ...(editingPage.galleryImages || [])].filter(
                                Boolean
                              )
                            )
                          );
                          const currentImg = v.optionImages?.[activeOpt] || '';
                          const currentColor = v.optionColors?.[activeOpt] || '';
                          return (
                            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                  ربط صورة ولون بالخيار: «{activeOpt}» (تتبدل صورة المنتج تلقائياً عند اختياره)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditingVariantMediaKey(null)}
                                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Quick Pick from Product Gallery */}
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold text-slate-500">
                                  اختر من صور المعرض الحالية:
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {allSelectableImages.map((imgUrl, gIdx) => {
                                    const picked = currentImg === imgUrl;
                                    return (
                                      <button
                                        key={`v-pick-${gIdx}`}
                                        type="button"
                                        onClick={() =>
                                          handleSetVariantOptionImage(
                                            vIdx,
                                            activeOpt,
                                            picked ? '' : imgUrl
                                          )
                                        }
                                        className={`w-11 h-11 rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                                          picked
                                            ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                                            : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                                        }`}
                                      >
                                        <img
                                          src={imgUrl}
                                          alt={`صورة ${gIdx + 1}`}
                                          referrerPolicy="no-referrer"
                                          className="w-full h-full object-cover"
                                        />
                                      </button>
                                    );
                                  })}

                                  <label className="px-2.5 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 hover:border-emerald-500 text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 cursor-pointer">
                                    <Upload className="w-3 h-3" />
                                    <span>رفع صورة خاصة</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={e =>
                                        handleImageFileUpload(
                                          e,
                                          url => handleSetVariantOptionImage(vIdx, activeOpt, url),
                                          {
                                            title: `صورة الخيار: ${activeOpt}`,
                                            defaultAspect: '4:5',
                                            maxOutputSize: 1080
                                          }
                                        )
                                      }
                                    />
                                  </label>

                                  {currentImg && (
                                    <button
                                      type="button"
                                      onClick={() => handleSetVariantOptionImage(vIdx, activeOpt, '')}
                                      className="text-[10px] font-bold text-rose-500 hover:underline px-1.5 cursor-pointer"
                                    >
                                      إلغاء الربط
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Optional Color Dot Swatch */}
                              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                                <span className="text-[10px] font-bold text-slate-500 ml-1">
                                  دائرة اللون (اختياري):
                                </span>
                                {VARIANT_SWATCH_PRESETS.map(hex => (
                                  <button
                                    key={hex}
                                    type="button"
                                    onClick={() =>
                                      handleSetVariantOptionColor(
                                        vIdx,
                                        activeOpt,
                                        currentColor === hex ? '' : hex
                                      )
                                    }
                                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                                      currentColor === hex
                                        ? 'ring-2 ring-emerald-500 scale-110 border-emerald-600'
                                        : 'border-slate-300 dark:border-slate-600'
                                    }`}
                                    style={{ backgroundColor: hex }}
                                    title={hex}
                                  />
                                ))}
                                <input
                                  type="color"
                                  value={currentColor || '#111827'}
                                  onChange={e =>
                                    handleSetVariantOptionColor(vIdx, activeOpt, e.target.value)
                                  }
                                  className="w-6 h-5 rounded border border-slate-300 dark:border-slate-600 cursor-pointer"
                                  title="لون مخصص"
                                />
                                {currentColor && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetVariantOptionColor(vIdx, activeOpt, '')}
                                    className="text-[10px] font-bold text-slate-400 hover:text-rose-500 cursor-pointer"
                                  >
                                    مسح
                                  </button>
                                )}
                              </div>

                              {/* Independent Per-Option Stock */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <div className="space-y-0.5">
                                  <span className="text-[10px] font-bold text-slate-700 dark:text-slate-200 block">
                                    المخزون المستقل لخيار «{activeOpt}» (اختياري)
                                  </span>
                                  <span className="text-[10px] text-slate-400 block">
                                    يُخصم تلقائياً عند الطلب ويعود عند الإلغاء؛ القيمة 0 تمنع الزبون من اختياره
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder="غير مقيد"
                                    value={
                                      v.optionStocks && activeOpt in v.optionStocks
                                        ? v.optionStocks[activeOpt]
                                        : ''
                                    }
                                    onChange={e =>
                                      handleSetVariantOptionStock(vIdx, activeOpt, e.target.value)
                                    }
                                    className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-center"
                                  />
                                  {v.optionStocks && activeOpt in v.optionStocks && (
                                    <button
                                      type="button"
                                      onClick={() => handleSetVariantOptionStock(vIdx, activeOpt, '')}
                                      className="text-[10px] font-bold text-slate-400 hover:text-rose-500 cursor-pointer"
                                    >
                                      إلغاء القيد
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={variantOptionDrafts[v.id] || ''}
                          onChange={e =>
                            setVariantOptionDrafts(prev => ({ ...prev, [v.id]: e.target.value }))
                          }
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddVariantOption(vIdx, v.id);
                            }
                          }}
                          placeholder="أضف خياراً (مثال: أحمر، أزرق أو XL) ثم اضغط إضافة"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddVariantOption(vIdx, v.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          إضافة
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3c. Customer Reviews Manager */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    <span>تقييمات وآراء الزبائن (Social Proof)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    أضف تقييمات حقيقية لزيادة ثقة الزبائن ومعدل التحويل في هذه الصفحة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddReview}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة تقييم</span>
                </button>
              </div>

              {(editingPage.reviews || []).length === 0 ? (
                <div className="p-3.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                  لا توجد تقييمات مضافة لهذه الصفحة بعد.
                </div>
              ) : (
                <div className="space-y-3">
                  {(editingPage.reviews || []).map((rev, rIdx) => (
                    <div
                      key={rev.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <div className="sm:col-span-4">
                          <input
                            type="text"
                            value={rev.author}
                            onChange={e => handleUpdateReview(rIdx, 'author', e.target.value)}
                            placeholder="اسم الزبون"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <select
                            value={rev.wilaya || 'الجزائر العاصمة'}
                            onChange={e => handleUpdateReview(rIdx, 'wilaya', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                          >
                            {ALGERIA_WILAYAS.map(w => (
                              <option key={w.id} value={w.nameAr}>
                                {w.nameAr}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <select
                            value={rev.rating}
                            onChange={e => handleUpdateReview(rIdx, 'rating', Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                          >
                            <option value={5}>★★★★★ (5/5)</option>
                            <option value={4}>★★★★ (4/5)</option>
                            <option value={3}>★★★ (3/5)</option>
                            <option value={2}>★★ (2/5)</option>
                            <option value={1}>★ (1/5)</option>
                          </select>
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveReview(rIdx)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="حذف التقييم"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={rev.comment}
                        onChange={e => handleUpdateReview(rIdx, 'comment', e.target.value)}
                        placeholder="نص تعليق الزبون..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3d. In-Form Order Bump */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>العرض المكمّل داخل الاستمارة (Order Bump)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    خيار بضغطة واحدة داخل استمارة الطلب لإضافة قطعة مكمّلة بسعر مخفّض ورفع قيمة السلة.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingPage.orderBump?.enabled)}
                    onChange={e =>
                      setEditingPage({
                        ...editingPage,
                        orderBump: {
                          enabled: e.target.checked,
                          title: editingPage.orderBump?.title || 'إضافة قطعة مكمّلة بسعر مخفّض',
                          subtitle:
                            editingPage.orderBump?.subtitle ||
                            'أضفها مع نفس الطلب دون أي مصاريف شحن إضافية',
                          price: editingPage.orderBump?.price || 900,
                          comparePrice: editingPage.orderBump?.comparePrice || 1400,
                          imageUrl: editingPage.orderBump?.imageUrl || ''
                        }
                      })
                    }
                    className="rounded accent-emerald-600"
                  />
                  <span>تفعيل العرض المكمّل</span>
                </label>
              </div>

              {editingPage.orderBump?.enabled && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">عنوان العرض المكمّل *</label>
                      <input
                        type="text"
                        value={editingPage.orderBump.title}
                        onChange={e =>
                          setEditingPage({
                            ...editingPage,
                            orderBump: { ...editingPage.orderBump!, title: e.target.value }
                          })
                        }
                        placeholder="مثال: علبة بخور فاخرة إضافية"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">وصف مختصر</label>
                      <input
                        type="text"
                        value={editingPage.orderBump.subtitle || ''}
                        onChange={e =>
                          setEditingPage({
                            ...editingPage,
                            orderBump: { ...editingPage.orderBump!, subtitle: e.target.value }
                          })
                        }
                        placeholder="تُرسل داخل نفس الطرد بدون شحن إضافي"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">السعر المخفّض (دج) *</label>
                      <MathPriceInput
                        min={0}
                        value={editingPage.orderBump.price}
                        onValueChange={val =>
                          setEditingPage({
                            ...editingPage,
                            orderBump: {
                              ...editingPage.orderBump!,
                              price: Math.max(0, val ?? 0)
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">السعر الأصلي (اختياري)</label>
                      <MathPriceInput
                        min={0}
                        allowEmpty
                        value={editingPage.orderBump.comparePrice}
                        onValueChange={val =>
                          setEditingPage({
                            ...editingPage,
                            orderBump: {
                              ...editingPage.orderBump!,
                              comparePrice: val
                            }
                          })
                        }
                        placeholder="1500"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] font-bold mb-1">صورة مصغّرة (اختياري)</label>
                      <div className="flex items-center gap-1.5">
                        {editingPage.orderBump.imageUrl && (
                          <img
                            src={editingPage.orderBump.imageUrl}
                            alt="معاينة Order Bump"
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        )}
                        <input
                          type="text"
                          dir="ltr"
                          value={editingPage.orderBump.imageUrl || ''}
                          onChange={e =>
                            setEditingPage({
                              ...editingPage,
                              orderBump: { ...editingPage.orderBump!, imageUrl: e.target.value }
                            })
                          }
                          placeholder="https://..."
                          className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-mono"
                        />
                        {editingPage.orderBump.imageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              openImageEditorForUrl(
                                editingPage.orderBump!.imageUrl || '',
                                url =>
                                  setEditingPage(prev =>
                                    prev && prev.orderBump
                                      ? { ...prev, orderBump: { ...prev.orderBump, imageUrl: url } }
                                      : prev
                                  ),
                                {
                                  title: 'تحريك وضبط صورة العرض الإضافي',
                                  defaultAspect: '1:1',
                                  maxOutputSize: 720
                                }
                              )
                            }
                            title="تحريك وضبط الصورة"
                            className="p-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer shrink-0"
                          >
                            <Move className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <label className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold cursor-pointer shrink-0">
                          رفع
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={e =>
                              handleImageFileUpload(
                                e,
                                url =>
                                  setEditingPage(prev =>
                                    prev && prev.orderBump
                                      ? { ...prev, orderBump: { ...prev.orderBump, imageUrl: url } }
                                      : prev
                                  ),
                                {
                                  title: 'تحريك وضبط صورة العرض الإضافي',
                                  defaultAspect: '1:1',
                                  maxOutputSize: 720
                                }
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3e. 1-Click Post-Purchase Upsell */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Gift className="w-4 h-4 text-emerald-600" />
                    <span>العرض الإضافي بعد الطلب بضغطة واحدة (Upsell)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    يظهر فور تأكيد الطلب ليسمح للزبون بإضافة منتج ثانٍ إلى نفس الطرد بضغطة واحدة وبشحن مجاني.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingPage.postPurchaseUpsell?.enabled)}
                    onChange={e =>
                      setEditingPage({
                        ...editingPage,
                        postPurchaseUpsell: {
                          enabled: e.target.checked,
                          title:
                            editingPage.postPurchaseUpsell?.title ||
                            `قطعة إضافية من ${editingPage.title || 'المنتج'} بخصم خاص`,
                          subtitle:
                            editingPage.postPurchaseUpsell?.subtitle ||
                            'أضفها الآن إلى نفس الطرد بدون أي مصاريف شحن إضافية',
                          price: editingPage.postPurchaseUpsell?.price || 1500,
                          comparePrice: editingPage.postPurchaseUpsell?.comparePrice || 2200,
                          imageUrl:
                            editingPage.postPurchaseUpsell?.imageUrl || editingPage.mainImage || '',
                          targetLandingPageId: editingPage.postPurchaseUpsell?.targetLandingPageId
                        }
                      })
                    }
                    className="rounded accent-emerald-600"
                  />
                  <span>تفعيل العرض بعد الطلب</span>
                </label>
              </div>

              {editingPage.postPurchaseUpsell?.enabled && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {landingPages.filter(lp => lp.id !== editingPage.id).length > 0 && (
                    <div>
                      <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-300">
                        تعبئة سريعة من منتج آخر في متجرك (اختياري):
                      </label>
                      <select
                        value={editingPage.postPurchaseUpsell.targetLandingPageId || ''}
                        onChange={e => {
                          const pickedId = e.target.value;
                          const target = landingPages.find(lp => lp.id === pickedId);
                          if (!target) {
                            setEditingPage({
                              ...editingPage,
                              postPurchaseUpsell: {
                                ...editingPage.postPurchaseUpsell!,
                                targetLandingPageId: undefined
                              }
                            });
                            return;
                          }
                          const baseOffer = target.offers.find(o => o.isDefault) || target.offers[0];
                          const origPrice = baseOffer?.price || 2000;
                          const discounted = Math.max(100, Math.round((origPrice * 0.8) / 50) * 50);
                          setEditingPage({
                            ...editingPage,
                            postPurchaseUpsell: {
                              ...editingPage.postPurchaseUpsell!,
                              targetLandingPageId: target.id,
                              title: target.title,
                              subtitle: 'عرض خاص لزبائننا: أضفه إلى نفس الطرد بدون شحن إضافي',
                              price: discounted,
                              comparePrice: origPrice,
                              imageUrl: target.mainImage
                            }
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                      >
                        <option value="">— عرض مخصّص يدوي —</option>
                        {landingPages
                          .filter(lp => lp.id !== editingPage.id)
                          .map(lp => (
                            <option key={lp.id} value={lp.id}>
                              {lp.title}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">اسم المنتج / العرض الإضافي *</label>
                      <input
                        type="text"
                        value={editingPage.postPurchaseUpsell.title}
                        onChange={e =>
                          setEditingPage({
                            ...editingPage,
                            postPurchaseUpsell: {
                              ...editingPage.postPurchaseUpsell!,
                              title: e.target.value
                            }
                          })
                        }
                        placeholder="مثال: رف الحمام الخشبي العصري"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">الرسالة التوضيحية</label>
                      <input
                        type="text"
                        value={editingPage.postPurchaseUpsell.subtitle || ''}
                        onChange={e =>
                          setEditingPage({
                            ...editingPage,
                            postPurchaseUpsell: {
                              ...editingPage.postPurchaseUpsell!,
                              subtitle: e.target.value
                            }
                          })
                        }
                        placeholder="يُضاف إلى نفس الطرد بدون شحن إضافي"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">السعر الحصري (دج) *</label>
                      <MathPriceInput
                        min={0}
                        value={editingPage.postPurchaseUpsell.price}
                        onValueChange={val =>
                          setEditingPage({
                            ...editingPage,
                            postPurchaseUpsell: {
                              ...editingPage.postPurchaseUpsell!,
                              price: Math.max(0, val ?? 0)
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">السعر قبل الخصم</label>
                      <MathPriceInput
                        min={0}
                        allowEmpty
                        value={editingPage.postPurchaseUpsell.comparePrice}
                        onValueChange={val =>
                          setEditingPage({
                            ...editingPage,
                            postPurchaseUpsell: {
                              ...editingPage.postPurchaseUpsell!,
                              comparePrice: val
                            }
                          })
                        }
                        placeholder="اختياري"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] font-bold mb-1">صورة العرض</label>
                      <div className="flex items-center gap-1.5">
                        {editingPage.postPurchaseUpsell.imageUrl && (
                          <img
                            src={editingPage.postPurchaseUpsell.imageUrl}
                            alt="معاينة Upsell"
                            referrerPolicy="no-referrer"
                            className="w-10 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        )}
                        <input
                          type="text"
                          dir="ltr"
                          value={editingPage.postPurchaseUpsell.imageUrl || ''}
                          onChange={e =>
                            setEditingPage({
                              ...editingPage,
                              postPurchaseUpsell: {
                                ...editingPage.postPurchaseUpsell!,
                                imageUrl: e.target.value
                              }
                            })
                          }
                          placeholder="https://..."
                          className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-mono"
                        />
                        {editingPage.postPurchaseUpsell.imageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              openImageEditorForUrl(
                                editingPage.postPurchaseUpsell!.imageUrl || '',
                                url =>
                                  setEditingPage(prev =>
                                    prev && prev.postPurchaseUpsell
                                      ? {
                                          ...prev,
                                          postPurchaseUpsell: {
                                            ...prev.postPurchaseUpsell,
                                            imageUrl: url
                                          }
                                        }
                                      : prev
                                  ),
                                {
                                  title: 'تحريك وضبط صورة عرض ما بعد الطلب',
                                  defaultAspect: '16:10',
                                  maxOutputSize: 900
                                }
                              )
                            }
                            title="تحريك وضبط الصورة"
                            className="p-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer shrink-0"
                          >
                            <Move className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <label className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold cursor-pointer shrink-0">
                          رفع
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={e =>
                              handleImageFileUpload(
                                e,
                                url =>
                                  setEditingPage(prev =>
                                    prev && prev.postPurchaseUpsell
                                      ? {
                                          ...prev,
                                          postPurchaseUpsell: {
                                            ...prev.postPurchaseUpsell,
                                            imageUrl: url
                                          }
                                        }
                                      : prev
                                  ),
                                {
                                  title: 'تحريك وضبط صورة عرض ما بعد الطلب',
                                  defaultAspect: '16:10',
                                  maxOutputSize: 900
                                }
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3f. Product FAQs Manager */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-emerald-600" />
                    <span>الأسئلة الشائعة للمنتج (FAQ)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    تظهر كقائمة قابلة للطي أسفل الاستمارة للإجابة السريعة على تساؤلات التوصيل والمعاينة.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const existing = editingPage.faqs || [];
                      const seeded: LandingPageFaq[] = STARTER_DZ_FAQS.map((item, idx) => ({
                        id: `faq_${Date.now()}_${idx}`,
                        question: item.question,
                        answer: item.answer
                      }));
                      setEditingPage({
                        ...editingPage,
                        faqs: existing.length > 0 ? [...existing, ...seeded] : seeded
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    تعبئة 4 أسئلة جاهزة
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPage({
                        ...editingPage,
                        faqs: [
                          ...(editingPage.faqs || []),
                          {
                            id: 'faq_' + Math.random().toString(36).substring(2, 7),
                            question: '',
                            answer: ''
                          }
                        ]
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة سؤال</span>
                  </button>
                </div>
              </div>

              {(editingPage.faqs || []).length === 0 ? (
                <div className="p-3.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                  لا توجد أسئلة شائعة مضافة لهذه الصفحة بعد.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(editingPage.faqs || []).map((faq, fIdx) => (
                    <div
                      key={faq.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={faq.question}
                          onChange={e => {
                            const next = (editingPage.faqs || []).map((item, idx) =>
                              idx === fIdx ? { ...item, question: e.target.value } : item
                            );
                            setEditingPage({ ...editingPage, faqs: next });
                          }}
                          placeholder="السؤال (مثال: هل يمكن المعاينة قبل الدفع؟)"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPage({
                              ...editingPage,
                              faqs: (editingPage.faqs || []).filter((_, idx) => idx !== fIdx)
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="حذف السؤال"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={e => {
                          const next = (editingPage.faqs || []).map((item, idx) =>
                            idx === fIdx ? { ...item, answer: e.target.value } : item
                          );
                          setEditingPage({ ...editingPage, faqs: next });
                        }}
                        placeholder="الإجابة الواضحة والمختصرة للزبون..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Theme Palette Customizer */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Palette className="w-4 h-4 text-emerald-600" />
                <span>قالب الألوان المخصص لهذه الصفحة فقط</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {LANDING_THEME_PRESETS.map(preset => {
                  const selected = t.presetId === preset.presetId;
                  return (
                    <button
                      type="button"
                      key={preset.presetId}
                      onClick={() => handleThemePreset(preset)}
                      className={`p-2.5 rounded-xl border text-right text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                        selected
                          ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center -space-x-1 space-x-reverse shrink-0">
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow"
                          style={{ backgroundColor: preset.primaryColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow"
                          style={{ backgroundColor: preset.bgColor }}
                        />
                      </div>
                      <span className="truncate">{preset.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                {[
                  { key: 'primaryColor', label: 'اللون الأساسي' },
                  { key: 'primaryHoverColor', label: 'لون الداكن/الشريط' },
                  { key: 'bgColor', label: 'خلفية الصفحة' },
                  { key: 'accentColor', label: 'لون الشارات' }
                ].map(item => (
                  <div key={item.key} className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">{item.label}</label>
                    <div className="flex items-center gap-2 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1">
                      <input
                        type="color"
                        value={(t as any)[item.key]}
                        onChange={e =>
                          setEditingPage({
                            ...editingPage,
                            theme: { ...t, presetId: 'custom', [item.key]: e.target.value }
                          })
                        }
                        className="w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent"
                      />
                      <span className="font-mono text-[11px]">{(t as any)[item.key]}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Per-Page Font Selector */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                    <Type className="w-4 h-4 text-emerald-600" />
                    <span>نوع الخط لهذه الصفحة</span>
                  </span>
                  {(t.headingFont || t.bodyFont) && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPage({
                          ...editingPage,
                          theme: { ...t, headingFont: undefined, bodyFont: undefined }
                        })
                      }
                      className="text-[11px] font-bold text-slate-500 hover:text-emerald-600 cursor-pointer"
                    >
                      استعادة افتراضي المتجر
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-[11px] font-bold block">
                    <span className="text-slate-600 dark:text-slate-300">خط العناوين</span>
                    <select
                      value={t.headingFont || ''}
                      onChange={e =>
                        setEditingPage({
                          ...editingPage,
                          theme: { ...t, headingFont: e.target.value || undefined }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                    >
                      <option value="">افتراضي المتجر</option>
                      {HEADING_FONTS.map(f => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] font-bold block">
                    <span className="text-slate-600 dark:text-slate-300">خط النصوص والاستمارة</span>
                    <select
                      value={t.bodyFont || ''}
                      onChange={e =>
                        setEditingPage({
                          ...editingPage,
                          theme: { ...t, bodyFont: e.target.value || undefined }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                    >
                      <option value="">افتراضي المتجر</option>
                      {BODY_FONTS.map(f => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-1"
                  dir="rtl"
                >
                  <p
                    className="text-base font-bold text-slate-900 dark:text-white leading-snug"
                    style={{
                      fontFamily: `${
                        t.headingFont
                          ? findFont(HEADING_FONTS, t.headingFont, DEFAULT_HEADING_FONT).family
                          : "'Tajawal'"
                      }, 'Cairo', sans-serif`
                    }}
                  >
                    {editingPage.title || 'معاينة خط العنوان الرئيسي لصفحة الهبوط'}
                  </p>
                  <p
                    className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed"
                    style={{
                      fontFamily: `${
                        t.bodyFont
                          ? findFont(BODY_FONTS, t.bodyFont, DEFAULT_BODY_FONT).family
                          : "'Tajawal'"
                      }, 'Cairo', sans-serif`
                    }}
                  >
                    {editingPage.description
                      ? editingPage.description.slice(0, 110)
                      : 'هكذا ستظهر نصوص الوصف، عروض الكمية، وخانات استمارة الطلب للزبون.'}
                  </p>
                </div>
              </div>
            </div>

            {/* 5. Per-Page Integrations */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Share2 className="w-4 h-4 text-emerald-600" />
                <span>ربط Facebook Pixel وواتساب و Google Sheets لهذه الصفحة</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                إذا تركت أي حقل فارغاً، سيتم استخدام الإعدادات الافتراضية للمتجر من تبويب "الإعدادات".
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1">معرّف Facebook Pixel ID</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editingPage.integrations.pixelId || ''}
                    onChange={e =>
                      setEditingPage({
                        ...editingPage,
                        integrations: { ...editingPage.integrations, pixelId: e.target.value }
                      })
                    }
                    placeholder="1130382356394829"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">معرّف TikTok Pixel ID</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editingPage.integrations.tiktokPixelId || ''}
                    onChange={e =>
                      setEditingPage({
                        ...editingPage,
                        integrations: { ...editingPage.integrations, tiktokPixelId: e.target.value }
                      })
                    }
                    placeholder="C9XXXXXXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">رقم واتساب لاستقبال التأكيدات</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editingPage.integrations.whatsappNumber || ''}
                    onChange={e =>
                      setEditingPage({
                        ...editingPage,
                        integrations: { ...editingPage.integrations, whatsappNumber: e.target.value }
                      })
                    }
                    placeholder="213798353165"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">رابط Google Apps Script Webhook (اختياري)</label>
                <input
                  type="url"
                  dir="ltr"
                  value={editingPage.integrations.googleSheetWebhook || ''}
                  onChange={e =>
                    setEditingPage({
                      ...editingPage,
                      integrations: { ...editingPage.integrations, googleSheetWebhook: e.target.value }
                    })
                  }
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                />
              </div>
            </div>

            {/* 5b. Live Social Proof Notifications & Bilingual AR/FR Switcher */}
            {(() => {
              const sp = editingPage.integrations.socialProof || {};
              const spEntries = sp.customEntries || [];
              const frenchEnabled = editingPage.integrations.enableFrenchSwitch !== false;
              return (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-2">
                        <Bell className="w-4 h-4 text-emerald-600" />
                        <span>إشعارات المبيعات الحية (Social Proof) واللغة (AR / FR)</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        فعّل زر التبديل بين العربية والفرنسية وإشعارات الطلبات الهادئة لزيادة ثقة الزبائن.
                      </p>
                    </div>
                  </div>

                  {/* AR / FR Switch Toggle */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Languages className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          زر التبديل بين العربية والفرنسية (AR / FR)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          يتيح للزبائن تصفح الصفحة والطلب بالفرنسية مع أسماء الولايات بالفرنسية.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={frenchEnabled}
                      onClick={() =>
                        setEditingPage({
                          ...editingPage,
                          integrations: {
                            ...editingPage.integrations,
                            enableFrenchSwitch: !frenchEnabled
                          }
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold shrink-0 cursor-pointer transition-colors whitespace-nowrap ${
                        frenchEnabled
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {frenchEnabled ? 'مُفعّل' : 'متوقف'}
                    </button>
                  </div>

                  {/* Live Social Proof Popup Toggle */}
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          إشعارات الطلبات الحية أسفل الشاشة
                        </div>
                        <div className="text-[11px] text-slate-500">
                          تظهر بهدوء بعد 10 ثوانٍ من تصفح الزبون دون إزعاج، وتستخدم الطلبات الحقيقية الحديثة مع الإدخالات أدناه.
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(sp.enabled)}
                        onClick={() =>
                          setEditingPage({
                            ...editingPage,
                            integrations: {
                              ...editingPage.integrations,
                              socialProof: { ...sp, enabled: !sp.enabled }
                            }
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold shrink-0 cursor-pointer transition-colors whitespace-nowrap ${
                          sp.enabled
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {sp.enabled ? 'مُفعّل' : 'متوقف'}
                      </button>
                    </div>

                    {sp.enabled && (
                      <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            إدخالات إضافية عند بداية الإطلاق ({spEntries.length})
                          </span>
                          <div className="flex items-center gap-1.5">
                            {spEntries.length === 0 && (
                              <button
                                type="button"
                                onClick={handleLoadStarterSocialProof}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer"
                              >
                                إضافة أمثلة جزائرية
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleAddSocialProofEntry}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>إضافة إشعار</span>
                            </button>
                          </div>
                        </div>

                        {spEntries.map((entry, idx) => (
                          <div key={entry.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={entry.name}
                              onChange={e => handleUpdateSocialProofEntry(idx, 'name', e.target.value)}
                              placeholder="الاسم الأول (مثال: أمين)"
                              className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                            />
                            <select
                              value={entry.wilaya}
                              onChange={e => handleUpdateSocialProofEntry(idx, 'wilaya', e.target.value)}
                              className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                            >
                              {ALGERIA_WILAYAS.map(w => (
                                <option key={w.id} value={w.nameAr}>
                                  {w.code} - {w.nameAr}
                                </option>
                              ))}
                            </select>
                            <div className="sm:col-span-4 flex items-center gap-1.5">
                              <input
                                type="text"
                                value={entry.timeAgo}
                                onChange={e =>
                                  handleUpdateSocialProofEntry(idx, 'timeAgo', e.target.value)
                                }
                                placeholder="منذ 12 دقيقة"
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveSocialProofEntry(idx)}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                                title="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingPage(null)}
                className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ ونشر صفحة الهبوط'}</span>
              </button>
            </div>
          </form>

          {/* Live Mini-Preview Column (Style + Visibility Synced) */}
          <div className="xl:col-span-5 xl:sticky xl:top-24 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500">
              <div className="flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-emerald-600" />
                <span>معاينة حية: {activeTemplate.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setTemplatePickerMode('switch')}
                className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer"
              >
                تبديل الشكل
              </button>
            </div>

            <div
              className="rounded-3xl overflow-hidden border shadow-xl lp-custom-fonts max-h-[82vh] overflow-y-auto"
              style={
                {
                  backgroundColor: t.bgColor,
                  color: t.textColor,
                  borderColor: t.borderColor,
                  '--lp-font-head': t.headingFont
                    ? findFont(HEADING_FONTS, t.headingFont, DEFAULT_HEADING_FONT).family
                    : "'Tajawal'",
                  '--lp-font-body': t.bodyFont
                    ? findFont(BODY_FONTS, t.bodyFont, DEFAULT_BODY_FONT).family
                    : "'Tajawal'"
                } as React.CSSProperties
              }
            >
              {/* 1. Announcement Bar */}
              {showBlock('announcementBar') && (
                <div
                  className={`py-1.5 px-3 text-[11px] font-bold text-white ${textAlignClass(
                    resolveTextAlign(editingPage.integrations.textAlignments, 'announcement', 'center')
                  )}`}
                  style={{ backgroundColor: t.primaryHoverColor }}
                >
                  توصيل سريع لكافة الـ 58 ولاية | الدفع عند الاستلام
                </div>
              )}

              {/* 2. Header */}
              {showBlock('header') && (
                <div
                  className="px-4 py-2.5 flex items-center justify-between border-b text-[11px]"
                  style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <span
                      className="w-5 h-5 rounded-full inline-block"
                      style={{ backgroundColor: t.primaryColor }}
                    />
                    <span>المتجر</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {editingPage.integrations.enableFrenchSwitch !== false && (
                      <span
                        className="px-1.5 py-0.5 rounded border text-[9px] font-bold tracking-wide opacity-80"
                        style={{ borderColor: t.borderColor }}
                      >
                        AR | FR
                      </span>
                    )}
                    <span
                      className="px-2.5 py-1 rounded-full text-white font-bold text-[10px]"
                      style={{ backgroundColor: t.primaryColor }}
                    >
                      اطلب الآن
                    </span>
                  </div>
                </div>
              )}

              {(() => {
                const previewGallery = Array.from(
                  new Set([editingPage.mainImage, ...(editingPage.galleryImages || [])].filter(Boolean))
                ).slice(0, 5);
                const variantLinkedImages = (editingPage.variants || []).flatMap(v =>
                  Object.values(v.optionImages || {}).filter(Boolean)
                );
                const activePreviewImage =
                  previewImageUrl &&
                  (previewGallery.includes(previewImageUrl) ||
                    variantLinkedImages.includes(previewImageUrl))
                    ? previewImageUrl
                    : editingPage.mainImage || previewGallery[0] || DEFAULT_ASSETS.towelHolderMain;
                const activeIdx = Math.max(0, previewGallery.indexOf(activePreviewImage));

                const isEditorial = activeLayoutStyle === 'editorial_luxury';
                const isDirectSplit = activeLayoutStyle === 'direct_split';
                const isVisualStory = activeLayoutStyle === 'visual_story';

                const alignments = editingPage.integrations.textAlignments;
                const defaultHeroAlign = isVisualStory ? 'center' : 'right';
                const heroMetaAlign = resolveTextAlign(alignments, 'heroMeta', defaultHeroAlign);
                const heroTitleAlign = resolveTextAlign(alignments, 'heroTitle', defaultHeroAlign);
                const heroDescAlign = resolveTextAlign(alignments, 'heroDescription', defaultHeroAlign);
                const formHeaderAlign = resolveTextAlign(alignments, 'orderFormHeader', 'center');
                const reviewsHeaderAlign = resolveTextAlign(alignments, 'reviewsHeader', isEditorial ? 'right' : 'center');
                const faqHeaderAlign = resolveTextAlign(alignments, 'faqHeader', 'center');
                const footerAlign = resolveTextAlign(alignments, 'footer', 'center');

                const heroOrder = resolveHeroBlockOrder(editingPage);
                const bandOrder = resolvePageBandOrder(editingPage);
                const formCfg = resolveOrderFormConfig(editingPage);

                const renderPreviewGallery = () => {
                    const parsedPreviewVideo = parseProductVideo(
                      editingPage.integrations.productVideoUrl
                    );
                    const isVideoActiveInPreview = Boolean(parsedPreviewVideo && previewShowVideo);

                    return (
                  <div className={isEditorial && showBlock('galleryThumbnails') && (previewGallery.length > 1 || parsedPreviewVideo) ? 'flex gap-2 items-stretch' : 'space-y-2.5'}>
                    {isEditorial && showBlock('galleryThumbnails') && (previewGallery.length > 1 || parsedPreviewVideo) && (
                      <div className="w-12 flex flex-col gap-1.5 shrink-0">
                        {previewGallery.map((imgUrl, idx) => {
                          const isSelected = !isVideoActiveInPreview && activePreviewImage === imgUrl;
                          return (
                            <button
                              key={`ed-prev-thumb-${idx}`}
                              type="button"
                              onClick={() => {
                                setPreviewShowVideo(false);
                                setPreviewImageUrl(imgUrl);
                              }}
                              className="w-12 h-12 rounded-sm overflow-hidden border-2 cursor-pointer"
                              style={{
                                borderColor: isSelected ? t.primaryColor : t.borderColor,
                                backgroundColor: t.surfaceColor
                              }}
                            >
                              <img
                                src={imgUrl}
                                alt={`معاينة ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className={`w-full h-full object-cover ${isSelected ? 'opacity-100' : 'opacity-65'}`}
                              />
                            </button>
                          );
                        })}
                        {parsedPreviewVideo && (
                          <button
                            type="button"
                            onClick={() => setPreviewShowVideo(true)}
                            className="w-12 h-12 rounded-sm border-2 flex flex-col items-center justify-center gap-0.5 text-[9px] font-bold cursor-pointer"
                            style={{
                              borderColor: isVideoActiveInPreview ? t.primaryColor : t.borderColor,
                              backgroundColor: t.softTintColor,
                              color: t.primaryColor
                            }}
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>فيديو</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div
                      className={`relative overflow-hidden bg-white border flex-1 ${
                        isEditorial
                          ? 'aspect-[4/5] rounded-sm'
                          : isVisualStory
                          ? 'aspect-[16/10] rounded-2xl'
                          : 'aspect-[4/3] rounded-2xl'
                      }`}
                      style={{ borderColor: t.borderColor }}
                    >
                      {isVideoActiveInPreview && parsedPreviewVideo ? (
                        <div className="w-full h-full bg-black relative">
                          {parsedPreviewVideo.kind === 'direct' ? (
                            <video
                              src={parsedPreviewVideo.src}
                              controls
                              playsInline
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <iframe
                              src={parsedPreviewVideo.embedUrl}
                              title="معاينة فيديو المنتج"
                              className="w-full h-full border-0"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          )}
                        </div>
                      ) : (
                        <>
                          {showBlock('badge') && editingPage.badgeText && !isVisualStory && (
                            <span
                              className={`absolute top-2.5 right-2.5 z-10 text-white text-[10px] font-bold px-2.5 py-1 flex items-center gap-1 ${
                                isEditorial ? 'rounded-sm' : 'rounded-full'
                              }`}
                              style={{ backgroundColor: t.accentColor }}
                            >
                              <Flame className="w-3 h-3" />
                              <span>{editingPage.badgeText}</span>
                            </span>
                          )}
                          <img
                            src={activePreviewImage}
                            alt="Preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {previewGallery.length > 1 && (
                            <span
                              className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-bold tabular-nums backdrop-blur-sm"
                              dir="ltr"
                            >
                              {activeIdx + 1} / {previewGallery.length}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {!isEditorial && showBlock('galleryThumbnails') && (previewGallery.length > 1 || parsedPreviewVideo) && (
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {previewGallery.map((imgUrl, idx) => {
                          const isSelected = !isVideoActiveInPreview && activePreviewImage === imgUrl;
                          return (
                            <button
                              key={`live-prev-thumb-${idx}`}
                              type="button"
                              onClick={() => {
                                setPreviewShowVideo(false);
                                setPreviewImageUrl(imgUrl);
                              }}
                              className={`relative rounded-lg overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                                previewGallery.length >= 5
                                  ? 'w-[calc(20%-5px)] h-11'
                                  : 'w-[calc(25%-5px)] max-w-[72px] h-11'
                              }`}
                              style={{
                                borderColor: isSelected ? t.primaryColor : 'transparent',
                                backgroundColor: t.surfaceColor
                              }}
                            >
                              <img
                                src={imgUrl}
                                alt={`معاينة ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className={`w-full h-full object-cover transition-opacity ${
                                  isSelected ? 'opacity-100' : 'opacity-70 hover:opacity-100'
                                }`}
                              />
                            </button>
                          );
                        })}
                        {parsedPreviewVideo && (
                          <button
                            type="button"
                            onClick={() => setPreviewShowVideo(true)}
                            className="w-[calc(25%-5px)] max-w-[72px] h-11 rounded-lg border-2 flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer shrink-0"
                            style={{
                              borderColor: isVideoActiveInPreview ? t.primaryColor : t.borderColor,
                              backgroundColor: t.softTintColor,
                              color: t.primaryColor
                            }}
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>فيديو</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                    );
                  };

                const renderPreviewHeroBlock = (blockKey: typeof heroOrder[number]) => {
                  switch (blockKey) {
                    case 'rating':
                      if (!showBlock('heroRating') && !(isEditorial || isVisualStory)) return null;
                      return (
                        <div key="prev-rating" className="space-y-1">
                          {(isEditorial || isVisualStory) && showBlock('badge') && (
                            <div
                              className={`text-[10px] font-bold tracking-wide ${textAlignClass(heroMetaAlign)}`}
                              style={{ color: isVisualStory ? t.primaryColor : undefined }}
                            >
                              {editingPage.category}
                              {editingPage.badgeText ? ` · ${editingPage.badgeText}` : ''}
                            </div>
                          )}
                          {showBlock('heroRating') && (
                            <div className={`flex items-center gap-0.5 text-amber-400 ${rtlFlexJustifyClass(heroMetaAlign)}`}>
                              {[0, 1, 2, 3, 4].map(i => (
                                <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                              ))}
                              <span className="text-[10px] opacity-70 mr-1">(تقييم ممتاز)</span>
                            </div>
                          )}
                        </div>
                      );
                    case 'urgency':
                      if (!showBlock('urgencyBar')) return null;
                      return (
                        <div
                          key="prev-urgency"
                          className="px-3 py-2 rounded-lg text-[11px] font-bold flex items-center justify-between border"
                          style={{
                            backgroundColor: t.softTintColor,
                            borderColor: t.borderColor,
                            color: t.primaryColor
                          }}
                        >
                          <span>متبقي في المخزون: {editingPage.stock} قطعة</span>
                          <span>عرض محدود</span>
                        </div>
                      );
                    case 'title':
                      return (
                        <h4
                          key="prev-title"
                          className={`font-black text-lg leading-snug ${textAlignClass(heroTitleAlign)}`}
                        >
                          {editingPage.title || 'عنوان المنتج سيظهر هنا'}{' '}
                          {editingPage.highlightTitle && (
                            <span style={{ color: t.primaryColor }}>{editingPage.highlightTitle}</span>
                          )}
                        </h4>
                      );
                    case 'description':
                      return (
                        <p
                          key="prev-desc"
                          className={`text-xs opacity-80 line-clamp-2 ${textAlignClass(heroDescAlign)}`}
                        >
                          {editingPage.description || 'وصف مختصر للمنتج ومزاياه...'}
                        </p>
                      );
                    case 'offers':
                      if (!showBlock('offersSection')) return null;
                      return (
                        <div key="prev-offers" className="space-y-2">
                          <div
                            className={isEditorial ? 'divide-y border-y' : 'space-y-2'}
                            style={{ borderColor: t.borderColor }}
                          >
                            {editingPage.offers.slice(0, 3).map(o => (
                              <div
                                key={o.id}
                                className={
                                  isEditorial
                                    ? 'py-2.5 px-1 flex items-center justify-between text-xs'
                                    : 'p-2.5 rounded-xl border flex items-center justify-between text-xs'
                                }
                                style={
                                  isEditorial
                                    ? { borderColor: t.borderColor }
                                    : {
                                        backgroundColor: o.isDefault ? t.softTintColor : t.surfaceColor,
                                        borderColor: o.isDefault ? t.primaryColor : t.borderColor
                                      }
                                }
                              >
                                <span className="font-bold flex items-center gap-1.5">
                                  {isEditorial && (
                                    <span
                                      className="w-2.5 h-2.5 rounded-full border inline-block"
                                      style={{
                                        borderColor: t.primaryColor,
                                        backgroundColor: o.isDefault ? t.primaryColor : 'transparent'
                                      }}
                                    />
                                  )}
                                  {o.title}
                                </span>
                                <span className="font-black tabular-nums" style={{ color: t.primaryColor }}>
                                  {formatDZD(o.price)}
                                </span>
                              </div>
                            ))}
                          </div>
                          {(editingPage.variants || []).length > 0 && (
                            <div className="space-y-1.5 pt-0.5">
                              {(editingPage.variants || []).slice(0, 2).map(v => (
                                <div key={v.id} className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                  <span className="font-bold opacity-80">{v.name}:</span>
                                  {v.options.slice(0, 5).map((opt, idx) => {
                                    const optImg = v.optionImages?.[opt];
                                    const optColor = v.optionColors?.[opt];
                                    const isPicked = optImg
                                      ? activePreviewImage === optImg
                                      : idx === 0;
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() => {
                                          if (optImg) {
                                            setPreviewShowVideo(false);
                                            setPreviewImageUrl(optImg);
                                          }
                                        }}
                                        className="px-2 py-0.5 rounded-md border font-bold inline-flex items-center gap-1 cursor-pointer"
                                        style={{
                                          borderColor: isPicked ? t.primaryColor : t.borderColor,
                                          backgroundColor: isPicked ? t.softTintColor : 'transparent'
                                        }}
                                      >
                                        {optColor && (
                                          <span
                                            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                            style={{ backgroundColor: optColor }}
                                          />
                                        )}
                                        {optImg && (
                                          <img
                                            src={optImg}
                                            alt={opt}
                                            referrerPolicy="no-referrer"
                                            className="w-3.5 h-3.5 rounded-sm object-cover shrink-0"
                                          />
                                        )}
                                        <span>{opt}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    case 'cta':
                      if (!showBlock('heroCta') || isDirectSplit) return null;
                      return (
                        <div
                          key="prev-cta"
                          className={`py-2.5 text-white font-bold text-xs text-center shadow ${
                            isEditorial ? 'rounded-full' : 'rounded-xl'
                          }`}
                          style={{ backgroundColor: t.primaryColor }}
                        >
                          أطلب الآن - {formatDZD(previewOffer?.price || 0)}
                        </div>
                      );
                    default:
                      return null;
                  }
                };

                const renderPreviewOrderFormFields = () => {
                  const visibleKeys = formCfg.fieldOrder.filter(k => formCfg.fields[k]);
                  if (visibleKeys.length === 0) {
                    return (
                      <div className="text-[10px] opacity-60 text-center py-1">
                        جميع حقول البيانات مخفية (تأكيد فوري مباشر)
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-1.5 text-[10px]">
                      {visibleKeys.map(fk => {
                        if (fk === 'deliveryType') {
                          return (
                            <div
                              key={fk}
                              className={`grid gap-1.5 ${
                                formCfg.deliveryMode === 'both' ? 'grid-cols-2' : 'grid-cols-1'
                              }`}
                            >
                              {formCfg.deliveryMode !== 'stop_only' && (
                                <div
                                  className="px-2 py-1.5 rounded-lg border font-bold flex items-center justify-between"
                                  style={{
                                    borderColor: t.primaryColor,
                                    backgroundColor: t.softTintColor
                                  }}
                                >
                                  <span>توصيل للمنزل</span>
                                  <span style={{ color: t.primaryColor }}>600 دج</span>
                                </div>
                              )}
                              {formCfg.deliveryMode !== 'home_only' && (
                                <div
                                  className="px-2 py-1.5 rounded-lg border font-bold flex items-center justify-between opacity-80"
                                  style={{
                                    borderColor:
                                      formCfg.deliveryMode === 'stop_only' ? t.primaryColor : t.borderColor,
                                    backgroundColor:
                                      formCfg.deliveryMode === 'stop_only' ? t.softTintColor : 'transparent'
                                  }}
                                >
                                  <span>مكتب الشحن</span>
                                  <span style={{ color: t.primaryColor }}>400 دج</span>
                                </div>
                              )}
                            </div>
                          );
                        }
                        const labelMap: Record<Exclude<typeof fk, 'deliveryType'>, string> = {
                          fullName: 'الاسم الكامل',
                          phone: 'رقم الهاتف',
                          wilaya: 'الولاية (58 ولاية)',
                          commune: 'البلدية'
                        };
                        return (
                          <div
                            key={fk}
                            className="px-2.5 py-1.5 rounded-lg border opacity-75"
                            style={{ borderColor: t.borderColor }}
                          >
                            {labelMap[fk]}
                          </div>
                        );
                      })}
                    </div>
                  );
                };

                const renderPreviewBand = (bandKey: typeof bandOrder[number]) => {
                  switch (bandKey) {
                    case 'hero':
                      if (isDirectSplit) return null;
                      return (
                        <div key="band-hero" className="p-4 sm:p-5 space-y-3.5">
                          {isVisualStory ? (
                            <>
                              {heroOrder
                                .filter(k => k !== 'offers')
                                .map(k => renderPreviewHeroBlock(k))}
                              {renderPreviewGallery()}
                              {renderPreviewHeroBlock('offers')}
                            </>
                          ) : (
                            <>
                              {renderPreviewGallery()}
                              {heroOrder.map(k => renderPreviewHeroBlock(k))}
                            </>
                          )}
                        </div>
                      );
                    case 'order':
                      return (
                        <div key="band-order" className="px-4 sm:px-5 pb-4 space-y-3">
                          {isDirectSplit && (
                            <div className="space-y-3 pt-4">
                              {renderPreviewGallery()}
                              {heroOrder.map(k => renderPreviewHeroBlock(k))}
                            </div>
                          )}

                          {showBlock('orderTracker') && (
                            <div
                              className="p-2.5 rounded-xl border text-[10px] flex items-center justify-between opacity-85"
                              style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
                            >
                              <span className="font-bold">تتبع حالة طلبك برقم الطلب</span>
                              <span style={{ color: t.primaryColor }}>بحث</span>
                            </div>
                          )}

                          {showBlock('orderForm') && (
                            <div
                              className={`p-3 border space-y-2 ${isEditorial ? 'rounded-sm' : 'rounded-2xl'}`}
                              style={{
                                backgroundColor: t.surfaceColor,
                                borderColor: isDirectSplit ? t.primaryColor : t.borderColor
                              }}
                            >
                              <div className={`space-y-0.5 ${textAlignClass(formHeaderAlign)}`}>
                                <div className="text-[11px] font-black">
                                  {isDirectSplit ? 'اطلب الآن مباشرة (توصيل 58 ولاية)' : 'استمارة طلب المنتج'}
                                </div>
                                <div className="text-[10px] font-bold tabular-nums" style={{ color: t.primaryColor }}>
                                  {formatDZD(previewOffer?.price || 0)}
                                </div>
                              </div>
                              {renderPreviewOrderFormFields()}
                              <div
                                className={`py-2 text-center text-white text-[11px] font-bold ${
                                  isEditorial ? 'rounded-full' : 'rounded-lg'
                                }`}
                                style={{ backgroundColor: t.primaryColor }}
                              >
                                تأكيد الطلب الآن
                              </div>
                            </div>
                          )}

                          {showBlock('faqSection') && (editingPage.faqs || []).length > 0 && (
                            <div
                              className={`p-2.5 rounded-xl border text-[10px] ${textAlignClass(faqHeaderAlign)}`}
                              style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
                            >
                              <span className="font-bold">الأسئلة الشائعة ({(editingPage.faqs || []).length})</span>
                            </div>
                          )}
                        </div>
                      );
                    case 'reviews':
                      if (!showBlock('reviewsSection') || (editingPage.reviews || []).length === 0) {
                        return null;
                      }
                      return (
                        <div key="band-reviews" className="px-4 sm:px-5 pb-4">
                          <div
                            className="p-2.5 rounded-xl border text-[10px] space-y-1"
                            style={{ backgroundColor: t.softTintColor, borderColor: t.borderColor }}
                          >
                            <div className={`font-bold ${textAlignClass(reviewsHeaderAlign)}`}>
                              آراء الزبائن ({(editingPage.reviews || []).length})
                            </div>
                            <div className="opacity-80 line-clamp-1">
                              «{(editingPage.reviews || [])[0]?.comment}»
                            </div>
                          </div>
                        </div>
                      );
                    case 'detailImages':
                      if (!showBlock('detailImagesSection') || getEditingDetailImages(editingPage).length === 0) {
                        return null;
                      }
                      return (
                        <div
                          key="band-details"
                          className="w-full flex flex-col leading-none border-t"
                          style={{ borderColor: t.borderColor }}
                        >
                          {getEditingDetailImages(editingPage)
                            .slice(0, 3)
                            .map((imgUrl, idx) => (
                              <img
                                key={`preview-detail-${idx}`}
                                src={imgUrl}
                                alt={`معاينة تعريفية ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="block w-full h-auto object-cover"
                              />
                            ))}
                        </div>
                      );
                    default:
                      return null;
                  }
                };

                return (
                  <>
                    {bandOrder.map(bandKey => renderPreviewBand(bandKey))}

                    {showBlock('footer') && (
                      <div
                        className={`px-4 py-2.5 border-t text-[10px] opacity-70 ${textAlignClass(footerAlign)}`}
                        style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
                      >
                        جميع الحقوق محفوظة · الدفع عند الاستلام
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>

        <Suspense fallback={null}>
          {imageCropState && (
            <ImageRepositionModal
              isOpen={true}
              source={imageCropState.source}
              title={imageCropState.title}
              subtitle={imageCropState.subtitle}
              defaultAspect={imageCropState.defaultAspect}
              allowAspectSwitch={true}
              maxOutputSize={imageCropState.maxOutputSize}
              onUseOriginal={imageCropState.onUseOriginal}
              onCancel={() => setImageCropState(null)}
              onApply={imageCropState.onApply}
            />
          )}
        </Suspense>
      </div>
    );
  }

  // --- LIST VIEW ---
  return (
    <div className="space-y-6">
      <LandingTemplatePickerModal
        isOpen={templatePickerMode === 'create'}
        mode="create"
        currentStyle="classic"
        onClose={() => setTemplatePickerMode(null)}
        onConfirm={handleConfirmTemplatePicker}
      />

      <ConfirmDialog
        isOpen={!!pageToDelete}
        danger
        title="حذف صفحة الهبوط"
        message={
          pageToDelete
            ? `هل أنت متأكد من حذف صفحة "${pageToDelete.title}"؟ لن يتأثر سجل الطلبات السابقة.`
            : ''
        }
        confirmLabel="حذف الصفحة"
        cancelLabel="إلغاء"
        onConfirm={async () => {
          if (pageToDelete) await onDeleteLandingPage(pageToDelete.id);
          setPageToDelete(null);
        }}
        onCancel={() => setPageToDelete(null)}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            منشئ صفحات الهبوط
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            اختر من بين 4 ستايلات احترافية لصفحة الهبوط، وتحكم في إظهار وإخفاء كل مربع بحرية كاملة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!hasCarEmergencyLightPage && (
            <button
              type="button"
              onClick={handleAddCarEmergencyLightTemplate}
              disabled={isAddingCarEmergencyLightProduct}
              className="px-4 py-2.5 rounded-xl bg-amber-200 hover:bg-amber-300 dark:bg-amber-800/80 dark:hover:bg-amber-700/80 text-amber-950 dark:text-amber-50 border border-amber-500 dark:border-amber-500 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingCarEmergencyLightProduct
                  ? 'جاري نشر صفحة لمبة طوارئ السيارة...'
                  : 'إضافة منتج جاهز: لمبة طوارئ السيارة 2 في 1 (1,900 دج)'}
              </span>
            </button>
          )}
          {!hasCampingLightPage && (
            <button
              type="button"
              onClick={handleAddCampingLightTemplate}
              disabled={isAddingCampingLightProduct}
              className="px-4 py-2.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/70 dark:hover:bg-emerald-800/80 text-emerald-950 dark:text-emerald-100 border border-emerald-400 dark:border-emerald-600 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingCampingLightProduct
                  ? 'جاري نشر صفحة لمبة التخييم 10م...'
                  : 'إضافة منتج جاهز: لمبة التخييم 10م 2 في 1 (1,900 دج)'}
              </span>
            </button>
          )}
          {!hasFloatingTeapotPage && (
            <button
              type="button"
              onClick={handleAddFloatingTeapotTemplate}
              disabled={isAddingFloatingTeapotProduct}
              className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/70 dark:hover:bg-amber-800/80 text-amber-950 dark:text-amber-100 border border-amber-400 dark:border-amber-600 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingFloatingTeapotProduct
                  ? 'جاري نشر صفحة نافورة الإبريق الطائر...'
                  : 'إضافة منتج جاهز: نافورة الإبريق الطائر (3,300 دج)'}
              </span>
            </button>
          )}
          {!hasS21FlashlightPage && (
            <button
              type="button"
              onClick={handleAddS21FlashlightTemplate}
              disabled={isAddingS21Product}
              className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingS21Product
                  ? 'جاري نشر صفحة كشاف S21 التكتيكي...'
                  : 'إضافة منتج جاهز: كشاف S21 التكتيكي (1,000 دج)'}
              </span>
            </button>
          )}
          {!hasStudioRgbPage && (
            <button
              type="button"
              onClick={handleAddStudioRgbTemplate}
              disabled={isAddingStudioRgbProduct}
              className="px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 dark:hover:bg-sky-900/70 text-sky-900 dark:text-sky-200 border border-sky-300 dark:border-sky-700 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingStudioRgbProduct
                  ? 'جاري نشر صفحة إضاءة الاستوديو RGB Pro...'
                  : 'إضافة منتج جاهز: إضاءة الاستوديو RGB Pro (2,990 دج)'}
              </span>
            </button>
          )}
          {!hasWordChallengePage && (
            <button
              type="button"
              onClick={handleAddWordChallengeTemplate}
              disabled={isAddingWordChallengeProduct}
              className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingWordChallengeProduct
                  ? 'جاري نشر صفحة لوحة تحدّي الكلمات...'
                  : 'إضافة منتج جاهز: لوحة تحدّي الكلمات (3,500 دج)'}
              </span>
            </button>
          )}
          {!hasBinfenWalletPage && (
            <button
              type="button"
              onClick={handleAddBinfenWalletTemplate}
              disabled={isAddingBinfenProduct}
              className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingBinfenProduct
                  ? 'جاري نشر صفحة محفظة BINFEN COLOR...'
                  : 'إضافة منتج جاهز: محفظة BINFEN COLOR'}
              </span>
            </button>
          )}
          {!hasNeckMassagerPage && (
            <button
              type="button"
              onClick={handleAddSmartNeckMassagerTemplate}
              disabled={isAddingStarterProduct}
              className="px-4 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 dark:hover:bg-teal-900/70 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAddingStarterProduct
                  ? 'جاري إضافة مدلك الرقبة JT-88...'
                  : 'إضافة منتج جاهز: مدلك الرقبة JT-88'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTemplatePickerMode('create')}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء صفحة هبوط جديدة</span>
          </button>
        </div>
      </div>

      {landingPages.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <Layers className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold">لا توجد صفحات هبوط بعد</h3>
          <p className="text-xs text-slate-500">
            اختر ستايل الصفحة المناسب لمنتجك من بين 4 تصاميم عصرية وابدأ البيع فوراً.
          </p>
          <button
            type="button"
            onClick={() => setTemplatePickerMode('create')}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
          >
            اختيار ستايل وإنشاء أول صفحة
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {landingPages.map(lp => {
            const defOffer = lp.offers.find(o => o.isDefault) || lp.offers[0];
            const isQuickEditing = quickPricePageId === lp.id;
            const lpTemplate = findLandingTemplate(resolveLandingLayoutStyle(lp));
            return (
              <div
                key={lp.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div className="p-5 flex gap-4">
                  <img
                    src={lp.mainImage || DEFAULT_ASSETS.towelHolderMain}
                    alt={lp.title}
                    className="w-24 h-24 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-slate-400 truncate" dir="ltr">
                        /p/{lp.slug}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          lp.isPublished ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      >
                        {lp.isPublished ? 'منشورة' : 'مسودة'}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {lp.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
                      <span>الباقة الافتراضية: <strong className="text-slate-900 dark:text-white">{formatDZD(defOffer?.price || 0)}</strong></span>
                      <span>·</span>
                      <span>{lp.offers.length} باقات</span>
                      <span>·</span>
                      <span className={lp.stock <= 5 ? 'text-rose-600 font-bold' : ''}>
                        المخزون: {lp.stock}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 text-[11px] text-slate-400">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-200 shrink-0"
                        style={{ backgroundColor: lp.theme.primaryColor }}
                      />
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {lpTemplate.name}
                      </span>
                      <span>· {lp.theme.name}</span>
                      {lp.integrations.pixelId && <span>· Pixel مفعّل</span>}
                      {lp.orderBump?.enabled && <span>· عرض مكمّل</span>}
                      {lp.postPurchaseUpsell?.enabled && <span>· عرض بعد الطلب</span>}
                      {(lp.faqs || []).length > 0 && <span>· {(lp.faqs || []).length} أسئلة</span>}
                      {(lp.detailImages?.length || lp.integrations?.detailImages?.length || 0) > 0 && (
                        <span>
                          · {lp.detailImages?.length || lp.integrations?.detailImages?.length} صور تعريفية
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {isQuickEditing && (
                  <div className="px-5 py-4 bg-amber-50/50 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        تعديل سريع لأسعار الباقات (دج)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickPricePageId(null);
                          setQuickPriceError(null);
                        }}
                        className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>

                    <div className="space-y-2">
                      {lp.offers.map(offer => {
                        const draft = quickPriceDrafts[offer.id] || {
                          price: String(offer.price ?? ''),
                          comparePrice: offer.comparePrice ? String(offer.comparePrice) : ''
                        };
                        return (
                          <div
                            key={offer.id}
                            className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                          >
                            <div className="sm:col-span-6 min-w-0">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {offer.title}
                              </p>
                              <p className="text-[11px] text-slate-400 tabular-nums">
                                الكمية: {offer.quantity} {offer.isDefault ? '· افتراضية' : ''}
                              </p>
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-[10px] text-slate-500 mb-0.5">
                                السعر (دج)
                              </label>
                              <MathPriceInput
                                min={1}
                                value={
                                  Number.isFinite(Number(draft.price)) && draft.price !== ''
                                    ? Number(draft.price)
                                    : offer.price
                                }
                                onDraftChange={raw =>
                                  setQuickPriceDrafts(prev => ({
                                    ...prev,
                                    [offer.id]: {
                                      ...(prev[offer.id] || draft),
                                      price: raw
                                    }
                                  }))
                                }
                                onValueChange={val =>
                                  setQuickPriceDrafts(prev => ({
                                    ...prev,
                                    [offer.id]: {
                                      ...(prev[offer.id] || draft),
                                      price: val !== undefined ? String(val) : ''
                                    }
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-[10px] text-slate-500 mb-0.5">
                                قبل الخصم (اختياري)
                              </label>
                              <MathPriceInput
                                min={0}
                                allowEmpty
                                placeholder="—"
                                value={
                                  draft.comparePrice !== '' && Number.isFinite(Number(draft.comparePrice))
                                    ? Number(draft.comparePrice)
                                    : undefined
                                }
                                onDraftChange={raw =>
                                  setQuickPriceDrafts(prev => ({
                                    ...prev,
                                    [offer.id]: {
                                      ...(prev[offer.id] || draft),
                                      comparePrice: raw
                                    }
                                  }))
                                }
                                onValueChange={val =>
                                  setQuickPriceDrafts(prev => ({
                                    ...prev,
                                    [offer.id]: {
                                      ...(prev[offer.id] || draft),
                                      comparePrice: val !== undefined ? String(val) : ''
                                    }
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums text-slate-700 dark:text-slate-200 outline-none focus:border-emerald-500"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {quickPriceError && (
                      <p className="text-xs font-semibold text-rose-600">{quickPriceError}</p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickPricePageId(null);
                          setQuickPriceError(null);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        disabled={isSavingQuickPrice}
                        onClick={() => handleSaveQuickPrices(lp)}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSavingQuickPrice ? 'جاري الحفظ...' : 'حفظ الأسعار'}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onPreviewPage(lp.slug)}
                      className="px-3 py-1.5 rounded-lg text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: lp.theme.primaryColor }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>معاينة الصفحة</span>
                    </button>

                    <button
                      onClick={() => handleCopyLink(lp.slug)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedSlug === lp.slug ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الرابط</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openQuickPriceEditor(lp)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                        isQuickEditing
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                      }`}
                      title="تعديل الأسعار سريعاً"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>تعديل السعر</span>
                    </button>
                    <button
                      onClick={() => setEditingPage(JSON.parse(JSON.stringify(lp)))}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                      title="تعديل الصفحة بالكامل"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPageToDelete(lp)}
                      className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      title="حذف الصفحة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
