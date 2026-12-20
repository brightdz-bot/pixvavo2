export type OrderStatus = 'new' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';

export type DeliveryType = 'home' | 'stop';

export interface StatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  note?: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  price: number; // DZD
  quantity: number;
  variantText?: string;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  storeId: string;
  landingPageId?: string;
  bundleLabel?: string;
  customerName: string;
  customerPhone: string;
  wilayaId: string;
  wilayaName: string;
  commune?: string;
  deliveryType?: DeliveryType;
  address: string;
  items: OrderItem[];
  subtotal: number; // DZD
  shippingFee: number; // DZD
  total: number; // DZD
  status: OrderStatus;
  trackingCode?: string;
  courierProvider?: string;
  courierLabelUrl?: string;
  statusHistory: StatusHistoryEntry[];
  paymentMethod: 'cod' | 'chargily' | 'baridimob';
  paymentStatus?: 'unpaid' | 'pending_verification' | 'paid' | 'failed';
  paymentReference?: string;
  paymentReceiptUrl?: string;
  customerConfirmedAt?: string;
  customerConfirmChannel?: 'web_link' | 'whatsapp_button';
  customerConfirmUrl?: string;
  clientIpHash?: string;
  clientIpMasked?: string;
  fraudFlags?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AbandonedOrderStatus = 'new' | 'contacted' | 'recovered' | 'dismissed';

export interface AbandonedOrder {
  id: string;
  sessionId: string;
  storeId: string;
  landingPageId?: string;
  landingPageTitle?: string;
  offerId?: string;
  bundleLabel?: string;
  variantLabel?: string;
  customerName?: string;
  customerPhone: string;
  wilayaId?: string;
  wilayaName?: string;
  commune?: string;
  deliveryType: DeliveryType;
  subtotal: number;
  shippingFee: number;
  total: number;
  status: AbandonedOrderStatus;
  recoveredOrderNumber?: string;
  contactedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  name: string; // e.g. المقاس أو اللون
  options: string[]; // e.g. ["S", "M", "L", "XL"] أو ["أسود", "أبيض"]
  optionImages?: Record<string, string>; // رابط صورة لكل خيار (يتبدل تلقائياً في المعرض)
  optionColors?: Record<string, string>; // كود لون اختياري (Hex) لإظهار دائرة اللون
  optionStocks?: Record<string, number>; // مخزون مستقل لكل مقاس أو لون (فارغ = يعتمد على مخزون المنتج العام)
}

