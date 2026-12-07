import {
  LandingPage,
  LandingPageBandKey,
  LandingPageDeliveryMode,
  LandingPageHeroBlockKey,
  LandingPageLayoutStyle,
  LandingPageOrderFieldKey,
  LandingPageOrderFormConfig,
  LandingPageSectionKey,
  LandingPageSectionVisibility,
  LandingPageTextAlign,
  LandingPageTextAlignKey,
  LandingPageTextAlignments,
  LandingPageTheme
} from '../types';

export interface LandingPageTemplateDefinition {
  id: LandingPageLayoutStyle;
  name: string;
  tagline: string;
  description: string;
  bestFor: string;
  defaultTheme: LandingPageTheme;
}

export interface LandingPageSectionDefinition {
  key: LandingPageSectionKey;
  label: string;
  description: string;
  group: 'hero' | 'conversion' | 'trust';
  essential?: boolean;
}

export const LANDING_PAGE_TEMPLATES: LandingPageTemplateDefinition[] = [
  {
    id: 'classic',
    name: 'الكلاسيكي المتوازن',
    tagline: 'التصميم القياسي المجرب',
    description:
      'عرض متوازن يضع معرض الصور بجانب تفاصيل المنتج وباقات العروض بالأعلى، ثم تقييمات الزبائن واستمارة الطلب والصور التفصيلية.',
    bestFor: 'مناسب لجميع المنتجات والهدايا اليومية',
    defaultTheme: {
      presetId: 'wood-gold',
      name: 'الخشبي والذهبي الفاخر',
      layoutStyle: 'classic',
      primaryColor: '#754b2d',
      primaryHoverColor: '#5c3a22',
      bgColor: '#fcfaf7',
      surfaceColor: '#ffffff',
      softTintColor: '#f6f0e8',
      borderColor: '#e9dfd2',
      textColor: '#221a14',
      accentColor: '#d97706',
      isDark: false,
      headingFont: 'tajawal',
      bodyFont: 'plex-arabic'
    }
  },
  {
    id: 'editorial_luxury',
    name: 'التحريري الفاخر',
    tagline: 'أسلوب العلامات الراقية',
    description:
      'تخطيط معماري بمساحات تنفس واسعة، معرض صور عمودي 4:5، صفوف باقات هادئة بدون ازدحام، ومنطقة طلب مقسّمة مع ملخص وضمانات العلامة.',
    bestFor: 'مثالي للعطور، الساعات، الأزياء ومنتجات التجميل',
    defaultTheme: {
      presetId: 'obsidian-gold',
      name: 'الأسود الحبري والذهبي',
      layoutStyle: 'editorial_luxury',
      primaryColor: '#c8a15b',
      primaryHoverColor: '#b38b43',
      bgColor: '#0e0f0e',
      surfaceColor: '#161816',
      softTintColor: '#1f221f',
      borderColor: '#2b2f2b',
      textColor: '#f4efe6',
      accentColor: '#c8a15b',
      isDark: true,
      headingFont: 'amiri',
      bodyFont: 'plex-arabic'
    }
  },
  {
    id: 'direct_split',
    name: 'التحويل السريع المقسّم',
    tagline: 'الطلب الفوري فوق الطية (COD)',
    description:
      'يضع استمارة الطلب المباشر والباقات والمتغيرات جنباً إلى جنب مع معرض الصور الثابت من أول نظرة دون الحاجة للتمرير لرفع نسبة الطلب.',
    bestFor: 'مثالي لحملات فيسبوك وتيك توك والبيع السريع',
    defaultTheme: {
      presetId: 'emerald-direct',
      name: 'الأبيض النقي والزمردي',
      layoutStyle: 'direct_split',
      primaryColor: '#059669',
      primaryHoverColor: '#047857',
      bgColor: '#f8fafc',
      surfaceColor: '#ffffff',
      softTintColor: '#ecfdf5',
      borderColor: '#e2e8f0',
      textColor: '#0f172a',
      accentColor: '#059669',
      isDark: false,
      headingFont: 'cairo',
      bodyFont: 'cairo'
    }
  },
  {
    id: 'visual_story',
    name: 'قصة المنتج البصرية',
    tagline: 'إبهار بصري متدرج قبل الطلب',
    description:
      'واجهة افتتاحية سينمائية تبرز المنتج بالصور التفصيلية ومزاياه أولاً لإقناع الزبون، ثم تنتهي بساحة باقات واستمارة طلب مركّزة بالأسفل.',
    bestFor: 'مثالي للإلكترونيات، الأجهزة الذكية والديكور',
    defaultTheme: {
      presetId: 'slate-cobalt',
      name: 'الرمادي الداكن والأزرق العصري',
      layoutStyle: 'visual_story',
      primaryColor: '#2563eb',
      primaryHoverColor: '#1d4ed8',
      bgColor: '#0b0f19',
      surfaceColor: '#131926',
      softTintColor: '#1b2436',
      borderColor: '#253147',
      textColor: '#f1f5f9',
      accentColor: '#38bdf8',
      isDark: true,
      headingFont: 'readex',
      bodyFont: 'plex-arabic'
    }
  }
];

