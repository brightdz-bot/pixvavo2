import { StorefrontLocale } from '../types';

const LOCALE_STORAGE_KEY = 'brightdz_sf_locale';

export function getSavedStorefrontLocale(): StorefrontLocale {
  if (typeof window === 'undefined') return 'ar';
  try {
    const val = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (val === 'fr' || val === 'ar') return val;
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

export function saveStorefrontLocale(locale: StorefrontLocale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore storage errors
  }
}

export const STOREFRONT_STRINGS = {
  ar: {
    announcementDefault: 'توصيل سريع لكافة الـ 58 ولاية | الدفع بعد المعاينة والإستلام',
    storeTaglineDefault: 'متجر الجودة والديكور العصري',
    backToStore: 'المتجر',
    trackOrder: 'تتبع طلبك',
    orderNow: 'أطلب الآن',
    videoLabel: 'فيديو',
    backToPhotos: 'العودة للصور',
    zoom: 'تكبير',
    productImage: 'صورة المنتج',
    reloadImage: 'إعادة تحميل الصورة',
    excellentRating: 'تقييم ممتاز من الزبائن',
    outOfStock: 'نفد المخزون مؤقتاً',
    soldOutShort: 'نفد',
    leftInStock: (n: number) => `متبقي ${n} قطع فقط`,
    optionStockLeft: (n: number) => `متبقي ${n}`,
    chooseOffer: 'اختر العرض المناسب لك:',
    selectedPriceNow: 'السعر المختار الآن:',
    heroOrderCta: 'اضغط هنا لتأكيد الطلب والدفع عند الاستلام',
    startingFrom: 'ابتداءً من',
    goToOffersCta: 'انتقل لاختيار الباقة والطلب',
    step1ChooseOffer: 'الخطوة 1 · اختر باقتك',
    yourSelectionSummary: 'ملخص اختيارك',
    havePreviousOrder: 'هل لديك طلب سابق وتريد تتبعه؟',
    trackPreviousOrder: 'تتبع حالة طلب سابق',
    searchPlaceholder: 'مثال: DZ-9821A4B2',
    searchBtn: 'بحث',
    searchingBtn: 'بحث...',
    trackBtn: 'تتبع',
    codBadge: 'الدفع عند الاستلام 100%',
    orderFormTitle: 'استمارة طلب المنتج',
    orderFormSubtitle: 'يرجى ملء معلوماتك بدقة، وسيتصل بك فريقنا لتأكيد الطلب',
    selectedOfferLabel: 'العرض المختار:',
    fullNameLabel: 'الاسم الكامل',
    fullNamePlaceholder: 'مثال: محمد الأمين',
    phoneLabel: 'رقم الهاتف',
    wilayaLabel: 'الولاية',
    communeLabel: 'البلدية',
    communeAreaLabel: 'البلدية / المنطقة',
    communePlaceholder: 'أدخل اسم البلدية أو العنوان',
    deliveryMethodLabel: 'طريقة التوصيل',
    homeDelivery: 'توصيل للمنزل',
    stopDeskDelivery: 'مكتب الشحن (Stop Desk)',
    free: 'مجاني',
    promoQuestion: 'هل لديك كوبون خصم؟ (اختياري)',
    promoPlaceholder: 'أدخل رمز الكوبون (مثال: SAVE10)',
    applyBtn: 'تطبيق',
    checkingBtn: 'تحقق...',
    removeBtn: 'إزالة',
    productPriceRow: 'سعر المنتج/العرض:',
    shippingCostRow: 'مصاريف التوصيل',
    grandTotalRow: 'المجموع الكلي للدفع:',
    submittingBtn: 'جاري تأكيد طلبك...',
    unavailableBtn: 'الكمية غير متوفرة حالياً',
    confirmCodBtn: 'تأكيد الطلب الآن (الدفع عند الاستلام)',
    confirmChargilyBtn: 'المتابعة للدفع بالبطاقة الذهبية (Chargily)',
    confirmBaridimobBtn: 'تأكيد الطلب وإرسال وصل بريدي موب',
    reviewsTitle: 'تقييمات وآراء زبائننا الكرام',
    reviewsSubtitle: 'تجارب حقيقية لزبائن طلبوا واستلموا هذا المنتج عبر ولايات الوطن',
    faqTitle: 'الأسئلة الشائعة',
    rightsReserved: (year: number, storeName: string) =>
      `جميع الحقوق محفوظة © ${year} - ${storeName}`,
    guarantees: [
      { title: 'توصيل لـ 58 ولاية', desc: 'للمنزل أو مكتب الشحن بسرعة' },
      { title: 'المعاينة قبل الدفع', desc: 'افحص طلبك قبل التسليم' },
      { title: 'ضمان الاستبدال', desc: 'خدمة ما بعد البيع مضمونة' }
    ],
    socialProofOrdered: (name: string, wilaya: string) => `${name} من ${wilaya}`,
    socialProofAction: 'طلب هذا المنتج',
    // Storefront Catalog Strings
    allCategories: 'الكل',
    searchProductsPlaceholder: 'ابحث عن منتج...',
    quickView: 'معاينة سريعة',
    addToCart: 'أضف للسلة',
    cartTitle: 'السلة',
    productsCount: (n: number) => `${n} منتج`,
    sortFeatured: 'المميزة',
    sortNewest: 'الأحدث',
    sortPriceAsc: 'الأقل سعراً',
    sortPriceDesc: 'الأعلى سعراً',
    sortDiscount: 'أكبر تخفيض',
    shopNow: 'تصفح المنتجات',
    featuredCollection: 'تشكيلة المنتجات'
  },
  fr: {
    announcementDefault: 'Livraison rapide 58 Wilayas | Paiement à la livraison',
    storeTaglineDefault: 'Boutique qualité & design moderne',
    backToStore: 'Boutique',
    trackOrder: 'Suivre commande',
    orderNow: 'Commander',
    videoLabel: 'Vidéo',
    backToPhotos: 'Voir les photos',
    zoom: 'Zoomer',
    productImage: 'Image du produit',
    reloadImage: 'Recharger l’image',
    excellentRating: 'Excellente note clients',
    outOfStock: 'Rupture temporaire',
    soldOutShort: 'Épuisé',
    leftInStock: (n: number) => `Plus que ${n} pièces en stock`,
    optionStockLeft: (n: number) => `${n} restant${n > 1 ? 's' : ''}`,
    chooseOffer: 'Choisissez votre offre :',
    selectedPriceNow: 'Prix sélectionné :',
    heroOrderCta: 'Commander maintenant — Paiement à la livraison',
    startingFrom: 'À partir de',
    goToOffersCta: 'Choisir mon pack et commander',
    step1ChooseOffer: 'Étape 1 · Choisissez votre pack',
    yourSelectionSummary: 'Résumé de votre sélection',
    havePreviousOrder: 'Vous avez déjà commandé ? Suivez votre colis',
    trackPreviousOrder: 'Suivre une commande',
    searchPlaceholder: 'Ex : DZ-9821A4B2',
    searchBtn: 'Rechercher',
    searchingBtn: 'Recherche...',
    trackBtn: 'Suivre',
    codBadge: 'Paiement à la livraison 100%',
    orderFormTitle: 'Formulaire de commande',
    orderFormSubtitle: 'Remplissez vos informations, notre équipe vous appellera pour confirmer',
    selectedOfferLabel: 'Offre choisie :',
    fullNameLabel: 'Nom complet',
    fullNamePlaceholder: 'Ex : Mohamed Amine',
    phoneLabel: 'Numéro de téléphone',
    wilayaLabel: 'Wilaya',
    communeLabel: 'Commune',
    communeAreaLabel: 'Commune / Adresse',
    communePlaceholder: 'Entrez votre commune ou adresse',
    deliveryMethodLabel: 'Mode de livraison',
    homeDelivery: 'Livraison à domicile',
    stopDeskDelivery: 'Bureau de livraison (Stop Desk)',
    free: 'Gratuit',
    promoQuestion: 'Vous avez un code promo ? (Optionnel)',
    promoPlaceholder: 'Entrez le code (Ex : SAVE10)',
    applyBtn: 'Appliquer',
    checkingBtn: 'Vérif...',
    removeBtn: 'Retirer',
    productPriceRow: 'Prix du produit / pack :',
    shippingCostRow: 'Frais de livraison',
    grandTotalRow: 'Total à payer :',
    submittingBtn: 'Confirmation en cours...',
    unavailableBtn: 'Stock épuisé',
    confirmCodBtn: 'Confirmer la commande (Paiement à la livraison)',
    confirmChargilyBtn: 'Payer par carte EDAHABIA / CIB (Chargily)',
    confirmBaridimobBtn: 'Confirmer et envoyer le reçu BaridiMob',
    reviewsTitle: 'Avis de nos clients',
    reviewsSubtitle: 'Retours vérifiés de clients ayant reçu ce produit en Algérie',
    faqTitle: 'Questions fréquentes',
    rightsReserved: (year: number, storeName: string) =>
      `Tous droits réservés © ${year} - ${storeName}`,
    guarantees: [
      { title: 'Livraison 58 Wilayas', desc: 'À domicile ou en Stop Desk rapidement' },
      { title: 'Vérification avant paiement', desc: 'Contrôlez votre colis à la réception' },
      { title: 'Échange garanti', desc: 'Service après-vente réactif et fiable' }
    ],
    socialProofOrdered: (name: string, wilaya: string) => `${name} (${wilaya})`,
    socialProofAction: 'vient de commander ce produit',
    // Storefront Catalog Strings
    allCategories: 'Tous',
    searchProductsPlaceholder: 'Rechercher un produit...',
    quickView: 'Aperçu rapide',
    addToCart: 'Ajouter au panier',
    cartTitle: 'Panier',
    productsCount: (n: number) => `${n} produit${n > 1 ? 's' : ''}`,
    sortFeatured: 'En vedette',
    sortNewest: 'Nouveautés',
    sortPriceAsc: 'Prix croissant',
    sortPriceDesc: 'Prix décroissant',
    sortDiscount: 'Meilleure promo',
    shopNow: 'Découvrir les produits',
    featuredCollection: 'Notre sélection'
  }
} as const;
