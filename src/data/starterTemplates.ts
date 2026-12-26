import { LandingPage } from '../types';
import { LANDING_THEME_PRESETS } from './wilayas';
import { DEFAULT_ASSETS } from './defaultAssets';

export const LEVITATING_LAMP_SLUG = 'levitating-lamp';

export function createLevitatingLampLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  return {
    id: options?.id !== undefined ? options.id : 'lp_levitating_lamp',
    storeId,
    slug: options?.slug || LEVITATING_LAMP_SLUG,
    title: 'المصباح المغناطيسي الطائر الفاخر',
    highlightTitle: 'بقاعدة خشب الجوز الطبيعي وإضاءة دافئة',
    description:
      'قطعة ديكور استثنائية تخطف الأنظار في مكتبك أو غرفة معيشتك! مصباح زجاجي يطفو في الهواء ويدور بهدوء 360 درجة بفضل تقنية الرفع المغناطيسي، مع قاعدة من خشب الجوز الطبيعي وزر تشغيل باللمس وإضاءة دافئة موفرة للطاقة.',
    category: 'الإضاءة والديكور الفاخر',
    stock: 25,
    badgeText: 'إصدار فاخر',
    mainImage: DEFAULT_ASSETS.levitatingLampMain,
    galleryImages: [
      DEFAULT_ASSETS.levitatingLampMain,
      DEFAULT_ASSETS.levitatingLampDesk,
      DEFAULT_ASSETS.levitatingLampNight,
      DEFAULT_ASSETS.levitatingLampDetail
    ],
    offers: [
      {
        id: 'lamp1',
        title: 'قطعة واحدة (العرض الأساسي)',
        subtitle: 'مصباح مغناطيسي طائر + قاعدة خشب الجوز + محول الطاقة',
        quantity: 1,
        price: 29000,
        costPrice: 16500,
        isDefault: true
      },
      {
        id: 'lamp2',
        title: 'عرض القطعتين (توفير 4,000 دج)',
        subtitle: 'مناسب لغرفة المعيشة والمكتب أو كهدية فاخرة',
        quantity: 2,
        price: 54000,
        costPrice: 32000,
        comparePrice: 58000,
        badge: 'الأكثر توفيراً',
        isDefault: false
      },
      {
        id: 'lamp3',
        title: 'عرض 3 قطع (باقة الهدايا والمكاتب)',
        subtitle: 'أكبر خصم لتجهيز المكاتب والهدايا المميزة',
        quantity: 3,
        price: 78000,
        costPrice: 47000,
        comparePrice: 87000,
        badge: 'توفير 9,000 دج',
        isDefault: false
      }
    ],
    theme: { ...LANDING_THEME_PRESETS[0] },
    integrations: {
      pixelId: '',
      whatsappNumber: options?.whatsappNumber ?? '',
      googleSheetWebhook: ''
    },
    faqs: [],
    isPublished: true,
    createdAt: now,
    updatedAt: now
  };
}

export const SMART_NECK_MASSAGER_SLUG = 'smart-neck-massager-jt88';

export const SMART_NECK_MASSAGER_VIDEO_URL =
  'https://gv.videocdn.alibaba.com/4f4e1c368ac918af/e8a2bee310f43309/20240504_e84adadee1247f55_460786289742_mp4_264_hd_unlimit_taobao.mp4?bizCode=icbu_vod_video';

