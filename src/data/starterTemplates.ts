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

export const WORD_CHALLENGE_SLUG = 'word-challenge-board';

export function createWordChallengeBoardLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.wordChallengeInfographicAr,
    DEFAULT_ASSETS.wordChallengeBenefitsAr
  ];
  const faqs = [
    {
      id: 'word_faq_1',
      question: 'ما هو العمر والطور الدراسي المناسب للوحة تحدّي الكلمات؟',
      answer:
        'اللعبة مصمّمة وفق المنهج الابتدائي الجزائري وتناسب الأطفال من 5 إلى 9 سنوات (القسم التحضيري، السنة الأولى، السنة الثانية، والسنة الثالثة ابتدائي)، سواء لتعلّم القراءة من البداية أو لتقوية الإملاء والتركيز.'
    },
    {
      id: 'word_faq_2',
      question: 'ماذا تحتوي العلبة الكاملة عند الاستلام؟',
      answer:
        'تحتوي على: لوح تفاعلي متين ومقاوم للماء، مجموعة كاملة من الحروف العربية الملوّنة بجميع أشكالها (أول، وسط، وآخر الكلمة)، قطع الحركات والتشكيل والمدود والشدّة، بطاقات تعليمية مصوّرة، كتيّب 100 تحدٍّ بـ 5 مستويات متدرّجة، ودليل اللعب والمتابعة للأولياء.'
    },
    {
      id: 'word_faq_3',
      question: 'طفلي حافظ الحروف لكنه يجد صعوبة في ربطها وقراءة الكلمات، هل تساعده؟',
      answer:
        'نعم، هذا هو الهدف الأساسي من اللوحة! عندما يمسك الطفل الحروف بيده ويركّب الكلمة ويضع الحركات فوقها ويقارنها بالبطاقة، يفهم آلية دمج الحروف وتشكيل الكلمات بسرعة وبطريقة ممتعة بدون ضغط أو ملل.'
    },
    {
      id: 'word_faq_4',
      question: 'هل اللوح والقطع متينة وتتحمّل استخدام الأطفال اليومي؟',
      answer:
        'نعم بالتأكيد، اللوح والقطع مصنوعة من خامة سميكة متينة ومقاومة للماء وسهلة التنظيف، ما يجعلها مناسبة للاستعمال اليومي في البيت أو حتى في أقسام التعليم الابتدائي والتحضيري.'
    },
    {
      id: 'word_faq_5',
      question: 'كيف يتم التوصيل والدفع؟ وهل يمكنني المعاينة قبل الدفع؟',
      answer:
        'التوصيل سريع ومتوفر إلى جميع الولايات الـ 58 (للمنزل أو لمكتب الشحن Stop Desk)، والدفع يكون نقداً عند الاستلام بعد فتح الطرد ومعاينة المنتج والتأكد من جميع قطعه.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_word_challenge_board',
    storeId,
    slug: options?.slug || WORD_CHALLENGE_SLUG,
    title: 'لوحة تحدّي الكلمات للغة العربية — وفق المنهج الابتدائي الجزائري',
    highlightTitle: 'يتعلّم طفلك القراءة والإملاء والتشكيل باللعب... بعيداً عن الهاتف!',
    description:
      'طفلك حافظ الحروف ومازال يجد صعوبة في قراءة الكلمات أو الإملاء؟ «لوحة تحدّي الكلمات» تحوّل تعلّم اللغة العربية إلى لعبة ممتعة وتفاعلية يشارك فيها بيده وعقله بعيداً عن شاشة الهاتف!\n\n' +
      '🧩 لوح تعليمي متين ومقاوم للماء: مزوّد بخانات دقيقة لتركيب الحروف ووضع التشكيل فوقها بسهولة.\n' +
      '🎨 حروف وحركات ملوّنة شاملة: تشمل أشكال الحرف (بداية، وسط، ونهاية الكلمة) مع الفتحة والضمة والكسرة والمدود والشدّة والتنوين.\n' +
      '🃏 بطاقات تعليمية مصوّرة: تساعد الطفل على ربط الصورة بالكلمة ونطقها وتشكيلها بشكل صحيح.\n' +
      '📘 كتيّب 100 تحدٍّ بـ 5 مستويات + دليل المتابعة: يتدرّج مع طفلك من التحضيري حتى السنة الثالثة ابتدائي ويسمح لك بمراقبة تطوّره يومياً.\n' +
      '📱 هدية إضافية: أكثر من 100 تحدٍّ إلكتروني متجدّد طوال السنة.\n\n' +
      '🎁 عرض العائلة المميّز: قطعة واحدة بـ 3,500 دج فقط — أو قطعتان بـ 6,400 دج (وفّر 600 دج)!',
    category: 'الألعاب التعليمية للأطفال',
    stock: 45,
    badgeText: 'تخفيض 1,000 دج',
    mainImage: DEFAULT_ASSETS.wordChallengeBoard,
    galleryImages: [
      DEFAULT_ASSETS.wordChallengeBoard,
      DEFAULT_ASSETS.wordChallengeTiles,
      DEFAULT_ASSETS.wordChallengeCards,
      DEFAULT_ASSETS.wordChallengeWorkbook,
      DEFAULT_ASSETS.wordChallengePlay
    ],
    detailImages,
    offers: [
      {
        id: 'word_pack1',
        title: 'قطعة واحدة — لوحة تحدّي الكلمات الكاملة',
        subtitle: 'اللوح المقاوم للماء + الحروف والتشكيل + البطاقات + كتيّب 100 تحدٍّ + دليل المتابعة',
        quantity: 1,
        price: 3500,
        costPrice: 2800,
        comparePrice: 4500,
        isDefault: true
      },
      {
        id: 'word_pack2',
        title: 'عرض القطعتين (للإخوة أو كهدية) — وفّر 600 دج',
        subtitle: 'لوحتان كاملتان بسعر مخفّض — مثالية لإخوة أو للمشاركة مع العائلة',
        quantity: 2,
        price: 6400,
        costPrice: 5600,
        comparePrice: 7000,
        badge: 'الأكثر طلباً • وفّر 600 دج',
        isDefault: false
      }
    ],
    theme: {
      ...(LANDING_THEME_PRESETS[1] || LANDING_THEME_PRESETS[0]),
      presetId: 'edu-bright-trust',
      name: 'تعليمي مشرق (Bright DZ)',
      primaryColor: '#059669',
      primaryHoverColor: '#047857',
      bgColor: '#f8fafc',
      surfaceColor: '#ffffff',
      softTintColor: '#ecfdf5',
      borderColor: '#cbd5e1',
      textColor: '#0f172a',
      accentColor: '#d97706',
      isDark: false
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
        stockThreshold: 15
      }
    },
    faqs,
    isPublished: true,
    createdAt: now,
    updatedAt: now
  };
}