export interface Product {
  id: string;
  storeId: string;
  title: string;
  description: string;
  price: number; // DZD
  comparePrice?: number; // DZD
  costPrice?: number; // DZD for profit calculation
  category: string;
  stock: number;
  sku?: string;
  imageUrl: string;
  additionalImages?: string[];
  variants?: ProductVariant[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LandingPageOffer {
  id: string;
  title: string;
  subtitle: string;
  quantity: number;
  price: number; // DZD
  costPrice?: number; // DZD (سعر تكلفة الباقة الإجمالي)
  comparePrice?: number; // DZD
  badge?: string;
  isDefault?: boolean;
}

export type LandingPageLayoutStyle =
  | 'classic'
  | 'editorial_luxury'
  | 'direct_split'
  | 'visual_story';

export type LandingPageSectionKey =
  | 'announcementBar'
  | 'header'
  | 'badge'
  | 'heroRating'
  | 'urgencyBar'
  | 'galleryThumbnails'
  | 'offersSection'
  | 'heroCta'
  | 'reviewsSection'
  | 'orderTracker'
  | 'orderForm'
  | 'faqSection'
  | 'detailImagesSection'
  | 'footer'
  | 'stickyOrderBar';

export type LandingPageSectionVisibility = Partial<Record<LandingPageSectionKey, boolean>>;

export type LandingPageOrderFieldKey =
  | 'fullName'
  | 'phone'
  | 'wilaya'
  | 'commune'
  | 'deliveryType';

export type LandingPageDeliveryMode = 'both' | 'home_only' | 'stop_only';

export interface LandingPageOrderFormConfig {
  fields?: Partial<Record<LandingPageOrderFieldKey, boolean>>;
  fieldOrder?: LandingPageOrderFieldKey[];
  deliveryMode?: LandingPageDeliveryMode;
}

export type LandingPageHeroBlockKey =
  | 'rating'
  | 'urgency'
  | 'title'
  | 'description'
  | 'offers'
  | 'cta';

export type LandingPageBandKey =
  | 'hero'
  | 'reviews'
  | 'order'
  | 'detailImages';

export type LandingPageTextAlign = 'right' | 'center' | 'left';

export type LandingPageTextAlignKey =
  | 'announcement'
  | 'heroTitle'
  | 'heroDescription'
  | 'heroMeta'
  | 'orderFormHeader'
  | 'reviewsHeader'
  | 'faqHeader'
  | 'footer';

export type LandingPageTextAlignments = Partial<
  Record<LandingPageTextAlignKey, LandingPageTextAlign>
>;

export interface LandingPageTheme {
  presetId: string;
  name: string;
  layoutStyle?: LandingPageLayoutStyle;
  primaryColor: string;
  primaryHoverColor: string;
  bgColor: string;
  surfaceColor: string;
  softTintColor: string;
  borderColor: string;
  textColor: string;
  accentColor: string;
  isDark?: boolean;
  headingFont?: string;
  bodyFont?: string;
}

export interface LandingPageReview {
  id: string;
  author: string;
  wilaya?: string;
  rating: number; // 1..5
  comment: string;
  photoUrl?: string; // صورة حقيقية للمنتج من الزبون
  verifiedOrderNumber?: string; // رقم الطلب لتوثيق التقييم (مشتري موثّق)
  createdAt?: string;
}

export type CustomerReviewStatus = 'pending' | 'approved' | 'rejected';

export interface CustomerReviewSubmission {
  id: string;
  storeId: string;
  storeName: string;
  landingPageId: string;
  landingPageTitle: string;
  landingPageSlug?: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone?: string;
  wilayaName?: string;
  rating: number; // 1..5
  comment: string;
  photoUrl?: string;
  status: CustomerReviewStatus;
  submittedAt: string;
  reviewedAt?: string;
}

export interface PromoCoupon {
  id: string;
  code: string;
  type: 'fixed' | 'percent';
  value: number;
  minOrder?: number;
  isActive: boolean;
  createdAt?: string;
}

export interface LandingPageOrderBump {
  enabled: boolean;
  title: string;
  subtitle?: string;
  price: number; // DZD
  comparePrice?: number; // DZD
  costPrice?: number; // DZD
  imageUrl?: string;
}

export interface LandingPageUpsell {
  enabled: boolean;
  title: string;
  subtitle?: string;
  price: number; // DZD
  comparePrice?: number; // DZD
  costPrice?: number; // DZD
  imageUrl?: string;
  targetLandingPageId?: string;
}

export interface LandingPageFaq {
  id: string;
  question: string;
  answer: string;
}

export type StorefrontLocale = 'ar' | 'fr';

export interface SocialProofEntry {
  id: string;
  name: string;
  wilaya: string;
  timeAgo: string;
}

export interface SocialProofConfig {
  enabled?: boolean;
  delaySeconds?: number;
  customEntries?: SocialProofEntry[];
}

export interface LandingPageIntegrations {
  pixelId?: string;
  tiktokPixelId?: string;
  whatsappNumber?: string;
  googleSheetWebhook?: string;
  variants?: ProductVariant[];
  reviews?: LandingPageReview[];
  orderBump?: LandingPageOrderBump;
  postPurchaseUpsell?: LandingPageUpsell;
  faqs?: LandingPageFaq[];
  detailImages?: string[];
  urgency?: {
    showStock?: boolean;
    stockThreshold?: number;
    countdownEndsAt?: string;
    countdownText?: string;
  };
  ab?: {
    variantSlug?: string;
    splitToB?: number;
  };
  sectionVisibility?: LandingPageSectionVisibility;
  orderFormConfig?: LandingPageOrderFormConfig;
  heroElementOrder?: LandingPageHeroBlockKey[];
  pageSectionOrder?: LandingPageBandKey[];
  textAlignments?: LandingPageTextAlignments;
  productVideoUrl?: string;
  socialProof?: SocialProofConfig;
  enableFrenchSwitch?: boolean;
}

export interface LandingPage {
  id: string;
  storeId: string;
  slug: string;
  title: string;
  highlightTitle?: string;
  description: string;
  category: string;
  stock: number;
  badgeText?: string;
  mainImage: string;
  galleryImages: string[];
  offers: LandingPageOffer[];
  variants?: ProductVariant[];
  reviews?: LandingPageReview[];
  orderBump?: LandingPageOrderBump;
  postPurchaseUpsell?: LandingPageUpsell;
  faqs?: LandingPageFaq[];
  detailImages?: string[];
  theme: LandingPageTheme;
  integrations: LandingPageIntegrations;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WilayaRate {
  home: number;
  stop: number;
}

export interface Wilaya {
  id: string;
  code: string; // "16" for Alger, etc.
  nameAr: string;
  nameFr: string;
  standardDeliveryFee: number; // Home fee default
  homeFee: number; // DZD Home delivery
  stopFee: number; // DZD Stop Desk
  deliveryDays: string;
  communes: string[];
}

export interface Store {
  id: string;
  ownerId: string;
  name: string;
  subdomain: string;
  customDomain?: string;
  description?: string;
  announcementText?: string;
  logoUrl?: string;
  faviconUrl?: string;
  brandColor: string; // Hex e.g. #754b2d
  storefrontTheme?: 'dark' | 'light';
  storefrontHeadingFont?: string;
  storefrontBodyFont?: string;
  freeShippingThreshold: number; // DZD (0 = disabled)
  planId: string;
  status: 'active' | 'suspended' | 'trial';
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  suspendedReason?: string;
  phone?: string;
  defaultWhatsapp?: string;
  defaultPixelId?: string;
  tiktokPixelId?: string;
  googleSheetWebhook?: string;
  customWilayaFees?: Record<string, number>;
  customWilayaRates?: Record<string, WilayaRate>;
  createdAt: string;
  updatedAt: string;
}

export type CourierProvider = 'none' | 'ecotrack' | 'yalidine' | 'zrexpress' | 'guepex' | 'maystro' | 'procolis';

export type WhatsAppApiProvider = 'none' | 'meta_cloud' | 'evolution' | 'webhook';

export type MerchantAlertWhatsAppMode = 'store_api' | 'callmebot';

export type MerchantAlertSmsProvider = 'twilio' | 'vonage' | 'webhook';

export interface ApiDiagnosticLog {
  id: string;
  service: 'courier' | 'meta_capi' | 'tiktok' | 'google_sheet' | 'whatsapp' | 'merchant_alert';
  action: string;
  status: 'success' | 'error';
  message: string;
  latencyMs?: number;
  orderNumber?: string;
  timestamp: string;
}

export interface BlacklistEntry {
  phone: string;
  reason?: string;
  addedAt: string;
}

export interface BlockedIpEntry {
  ipHash: string;
  ipMasked: string;
  reason?: string;
  blockedPhone?: string;
  addedAt: string;
}

export interface StoreApiConfig {
  storeId: string;
  courierProvider: CourierProvider;
  courierApiId: string;
  courierApiToken: string;
  courierFromWilayaId: string;
  courierFromWilayaName: string;
  courierSenderName: string;
  courierBaseUrl: string;
  courierAutoSendOnConfirm: boolean;
  metaPixelId: string;
  metaCapiEnabled: boolean;
  metaCapiToken: string;
  metaTestEventCode: string;
  tiktokPixelId: string;
  tiktokEventsEnabled: boolean;
  tiktokEventsToken: string;
  tiktokTestEventCode: string;
  whatsappProvider: WhatsAppApiProvider;
  whatsappApiUrl: string;
  whatsappInstance: string;
  whatsappPhoneNumberId: string;
  whatsappApiToken: string;
  whatsappTemplateName: string;
  whatsappAutoSendOnOrder: boolean;
  whatsappAutoSendOnShipping: boolean;
  googleSheetWebhook: string;
  adSpendTotal?: number;
  adSpendByPage?: Record<string, number>;
  returnShippingCostDzd?: number; // متوسط تكلفة الشحن الخاسرة لكل طرد مرتجع (دج)
  callCenterAgents?: CallCenterAgent[];
  orderCallCenter?: Record<string, OrderCallCenterMeta>;
  antiFraudEnabled?: boolean;
  duplicateWindowHours?: number;
  dailyMaxOrdersPerPhone?: number;
  autoFlagReturnsThreshold?: number;
  blacklistedPhones?: BlacklistEntry[];
  blacklistedIps?: BlockedIpEntry[];
  requirePhoneConfirm?: boolean;
  pixelPurchaseOnlyOnConfirmed?: boolean;
  promoCodesEnabled?: boolean;
  promoCoupons?: PromoCoupon[];
  whatsappConfirmTemplate?: string;
  whatsappShippingTemplate?: string;
  whatsappAbandonedTemplate?: string;
  whatsappReviewTemplate?: string;
  reviewAutoSendWhatsApp?: boolean;
  faviconUrl?: string;
  storefrontStyle?: 'editorial' | 'minimal' | 'bold' | 'noir';
  instagramUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  chargilyEnabled?: boolean;
  chargilyMode?: 'test' | 'live';
  chargilyApiKey?: string;
  baridimobEnabled?: boolean;
  baridimobRip?: string;
  baridimobAccountName?: string;
  baridimobInstructions?: string;
  // Merchant Instant Alerts (Telegram, WhatsApp, SMS)
  merchantAlertsOnNewOrder?: boolean;
  merchantAlertsOnPayment?: boolean;
  merchantAlertsOnAbandoned?: boolean;
  merchantAlertsOnCustomerConfirm?: boolean;
  merchantAlertsOnCustomerCancel?: boolean;
  // Two-Way Customer Order Confirmation (One-Tap Link + Meta Interactive Buttons + SMS)
  customerConfirmEnabled?: boolean;
  customerConfirmInteractiveButtons?: boolean;
  customerConfirmViaSms?: boolean;
  whatsappWebhookVerifyToken?: string;
  whatsappAppSecret?: string;
  telegramAlertsEnabled?: boolean;
  telegramBotToken?: string;
  telegramChatIds?: string;
  merchantWhatsappAlertsEnabled?: boolean;
  merchantWhatsappMode?: MerchantAlertWhatsAppMode;
  merchantWhatsappRecipients?: string;
  smsAlertsEnabled?: boolean;
  smsProvider?: MerchantAlertSmsProvider;
  smsAccountSid?: string;
  smsAuthToken?: string;
  smsFromNumber?: string;
  smsWebhookUrl?: string;
  smsRecipients?: string;
  diagnosticLogs: ApiDiagnosticLog[];
  updatedAt?: string;
}

export interface Plan {
  id: string;
  name: string;
  nameAr: string;
  taglineAr?: string;
  priceDZD: number; // Monthly price in DZD
  billingPeriod: string;
  trialDays?: number;
  features: string[];
  isPopular?: boolean;
  maxProducts: number;
  maxLandingPages?: number;
  maxMonthlyOrders?: number;
  maxTeamMembers?: number;
  allowOnlinePayment?: boolean;
  commissionRate: number;
}

export type StaffRole = 'owner' | 'order_confirmer' | 'catalog_manager';

export interface TeamMember {
  id: string;
  storeId: string;
  name: string;
  email: string;
  role: Exclude<StaffRole, 'owner'>;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export type CallCenterStatus =
  | 'pending'
  | 'no_answer_1'
  | 'no_answer_2'
  | 'no_answer_3'
  | 'callback'
  | 'unreachable'
  | 'confirmed'
  | 'cancelled';

export interface CallCenterAgent {
  id: string;
  name: string;
  phone?: string;
  isActive: boolean;
}

export interface OrderCallCenterMeta {
  callStatus: CallCenterStatus;
  attempts: number;
  assignedAgentId?: string;
  assignedAgentName?: string;
  callbackAt?: string;
  lastCallAt?: string;
  lastNote?: string;
  confirmedByAgentId?: string;
  confirmedByAgentName?: string;
}

export interface SubscriptionRequest {
  id: string;
  storeId: string;
  storeName: string;
  storeSubdomain: string;
  planId: string;
  amountDZD: number;
  paymentMethod: 'baridimob' | 'chargily' | 'manual';
  receiptImageUrl?: string;
  transactionRef?: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface PlatformPaymentSettings {
  baridimobRip: string;
  baridimobAccountName: string;
  baridimobInstructions: string;
  chargilyEnabled: boolean;
}

export interface PlatformStoreOverview {
  storeId: string;
  name: string;
  subdomain: string;
  customDomain?: string;
  ownerEmail?: string;
  phone?: string;
  planId: string;
  status: 'active' | 'suspended' | 'trial';
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  suspendedReason?: string;
  landingPagesCount: number;
  monthlyOrdersCount: number;
  totalOrdersCount: number;
  totalRevenueDZD: number;
  activeTeamCount: number;
  createdAt: string;
  updatedAt: string;
}

export type UserRole = 'visitor' | 'merchant' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  storeId?: string;
}