export const LANDING_PAGE_SECTIONS: LandingPageSectionDefinition[] = [
  // Group 1: Hero & Top Showcase
  {
    key: 'announcementBar',
    label: 'الشريط الإعلاني العلوي',
    description: 'الشريط الملون أعلى الصفحة (توصيل 58 ولاية والدفع عند الاستلام)',
    group: 'hero'
  },
  {
    key: 'header',
    label: 'شريط الترويسة والشعار',
    description: 'اسم المتجر، الشعار، وزر العودة للمتجر والطلب السريع',
    group: 'hero',
    essential: true
  },
  {
    key: 'badge',
    label: 'شارة التمييز',
    description: 'الوسم البارز مثل «الأكثر طلباً» أو «عرض محدود»',
    group: 'hero'
  },
  {
    key: 'heroRating',
    label: 'تقييم النجوم أعلى المنتج',
    description: 'النجوم الخمس وعدد الزبائن الراضين أسفل العنوان',
    group: 'hero'
  },
  {
    key: 'urgencyBar',
    label: 'مربع الاستعجال والمخزون',
    description: 'العد التنازلي للعرض وتنبيه الكمية المتبقية',
    group: 'hero'
  },
  {
    key: 'galleryThumbnails',
    label: 'شريط الصور المصغرة',
    description: 'مصغرات الصور الإضافية للتنقل بين زوايا المنتج',
    group: 'hero',
    essential: true
  },
  // Group 2: Conversion & Ordering
  {
    key: 'offersSection',
    label: 'بطاقات باقات العروض',
    description: 'مربعات اختيار الباقات والكميات مع نسبة التوفير',
    group: 'conversion',
    essential: true
  },
  {
    key: 'heroCta',
    label: 'زر الطلب السريع العلوي',
    description: 'الزر الرئيسي للانتقال مباشرة إلى استمارة الطلب',
    group: 'conversion'
  },
  {
    key: 'orderTracker',
    label: 'مربع تتبع الطلب السريع',
    description: 'خانة البحث برقم الطلب لمعرفة حالة الشحنة داخل الصفحة',
    group: 'conversion'
  },
  {
    key: 'orderForm',
    label: 'استمارة الطلب المباشر',
    description: 'مربع بيانات الزبون، الولاية، التوصيل، والدفع لتأكيد الطلب',
    group: 'conversion',
    essential: true
  },
  {
    key: 'stickyOrderBar',
    label: 'الشريط السفلي المثبت للطلب',
    description: 'الشريط العائم أسفل الشاشة أثناء تصفح الصور التفصيلية',
    group: 'conversion'
  },
  // Group 3: Trust, Storytelling & Footer
  {
    key: 'reviewsSection',
    label: 'مربع آراء وتقييمات الزبائن',
    description: 'قسم تجارب الزبائن وتقييماتهم مع الولاية والتعليق',
    group: 'trust'
  },
  {
    key: 'faqSection',
    label: 'مربع الأسئلة الشائعة',
    description: 'قائمة الأسئلة والأجوبة التفاعلية لإزالة تردد الزبون',
    group: 'trust'
  },
  {
    key: 'detailImagesSection',
    label: 'الصور التعريفية التفصيلية',
    description: 'معرض الصور الطولية الشاملة لشرح تفاصيل ومزايا المنتج',
    group: 'trust'
  },
  {
    key: 'footer',
    label: 'تذييل الصفحة والواتساب',
    description: 'شريط الحقوق ومعلومات التواصل في أسفل صفحة الهبوط',
    group: 'trust',
    essential: true
  }
];