export function createSmartNeckMassagerLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.neckMassagerHeads,
    DEFAULT_ASSETS.neckMassagerControls,
    DEFAULT_ASSETS.neckMassagerFit,
    DEFAULT_ASSETS.neckMassagerBox
  ];
  const faqs = [
    {
      id: 'jt88_faq_1',
      question: 'كيف يعمل جهاز تدليك الرقبة الذكي JT-88؟',
      answer:
        'يجمع الجهاز بين 3 تقنيات متكاملة: نبضات EMS الكهربائية عبر 4 أقطاب معدنية عائمة (6 أوضاع و15 مستوى شدة)، و5 رؤوس اهتزاز عالية التردد (4 أوضاع اهتزاز)، بالإضافة إلى كمادة ساخنة بدرجة حرارة ثابتة لتخفيف تشنج الرقبة والكتفين بسرعة.'
    },
    {
      id: 'jt88_faq_2',
      question: 'هل يناسب جميع مقاسات الرقبة؟',
      answer:
        'نعم، يتميز الجهاز بتصميم ذراع مرن على شكل حرف U يتكيف بسلاسة مع مختلف مقاسات الرقبة ويبقى ثابتاً ومريحاً أثناء العمل أو الاسترخاء.'
    },
    {
      id: 'jt88_faq_3',
      question: 'كم مدة شحن البطارية ومدة جلسة التدليك؟',
      answer:
        'يُشحن الجهاز بسهولة عبر كابل USB المرفق (5V/1A) خلال 2 إلى 3 ساعات، ويعمل بجلسات تلقائية آمنة مدتها 15 دقيقة لكل جلسة بقدرة 4W.'
    },
    {
      id: 'jt88_faq_4',
      question: 'ماذا يوجد داخل العلبة؟ وهل الدفع عند الاستلام؟',
      answer:
        'تحتوي العلبة على جهاز تدليك الرقبة JT-88، كابل الشحن USB، وكتيب التعليمات. التوصيل متوفر إلى 58 ولاية والدفع نقداً عند الاستلام بعد المعاينة.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_smart_neck_massager',
    storeId,
    slug: options?.slug || SMART_NECK_MASSAGER_SLUG,
    title: 'جهاز تدليك الرقبة الذكي JT-88',
    highlightTitle: 'نبضات EMS + 5 رؤوس اهتزاز + كمادة ساخنة لراحة فورية',
    description:
      'تخلّص من آلام وتشنج الرقبة بعد ساعات العمل أو القيادة في 15 دقيقة يومياً! يجمع جهاز JT-88 بين 4 أقطاب تدليك بالنبضات الكهربائية EMS (6 أوضاع و15 مستوى شدة)، و5 رؤوس اهتزاز عالية التردد (4 أوضاع)، وكمادة ساخنة مريحة بدرجة حرارة ثابتة، مع ذراع مرن يناسب الجميع ومؤشر إضاءة LED ملون وشحن USB عملي.',
    category: 'الصحة والعناية الشخصية',
    stock: 34,
    badgeText: 'الأكثر مبيعاً',
    mainImage: DEFAULT_ASSETS.neckMassagerMain,
    galleryImages: [
      DEFAULT_ASSETS.neckMassagerMain,
      DEFAULT_ASSETS.neckMassagerHeads,
      DEFAULT_ASSETS.neckMassagerControls,
      DEFAULT_ASSETS.neckMassagerWearing,
      DEFAULT_ASSETS.neckMassagerFit,
      DEFAULT_ASSETS.neckMassagerBox
    ],
    detailImages,
    offers: [
      {
        id: 'jt88_pack1',
        title: 'قطعة واحدة (جهاز JT-88 الكامل)',
        subtitle: 'الجهاز + كابل شحن USB + كتيب الاستخدام في العلبة الأصلية',
        quantity: 1,
        price: 4900,
        costPrice: 2400,
        comparePrice: 6500,
        isDefault: true
      },
      {
        id: 'jt88_pack2',
        title: 'عرض القطعتين (توفير 1,300 دج)',
        subtitle: 'جهازان — مثالي لك ولأحد أفراد العائلة أو كهدية عملية',
        quantity: 2,
        price: 8500,
        costPrice: 4600,
        comparePrice: 9800,
        badge: 'الأكثر توفيراً',
        isDefault: false
      },
      {
        id: 'jt88_pack3',
        title: 'العرض العائلي (3 قطع — توفير 2,700 دج)',
        subtitle: 'أفضل سعر للعائلة والمكتب مع أولوية التجهيز والشحن',
        quantity: 3,
        price: 12000,
        costPrice: 6800,
        comparePrice: 14700,
        badge: 'أكبر خصم',
        isDefault: false
      }
    ],
    theme: { ...(LANDING_THEME_PRESETS[2] || LANDING_THEME_PRESETS[0]) },
    integrations: {
      pixelId: '',
      whatsappNumber: options?.whatsappNumber ?? '',
      googleSheetWebhook: '',
      productVideoUrl: SMART_NECK_MASSAGER_VIDEO_URL,
      detailImages,
      faqs
    },
    faqs,
    isPublished: true,
    createdAt: now,
    updatedAt: now
  };
}

export const BINFEN_WALLET_SLUG = 'binfen-magsafe-wallet';