export const STUDIO_RGB_LIGHT_SLUG = 'studio-rgb-light-pro';
export const STUDIO_RGB_LIGHT_VIDEO_URL = '/assets/videos/studio-rgb-light-ad.mp4';

export function createStudioRgbLightLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.studioRgbInfographicAr,
    DEFAULT_ASSETS.studioRgbUsesAr
  ];
  const faqs = [
    {
      id: 'rgb_faq_1',
      question: 'هل يركب المصباح على جميع الهواتف والحوامل الثلاثية (Tripod)؟',
      answer:
        'نعم، يأتي بفتحة تثبيت قياسية 1/4 بوصة للتركيب المباشر على أي تريبو (Tripod) أو كاميرا احترافية، كما يركب بسهولة على جميع هواتف iPhone وAndroid عبر مشبك التثبيت المخصص وبوزن فائق الخفة لا يتجاوز 170 غراماً.'
    },
    {
      id: 'rgb_faq_2',
      question: 'ما هي قوة الإضاءة والألوان المتوفرة في موديل LED 300 RGB؟',
      answer:
        'يحتوي على 112 لمبة LED عالية الكثافة بقدرة 5W مع تحكم كامل في درجة حرارة اللون من 3000K (أصفر دافئ للجو السينمائي والمكياج) حتى 6500K (أبيض نهاري صافٍ للتصوير الاحترافي)، بالإضافة إلى ألوان RGB كاملة وتأثيرات حركية سينمائية مدمجة.'
    },
    {
      id: 'rgb_faq_3',
      question: 'كم تدوم البطارية عند الاستخدام المتواصل؟',
      answer:
        'تعمل البطارية المدمجة القوية حتى 3 ساعات متواصلة على أقصى سطوع (وتدوم أطول على السطوع المتوسط)، وتُشحن بسهولة عبر منفذ USB Type-C مع مؤشر LED ضوئي خلفي لمتابعة مستوى الشحن.'
    },
    {
      id: 'rgb_faq_4',
      question: 'ما فائدة الأبواب الأربعة القابلة للطي (4-Leaf Barn Doors)؟',
      answer:
        'الأبواب الأربعة تمنحك تحكماً احترافياً في زاوية انتشار الضوء وتمنع تشتّته مثل مصابيح استوديوهات السينما، وعند الانتهاء تُطوى بالكامل لحماية لوح الـ LED داخل حجم مدمج (170×91×50 مم) يسهل حمله في الحقيبة.'
    },
    {
      id: 'rgb_faq_5',
      question: 'كيف يتم التوصيل والدفع؟ وهل يمكنني معاينة الإضاءة قبل الدفع؟',
      answer:
        'التوصيل سريع ومتوفر إلى جميع الولايات الـ 58 (للمنزل أو لمكتب الشحن Stop Desk)، والدفع نقداً عند الاستلام بعد فتح الطرد ومعاينة المصباح وتجربة إضاءته بنفسك.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_studio_rgb_light_pro',
    storeId,
    slug: options?.slug || STUDIO_RGB_LIGHT_SLUG,
    title: 'مصباح إضاءة استوديو احترافي LED 300 RGB — بـ 4 أبواب توجيه الضوء',
    highlightTitle: '112 لمبة LED • بطارية حتى 3 ساعات • حوّل أي غرفة مظلمة إلى ستوديو بضغطة زر!',
    description:
      'تريد فيديوهاتك على تيك توك وريلز أو صور منتجاتك أن تبدو احترافية كالاستوديو بدون معدات ضخمة؟ مصباح الإضاءة المحمول LED 300 RGB يمنحك قوة 112 لمبة LED عالية السطوع مع 4 أبواب توجيه ضوء سينمائية في تصميم خفيف بوزن 170 غراماً فقط!\n\n' +
      '💡 112 لمبة LED عالية الكثافة (3000K – 6500K): تحكّم كامل بين الأبيض البارد الصافي، الدافئ للمكياج، والنهاري المتوازن.\n' +
      '🌈 ألوان RGB وتأثيرات سينمائية مدمجة: خلفيات وتأثيرات احترافية لصنّاع المحتوى، تيك توك، الغيمينغ، وتصوير المنتجات.\n' +
      '🎬 4 أبواب قابلة للطي (Barn Doors): توجيه دقيق للضوء وحماية كاملة للوح في حجم مدمج (170×91×50 مم).\n' +
      '🔋 بطارية مدمجة تدوم حتى 3 ساعات بأقصى سطوع: شحن سريع عبر USB-C مع مؤشر LED ضوئي لمتابعة مستوى البطارية.\n' +
      '📱 خفيف الوزن (170غ فقط) + فتحة تريبو 1/4 بوصة: يركب بسهولة على الهاتف، الحامل الثلاثي، أو الكاميرا.\n\n' +
      '🎁 عرض الإطلاق الحصري: قطعة واحدة بـ 2,990 دج فقط — أو عرض القطعتين (إضاءة رئيسية + إضاءة خلفية RGB) بـ 5,200 دج (وفّر 780 دج)!',
    category: 'معدات التصوير وصناعة المحتوى',
    stock: 40,
    badgeText: 'تخفيض 1,000 دج',
    mainImage: DEFAULT_ASSETS.studioRgbHero,
    galleryImages: [
      DEFAULT_ASSETS.studioRgbHero,
      DEFAULT_ASSETS.studioRgbFx,
      DEFAULT_ASSETS.studioRgbCreator,
      DEFAULT_ASSETS.studioRgbMounting
    ],
    detailImages,
    offers: [
      {
        id: 'rgb_pack1',
        title: 'قطعة واحدة — مصباح الاستوديو LED 300 RGB الكامل',
        subtitle: '112 لمبة LED + 4 أبواب توجيه + بطارية 3 ساعات • معاينة قبل الدفع',
        quantity: 1,
        price: 2990,
        costPrice: 1850,
        comparePrice: 3990,
        isDefault: true
      },
      {
        id: 'rgb_pack2',
        title: 'عرض القطعتين (إضاءة مزدوجة احترافية) — وفّر 780 دج',
        subtitle: 'مصباحان LED 300 RGB: واحد للوجه/المنتج + الثاني لخلفية RGB سينمائية!',
        quantity: 2,
        price: 5200,
        costPrice: 3700,
        comparePrice: 5980,
        badge: 'الأكثر طلباً • وفّر 780 دج',
        isDefault: false
      }
    ],
    theme: {
      ...LANDING_THEME_PRESETS[0],
      presetId: 'studio-obsidian-gold',
      name: 'ستوديو سينمائي داكن (Bright DZ)',
      primaryColor: '#d97706',
      primaryHoverColor: '#b45309',
      bgColor: '#0b0e14',
      surfaceColor: '#131822',
      softTintColor: '#1b2230',
      borderColor: '#273142',
      textColor: '#ffffff',
      accentColor: '#10b981',
      isDark: true
    },
    integrations: {
      pixelId: '',
      whatsappNumber: options?.whatsappNumber ?? '',
      googleSheetWebhook: '',
      productVideoUrl: STUDIO_RGB_LIGHT_VIDEO_URL,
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

export const S21_FLASHLIGHT_SLUG = 's21-tactical-flashlight';

export function createS21FlashlightLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.s21FlashlightInfographicAr,
    DEFAULT_ASSETS.s21FlashlightBody
  ];
  const faqs = [
    {
      id: 's21_faq_1',
      question: 'هل يعمل الكشاف ببطاريات عادية أم يُشحن بالكهرباء؟',
      answer:
        'يأتي الكشاف ببطارية مدمجة قابلة لإعادة الشحن عبر منفذ USB Type-C السريع (نفس شاحن الهاتف)، مع مؤشر إضاءة للشحن — لا حاجة لشراء بطاريات كل مرة.'
    },
    {
      id: 's21_faq_2',
      question: 'ما هو حجم الكشاف الحقيقي وما مدى قوة إضاءته؟',
      answer:
        'الكشاف مصمّم بحجم جيب مدمج وعملي يسهل حمله في الجيب أو السيارة مع مشبك معدني، ويقدّم إضاءة LED قوية قابلة للتكبير والتصغير (Zoom) بمدى يصل حتى 100–200 متر في الظلام.'
    },
    {
      id: 's21_faq_3',
      question: 'ما فائدة الجسم الفسفوري والضوء الجانبي الأحمر والأزرق؟',
      answer:
        'الجسم الفسفوري يتوهج تلقائياً في الظلام لتعثر على الكشاف فوراً عند انقطاع الكهرباء أو داخل السيارة. كما يضم إضاءة جانبية متعددة الأوضاع: ضوء عمل أبيض قوي، ووميض طوارئ أحمر وأزرق لتنبيه السيارات ليلاً عند أي عطل على الطريق.'
    },
    {
      id: 's21_faq_4',
      question: 'هل الكشاف مقاوم للماء والصدمات؟',
      answer:
        'نعم، رأس الكشاف مصنوع من سبائك الألومنيوم المتينة المقاومة للصدمات مع تصميم مقاوم لرذاذ الماء والمطر، ما يجعله ممتازاً للسيارة، التخييم، الصيد، والحراسة الليلية.'
    },
    {
      id: 's21_faq_5',
      question: 'كيف يتم التوصيل والدفع؟ وهل يمكنني تجريبه قبل الدفع؟',
      answer:
        'التوصيل سريع لكل الـ 58 ولاية (للمنزل أو مكتب Stop Desk)، والدفع نقداً عند الاستلام بعد فتح الطرد ومعاينة الكشاف وتجريب إضاءته.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_s21_tactical_flashlight',
    storeId,
    slug: options?.slug || S21_FLASHLIGHT_SLUG,
    title: 'كشاف الجيب التكتيكي الفسفوري S21 — زووم قوي + شحن Type-C',
    highlightTitle: 'صغير في جيبك... لكنه يضيء الظلام الدامس بقوة مذهلة (بـ 100 ألف فقط!)',
    description:
      'الكشاف العملي الذي يجب أن يكون في كل سيارة وكل بيت في الجزائر! يجمع كشاف S21 بين الحجم المدمج للجيب وقوة الإضاءة التكتيكية مع جسم فسفوري يضيء وحده في الظلام.\n\n' +
      '🔦 زووم تلسكوبي بعيد المدى: تحكّم كامل بين الإضاءة الواسعة والإضاءة المركّزة حتى 200 متر.\n' +
      '🟢 جسم فسفوري مضيء في الظلام: تجده فوراً عند انقطاع الكهرباء أو داخل السيارة ليلاً.\n' +
      '🚨 إضاءة جانبية متعددة الأوضاع: ضوء عمل أبيض قوي + وميض طوارئ أحمر وأزرق لتنبيه السيارات عند أعطال الطريق ليلاً.\n' +
      '⚡ شحن سريع USB Type-C: بطارية ليثيوم مدمجة قابلة لإعادة الشحن (دون الحاجة لشراء بطاريات كل مرة) + هيكل ألومنيوم مقاوم للماء ومشبك جيب معدني.\n\n' +
      '🔥 عرض استثنائي لفترة محدودة: قطعة واحدة بـ 100 ألف فقط (1,000 دج) — أو قطعتان (واحدة للسيارة وواحدة للبيت) بـ 190 ألف (1,900 دج) بتوصيل واحد!',
    category: 'الإضاءة وأدوات السيارات والرحلات',
    stock: 80,
    badgeText: '100 ألف فقط!',
    mainImage: DEFAULT_ASSETS.s21FlashlightHero,
    galleryImages: [
      DEFAULT_ASSETS.s21FlashlightHero,
      DEFAULT_ASSETS.s21FlashlightBeam,
      DEFAULT_ASSETS.s21FlashlightModes,
      DEFAULT_ASSETS.s21FlashlightTypec,
      DEFAULT_ASSETS.s21FlashlightBody
    ],
    detailImages,
    offers: [
      {
        id: 's21_pack1',
        title: 'قطعة واحدة — كشاف S21 الفسفوري (100 ألف فقط)',
        subtitle: 'الكشاف + بطارية ليثيوم مدمجة + كابل Type-C + مشبك جيب • معاينة قبل الدفع',
        quantity: 1,
        price: 1000,
        costPrice: 500,
        comparePrice: 1600,
        isDefault: true
      },
      {
        id: 's21_pack2',
        title: 'عرض القطعتين (للسيارة والبيت) — 190 ألف فقط',
        subtitle: 'قطعتان بتوصيل واحد — وفّر 10 آلاف + مصاريف توصيل القطعة الثانية',
        quantity: 2,
        price: 1900,
        costPrice: 1000,
        comparePrice: 2000,
        badge: 'الأكثر طلباً • للسيارة والبيت',
        isDefault: false
      }
    ],
    theme: {
      ...LANDING_THEME_PRESETS[0],
      presetId: 'tactical-glow-dark',
      name: 'تكتيكي فسفوري (S21)',
      primaryColor: '#f59e0b',
      primaryHoverColor: '#d97706',
      bgColor: '#0b1222',
      surfaceColor: '#131d33',
      softTintColor: '#1a2744',
      borderColor: '#283655',
      textColor: '#ffffff',
      accentColor: '#22c55e',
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
        stockThreshold: 18
      }
    },
    faqs,
    isPublished: true,
    createdAt: now,
    updatedAt: now
  };
}

export const FLOATING_TEAPOT_SLUG = 'floating-teapot-fountain';
export const FLOATING_TEAPOT_VIDEO_URL = '/assets/videos/floating-teapot-ad-2-fusha-luxury.mp4';

export function createFloatingTeapotLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.floatingTeapotInfographicAr,
    DEFAULT_ASSETS.floatingTeapotUsesAr
  ];
  const faqs = [
    {
      id: 'teapot_faq_1',
      question: 'كيف تعمل النافورة؟ وهل البطاريات مرفقة في العلبة؟',
      answer:
        'تعمل النافورة بطريقتين عمليتين: إما عبر كابل USB (يمكن وصله بشاحن الهاتف، الكمبيوتر، أو الباور بانك)، أو بتركيب بطاريتين عاديتين من نوع AA (1.5V) في أسفل القاعدة لوضعها في أي مكان دون الحاجة لقابس كهربائي. ملاحظة بكل شفافية: بطاريتا AA غير مرفقتين داخل العلبة.'
    },
    {
      id: 'teapot_faq_2',
      question: 'كيف يبقى الإبريق معلّقاً في الهواء دون أن يسقط؟',
      answer:
        'يعتمد التصميم المبتكر على أنبوب شفاف متين مخفي داخل عمود الماء المتدفق، حيث يضخ الماء من القاعدة إلى داخل الإبريق ثم ينساب حول الأنبوب ليعطي خدعة بصرية ساحرة كأن الإبريق يطفو في الهواء.'
    },
    {
      id: 'teapot_faq_3',
      question: 'ما هي الخامة والأبعاد الحقيقية للنافورة؟',
      answer:
        'مصنوعة من بلاستيك ABS متين ومقاوم للماء بلمسة سوداء مطفية أنيقة لا تتشوه بسهولة. أبعاد القاعدة المدمجة حوالي 11×9×17 سم (والارتفاع الكلي مع الإبريق الطائر نحو 27 سم) بوزن خفيف ~0.5 كغ، وتأتي مع أحجار نهرية طبيعية وإضاءة LED دافئة مدمجة.'
    },
    {
      id: 'teapot_faq_4',
      question: 'هل التركيب صعب وهل صوت المضخة مزعج؟',
      answer:
        'التركيب سهل للغاية ويستغرق ثوانٍ فقط دون أي أدوات: تثبّت الأنبوب والإبريق، ترتّب الأحجار الطبيعية، تملأ القاعدة بالماء وتُشغّلها. كما أن المضخة المدمجة هادئة جداً ولا تسمع إلا صوت خرير الماء المريح لتخفيف التوتر.'
    },
    {
      id: 'teapot_faq_5',
      question: 'كيف يتم التوصيل والدفع؟ وهل يمكنني معاينة المنتج قبل الدفع؟',
      answer:
        'التوصيل سريع ومتوفر إلى جميع الولايات الـ 58 (للمنزل أو لمكتب الشحن Stop Desk)، والدفع نقداً عند الاستلام بعد فتح الطرد ومعاينة النافورة والتأكد منها بنفسك.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_floating_teapot_fountain',
    storeId,
    slug: options?.slug || FLOATING_TEAPOT_SLUG,
    title: 'نافورة الإبريق الطائر الديكورية — إضاءة LED دافئة وأحجار طبيعية',
    highlightTitle: 'حوّل أي ركن في منزلك أو مكتبك إلى واحة من الهدوء والأناقة بلمسة واحدة!',
    description:
      'هل تبحث عن قطعة ديكور فاخرة ومبتكرة تخطف الأنظار وتمنحك هدوءاً فورياً بعد يوم طويل؟ نافورة الإبريق الطائر العصرية (موديل ASYY-003) تجمع بين الخدعة البصرية المدهشة وصوت تدفق الماء الطبيعي الهادئ!\n\n' +
      '✨ تصميم الإبريق الطائر المبتكر: إبريق أسود مطفي يبدو معلّقاً في الهواء بينما يتدفق منه الماء بسلاسة متواصلة.\n' +
      '💡 إضاءة LED دافئة + أحجار نهرية طبيعية: توهّج ذهبي ناعم ينعكس عبر الماء المتدفق ليصنع أجواء استرخاء فاخرة وتخفيفاً للتوتر.\n' +
      '🔌 تشغيل مزدوج مرن: تعمل عبر كابل USB أو ببطاريتين من نوع AA (غير مرفقتين في العلبة) لتضعها في أي مكان تشاء حتى دون كهرباء.\n' +
      '🛡️ خامة ABS متينة ومقاومة للماء: سهلة التركيب في ثوانٍ وبحجم مدمج مثالي لطاولة الصالون، المكتب، غرفة النوم، أو كهدية راقية.\n\n' +
      '🎁 عرض الإطلاق الحصري: قطعة واحدة بـ 3,300 دج فقط (بدل 4,200 دج) — أو عرض القطعتين (للمنزل + المكتب أو كهدية) بـ 6,200 دج فقط بتوصيل واحد!',
    category: 'الديكور المنزلي والهدايا',
    stock: 45,
    badgeText: 'تخفيض 900 دج',
    mainImage: DEFAULT_ASSETS.floatingTeapotHero,
    galleryImages: [
      DEFAULT_ASSETS.floatingTeapotHero,
      DEFAULT_ASSETS.floatingTeapotZen,
      DEFAULT_ASSETS.floatingTeapotLed,
      DEFAULT_ASSETS.floatingTeapotStudio,
      DEFAULT_ASSETS.floatingTeapotGarden
    ],
    detailImages,
    offers: [
      {
        id: 'teapot_pack1',
        title: 'قطعة واحدة — نافورة الإبريق الطائر الكاملة',
        subtitle: 'النافورة + أحجار طبيعية + إضاءة LED مدمجة (تعمل بـ USB أو بطاريتين AA غير مرفقتين)',
        quantity: 1,
        price: 3300,
        costPrice: 1900,
        comparePrice: 4200,
        isDefault: true
      },
      {
        id: 'teapot_pack2',
        title: 'عرض القطعتين (للمنزل والمكتب أو هدية) — وفّر 400 دج',
        subtitle: 'قطعتان بتوصيل واحد فقط — وفّر 400 دج + مصاريف توصيل القطعة الثانية!',
        quantity: 2,
        price: 6200,
        costPrice: 3800,
        comparePrice: 6600,
        badge: 'الأكثر طلباً • وفّر 400 دج',
        isDefault: false
      }
    ],
    theme: {
      ...LANDING_THEME_PRESETS[0],
      presetId: 'zen-obsidian-gold',
      name: 'فخامة الهدوء الداكن والذهبي',
      primaryColor: '#d97706',
      primaryHoverColor: '#b45309',
      bgColor: '#0b0e14',
      surfaceColor: '#131822',
      softTintColor: '#1b2230',
      borderColor: '#273142',
      textColor: '#ffffff',
      accentColor: '#10b981',
      isDark: true
    },
    integrations: {
      pixelId: '',
      whatsappNumber: options?.whatsappNumber ?? '',
      googleSheetWebhook: '',
      productVideoUrl: FLOATING_TEAPOT_VIDEO_URL,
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

export const CAMPING_STRING_LIGHT_SLUG = 'camping-string-light-10m';
export const CAMPING_STRING_LIGHT_VIDEO_URL = '/assets/videos/camping-string-light-10m-ad-v3.mp4';

export function createCampingStringLightLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.campingHdInfographicAr,
    DEFAULT_ASSETS.campingHdUsesAr
  ];
  const faqs = [
    {
      id: 'camping_faq_1',
      question: 'كم تدوم البطارية؟ وكيف يتم شحن اللمبة؟',
      answer:
        'تحتوي على بطارية ليثيوم بوليمر مدمجة بسعة 1800mAh تدوم بين 5 إلى 10 ساعات متواصلة حسب وضع الإضاءة المختار. تُشحن بسهولة عبر منفذ USB Type-C (5V/1A) خلال 4 إلى 5 ساعات تقريباً، مع 4 مؤشرات LED توضّح نسبة الشحن المتبقية.'
    },
    {
      id: 'camping_faq_2',
      question: 'هل يمكن فعلاً شحن الهاتف منها في حالات الطوارئ؟',
      answer:
        'نعم، تضم مخرج USB-A بقدرة 5V/1A يعمل كبنك طاقة (Powerbank) طارئ لشحن هاتفك أو سماعاتك أثناء التخييم أو الرحلات أو انقطاع الكهرباء المفاجئ.'
    },
    {
      id: 'camping_faq_3',
      question: 'هل يتشابك شريط الـ 10 أمتار عند تخزينه؟',
      answer:
        'أبداً! تم تزويدها ببكرة لف يدوية ذكية مضادة للتشابك تعيد لف الشريط الكامل (10 أمتار / 32.8 قدم) بسلاسة داخل القرص المدمج (108×37 مم) في نحو 30 ثانية فقط.'
    },
    {
      id: 'camping_faq_4',
      question: 'هل اللمبة مقاومة للماء وما معنى معيار IP43؟',
      answer:
        'نعم، محمية من الغبار ورذاذ الماء بمعيار IP43؛ أي أنها تتحمّل الاستخدام الخارجي والندى والعشب الرطب ورذاذ المطر الخفيف بكل أمان (مع التنويه أنها غير مخصصة للغمر الكامل تحت الماء).'
    },
    {
      id: 'camping_faq_5',
      question: 'كيف يتم التوصيل والدفع؟ وهل يمكنني المعاينة قبل الدفع؟',
      answer:
        'التوصيل سريع ومتوفر إلى جميع الولايات الـ 58 (للمنزل أو لمكتب الشحن Stop Desk)، والدفع نقداً عند الاستلام بعد فتح الطرد ومعاينة اللمبة وتجربتها بنفسك.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_camping_string_light_10m',
    storeId,
    slug: options?.slug || CAMPING_STRING_LIGHT_SLUG,
    title: 'لمبة التخييم المزدوجة 2 في 1 — شريط إنارة 10 أمتار + فانوس 360° يضيء الخيمة والغرفة',
    highlightTitle: 'إضاءة مخيّم كاملة وبنك طاقة للطوارئ في قرص صغير يوضع في كفّ يدك!',
    description:
      'وداعاً لأسلاك الزينة المتشابكة والمصابيح الضخمة في الرحلات وانقطاع الكهرباء! لمبة التخييم المزدوجة 2 في 1 تجمع بين شريط إنارة مرن بطول 10 أمتار وفانوس تخييم 360° وكشاف ليلي في قرص مدمج وخفيف (108×37 مم) يرافقك أينما ذهبت.\n\n' +
      '✨ إضاءة قوية ومريحة للعين (أقوى بـ 4 مرات من فلاش الهاتف): شريط LED مرن بطول 10 أمتار (32.8 قدم) بأوضاع دافئة وملوّنة RGB وتنفّس، مع فانوس 360° بـ 24 لمبة 2835 LED بقوة 230 لومن يضيء خيمة كاملة أو غرفة كاملة بدون وهج + كشاف مركّز للمسارات الليلية.\n' +
      '🌀 بكرة لف يدوية في 30 ثانية: آلية لف ذكية مانعة للتشابك تجمع الـ 10 أمتار بالكامل داخل القرص في ثوانٍ لتخزين نظيف في الحقيبة أو الجيب.\n' +
      '🧲 تثبيت فوري بدون استخدام اليدين: مزوّدة بمغناطيس قوي مدمج للتثبيت على هيكل السيارة والطاولات المعدنية وأعمدة المظلات، بالإضافة إلى خطاف تعليق قابل للطي للخيام والأشجار والحبال.\n' +
      '🔋 بطارية 1800mAh + بنك طاقة + IP43: تدوم من 5 إلى 10 ساعات، تُشحن عبر USB Type-C (5V/1A خلال 4–5 ساعات)، تضم منفذ USB-A (5V/1A) لشحن الهاتف في الطوارئ، ومقاومة للغبار ورذاذ الماء بمعيار IP43 (مناسبة للندى والعشب الرطب ورذاذ المطر الخفيف).\n\n' +
      '🎁 عرض الإطلاق الحصري: قطعة واحدة بـ 1,900 دج فقط (بدل 2,800 دج) — أو عرض القطعتين (للخيمة والسيارة أو مع صديقك) بـ 3,500 دج فقط بتوصيل واحد!',
    category: 'التخييم والرحلات والإضاءة',
    stock: 50,
    badgeText: 'تخفيض 900 دج',
    mainImage: DEFAULT_ASSETS.campingHdStudioWarm,
    galleryImages: [
      DEFAULT_ASSETS.campingHdStudioWarm,
      DEFAULT_ASSETS.campingHdStudioRgb,
      DEFAULT_ASSETS.campingHdTerraceNight,
      DEFAULT_ASSETS.campingHdTentGlow,
      DEFAULT_ASSETS.campingHdWindingReel,
      DEFAULT_ASSETS.campingHdPowerbank,
      DEFAULT_ASSETS.campingHdHookMagnets,
      DEFAULT_ASSETS.campingHdPortsIp43
    ],
    detailImages,
    offers: [
      {
        id: 'camping_pack1',
        title: 'قطعة واحدة — لمبة التخييم 2 في 1 (شريط 10 أمتار + فانوس 230 لومن)',
        subtitle: 'تشمل بطارية 1800mAh مدمجة + كابل شحن Type-C + مغناطيس وخطاف تعليق',
        quantity: 1,
        price: 1900,
        costPrice: 1050,
        comparePrice: 2800,
        isDefault: true
      },
      {
        id: 'camping_pack2',
        title: 'عرض القطعتين (للخيمة والسيارة أو هدية) — وفّر 300 دج',
        subtitle: 'قطعتان بتوصيل واحد فقط — وفّر 300 دج + مصاريف توصيل القطعة الثانية!',
        quantity: 2,
        price: 3500,
        costPrice: 2100,
        comparePrice: 3800,
        badge: 'الأكثر طلباً • وفّر 300 دج',
        isDefault: false
      }
    ],
    theme: {
      ...LANDING_THEME_PRESETS[0],
      presetId: 'forest-obsidian-amber',
      name: 'أجواء التخييم الليلي والذهبي',
      primaryColor: '#d97706',
      primaryHoverColor: '#b45309',
      bgColor: '#0a100f',
      surfaceColor: '#111b19',
      softTintColor: '#182623',
      borderColor: '#243732',
      textColor: '#ffffff',
      accentColor: '#10b981',
      isDark: true
    },
    integrations: {
      pixelId: '',
      whatsappNumber: options?.whatsappNumber ?? '',
      googleSheetWebhook: '',
      productVideoUrl: CAMPING_STRING_LIGHT_VIDEO_URL,
      detailImages,
      faqs,
      enableFrenchSwitch: false,
      pageSectionOrder: ['hero', 'detailImages', 'order', 'reviews'],
      urgency: {
        showStock: true,
        stockThreshold: 14
      }
    },
    faqs,
    isPublished: true,
    createdAt: now,
    updatedAt: now
  };
}

export const CAR_EMERGENCY_LIGHT_SLUG = 'car-emergency-light-10m';
export const CAR_EMERGENCY_LIGHT_VIDEO_URL = '/assets/videos/car-emergency-light-10m-ad.mp4';

export function createCarEmergencyLightLandingPage(
  storeId: string,
  options?: { id?: string; slug?: string; whatsappNumber?: string }
): LandingPage {
  const now = new Date().toISOString();
  const detailImages = [
    DEFAULT_ASSETS.carEmergencyInfographicAr,
    DEFAULT_ASSETS.campingHdPortsIp43
  ];
  const faqs = [
    {
      id: 'car_light_faq_1',
      question: 'هل يلتصق المغناطيس بقوة على غطاء المحرك (الكابو) وهيكل السيارة؟',
      answer:
        'نعم، مزوّدة بـ 3 مغناطيسات قوية مدمجة في القاعدة الخلفية تثبت بإحكام على غطاء المحرك أو سقف وجوانب السيارة المعدنية لتبقى يداك حرّتين تماماً أثناء فحص البطارية أو تغيير العجلة ليلاً، بالإضافة إلى خطاف تعليق قابل للطي.'
    },
    {
      id: 'car_light_faq_2',
      question: 'هل تشحن الهاتف فعلاً في حالات الطوارئ؟ وكم تدوم البطارية؟',
      answer:
        'نعم، تضم بطارية ليثيوم مدمجة بسعة 1800mAh تدوم من 5 إلى 10 ساعات إضاءة متواصلة، مع منفذ USB-A (5V/1A) يعمل كبنك طاقة طارئ لشحن هاتفك مباشرة وقت الحاجة، وتُشحن بسهولة عبر كابل USB Type-C (نفس شاحن السيارة أو الهاتف).'
    },
    {
      id: 'car_light_faq_3',
      question: 'ما فائدة شريط الإضاءة بطول 10 أمتار وهل يتشابك في درج السيارة؟',
      answer:
        'في السهرات الليلية والرحلات بالسيارة (قعدة صحاب أو نزهة عائلية)، يمكنك سحب شريط LED بطول 10 أمتار (دافئ + ألوان RGB) وتعليقه على السيارة أو الأشجار، وعند الانتهاء تعيد لفّه بالكامل داخل القرص بالبكرة الذكية في 30 ثانية بدون أي تشابك ليُحفظ في درج السيارة بمساحة كف اليد (108×37 مم).'
    },
    {
      id: 'car_light_faq_4',
      question: 'هل تتحمّل الاستخدام الخارجي والغبار والمطر الخفيف؟',
      answer:
        'نعم، محمية بمعيار IP43 ضد الغبار ورذاذ الماء مع غطاء سيليكون محكم للمنافذ، مما يجعلها عملية وموثوقة في أعطال الطريق الليلية والأجواء الشتوية.'
    },
    {
      id: 'car_light_faq_5',
      question: 'كيف يتم التوصيل والدفع؟ وهل يمكنني المعاينة والتجريب قبل الدفع؟',
      answer:
        'التوصيل سريع لكل الولايات الـ 58 (للمنزل أو مكتب Stop Desk)، والدفع نقداً عند الاستلام بعد فتح الطرد ومعاينة قوة الإضاءة والمغناطيس بنفسك.'
    }
  ];

  return {
    id: options?.id !== undefined ? options.id : 'lp_car_emergency_light_10m',
    storeId,
    slug: options?.slug || CAR_EMERGENCY_LIGHT_SLUG,
    title: 'لمبة طوارئ السيارة والرحلات 2 في 1 — مغناطيس على الكابو + باوربانك + شريط 10 أمتار',
    highlightTitle: 'مُنقذ أعطال الليل في درج سيارتك: تثبيت مغناطيسي + شحن الهاتف + إضاءة 360° (190 ألف فقط!)',
    description:
      'لا تخرج ليلاً بسيارتك بدون هذه القطعة الذكية! قرص صغير بحجم كفّ اليد في درج سيارتك يجمع بين مصباح طوارئ مغناطيسي قوي لغطاء المحرك، بنك طاقة لشحن هاتفك عند الحاجة، وشريط إضاءة بطول 10 أمتار للجلسات والرحلات الليلية.\n\n' +
      '🧲 3 مغناطيسات قوية على الكابو: ثبتها فوراً على غطاء المحرك أو هيكل السيارة لتبقى يداك حرّتين تماماً عند تغيير عجلة أو فحص البطارية ليلاً (مع خطاف تعليق مدمج).\n' +
      '💡 إضاءة 360° ساطعة (أقوى بـ 4 مرات من فلاش الهاتف): 230 لومن تضيء المحرك ومحيط السيارة بالكامل + كشاف ليلي مركّز.\n' +
      '🔋 بطارية 1800mAh (5–10 ساعات) + بنك طاقة طارئ: تشحن هاتفك عبر مخرج USB وقت الطوارئ، وتُشحن بسهولة عبر شاحن Type-C، مع مقاومة للغبار ورذاذ الماء IP43.\n' +
      '✨ شريط 10 أمتار للسهرات والرحلات + بكرة لف في 30 ثانية: اسحبه في السهرات الليلية بالسيارة (إضاءة دافئة + RGB)، ثم لفّه بالكامل داخل القرص بدون أي تشابك!\n\n' +
      '🔥 عرض خاص لفترة محدودة: قطعة واحدة بـ 190 ألف فقط (1,900 دج) — أو عرض القطعتين (واحدة للسيارة وواحدة للبيت أو لصديقك) بـ 350 ألف فقط بتوصيل واحد!',
    category: 'إكسسوارات السيارات والطوارئ والرحلات',
    stock: 50,
    badgeText: '190 ألف فقط!',
    mainImage: DEFAULT_ASSETS.carEmergencyHood,
    galleryImages: [
      DEFAULT_ASSETS.carEmergencyHood,
      DEFAULT_ASSETS.carEmergencyPowerbank,
      DEFAULT_ASSETS.carEmergencyGathering,
      DEFAULT_ASSETS.campingHdHookMagnets,
      DEFAULT_ASSETS.campingHdWindingReel,
      DEFAULT_ASSETS.campingHdPortsIp43,
      DEFAULT_ASSETS.campingHdStudioWarm
    ],
    detailImages,
    offers: [
      {
        id: 'car_light_pack1',
        title: 'قطعة واحدة — لمبة طوارئ السيارة 2 في 1 (190 ألف فقط)',
        subtitle: 'بطارية 1800mAh + مغناطيس + بنك طاقة + شريط 10م + كابل Type-C • معاينة قبل الدفع',
        quantity: 1,
        price: 1900,
        costPrice: 1050,
        comparePrice: 2800,
        isDefault: true
      },
      {
        id: 'car_light_pack2',
        title: 'عرض القطعتين (للسيارة والبيت) — 350 ألف فقط',
        subtitle: 'قطعتان بتوصيل واحد فقط — وفّر 300 دج + مصاريف توصيل القطعة الثانية!',
        quantity: 2,
        price: 3500,
        costPrice: 2100,
        comparePrice: 3800,
        badge: 'الأكثر طلباً • للسيارة والبيت',
        isDefault: false
      }
    ],
    theme: {
      ...LANDING_THEME_PRESETS[0],
      presetId: 'car-emergency-obsidian',
      name: 'طوارئ السيارة الليلي (Bright DZ)',
      primaryColor: '#f59e0b',
      primaryHoverColor: '#d97706',
      bgColor: '#0b111c',
      surfaceColor: '#131d30',
      softTintColor: '#1a2740',
      borderColor: '#2a3a57',
      textColor: '#ffffff',
      accentColor: '#10b981',
      isDark: true
    },
    integrations: {
      pixelId: '',
      whatsappNumber: options?.whatsappNumber ?? '',
      googleSheetWebhook: '',
      productVideoUrl: CAR_EMERGENCY_LIGHT_VIDEO_URL,
      detailImages,
      faqs,
      enableFrenchSwitch: false,
      pageSectionOrder: ['hero', 'detailImages', 'order', 'reviews'],
      urgency: {
        showStock: true,
        stockThreshold: 14
      }
    },
    faqs,
    isPublished: true,
    createdAt: now,
    updatedAt: now
  };
}