export const SECTION_GROUP_LABELS: Record<'hero' | 'conversion' | 'trust', string> = {
  hero: 'أعلى الصفحة والعرض',
  conversion: 'الباقات والطلب المباشر',
  trust: 'الثقة والتفاصيل والتذييل'
};

export function resolveLandingLayoutStyle(
  page?: Pick<LandingPage, 'theme'> | null
): LandingPageLayoutStyle {
  const style = page?.theme?.layoutStyle;
  if (
    style === 'classic' ||
    style === 'editorial_luxury' ||
    style === 'direct_split' ||
    style === 'visual_story'
  ) {
    return style;
  }
  return 'classic';
}

export function findLandingTemplate(
  style?: LandingPageLayoutStyle
): LandingPageTemplateDefinition {
  return (
    LANDING_PAGE_TEMPLATES.find(t => t.id === style) || LANDING_PAGE_TEMPLATES[0]
  );
}

export function isLandingSectionVisible(
  page: Pick<LandingPage, 'integrations'> | null | undefined,
  key: LandingPageSectionKey
): boolean {
  const vis = page?.integrations?.sectionVisibility;
  if (!vis || typeof vis[key] !== 'boolean') return true;
  return vis[key] !== false;
}

export function countVisibleSections(
  vis?: LandingPageSectionVisibility
): number {
  return LANDING_PAGE_SECTIONS.filter(s => !vis || vis[s.key] !== false).length;
}

export function buildAllVisibleSectionVisibility(): LandingPageSectionVisibility {
  const map: LandingPageSectionVisibility = {};
  for (const s of LANDING_PAGE_SECTIONS) {
    map[s.key] = true;
  }
  return map;
}

export function buildMinimalSectionVisibility(): LandingPageSectionVisibility {
  const map: LandingPageSectionVisibility = {};
  for (const s of LANDING_PAGE_SECTIONS) {
    map[s.key] = Boolean(s.essential);
  }
  return map;
}

// ── Order Form Fields & Delivery Mode Registry ──────────────────────────────

export interface OrderFormFieldDefinition {
  key: LandingPageOrderFieldKey;
  label: string;
  description: string;
}

export const ORDER_FORM_FIELDS: OrderFormFieldDefinition[] = [
  {
    key: 'fullName',
    label: 'الاسم الكامل',
    description: 'خانة إدخال اسم الزبون في استمارة الطلب'
  },
  {
    key: 'phone',
    label: 'رقم الهاتف',
    description: 'خانة رقم الهاتف الجزائري للتواصل وتأكيد الطلب'
  },
  {
    key: 'wilaya',
    label: 'الولاية',
    description: 'قائمة اختيار الولاية لحساب سعر التوصيل تلقائياً'
  },
  {
    key: 'commune',
    label: 'البلدية',
    description: 'قائمة اختيار البلدية التابعة للولاية المختارة'
  },
  {
    key: 'deliveryType',
    label: 'مكان التوصيل (المنزل / المكتب)',
    description: 'مربع اختيار نوع التوصيل في الاستمارة (مع إمكانية تقييده للمنزل فقط أو المكتب فقط)'
  }
];

export const DEFAULT_ORDER_FIELD_ORDER: LandingPageOrderFieldKey[] = [
  'fullName',
  'phone',
  'wilaya',
  'commune',
  'deliveryType'
];