export function createBinfenWalletLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.binfenWalletInfographicAr,
    DEFAULT_ASSETS.binfenWalletLeather
  ];
  const faqs = [
    {
      id: 'binfen_faq_1',
      question: 'هل المغناطيس قوي فعلاً ولا تسقط المحفظة من الهاتف؟',
      answer:
        'نعم، تعتمد المحفظة على مغناطيس MagSafe قوي وتلقائي المحاذاة يلتصق بإحكام بظهر الهاتف أثناء الاستخدام اليومي ووضعها وإخراجها من الجيب، مع ثبات عالٍ أيضاً عند استخدامها كحامل أفقي.'
    },
    {
      id: 'binfen_faq_2',
      question: 'هل المحفظة متوافقة مع هاتفي؟ (مهم قبل الطلب)',
      answer:
        'تعمل المحفظة مباشرةً على جميع أجهزة iPhone 12 فما فوق (12 / 13 / 14 / 15 / 16 / 17) بفضل تقنية MagSafe المدمجة. كما تعمل على أي هاتف آخر (آيفون قديم أو أندرويد) بشرط استخدام غلاف MagSafe — ملاحظة: المحفظة لا تأتي مع حلقة مغناطيسية خارجية.'
    },
    {
      id: 'binfen_faq_3',
      question: 'كم بطاقة ونقود تستوعب وهل تصبح سميكة؟',
      answer:
        'بفضل التصميم الذكي ثلاثي الطي (Trifold)، تتسع المحفظة لغاية 6 بطاقات + جيب خارجي للوصول السريع + نافذة شفافة لبطاقة التعريف أو رخصة السياقة + مكان للأوراق النقدية المطوية، مع الحفاظ على سماكة نحيفة وأنيقة في الجيب.'
    },
    {
      id: 'binfen_faq_4',
      question: 'هل تحمي بطاقاتي البنكية (الذهبية / CIB) من المغناطيس أو المسح غير المصرح به؟',
      answer:
        'نعم، المحفظة مزوّدة بطبقة حماية RFID مدمجة لحماية بطاقاتك البنكية وبطاقات الدخول من القراءة غير المصرح بها ومن تأثير المغناطيس.'
    },
    {
      id: 'binfen_faq_5',
      question: 'ما هو اللون المتوفر وكيف يتم الدفع والتوصيل؟',
      answer:
        'اللون المتوفر حالياً هو الأسود الفحمي المطفي مع البيج الكاكي (المطابق للصور تماماً). التوصيل سريع لكافة الـ 58 ولاية (للمنزل أو لمكتب الشحن Stop Desk)، والدفع نقداً عند الاستلام بعد المعاينة.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_binfen_magsafe_wallet',
    storeId,
    slug: options?.slug || BINFEN_WALLET_SLUG,
    title: 'محفظة مغناطيسية + حامل هاتف 2 في 1 — BINFEN COLOR',
    highlightTitle: 'بطاقاتك، نقودك، وحامل هاتفك في قطعة رجالية فاخرة (MagSafe)',
    description:
      'استغنِ عن المحفظة الضخمة واجعل كل ما تحتاجه ملتصقاً بهاتفك بأناقة وثبات! اللون المتوفر: أسود فحمي مطفي × بيج كاكي (مطابق للصور تماماً).\n\n' +
      '🧲 تثبيت مغناطيسي قوي وتلقائي المحاذاة (MagSafe): ثبات فوري ومُحكم على ظهر الهاتف.\n' +
      '📱 حامل هاتف أفقي ثابت (Kickstand): لمشاهدة الفيديوهات والمكالمات بكل راحة.\n' +
      '💳 سعة ذكية ثلاثية الطي (Trifold): تتسع حتى 6 بطاقات + جيب وصول سريع + نافذة شفافة للهوية/رخصة السياقة + مكان للأوراق النقدية.\n' +
      '🛡️ جلد فاخر وحماية RFID: خامة محبّبة، خياطة متقنة، تصميم رجالي نحيف وطبقة حماية للبطاقات.\n\n' +
      '⚠️ التوافق المهم قبل الطلب: تعمل مباشرةً مع أجهزة iPhone 12 فما فوق (MagSafe)، أو مع أي هاتف آخر عبر غلاف MagSafe (لا تأتي مع حلقة مغناطيسية منفصلة).',
    category: 'إكسسوارات الهواتف الفاخرة',
    stock: 40,
    badgeText: 'تخفيض 1,000 دج',
    mainImage: DEFAULT_ASSETS.binfenWalletHero,
    galleryImages: [
      DEFAULT_ASSETS.binfenWalletHero,
      DEFAULT_ASSETS.binfenWalletMagnetic,
      DEFAULT_ASSETS.binfenWalletStand,
      DEFAULT_ASSETS.binfenWalletInterior,
      DEFAULT_ASSETS.binfenWalletLeather,
      DEFAULT_ASSETS.binfenWalletGrid
    ],
    detailImages,
    offers: [
      {
        id: 'binfen_pack1',
        title: 'قطعة واحدة — محفظة BINFEN COLOR 2 في 1',
        subtitle: 'أسود فحمي × بيج كاكي • معاينة قبل الدفع • توصيل 58 ولاية',
        quantity: 1,
        price: 2900,
        costPrice: 1200,
        comparePrice: 3900,
        isDefault: true
      },
      {
        id: 'binfen_pack2',
        title: 'عرض القطعتين — وفّر 600 دج إضافية',
        subtitle: 'قطعتان بسعر مخفّض — مثالية لك وكهدية رجالية فاخرة',
        quantity: 2,
        price: 5200,
        costPrice: 2300,
        comparePrice: 5800,
        badge: 'الأكثر طلباً',
        isDefault: false
      }
    ],
    theme: {
      ...LANDING_THEME_PRESETS[0],
      primaryColor: '#c8a15b',
      primaryHoverColor: '#b08a46',
      bgColor: '#0d0f0e',
      surfaceColor: '#151917',
      softTintColor: '#1b201d',
      borderColor: '#2a2f2b',
      textColor: '#ffffff',
      accentColor: '#c8a15b',
      isDark: true
    },
    integrations: {
      pixelId: '',
      whatsappNumber: options?.whatsappNumber ?? '',
      googleSheetWebhook: '',
      detailImages,
      faqs,
      enableFrenchSwitch: false,
      pageSectionOrder: ['hero', 'detailImages', 'order', 'reviews'],
      urgency: {
        showStock: true,
        stockThreshold: 12
      }
    },
    faqs,
    isPublished: true,
    createdAt: now,
    updatedAt: now
  };
}