export const DELIVERY_MODE_OPTIONS: Array<{
  id: LandingPageDeliveryMode;
  label: string;
  description: string;
}> = [
  {
    id: 'both',
    label: 'المنزل ومكتب الشحن',
    description: 'يختار الزبون بين التوصيل للمنزل أو لمكتب الشحن (Stop Desk)'
  },
  {
    id: 'home_only',
    label: 'التوصيل للمنزل فقط',
    description: 'إبقاء خيار التوصيل إلى المنزل فقط وإخفاء مكتب الشحن'
  },
  {
    id: 'stop_only',
    label: 'مكتب الشحن فقط',
    description: 'إبقاء خيار الاستلام من مكتب الشحن (Stop Desk) فقط'
  }
];

export function resolveOrderFormConfig(
  page?: Pick<LandingPage, 'integrations'> | null
): {
  fields: Record<LandingPageOrderFieldKey, boolean>;
  fieldOrder: LandingPageOrderFieldKey[];
  deliveryMode: LandingPageDeliveryMode;
} {
  const cfg: LandingPageOrderFormConfig | undefined = page?.integrations?.orderFormConfig;
  const fields: Record<LandingPageOrderFieldKey, boolean> = {
    fullName: cfg?.fields?.fullName !== false,
    phone: cfg?.fields?.phone !== false,
    wilaya: cfg?.fields?.wilaya !== false,
    commune: cfg?.fields?.commune !== false,
    deliveryType: cfg?.fields?.deliveryType !== false
  };

  const rawOrder = Array.isArray(cfg?.fieldOrder) ? cfg.fieldOrder : [];
  const validSeen = new Set<LandingPageOrderFieldKey>();
  const fieldOrder: LandingPageOrderFieldKey[] = [];
  for (const k of rawOrder) {
    if (DEFAULT_ORDER_FIELD_ORDER.includes(k) && !validSeen.has(k)) {
      validSeen.add(k);
      fieldOrder.push(k);
    }
  }
  for (const k of DEFAULT_ORDER_FIELD_ORDER) {
    if (!validSeen.has(k)) fieldOrder.push(k);
  }

  const deliveryMode: LandingPageDeliveryMode =
    cfg?.deliveryMode === 'home_only' || cfg?.deliveryMode === 'stop_only'
      ? cfg.deliveryMode
      : 'both';

  return { fields, fieldOrder, deliveryMode };
}

export function countVisibleOrderFields(cfg?: LandingPageOrderFormConfig): number {
  return DEFAULT_ORDER_FIELD_ORDER.filter(k => cfg?.fields?.[k] !== false).length;
}

// ── Hero Text Blocks & Page Band Ordering Registry ──────────────────────────

export interface HeroBlockDefinition {
  key: LandingPageHeroBlockKey;
  label: string;
  description: string;
}

export const HERO_BLOCKS: HeroBlockDefinition[] = [
  { key: 'rating', label: 'التقييم والنجوم والتصنيف', description: 'النجوم الخمس وشارة التصنيف والمخزون' },
  { key: 'urgency', label: 'مربع الاستعجال والعدّاد', description: 'شريط العد التنازلي للعرض المحدود' },
  { key: 'title', label: 'العنوان الرئيسي للمنتج', description: 'اسم المنتج والعنوان المميز الملون' },
  { key: 'description', label: 'الوصف التعريفي للمنتج', description: 'الفقرة التوضيحية أسفل العنوان' },
  { key: 'offers', label: 'بطاقات باقات العروض', description: 'اختيار الباقات والأسعار والكميات' },
  { key: 'cta', label: 'السعر وزر الطلب السريع', description: 'مربع السعر المختار وزر الانتقال للاستمارة' }
];

export const DEFAULT_HERO_BLOCK_ORDER: LandingPageHeroBlockKey[] = [
  'rating',
  'urgency',
  'title',
  'description',
  'offers',
  'cta'
];

export function resolveHeroBlockOrder(
  page?: Pick<LandingPage, 'integrations'> | null
): LandingPageHeroBlockKey[] {
  const raw = page?.integrations?.heroElementOrder;
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_HERO_BLOCK_ORDER];
  const seen = new Set<LandingPageHeroBlockKey>();
  const out: LandingPageHeroBlockKey[] = [];
  for (const k of raw) {
    if (DEFAULT_HERO_BLOCK_ORDER.includes(k) && !seen.has(k)) {
      seen.add(k);
      out.push(k);
    }
  }
  for (const k of DEFAULT_HERO_BLOCK_ORDER) {
    if (!seen.has(k)) out.push(k);
  }
  return out;
}

export interface PageBandDefinition {
  key: LandingPageBandKey;
  label: string;
  description: string;
}

export const PAGE_BANDS: PageBandDefinition[] = [
  { key: 'hero', label: 'قسم عرض المنتج والمعرض', description: 'صور المنتج، العنوان، الوصف والباقات' },
  { key: 'reviews', label: 'قسم آراء وتقييمات الزبائن', description: 'تعليقات وتقييمات الزبائن السابقين' },
  { key: 'order', label: 'قسم استمارة الطلب والتتبع والأسئلة', description: 'استمارة الشراء المباشر، التتبع والأسئلة الشائعة' },
  { key: 'detailImages', label: 'قسم الصور التعريفية التفصيلية', description: 'الصور الطولية الكاملة لشرح المنتج' }
];

export function getDefaultPageBandOrder(
  style: LandingPageLayoutStyle
): LandingPageBandKey[] {
  if (style === 'visual_story') {
    return ['hero', 'detailImages', 'reviews', 'order'];
  }
  if (style === 'direct_split') {
    return ['order', 'reviews', 'detailImages'];
  }
  return ['hero', 'reviews', 'order', 'detailImages'];
}

export function resolvePageBandOrder(
  page?: Pick<LandingPage, 'integrations' | 'theme'> | null
): LandingPageBandKey[] {
  const style = resolveLandingLayoutStyle(page);
  const defaults = getDefaultPageBandOrder(style);
  const raw = page?.integrations?.pageSectionOrder;
  if (!Array.isArray(raw) || raw.length === 0) return [...defaults];
  const seen = new Set<LandingPageBandKey>();
  const out: LandingPageBandKey[] = [];
  for (const k of raw) {
    if (defaults.includes(k) && !seen.has(k)) {
      seen.add(k);
      out.push(k);
    }
  }
  for (const k of defaults) {
    if (!seen.has(k)) out.push(k);
  }
  return out;
}

// ── Text Alignment / Placement Registry ─────────────────────────────────────

export interface TextAlignTargetDefinition {
  key: LandingPageTextAlignKey;
  label: string;
  defaultAlign: LandingPageTextAlign;
}

export const TEXT_ALIGNMENT_TARGETS: TextAlignTargetDefinition[] = [
  { key: 'announcement', label: 'الشريط الإعلاني العلوي', defaultAlign: 'center' },
  { key: 'heroMeta', label: 'النجوم وشارة التمييز', defaultAlign: 'right' },
  { key: 'heroTitle', label: 'عنوان المنتج الرئيسي', defaultAlign: 'right' },
  { key: 'heroDescription', label: 'وصف المنتج التعريفي', defaultAlign: 'right' },
  { key: 'orderFormHeader', label: 'عنوان ووصف استمارة الطلب', defaultAlign: 'center' },
  { key: 'reviewsHeader', label: 'عنوان قسم التقييمات', defaultAlign: 'center' },
  { key: 'faqHeader', label: 'عنوان الأسئلة الشائعة', defaultAlign: 'center' },
  { key: 'footer', label: 'كتابة التذييل أسفل الصفحة', defaultAlign: 'center' }
];

export function resolveTextAlign(
  alignments: LandingPageTextAlignments | undefined,
  key: LandingPageTextAlignKey,
  fallback: LandingPageTextAlign
): LandingPageTextAlign {
  const val = alignments?.[key];
  if (val === 'right' || val === 'center' || val === 'left') return val;
  return fallback;
}

export function textAlignClass(align: LandingPageTextAlign): string {
  if (align === 'center') return 'text-center';
  if (align === 'left') return 'text-left';
  return 'text-right';
}

// Note: Inside dir="rtl", justify-start aligns items to the RIGHT, justify-end aligns to the LEFT.
export function rtlFlexJustifyClass(align: LandingPageTextAlign): string {
  if (align === 'center') return 'justify-center';
  if (align === 'left') return 'justify-end';
  return 'justify-start';
}

