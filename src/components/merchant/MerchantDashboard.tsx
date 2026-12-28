import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useAuth } from '../../services/authContext';
import { storage } from '../../services/storage';
import {
  AbandonedOrder,
  AbandonedOrderStatus,
  CustomerReviewStatus,
  CustomerReviewSubmission,
  DeliveryType,
  LandingPage,
  LandingPageReview,
  Order,
  OrderStatus,
  Plan,
  PlatformStoreOverview,
  Store,
  StoreApiConfig,
  TeamMember
} from '../../types';
import { ALGERIA_WILAYAS } from '../../data/wilayas';
import { isUnlimitedLimit, resolvePlanById } from '../../data/plans';
import { platformApi } from '../../services/platformApi';
import type { ConvertAbandonedPayload } from './AbandonedOrdersTab';
import { ThemeToggle } from '../common/ThemeToggle';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { applyBrowserBranding } from '../../services/branding';
import {
  buildReviewWhatsAppMessage,
  createPostDeliveryReviewLink,
  deleteStoreCustomerReview,
  fetchStoreCustomerReviews,
  moderateStoreCustomerReview
} from '../../services/reviewsApi';

const OverviewTab = React.lazy(() =>
  import('./OverviewTab').then(m => ({ default: m.OverviewTab }))
);
const LandingPagesTab = React.lazy(() =>
  import('./LandingPagesTab').then(m => ({ default: m.LandingPagesTab }))
);
const OrdersTab = React.lazy(() =>
  import('./OrdersTab').then(m => ({ default: m.OrdersTab }))
);
const AbandonedOrdersTab = React.lazy(() =>
  import('./AbandonedOrdersTab').then(m => ({ default: m.AbandonedOrdersTab }))
);
const CustomersTab = React.lazy(() =>
  import('./CustomersTab').then(m => ({ default: m.CustomersTab }))
);
const ApiConfigTab = React.lazy(() =>
  import('./ApiConfigTab').then(m => ({ default: m.ApiConfigTab }))
);
const SettingsTab = React.lazy(() =>
  import('./SettingsTab').then(m => ({ default: m.SettingsTab }))
);
const BillingTab = React.lazy(() =>
  import('./BillingTab').then(m => ({ default: m.BillingTab }))
);
const TeamTab = React.lazy(() =>
  import('./TeamTab').then(m => ({ default: m.TeamTab }))
);
const ReviewsTab = React.lazy(() =>
  import('./ReviewsTab').then(m => ({ default: m.ReviewsTab }))
);
const LoginModal = React.lazy(() =>
  import('../visitor/LoginModal').then(m => ({ default: m.LoginModal }))
);
import {
  ORDER_STAGE_LABELS,
  ABANDONED_STAGE_LABELS,
  sendOrderToGoogleSheet,
  updateOrderInGoogleSheet,
  deleteOrderInGoogleSheet,
  fetchAllOrdersFromGoogleSheetDetailed,
  fetchAbandonedOrdersFromGoogleSheet,
  SheetOrderRow,
  createCourierParcel,
  trackCourierParcel,
  sendWhatsAppViaApi,
  buildAutoOrderTextMessage,
  COURIER_PROVIDER_INFO,
  getStoreOrderConfirmations,
  sendConfirmedOrderPurchaseCapi
} from '../../services/integrations';
import {
  LayoutDashboard,
  Layers,
  ShoppingBag,
  UserX,
  Users,
  Settings,
  Plug,
  CreditCard,
  UserCog,
  ShieldAlert,
  ExternalLink,
  Store as StoreIcon,
  CheckCircle2,
  Menu,
  X,
  LogOut,
  Lock,
  Loader2,
  AlertCircle,
  Star
} from 'lucide-react';

interface Props {
  onGoToStorefront: (slug?: string) => void;
}

export const MerchantDashboard: React.FC<Props> = ({ onGoToStorefront }) => {
  const {
    currentStore,
    currentUser,
    isSupabaseMode,
    isLoading: isAuthLoading,
    staffRole,
    activeStaffMember,
    clearStaffSession,
    refreshCurrentStore,
    setupPrivateStore,
    enableDemoPreview,
    logout
  } = useAuth();

  type DashboardTabId =
    | 'overview'
    | 'pages'
    | 'orders'
    | 'abandoned'
    | 'reviews'
    | 'customers'
    | 'api'
    | 'billing'
    | 'team'
    | 'settings';

  const [activeTab, setActiveTabState] = useState<DashboardTabId>(() => {
    try {
      const saved = sessionStorage.getItem('brightdz_active_tab');
      if (
        saved === 'overview' ||
        saved === 'pages' ||
        saved === 'orders' ||
        saved === 'abandoned' ||
        saved === 'reviews' ||
        saved === 'customers' ||
        saved === 'api' ||
        saved === 'billing' ||
        saved === 'team' ||
        saved === 'settings'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'pages';
  });

  const setActiveTab = (tab: DashboardTabId) => {
    setActiveTabState(tab);
    try {
      sessionStorage.setItem('brightdz_active_tab', tab);
    } catch {
      // ignore
    }
  };
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginModalMode, setLoginModalMode] = useState<'owner' | 'register' | 'staff'>('owner');
  const [livePlatformStore, setLivePlatformStore] = useState<PlatformStoreOverview | null>(null);
  const [activePlan, setActivePlan] = useState<Plan>(() => resolvePlanById(currentStore?.planId));
  const [activeTeamCount, setActiveTeamCount] = useState<number>(0);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  // First-time private store setup form (in Supabase mode when DB has no store yet)
  const [setupStoreName, setSetupStoreName] = useState('');
  const [setupSubdomain, setSetupSubdomain] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupCustomDomain, setSetupCustomDomain] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isSettingUp, setIsSettingUp] = useState(false);

  // Data states
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [abandonedOrders, setAbandonedOrders] = useState<AbandonedOrder[]>([]);
  const [customerReviews, setCustomerReviews] = useState<CustomerReviewSubmission[]>([]);
  const [reviewInvites, setReviewInvites] = useState<
    Array<{ orderNumber: string; reviewUrl: string; submitted: boolean }>
  >([]);
  const [isRefreshingReviews, setIsRefreshingReviews] = useState(false);
  const [abandonedNeedsSql, setAbandonedNeedsSql] = useState(false);
  const [domainNeedsSql, setDomainNeedsSql] = useState(false);
  const [isSyncingAbandoned, setIsSyncingAbandoned] = useState(false);
  const [lastAbandonedSyncError, setLastAbandonedSyncError] = useState<string | null>(null);
  const [apiConfig, setApiConfig] = useState<StoreApiConfig | null>(null);
  const [needsSqlMigration, setNeedsSqlMigration] = useState(false);
  const [courierBusyOrderId, setCourierBusyOrderId] = useState<string | null>(null);
  const [lastCourierError, setLastCourierError] = useState<{
    orderNumber: string;
    message: string;
    timestamp: string;
  } | null>(null);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [lastSheetSyncError, setLastSheetSyncError] = useState<string | null>(null);
  const [ordersNeedsSql, setOrdersNeedsSql] = useState(false);

  const recentSitePushRef = useRef<Record<string, number>>({});
  const sheetRowSigRef = useRef<Record<string, string>>({});
  const isSyncingRef = useRef(false);
  const abandonedMutationEpochRef = useRef(0);
  const selectedOrderRef = useRef<Order | null>(null);
  selectedOrderRef.current = selectedOrder;

  const store = currentStore || (!isSupabaseMode ? storage.getLocalStores()[0] : null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  };

  const syncOrdersWithGoogleSheets = useCallback(
    async (
      currentOrders: Order[],
      currentPages: LandingPage[],
      showFeedback = false,
      overrideWebhook?: string
    ) => {
      if (!store?.id || isSyncingRef.current || (isSupabaseMode && !currentUser?.id)) return;
      const webhookUrls = Array.from(
        new Set(
          [
            store.googleSheetWebhook?.trim(),
            apiConfig?.googleSheetWebhook?.trim(),
            overrideWebhook?.trim(),
            ...currentPages.map(p => p.integrations?.googleSheetWebhook?.trim())
          ].filter((u): u is string => Boolean(u))
        )
      );

      if (webhookUrls.length === 0) {
        if (showFeedback) {
          const msg = 'لا يوجد رابط Google Sheet مفعّل في إعدادات المتجر أو إعدادات الـ API أو الصفحات';
          setLastSheetSyncError(msg);
          showToast(msg);
        }
        return;
      }

      isSyncingRef.current = true;
      if (showFeedback) {
        setIsSyncingSheet(true);
        setLastSheetSyncError(null);
      }

      try {
        const sheetBatches = await Promise.all(
          webhookUrls.map(url => fetchAllOrdersFromGoogleSheetDetailed(url))
        );
        const failedBatch = sheetBatches.find(b => !b.ok);
        const okBatches = sheetBatches.filter(b => b.ok);

        if (okBatches.length === 0) {
          const errMsg =
            failedBatch?.error ||
            'تعذر قراءة الطلبات من Google Sheet — تأكد من نشر كود Apps Script (doGet) بصلاحية "Anyone"';
          if (showFeedback) {
            setLastSheetSyncError(errMsg);
            showToast(errMsg);
          }
          return;
        }

        // Deduplicate rows across multiple webhooks by normalized orderId
        const rowMap = new Map<string, SheetOrderRow>();
        okBatches.forEach(batch => {
          batch.rows.forEach(r => {
            const key = r.orderId.replace(/^#/, '').trim().toUpperCase();
            if (key && !rowMap.has(key)) rowMap.set(key, r);
          });
        });
        const allSheetRows = Array.from(rowMap.values());

        if (allSheetRows.length === 0) {
          if (showFeedback) {
            setLastSheetSyncError(null);
            showToast('جدول Google Sheet متصل ولكن لا توجد طلبات مسجلة فيه حالياً');
          }
          return;
        }

        const normalizeDigits = (val: string) => {
          const d = (val || '').replace(/[^\d]/g, '');
          return d.startsWith('0') ? d.slice(1) : d;
        };

        const deletedNums = storage.getDeletedSheetOrderNumbers(store.id);
        const missingRows: SheetOrderRow[] = [];
        let updatedCount = 0;

        for (const row of allSheetRows) {
          const key = row.orderId.replace(/^#/, '').trim().toUpperCase();
          const dbOrder = currentOrders.find(
            o => o.orderNumber.replace(/^#/, '').trim().toUpperCase() === key
          );
          if (!dbOrder) {
            if (!deletedNums.has(key)) {
              missingRows.push(row);
            }
            continue;
          }

          const rowSig = JSON.stringify({
            status: row.status,
            trackingCode: row.trackingCode,
            orderName: row.orderName,
            wilaya: row.wilaya,
            commune: row.commune,
            deliveryType: row.deliveryType,
            shippingCost: row.shippingCost,
            productPrice: row.productPrice,
            total: row.total,
            fullName: row.fullName,
            phone: normalizeDigits(row.phone)
          });
          const prevSig = sheetRowSigRef.current[key];
          sheetRowSigRef.current[key] = rowSig;

          const pushTs = recentSitePushRef.current[key] || 0;
          const sheetTs = row.sheetUpdatedAt ? new Date(row.sheetUpdatedAt).getTime() : 0;
          const dbUpdatedTs = new Date(dbOrder.updatedAt).getTime();
          const dbCreatedTs = new Date(dbOrder.createdAt).getTime();

          // Ignore stale sheet snapshot right after a push from Dashboard/Site
          if (Date.now() - pushTs < 15000 && (!sheetTs || sheetTs <= pushTs)) {
            continue;
          }

          const nextDelivery: DeliveryType = row.deliveryType || dbOrder.deliveryType || 'home';
          const nextTotal = row.total > 0 ? row.total : dbOrder.total;
          const nextSubtotal = row.productPrice > 0 ? row.productPrice : dbOrder.subtotal;
          const nextShipping =
            row.shippingCost >= 0 && (row.productPrice > 0 || row.total > 0)
              ? row.shippingCost
              : dbOrder.shippingFee;

          const phoneChanged =
            Boolean(row.phone) &&
            normalizeDigits(row.phone) !== normalizeDigits(dbOrder.customerPhone);

          const hasDiff =
            row.status !== dbOrder.status ||
            row.trackingCode !== (dbOrder.trackingCode || '') ||
            (Boolean(row.orderName) && row.orderName !== (dbOrder.bundleLabel || '')) ||
            (Boolean(row.wilaya) && row.wilaya !== dbOrder.wilayaName) ||
            (row.commune !== '' && row.commune !== (dbOrder.commune || '')) ||
            nextDelivery !== (dbOrder.deliveryType || 'home') ||
            Math.abs(nextShipping - dbOrder.shippingFee) > 0.01 ||
            Math.abs(nextSubtotal - dbOrder.subtotal) > 0.01 ||
            Math.abs(nextTotal - dbOrder.total) > 0.01 ||
            (Boolean(row.fullName) && row.fullName !== dbOrder.customerName) ||
            phoneChanged;

          if (!hasDiff) continue;

          const sheetTimestampNewer = sheetTs > 0 && sheetTs > dbUpdatedTs + 1000;
          const neverEditedInDb = Math.abs(dbUpdatedTs - dbCreatedTs) <= 2500;
          const sigChangedInSession = Boolean(prevSig && prevSig !== rowSig);

          if (!sheetTimestampNewer && !neverEditedInDb && !sigChangedInSession && !showFeedback) {
            continue;
          }

          const cleanWilaya = (row.wilaya || '').trim();
          const matchedWilaya = cleanWilaya
            ? ALGERIA_WILAYAS.find(
                w => w.nameAr === cleanWilaya || w.id === cleanWilaya || cleanWilaya.includes(w.nameAr)
              )
            : undefined;

          const res = await storage.syncOrderFromSheet({
            orderId: dbOrder.id,
            status: row.status,
            trackingCode: row.trackingCode,
            bundleLabel: row.orderName || undefined,
            wilayaId: matchedWilaya?.id,
            wilayaName: cleanWilaya || undefined,
            commune: row.commune,
            deliveryType: nextDelivery,
            subtotal: nextSubtotal,
            shippingFee: nextShipping,
            total: nextTotal,
            customerName: row.fullName || undefined,
            customerPhone: phoneChanged ? row.phone : undefined
          });
          if (res.success) {
            updatedCount += 1;
          }
        }

        let importedCount = 0;
        let importError: string | undefined;
        if (missingRows.length > 0) {
          const importRes = await storage.importOrdersFromSheet(store.id, missingRows, currentPages);
          if (importRes.success) {
            importedCount = importRes.importedCount;
            setOrdersNeedsSql(false);
          } else {
            importError = importRes.error;
            if (importRes.needsSqlMigration) {
              setOrdersNeedsSql(true);
            }
          }
        }

        if (importedCount > 0 || updatedCount > 0) {
          const [refreshedOrders, refreshedPages] = await Promise.all([
            storage.getOrders(store.id),
            storage.getLandingPages(store.id)
          ]);
          setOrders(refreshedOrders);
          setLandingPages(refreshedPages);
          const curSel = selectedOrderRef.current;
          if (curSel) {
            const updatedSel = refreshedOrders.find(o => o.id === curSel.id);
            if (updatedSel) setSelectedOrder(updatedSel);
          }
          setLastSheetSyncError(null);
          if (importedCount > 0 && updatedCount > 0) {
            showToast(`تم استيراد ${importedCount} طلب جديد وتحديث ${updatedCount} طلب من Google Sheet`);
          } else if (importedCount > 0) {
            showToast(`تم استيراد ${importedCount} طلب من Google Sheet بنجاح`);
          } else {
            showToast(`تمت مزامنة وتحديث ${updatedCount} طلب من Google Sheet`);
          }
        } else if (showFeedback) {
          if (importError) {
            setLastSheetSyncError(importError);
            showToast(importError);
          } else if (failedBatch?.error) {
            setLastSheetSyncError(failedBatch.error);
            showToast(failedBatch.error);
          } else {
            setLastSheetSyncError(null);
            showToast(`البيانات متطابقة مع Google Sheet بالفعل (${allSheetRows.length} طلب في الجدول)`);
          }
        }
      } catch (err) {
        console.warn('Google Sheet sync error:', err);
        if (showFeedback) {
          const msg = 'تعذر الاتصال بـ Google Sheet حالياً';
          setLastSheetSyncError(msg);
          showToast(msg);
        }
      } finally {
        isSyncingRef.current = false;
        if (showFeedback) setIsSyncingSheet(false);
      }
    },
    [store?.id, store?.googleSheetWebhook, apiConfig?.googleSheetWebhook, isSupabaseMode, currentUser?.id]
  );

  const loadData = useCallback(async () => {
    if (!store?.id || isAuthLoading || (isSupabaseMode && !currentUser?.id)) {
      setIsDataLoading(false);
      setLoadError(null);
      return;
    }
    setIsDataLoading(true);
    setLoadError(null);
    try {
      const [
        loadedPages,
        loadedOrders,
        apiRes,
        abandonedRes,
        paymentLedger,
        confirmLedger
      ] = await Promise.all([
        storage.getLandingPages(store.id),
        storage.getOrders(store.id),
        storage.getStoreApiConfig(store),
        storage.getAbandonedOrders(store.id),
        platformApi.getStorePaymentsLedger(store.id),
        getStoreOrderConfirmations(store.id)
      ]);
      const ordersNeedingStatusPersist: Array<{
        id: string;
        nextStatus: 'confirmed' | 'cancelled';
        note: string;
      }> = [];
      const mergedOrders = loadedOrders.map(ord => {
        const key = ord.orderNumber.toUpperCase();
        const rec = paymentLedger[key];
        const conf = confirmLedger[key];
        let nextOrder = ord;
        if (rec) {
          nextOrder = {
            ...nextOrder,
            paymentMethod: rec.paymentMethod || nextOrder.paymentMethod,
            paymentStatus: rec.paymentStatus || nextOrder.paymentStatus,
            paymentReference: rec.transactionRef || rec.checkoutId || nextOrder.paymentReference,
            paymentReceiptUrl: rec.receiptImageUrl || nextOrder.paymentReceiptUrl
          };
        }
        if (conf) {
          const isSelfDecided = conf.status === 'confirmed' || conf.status === 'cancelled';
          const shouldAdvanceStatus = isSelfDecided && nextOrder.status === 'new';
          if (shouldAdvanceStatus) {
            const channelNote =
              conf.channel === 'whatsapp_button'
                ? 'تم التحديث تلقائياً عبر زر واتساب من الزبون'
                : 'تم التحديث تلقائياً عبر رابط التأكيد من الزبون';
            ordersNeedingStatusPersist.push({
              id: nextOrder.id,
              nextStatus: conf.status as 'confirmed' | 'cancelled',
              note: channelNote
            });
          }
          nextOrder = {
            ...nextOrder,
            status: shouldAdvanceStatus
              ? (conf.status as 'confirmed' | 'cancelled')
              : nextOrder.status,
            customerConfirmedAt: isSelfDecided ? conf.decidedAt : nextOrder.customerConfirmedAt,
            customerConfirmChannel: isSelfDecided ? conf.channel : nextOrder.customerConfirmChannel,
            customerConfirmUrl: conf.confirmUrl || nextOrder.customerConfirmUrl
          };
        }
        return nextOrder;
      });
      if (ordersNeedingStatusPersist.length > 0) {
        ordersNeedingStatusPersist.forEach(item => {
          void storage.updateOrderStatus(item.id, item.nextStatus, item.note, undefined, undefined, store.id).catch(() => {});
        });
      }
      setLandingPages(loadedPages);
      setOrders(mergedOrders);
      setApiConfig(apiRes.config);
      setNeedsSqlMigration(Boolean(apiRes.needsSqlMigration));
      setAbandonedOrders(abandonedRes.items);
      setAbandonedNeedsSql(Boolean(abandonedRes.needsSqlMigration));
      applyBrowserBranding({
        title: `${store.name} | لوحة التحكم`,
        iconUrl: apiRes.config.faviconUrl || store.logoUrl,
        themeColor: store.brandColor || '#0f172a'
      });

      void fetchStoreCustomerReviews(store.id)
        .then(revRes => {
          if (revRes.ok) {
            setCustomerReviews(revRes.reviews);
            setReviewInvites(revRes.invites);
          }
        })
        .catch(() => {});

      // Keep server runtime cache warm for storefront CAPI / TikTok / auto-WhatsApp / Payments
      void import('../../services/platformApi')
        .then(m => m.getMerchantAuthHeaders())
        .then(authHeaders =>
          fetch('/api/integrations/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify(apiRes.config)
          })
        )
        .catch(() => {});

      // Sync store usage snapshot + fetch authoritative plan/suspension state & team count
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const monthlyOrdersCount = mergedOrders.filter(
        o => new Date(o.createdAt).getTime() >= monthStart
      ).length;
      const totalRevenueDZD = mergedOrders
        .filter(o => o.status !== 'cancelled')
        .reduce((acc, o) => acc + (Number(o.total) || 0), 0);

      void platformApi
        .syncStoreUsage({
          storeId: store.id,
          name: store.name,
          subdomain: store.subdomain,
          customDomain: store.customDomain,
          ownerEmail: currentUser?.email,
          phone: store.phone,
          planId: store.planId || 'plan_free',
          status: store.status || 'trial',
          landingPagesCount: loadedPages.length,
          monthlyOrdersCount,
          totalOrdersCount: mergedOrders.length,
          totalRevenueDZD,
          createdAt: store.createdAt
        })
        .then(syncRes => {
          if (syncRes.ok) {
            if (syncRes.store) setLivePlatformStore(syncRes.store);
            if (syncRes.plan) setActivePlan(syncRes.plan);
          }
        })
        .catch(() => {});

      void platformApi
        .getTeamMembers(store.id)
        .then(teamRes => {
          if (teamRes.ok && teamRes.members) {
            setTeamMembers(teamRes.members);
            setActiveTeamCount(teamRes.members.filter(m => m.isActive).length);
          }
        })
        .catch(() => {});

      void syncOrdersWithGoogleSheets(
        mergedOrders,
        loadedPages,
        false,
        apiRes.config.googleSheetWebhook
      );
    } catch (err) {
      console.error('Failed to load store data:', err);
      setLoadError('تعذر تحميل بيانات المتجر، يرجى إعادة المحاولة');
    } finally {
      setIsDataLoading(false);
    }
  }, [store?.id, isAuthLoading, isSupabaseMode, currentUser?.id, syncOrdersWithGoogleSheets]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Enforce RBAC tab boundaries whenever staffRole changes
  useEffect(() => {
    if (staffRole === 'order_confirmer') {
      if (activeTab !== 'orders' && activeTab !== 'abandoned') {
        setActiveTab('orders');
      }
    } else if (staffRole === 'catalog_manager') {
      if (activeTab !== 'pages') {
        setActiveTab('pages');
      }
    }
  }, [staffRole, activeTab]);

  useEffect(() => {
    if (!store?.id || isDataLoading || isAuthLoading || (isSupabaseMode && !currentUser?.id)) return;
    const timer = setInterval(() => {
      void syncOrdersWithGoogleSheets(orders, landingPages, false);
      const startedEpoch = abandonedMutationEpochRef.current;
      void storage
        .getAbandonedOrders(store.id)
        .then(res => {
          // Discard stale poll result if a delete/update/convert happened while request was in flight
          if (abandonedMutationEpochRef.current !== startedEpoch) return;
          setAbandonedOrders(res.items);
          setAbandonedNeedsSql(Boolean(res.needsSqlMigration));
        })
        .catch(() => {});
    }, 8000);
    return () => clearInterval(timer);
  }, [store?.id, isDataLoading, isAuthLoading, isSupabaseMode, currentUser?.id, orders, landingPages, syncOrdersWithGoogleSheets]);

  const handleSaveLandingPage = async (page: LandingPage): Promise<boolean> => {
    const isNewPage = !landingPages.some(p => p.id === page.id);
    const maxPages = activePlan.maxLandingPages ?? activePlan.maxProducts ?? 3;
    if (isNewPage && !isUnlimitedLimit(maxPages) && landingPages.length >= maxPages) {
      showToast(
        `وصلت للحد الأقصى في باقتك الحالية (${maxPages} صفحات هبوط). قم بالترقية من قسم «الاشتراك والفوترة».`
      );
      if (staffRole === 'owner') {
        setActiveTab('billing');
      }
      return false;
    }

    const res = await storage.saveLandingPage(page);
    if (res.success) {
      await loadData();
      showToast('تم حفظ صفحة الهبوط ونشر التعديلات بنجاح');
      return true;
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر حفظ صفحة الهبوط'));
      return false;
    }
  };

  const handleVerifyOrderPayment = async (
    orderNumber: string,
    paymentStatus: 'paid' | 'failed' | 'pending_verification'
  ) => {
    if (!store?.id) return;
    const res = await platformApi.verifyOrderPayment({
      storeId: store.id,
      orderNumber,
      paymentStatus
    });
    if (!res.ok) {
      showToast(res.message || 'تعذر تحديث حالة الدفع الإلكتروني');
      return;
    }
    setOrders(prev =>
      prev.map(o =>
        o.orderNumber.toUpperCase() === orderNumber.toUpperCase()
          ? { ...o, paymentStatus }
          : o
      )
    );
    setSelectedOrder(prev =>
      prev && prev.orderNumber.toUpperCase() === orderNumber.toUpperCase()
        ? { ...prev, paymentStatus }
        : prev
    );
    showToast(
      paymentStatus === 'paid'
        ? `تم تأكيد استلام الدفع للطلب #${orderNumber}`
        : paymentStatus === 'failed'
          ? `تم رفض وصل الدفع للطلب #${orderNumber}`
          : `تمت إعادة حالة الدفع للمراجعة للطلب #${orderNumber}`
    );
  };

  const handleDeleteLandingPage = async (pageId: string) => {
    const res = await storage.deleteLandingPage(pageId);
    if (res.success) {
      await loadData();
      showToast('تم حذف صفحة الهبوط');
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر الحذف'));
    }
  };

  const handleRestockPage = async (pageId: string, addCount: number) => {
    const page = landingPages.find(p => p.id === pageId);
    if (!page) return;
    const res = await storage.saveLandingPage({ ...page, stock: page.stock + addCount });
    if (res.success) {
      await loadData();
      showToast(`تم تزويد المخزون بـ +${addCount} قطع بنجاح`);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    newStatus: OrderStatus,
    note?: string,
    trackingCode?: string,
    courierMeta?: { provider?: string; labelUrl?: string },
    options?: { skipAutoCourier?: boolean }
  ) => {
    if (!store?.id) return;
    const res = await storage.updateOrderStatus(orderId, newStatus, note, trackingCode, courierMeta, store.id);
    if (res.success) {
      const [updatedOrders, updatedPages] = await Promise.all([
        storage.getOrders(store.id),
        storage.getLandingPages(store.id)
      ]);
      setOrders(updatedOrders);
      setLandingPages(updatedPages);
      const updatedOrder = updatedOrders.find(o => o.id === orderId);
      if (selectedOrder && selectedOrder.id === orderId && updatedOrder) {
        setSelectedOrder(updatedOrder);
      }
      if (updatedOrder) {
        recentSitePushRef.current[updatedOrder.orderNumber.toUpperCase()] = Date.now();
        const lp = updatedPages.find(p => p.id === updatedOrder.landingPageId);
        const webhook = lp?.integrations?.googleSheetWebhook?.trim() || store.googleSheetWebhook?.trim();
        updateOrderInGoogleSheet(webhook, {
          orderId: updatedOrder.orderNumber,
          statusLabel: ORDER_STAGE_LABELS[updatedOrder.status],
          trackingCode: updatedOrder.trackingCode || trackingCode || ''
        });
        if (newStatus === 'confirmed' && apiConfig?.pixelPurchaseOnlyOnConfirmed) {
          void sendConfirmedOrderPurchaseCapi(updatedOrder, apiConfig);
        }
      }
      showToast(
        newStatus === 'cancelled'
          ? 'تم تحديث الطلب كملغى/مرتجع وإرجاع الكمية إلى المخزون (والمقاس/اللون) تلقائياً'
          : 'تم تحديث حالة الطلب بنجاح'
      );

      // Optional automated WhatsApp dispatch on Shipping upgrade
      if (
        newStatus === 'shipping' &&
        updatedOrder &&
        apiConfig?.whatsappProvider &&
        apiConfig.whatsappProvider !== 'none' &&
        apiConfig.whatsappAutoSendOnShipping
      ) {
        const waMsg = buildAutoOrderTextMessage(
          store.name,
          updatedOrder,
          'shipping',
          apiConfig.whatsappShippingTemplate
        );
        const waRes = await sendWhatsAppViaApi(
          {
            storeId: store.id,
            phone: updatedOrder.customerPhone,
            message: waMsg,
            orderNumber: updatedOrder.orderNumber,
            customerName: updatedOrder.customerName,
            status: updatedOrder.status,
            trackingCode: updatedOrder.trackingCode,
            total: updatedOrder.total
          },
          apiConfig
        );
        const updatedCfg = await storage.appendApiDiagnosticLog(store, {
          id: `log_${Date.now()}`,
          timestamp: new Date().toISOString(),
          service: 'whatsapp',
          action: 'auto_shipping',
          status: waRes.ok ? 'success' : 'error',
          orderNumber: updatedOrder.orderNumber,
          message: `إرسال شحن آلي للطلب #${updatedOrder.orderNumber}: ${waRes.message}`,
          latencyMs: waRes.latencyMs
        });
        setApiConfig(updatedCfg);
      }

      // Auto-generate post-delivery verified review invite link (and optionally dispatch via WhatsApp API)
      if (newStatus === 'delivered' && updatedOrder) {
        const lpForReview = updatedPages.find(p => p.id === updatedOrder.landingPageId);
        void createPostDeliveryReviewLink({
          store,
          order: updatedOrder,
          landingPage: lpForReview
        })
          .then(async revLinkRes => {
            if (!revLinkRes.ok || !revLinkRes.reviewUrl) return;
            setReviewInvites(prev => {
              const filtered = prev.filter(
                i => i.orderNumber.toUpperCase() !== updatedOrder.orderNumber.toUpperCase()
              );
              return [
                {
                  orderNumber: updatedOrder.orderNumber,
                  reviewUrl: revLinkRes.reviewUrl!,
                  submitted: Boolean(revLinkRes.alreadySubmitted)
                },
                ...filtered
              ];
            });

            if (
              apiConfig?.reviewAutoSendWhatsApp &&
              apiConfig.whatsappProvider &&
              apiConfig.whatsappProvider !== 'none'
            ) {
              const productName =
                lpForReview?.title ||
                updatedOrder.items?.[0]?.title ||
                updatedOrder.bundleLabel ||
                'المنتج';
              const waReviewMsg = buildReviewWhatsAppMessage({
                customerName: updatedOrder.customerName,
                storeName: store.name,
                productName,
                orderNumber: updatedOrder.orderNumber,
                reviewUrl: revLinkRes.reviewUrl,
                template: apiConfig.whatsappReviewTemplate
              });
              const waRes = await sendWhatsAppViaApi(
                {
                  storeId: store.id,
                  phone: updatedOrder.customerPhone,
                  message: waReviewMsg,
                  orderNumber: updatedOrder.orderNumber,
                  customerName: updatedOrder.customerName,
                  status: updatedOrder.status,
                  total: updatedOrder.total
                },
                apiConfig
              );
              const updatedCfg = await storage.appendApiDiagnosticLog(store, {
                id: `log_${Date.now()}`,
                timestamp: new Date().toISOString(),
                service: 'whatsapp',
                action: 'auto_review_invite',
                status: waRes.ok ? 'success' : 'error',
                orderNumber: updatedOrder.orderNumber,
                message: `إرسال رابط تقييم تلقائي للطلب #${updatedOrder.orderNumber}: ${waRes.message}`,
                latencyMs: waRes.latencyMs
              });
              setApiConfig(updatedCfg);
            }
          })
          .catch(() => {});
      }

      // Optional auto-create parcel when confirming or shipping an order without tracking yet
      if (
        !options?.skipAutoCourier &&
        (newStatus === 'confirmed' || newStatus === 'shipping') &&
        updatedOrder &&
        apiConfig?.courierProvider &&
        apiConfig.courierProvider !== 'none' &&
        apiConfig.courierAutoSendOnConfirm !== false &&
        !updatedOrder.trackingCode
      ) {
        await handleSendOrderToCourier(updatedOrder);
      }
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر تحديث الطلب'));
    }
  };

  const handleRefreshReviews = async () => {
    if (!store?.id) return;
    setIsRefreshingReviews(true);
    const res = await fetchStoreCustomerReviews(store.id);
    if (res.ok) {
      setCustomerReviews(res.reviews);
      setReviewInvites(res.invites);
    }
    setIsRefreshingReviews(false);
  };

  const handleModerateCustomerReview = async (
    review: CustomerReviewSubmission,
    nextStatus: CustomerReviewStatus
  ) => {
    if (!store?.id) return;
    const modRes = await moderateStoreCustomerReview(store.id, review.id, nextStatus);
    if (!modRes.ok) {
      showToast(modRes.message || 'تعذر تحديث حالة التقييم');
      return;
    }

    setCustomerReviews(prev =>
      prev.map(r =>
        r.id === review.id
          ? { ...r, status: nextStatus, reviewedAt: new Date().toISOString() }
          : r
      )
    );

    const targetPage =
      landingPages.find(p => p.id === review.landingPageId) ||
      (review.landingPageSlug
        ? landingPages.find(p => p.slug === review.landingPageSlug)
        : undefined);

    if (targetPage) {
      const existingReviews = Array.isArray(targetPage.reviews) ? targetPage.reviews : [];
      const reviewEntryId = `verified_${review.id}`;
      let nextReviews: LandingPageReview[];

      if (nextStatus === 'approved') {
        const verifiedEntry: LandingPageReview = {
          id: reviewEntryId,
          author: review.customerName,
          wilaya: review.wilayaName,
          rating: review.rating,
          comment: review.comment,
          photoUrl: review.photoUrl,
          verifiedOrderNumber: review.orderNumber,
          createdAt: review.submittedAt
        };
        const existsIdx = existingReviews.findIndex(r => r.id === reviewEntryId);
        nextReviews =
          existsIdx >= 0
            ? existingReviews.map((r, i) => (i === existsIdx ? verifiedEntry : r))
            : [verifiedEntry, ...existingReviews];
      } else {
        nextReviews = existingReviews.filter(r => r.id !== reviewEntryId);
      }

      const updatedPage: LandingPage = {
        ...targetPage,
        reviews: nextReviews,
        integrations: {
          ...targetPage.integrations,
          reviews: nextReviews
        }
      };

      const saveRes = await storage.saveLandingPage(updatedPage);
      if (saveRes.success) {
        setLandingPages(prev => prev.map(p => (p.id === updatedPage.id ? updatedPage : p)));
      }
    }

    showToast(
      nextStatus === 'approved'
        ? 'تمت الموافقة ونشر التقييم الموثّق مباشرة في صفحة الهبوط'
        : 'تم إخفاء التقييم من صفحة الهبوط'
    );
  };

  const handleDeleteCustomerReview = async (review: CustomerReviewSubmission) => {
    if (!store?.id) return;
    const delRes = await deleteStoreCustomerReview(store.id, review.id);
    if (!delRes.ok) {
      showToast('تعذر حذف التقييم حالياً');
      return;
    }
    setCustomerReviews(prev => prev.filter(r => r.id !== review.id));

    const targetPage = landingPages.find(p => p.id === review.landingPageId);
    if (targetPage && Array.isArray(targetPage.reviews)) {
      const reviewEntryId = `verified_${review.id}`;
      if (targetPage.reviews.some(r => r.id === reviewEntryId)) {
        const nextReviews = targetPage.reviews.filter(r => r.id !== reviewEntryId);
        const updatedPage: LandingPage = {
          ...targetPage,
          reviews: nextReviews,
          integrations: {
            ...targetPage.integrations,
            reviews: nextReviews
          }
        };
        const saveRes = await storage.saveLandingPage(updatedPage);
        if (saveRes.success) {
          setLandingPages(prev => prev.map(p => (p.id === updatedPage.id ? updatedPage : p)));
        }
      }
    }
    showToast('تم حذف التقييم بنجاح');
  };

  const handleSendOrderToCourier = async (order: Order) => {
    if (!store?.id || !apiConfig || apiConfig.courierProvider === 'none') {
      const msg = 'يرجى اختيار شركة التوصيل وحفظ المفتاح في "إعدادات الـ API" أولاً';
      setLastCourierError({
        orderNumber: order.orderNumber,
        message: msg,
        timestamp: new Date().toISOString()
      });
      showToast(msg);
      return;
    }
    setCourierBusyOrderId(order.id);
    const res = await createCourierParcel(order, apiConfig);
    const nextCfg = await storage.appendApiDiagnosticLog(store, {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
      service: 'courier',
      action: 'create_parcel',
      status: res.ok ? 'success' : 'error',
      orderNumber: order.orderNumber,
      message: `طلب #${order.orderNumber}: ${res.message}`,
      latencyMs: res.latencyMs
    });
    setApiConfig(nextCfg);

    if (res.ok && res.trackingCode) {
      setLastCourierError(null);
      const nextSt: OrderStatus = order.status === 'new' ? 'confirmed' : order.status;
      await handleUpdateOrderStatus(
        order.id,
        nextSt,
        res.message,
        res.trackingCode,
        { provider: apiConfig.courierProvider, labelUrl: res.labelUrl },
        { skipAutoCourier: true }
      );
      showToast(res.message);
    } else {
      setLastCourierError({
        orderNumber: order.orderNumber,
        message: res.message,
        timestamp: new Date().toISOString()
      });
      showToast('تعذر الإرسال إلى شركة التوصيل: ' + res.message);
    }
    setCourierBusyOrderId(null);
  };

  const handlePullCourierStatus = async (order: Order) => {
    if (!store?.id || !apiConfig || apiConfig.courierProvider === 'none' || !order.trackingCode) {
      return;
    }
    setCourierBusyOrderId(order.id);
    const res = await trackCourierParcel(order.trackingCode, apiConfig);
    const nextCfg = await storage.appendApiDiagnosticLog(store, {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
      service: 'courier',
      action: 'track_parcel',
      status: res.ok ? 'success' : 'error',
      orderNumber: order.orderNumber,
      message: `تتبع #${order.orderNumber}: ${res.message}`,
      latencyMs: res.latencyMs
    });
    setApiConfig(nextCfg);

    if (res.ok && res.mappedStatus && res.mappedStatus !== order.status) {
      await handleUpdateOrderStatus(
        order.id,
        res.mappedStatus,
        `تحديث آلي من ${COURIER_PROVIDER_INFO[apiConfig.courierProvider].name}: ${res.courierStatus || ''}`,
        order.trackingCode,
        res.labelUrl ? { provider: apiConfig.courierProvider, labelUrl: res.labelUrl } : undefined,
        { skipAutoCourier: true }
      );
      showToast(`تم تحديث حالة الطلب #${order.orderNumber}: ${res.message}`);
    } else {
      showToast(res.message);
    }
    setCourierBusyOrderId(null);
  };

  const handleSendOrderWhatsAppApi = async (order: Order) => {
    if (!store?.id || !apiConfig || apiConfig.whatsappProvider === 'none') return;
    setCourierBusyOrderId(order.id);
    const msg = buildAutoOrderTextMessage(
      store.name,
      order,
      order.status === 'shipping' ? 'shipping' : 'confirm',
      order.status === 'shipping'
        ? apiConfig.whatsappShippingTemplate
        : apiConfig.whatsappConfirmTemplate
    );
    const res = await sendWhatsAppViaApi(
      {
        storeId: store.id,
        phone: order.customerPhone,
        message: msg,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        status: order.status,
        trackingCode: order.trackingCode,
        total: order.total
      },
      apiConfig
    );
    const nextCfg = await storage.appendApiDiagnosticLog(store, {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
      service: 'whatsapp',
      action: 'manual_send',
      status: res.ok ? 'success' : 'error',
      orderNumber: order.orderNumber,
      message: `إرسال يدوي للطلب #${order.orderNumber}: ${res.message}`,
      latencyMs: res.latencyMs
    });
    setApiConfig(nextCfg);
    showToast(res.message);
    setCourierBusyOrderId(null);
  };

  const handleUpdateOrderDetails = async (params: {
    orderNumber: string;
    offerId?: string;
    bundleLabel?: string;
    wilayaId?: string;
    commune?: string;
    deliveryType?: DeliveryType;
  }): Promise<boolean> => {
    if (!store?.id) return false;
    const res = await storage.updateOrderDetails({ ...params, allowCustomBundle: true });
    if (res.success) {
      const [updatedOrders, updatedPages] = await Promise.all([
        storage.getOrders(store.id),
        storage.getLandingPages(store.id)
      ]);
      setOrders(updatedOrders);
      setLandingPages(updatedPages);
      const found = updatedOrders.find(o => o.orderNumber === params.orderNumber);
      if (selectedOrder && selectedOrder.orderNumber === params.orderNumber && found) {
        setSelectedOrder(found);
      }
      if (res.updated) {
        recentSitePushRef.current[res.updated.orderNumber.toUpperCase()] = Date.now();
        const lp = updatedPages.find(p => p.id === (res.updated?.landingPageId || found?.landingPageId));
        const webhook = lp?.integrations?.googleSheetWebhook?.trim() || store.googleSheetWebhook?.trim();
        updateOrderInGoogleSheet(webhook, {
          orderId: res.updated.orderNumber,
          wilaya: res.updated.wilayaName,
          commune: res.updated.commune,
          deliveryType: res.updated.deliveryType,
          orderDetails: res.updated.bundleLabel,
          shippingCost: res.updated.shippingFee,
          productPrice: res.updated.subtotal
        });
      }
      showToast('تم تحديث تفاصيل العرض والوجهة بنجاح');
      return true;
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر تحديث تفاصيل الطلب'));
      return false;
    }
  };

  const handleSaveApiConfig = async (nextConfig: StoreApiConfig) => {
    const res = await storage.saveStoreApiConfig(nextConfig);
    if (res.success) {
      setApiConfig(nextConfig);
      if (res.needsSqlMigration !== undefined) {
        setNeedsSqlMigration(res.needsSqlMigration);
      }
      await refreshCurrentStore();
      showToast('تم حفظ إعدادات الـ API بنجاح');
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر حفظ إعدادات الـ API'));
    }
  };

  const handleClearDiagnosticLogs = async () => {
    if (!apiConfig) return;
    const cleared: StoreApiConfig = { ...apiConfig, diagnosticLogs: [] };
    await handleSaveApiConfig(cleared);
  };

  const handleSaveAdSpend = async (
    adSpendTotal: number,
    adSpendByPage: Record<string, number>,
    returnShippingCostDzd?: number
  ) => {
    if (!store) return;
    const baseCfg = apiConfig || storage.createDefaultStoreApiConfig(store);
    const nextCfg: StoreApiConfig = {
      ...baseCfg,
      adSpendTotal: Math.max(0, adSpendTotal),
      adSpendByPage,
      ...(returnShippingCostDzd !== undefined
        ? { returnShippingCostDzd: Math.max(0, returnShippingCostDzd) }
        : {})
    };
    const res = await storage.saveStoreApiConfig(nextCfg);
    if (res.success) {
      setApiConfig(nextCfg);
      showToast('تم حفظ مصاريف الإعلانات وتكلفة المرتجع وتحديث الأرباح الصافية');
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر حفظ مصاريف الإعلانات'));
    }
  };

  const handleSaveCallCenterConfig = async (
    patch: Partial<Pick<StoreApiConfig, 'callCenterAgents' | 'orderCallCenter'>>,
    successMsg = 'تم حفظ تحديثات مركز التأكيد بنجاح'
  ) => {
    if (!store) return;
    const baseCfg = apiConfig || storage.createDefaultStoreApiConfig(store);
    const nextCfg: StoreApiConfig = {
      ...baseCfg,
      ...patch
    };
    const res = await storage.saveStoreApiConfig(nextCfg);
    if (res.success) {
      setApiConfig(nextCfg);
      showToast(successMsg);
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر حفظ إعدادات مركز التأكيد'));
    }
  };

  const handleBulkUpdateStatus = async (orderIds: string[], newStatus: OrderStatus, note?: string) => {
    if (!store?.id || orderIds.length === 0) return;
    let successCount = 0;
    const updatedOrderIds: string[] = [];
    for (const orderId of orderIds) {
      const target = orders.find(o => o.id === orderId);
      if (!target || target.status === newStatus) continue;
      const res = await storage.updateOrderStatus(
        orderId,
        newStatus,
        note || `تحديث جماعي للحالة (${ORDER_STAGE_LABELS[newStatus]})`,
        undefined,
        undefined,
        store.id
      );
      if (res.success) {
        successCount += 1;
        updatedOrderIds.push(orderId);
        recentSitePushRef.current[target.orderNumber.toUpperCase()] = Date.now();
        const lp = landingPages.find(p => p.id === target.landingPageId);
        const webhook = lp?.integrations?.googleSheetWebhook?.trim() || store.googleSheetWebhook?.trim();
        updateOrderInGoogleSheet(webhook, {
          orderId: target.orderNumber,
          statusLabel: ORDER_STAGE_LABELS[newStatus],
          trackingCode: target.trackingCode || ''
        });
      }
    }
    if (successCount > 0) {
      const [updatedOrders, updatedPages] = await Promise.all([
        storage.getOrders(store.id),
        storage.getLandingPages(store.id)
      ]);
      setOrders(updatedOrders);
      setLandingPages(updatedPages);
      showToast(`تم تحديث حالة ${successCount} طلبات إلى "${ORDER_STAGE_LABELS[newStatus]}"`);

      if (
        (newStatus === 'confirmed' || newStatus === 'shipping') &&
        apiConfig?.courierProvider &&
        apiConfig.courierProvider !== 'none' &&
        apiConfig.courierAutoSendOnConfirm !== false
      ) {
        const eligibleForCourier = updatedOrders.filter(
          o => updatedOrderIds.includes(o.id) && !o.trackingCode
        );
        if (eligibleForCourier.length > 0) {
          await handleBulkSendToCourier(eligibleForCourier);
        }
      }
    } else {
      showToast('لم يتم تعديل أي طلب (الحالة مطابقة بالفعل)');
    }
  };

  const handleBulkSendToCourier = async (ordersToSend: Order[]): Promise<void> => {
    if (!store?.id || !apiConfig || apiConfig.courierProvider === 'none') {
      showToast('يرجى تفعيل شركة التوصيل في "إعدادات الـ API" أولاً');
      return;
    }
    const eligible = ordersToSend.filter(
      o => !o.trackingCode && (o.status === 'new' || o.status === 'confirmed' || o.status === 'shipping')
    );
    if (eligible.length === 0) {
      showToast('الطلبات المحددة مرسلة بالفعل أو غير مؤهلة للشحن');
      return;
    }

    let sent = 0;
    let failed = 0;
    let lastFailedErr: { orderNumber: string; message: string; timestamp: string } | null = null;
    for (const ord of eligible) {
      setCourierBusyOrderId(ord.id);
      const res = await createCourierParcel(ord, apiConfig);
      const nextCfg = await storage.appendApiDiagnosticLog(store, {
        id: `log_${Date.now()}_${ord.orderNumber}`,
        timestamp: new Date().toISOString(),
        service: 'courier',
        action: 'bulk_create_parcel',
        status: res.ok ? 'success' : 'error',
        orderNumber: ord.orderNumber,
        message: `إرسال جماعي #${ord.orderNumber}: ${res.message}`,
        latencyMs: res.latencyMs
      });
      setApiConfig(nextCfg);

      if (res.ok && res.trackingCode) {
        const nextSt: OrderStatus = ord.status === 'new' ? 'confirmed' : ord.status;
        const stRes = await storage.updateOrderStatus(
          ord.id,
          nextSt,
          res.message,
          res.trackingCode,
          { provider: apiConfig.courierProvider, labelUrl: res.labelUrl },
          store.id
        );
        if (stRes.success) {
          sent += 1;
          recentSitePushRef.current[ord.orderNumber.toUpperCase()] = Date.now();
          const lp = landingPages.find(p => p.id === ord.landingPageId);
          const webhook = lp?.integrations?.googleSheetWebhook?.trim() || store.googleSheetWebhook?.trim();
          updateOrderInGoogleSheet(webhook, {
            orderId: ord.orderNumber,
            statusLabel: ORDER_STAGE_LABELS[nextSt],
            trackingCode: res.trackingCode
          });
        } else {
          failed += 1;
          lastFailedErr = {
            orderNumber: ord.orderNumber,
            message: stRes.error || 'تعذر حفظ رمز التتبع بعد الإنشاء',
            timestamp: new Date().toISOString()
          };
        }
      } else {
        failed += 1;
        lastFailedErr = {
          orderNumber: ord.orderNumber,
          message: res.message,
          timestamp: new Date().toISOString()
        };
      }
    }

    setCourierBusyOrderId(null);
    if (lastFailedErr) {
      setLastCourierError(lastFailedErr);
    } else if (sent > 0) {
      setLastCourierError(null);
    }
    const [updatedOrders, updatedPages] = await Promise.all([
      storage.getOrders(store.id),
      storage.getLandingPages(store.id)
    ]);
    setOrders(updatedOrders);
    setLandingPages(updatedPages);
    showToast(
      failed === 0
        ? `تم إرسال ${sent} طرود إلى ${COURIER_PROVIDER_INFO[apiConfig.courierProvider].name} بنجاح`
        : `تم إرسال ${sent} طرود بنجاح، وتعذر إرسال ${failed} طلبات: ${lastFailedErr?.message || ''}`
    );
  };

  const handleDeleteOrders = async (orderIds: string[]): Promise<void> => {
    if (!store?.id || orderIds.length === 0) return;
    const idSet = new Set(orderIds);
    const targets = orders.filter(o => idSet.has(o.id));
    if (targets.length === 0) return;

    const res = await storage.deleteOrders(store.id, orderIds);
    if (!res.success) {
      if (res.needsSqlMigration) {
        setOrdersNeedsSql(true);
      }
      showToast('خطأ: ' + (res.error || 'تعذر حذف الطلبات'));
      return;
    }
    setOrdersNeedsSql(false);

    storage.rememberDeletedSheetOrderNumbers(
      store.id,
      targets.map(o => o.orderNumber)
    );

    // Best-effort removal from Google Sheet as well (for updated Apps Script deployments)
    targets.forEach(target => {
      const lp = landingPages.find(p => p.id === target.landingPageId);
      const webhook =
        lp?.integrations?.googleSheetWebhook?.trim() ||
        apiConfig?.googleSheetWebhook?.trim() ||
        store.googleSheetWebhook?.trim();
      if (webhook) {
        void deleteOrderInGoogleSheet(webhook, target.orderNumber);
      }
    });

    setOrders(prev => prev.filter(o => !idSet.has(o.id)));
    if (selectedOrder && idSet.has(selectedOrder.id)) {
      setSelectedOrder(null);
    }

    try {
      const refreshedOrders = await storage.getOrders(store.id);
      setOrders(refreshedOrders);
    } catch {
      // keep optimistic removal
    }

    showToast(
      targets.length === 1
        ? `تم حذف الطلب #${targets[0].orderNumber} نهائياً`
        : `تم حذف ${targets.length} طلبات نهائياً`
    );
  };

  const handleSaveAntiFraudConfig = async (
    patch: Partial<
      Pick<
        StoreApiConfig,
        | 'antiFraudEnabled'
        | 'duplicateWindowHours'
        | 'dailyMaxOrdersPerPhone'
        | 'autoFlagReturnsThreshold'
        | 'blacklistedPhones'
        | 'blacklistedIps'
        | 'requirePhoneConfirm'
        | 'pixelPurchaseOnlyOnConfirmed'
      >
    >,
    successMsg = 'تم حفظ إعدادات الحماية من الطلبات الوهمية والمكررة'
  ) => {
    if (!store) return;
    const baseCfg = apiConfig || storage.createDefaultStoreApiConfig(store);
    const nextCfg: StoreApiConfig = { ...baseCfg, ...patch };
    const res = await storage.saveStoreApiConfig(nextCfg);
    if (res.success) {
      setApiConfig(nextCfg);
      showToast(successMsg);
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر حفظ إعدادات الحماية'));
    }
  };

  const handleSaveSettings = async (
    updated: Store,
    apiExtras?: Pick<
      StoreApiConfig,
      | 'promoCodesEnabled'
      | 'promoCoupons'
      | 'whatsappConfirmTemplate'
      | 'whatsappShippingTemplate'
      | 'faviconUrl'
      | 'storefrontStyle'
      | 'instagramUrl'
      | 'tiktokUrl'
      | 'facebookUrl'
    >
  ) => {
    const res = await storage.saveStore(updated);
    if (res.success) {
      setDomainNeedsSql(Boolean(res.needsDomainSql));
      const baseCfg = apiConfig || storage.createDefaultStoreApiConfig(updated);
      const syncedCfg: StoreApiConfig = {
        ...baseCfg,
        ...(apiExtras || {}),
        metaPixelId: updated.defaultPixelId || baseCfg.metaPixelId,
        googleSheetWebhook: updated.googleSheetWebhook || baseCfg.googleSheetWebhook
      };
      await storage.saveStoreApiConfig(syncedCfg);
      setApiConfig(syncedCfg);
      await refreshCurrentStore();
      applyBrowserBranding({
        title: updated.name,
        iconUrl: syncedCfg.faviconUrl || updated.logoUrl
      });
      showToast(
        res.needsDomainSql
          ? 'تم حفظ الإعدادات؛ يرجى تشغيل كود تفعيل النطاق مرة واحدة في قاعدة البيانات لحفظ النطاق الخاص.'
          : 'تم حفظ إعدادات المتجر بنجاح'
      );
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر حفظ الإعدادات'));
    }
  };

  const handleSaveStoreExtras = async (
    patch: Partial<
      Pick<
        StoreApiConfig,
        | 'promoCodesEnabled'
        | 'promoCoupons'
        | 'whatsappConfirmTemplate'
        | 'whatsappShippingTemplate'
        | 'whatsappAbandonedTemplate'
        | 'whatsappReviewTemplate'
        | 'reviewAutoSendWhatsApp'
        | 'faviconUrl'
        | 'storefrontStyle'
        | 'instagramUrl'
        | 'tiktokUrl'
        | 'facebookUrl'
      >
    >,
    successMsg = 'تم التحديث بنجاح'
  ) => {
    if (!store) return;
    const baseCfg = apiConfig || storage.createDefaultStoreApiConfig(store);
    const nextCfg: StoreApiConfig = { ...baseCfg, ...patch };
    const res = await storage.saveStoreApiConfig(nextCfg);
    if (res.success) {
      setApiConfig(nextCfg);
      showToast(successMsg);
    } else {
      showToast('خطأ: ' + (res.error || 'تعذر حفظ التعديلات'));
    }
  };

  const resolveAbandonedWebhook = (landingPageId?: string) => {
    const lp = landingPageId ? landingPages.find(p => p.id === landingPageId) : undefined;
    return (
      lp?.integrations?.googleSheetWebhook?.trim() ||
      apiConfig?.googleSheetWebhook?.trim() ||
      store?.googleSheetWebhook?.trim() ||
      ''
    );
  };

  const handleUpdateAbandonedStatus = async (
    item: AbandonedOrder,
    nextStatus: AbandonedOrderStatus
  ) => {
    if (!store?.id) return;
    abandonedMutationEpochRef.current += 1;
    const webhook = resolveAbandonedWebhook(item.landingPageId);
    const contactedAt =
      nextStatus === 'contacted' ? new Date().toISOString() : item.contactedAt;
    setAbandonedOrders(prev =>
      prev.map(a =>
        a.id === item.id || a.sessionId === item.sessionId
          ? { ...a, status: nextStatus, contactedAt, updatedAt: new Date().toISOString() }
          : a
      )
    );
    await storage.updateAbandonedOrder(
      store.id,
      { id: item.id, sessionId: item.sessionId },
      { status: nextStatus, contactedAt },
      webhook
    );
    abandonedMutationEpochRef.current += 1;
    showToast(`تم تحديث الحالة إلى «${ABANDONED_STAGE_LABELS[nextStatus]}»`);
  };

  const handleDeleteAbandonedOrders = async (items: AbandonedOrder[]) => {
    if (!store?.id || items.length === 0) return;
    abandonedMutationEpochRef.current += 1;
    const removeIds = new Set(items.map(i => i.id));
    const removeSessions = new Set(items.map(i => i.sessionId));
    setAbandonedOrders(prev =>
      prev.filter(a => !removeIds.has(a.id) && !removeSessions.has(a.sessionId))
    );
    const defaultWebhook = resolveAbandonedWebhook(items[0]?.landingPageId);
    await storage.deleteAbandonedOrders(
      store.id,
      items.map(i => ({ id: i.id, sessionId: i.sessionId })),
      defaultWebhook
    );
    abandonedMutationEpochRef.current += 1;
    showToast(
      items.length === 1
        ? 'تم حذف الطلب المتروك نهائياً'
        : `تم حذف ${items.length} طلبات متروكة نهائياً`
    );
  };

  const handleSyncAbandonedWithSheet = async () => {
    if (!store?.id) return;
    setIsSyncingAbandoned(true);
    setLastAbandonedSyncError(null);
    try {
      const latest = await storage.getAbandonedOrders(store.id);
      setAbandonedOrders(latest.items);
      setAbandonedNeedsSql(Boolean(latest.needsSqlMigration));

      const webhook = resolveAbandonedWebhook();
      if (!webhook) {
        showToast('تم تحديث الطلبات المتروكة من المتجر');
        return;
      }

      const sheetRes = await fetchAbandonedOrdersFromGoogleSheet(webhook);
      if (!sheetRes.ok) {
        setLastAbandonedSyncError(
          sheetRes.error || 'تعذر قراءة ورقة الطلبات المتروكة من غوغل شيت'
        );
        return;
      }
      if (sheetRes.scriptVersion < 4) {
        setLastAbandonedSyncError(
          'للمزامنة مع ورقة الطلبات المتروكة المستقلة في غوغل شيت، يرجى تحديث سكريبت غوغل إلى الإصدار الجديد ثم إعادة النشر.'
        );
        return;
      }

      const imported = await storage.mergeAbandonedFromSheet(
        store.id,
        sheetRes.rows,
        latest.items
      );
      if (imported > 0) {
        const refreshed = await storage.getAbandonedOrders(store.id);
        setAbandonedOrders(refreshed.items);
        showToast(`تم استيراد ${imported} طلب متروك جديد من ورقة غوغل شيت`);
      } else {
        showToast(`تمت المزامنة بنجاح (${sheetRes.rows.length} سجل في ورقة الطلبات المتروكة)`);
      }
    } catch {
      setLastAbandonedSyncError('تعذر الاتصال بورقة الطلبات المتروكة حالياً');
    } finally {
      setIsSyncingAbandoned(false);
    }
  };

  const handleConvertAbandonedToOrder = async (
    payload: ConvertAbandonedPayload
  ): Promise<{ success: boolean; error?: string }> => {
    if (!store?.id) return { success: false, error: 'المتجر غير متاح' };

    const placeRes = await storage.placeOrder({
      storeId: store.id,
      landingPageId: payload.landingPageId,
      offerId: payload.offerId,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      wilayaId: payload.wilayaId,
      wilayaName: payload.wilayaName,
      commune: payload.commune,
      deliveryType: payload.deliveryType,
      address: `${payload.wilayaName} - ${payload.commune}${
        payload.deliveryType === 'stop' ? ' (مكتب الشحن Stop Desk)' : ''
      }`,
      variantLabel: payload.abandoned.variantLabel || undefined,
      antiBot: { honeypot: '', fillTimeMs: 5000 }
    });

    if (!placeRes.success || !placeRes.order) {
      return {
        success: false,
        error: placeRes.error || 'تعذر إنشاء الطلب من السجل المتروك'
      };
    }

    const createdOrder = placeRes.order;
    let finalStatus: OrderStatus = createdOrder.status;

    if (payload.confirmImmediately && createdOrder.status !== 'confirmed') {
      const upRes = await storage.updateOrderStatus(
        createdOrder.id,
        'confirmed',
        'تم تأكيد الطلب وتحويله من قسم الطلبات المتروكة',
        undefined,
        undefined,
        store.id
      );
      if (upRes.success) {
        finalStatus = 'confirmed';
      }
    }

    // Push newly converted order to main "Orders" Google Sheet
    const lp = landingPages.find(p => p.id === payload.landingPageId);
    const webhook = resolveAbandonedWebhook(payload.landingPageId);
    const offer = lp?.offers.find(o => o.id === payload.offerId);
    const bundleDetails = `${offer?.title || createdOrder.bundleLabel || lp?.title || 'طلب مسترجع'}${
      payload.abandoned.variantLabel ? ` (${payload.abandoned.variantLabel})` : ''
    }${offer?.quantity ? ` (الكمية: ${offer.quantity})` : ''}`;

    recentSitePushRef.current[createdOrder.orderNumber.toUpperCase()] = Date.now();
    sendOrderToGoogleSheet(webhook, {
      orderId: createdOrder.orderNumber,
      fullName: payload.customerName,
      phone: payload.customerPhone,
      wilaya: payload.wilayaName,
      commune: payload.commune,
      deliveryType: payload.deliveryType,
      orderDetails: bundleDetails,
      shippingCost: createdOrder.shippingFee,
      productPrice: createdOrder.subtotal,
      totalPrice: createdOrder.total,
      statusLabel: ORDER_STAGE_LABELS[finalStatus]
    });

    // Mark abandoned session recovered & remove from "الطلبات المتروكة" sheet
    abandonedMutationEpochRef.current += 1;
    await storage.updateAbandonedOrder(
      store.id,
      { id: payload.abandoned.id, sessionId: payload.abandoned.sessionId },
      { status: 'recovered', recoveredOrderNumber: createdOrder.orderNumber },
      webhook
    );

    const [updatedOrders, updatedPages, updatedAbandoned] = await Promise.all([
      storage.getOrders(store.id),
      storage.getLandingPages(store.id),
      storage.getAbandonedOrders(store.id)
    ]);
    abandonedMutationEpochRef.current += 1;
    setOrders(updatedOrders);
    setLandingPages(updatedPages);
    setAbandonedOrders(updatedAbandoned.items);

    showToast(`تم تحويل الطلب المتروك بنجاح إلى الطلب #${createdOrder.orderNumber}`);
    return { success: true };
  };

  const handleInitialStoreSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    setIsSettingUp(true);
    const res = await setupPrivateStore({
      storeName: setupStoreName,
      subdomain: setupSubdomain,
      phone: setupPhone,
      customDomain: setupCustomDomain
    });
    setIsSettingUp(false);
    if (!res.success) {
      setSetupError(res.error || 'تعذر إنشاء المتجر');
    }
  };

  // Protected route in Supabase mode
  if (isSupabaseMode && !currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6 text-center">
        {loginModalOpen && (
          <Suspense fallback={null}>
            <LoginModal
              isOpen={loginModalOpen}
              initialMode={loginModalMode}
              onClose={() => setLoginModalOpen(false)}
              onSuccess={() => setLoginModalOpen(false)}
            />
          </Suspense>
        )}
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            لوحة إدارة متجرك الإلكتروني
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            سجّل الدخول بحسابك أو أنشئ حساباً جديداً مجاناً لبدء متجرك وصفحات الهبوط في دقائق.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setLoginModalMode('owner');
                setLoginModalOpen(true);
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md cursor-pointer"
            >
              تسجيل الدخول (مالك أو موظف)
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginModalMode('register');
                setLoginModalOpen(true);
              }}
              className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 cursor-pointer"
            >
              إنشاء حساب متجر جديد (تجربة 14 يوماً مجاناً)
            </button>
            <button
              type="button"
              onClick={() => onGoToStorefront()}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-semibold cursor-pointer"
            >
              العودة إلى المتجر
            </button>
          </div>
        </div>
      </div>
    );
  }

  // First-time store initialization in Supabase mode
  if (isSupabaseMode && !isAuthLoading && !store) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center mx-auto">
              <StoreIcon className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold">تهيئة متجرك الخاص</h2>
            <p className="text-xs text-slate-500">أدخل الاسم الأولي لمتجرك لتفعيل منشئ صفحات الهبوط</p>
          </div>
          {setupError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {setupError}
            </div>
          )}
          <form onSubmit={handleInitialStoreSetup} className="space-y-3">
            <div>
              <label className="block text-xs font-bold mb-1">اسم المتجر</label>
              <input
                type="text"
                required
                value={setupStoreName}
                onChange={e => setSetupStoreName(e.target.value)}
                placeholder="مثال: متجر النخبة"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">معرف المتجر (بالإنجليزية)</label>
              <input
                type="text"
                dir="ltr"
                required
                value={setupSubdomain}
                onChange={e => setSetupSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                placeholder="my-store"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">رقم الهاتف / واتساب</label>
              <input
                type="text"
                dir="ltr"
                required
                value={setupPhone}
                onChange={e => setSetupPhone(e.target.value)}
                placeholder="0550123456"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">النطاق الخاص المستقل (اختياري)</label>
              <input
                type="text"
                dir="ltr"
                value={setupCustomDomain}
                onChange={e => setSetupCustomDomain(e.target.value)}
                placeholder="myshop.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                يمكنك تركه فارغاً الآن وإضافته لاحقاً من إعدادات المتجر.
              </p>
            </div>
            <button
              type="submit"
              disabled={isSettingUp}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              {isSettingUp ? 'جارٍ الإنشاء وتجهيز الصفحات...' : 'حفظ وفتح لوحة التحكم'}
            </button>
          </form>
          <button
            type="button"
            onClick={() => enableDemoPreview(true)}
            className="w-full py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-bold cursor-pointer"
          >
            تشغيل الوضع التجريبي المباشر (بدون قاعدة بيانات)
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full py-2 text-center text-xs text-slate-400 hover:text-rose-500 font-semibold cursor-pointer"
          >
            تسجيل الخروج ({currentUser?.email})
          </button>
        </div>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <span className="text-xs text-slate-500 font-bold">جارٍ تحميل لوحة المتجر...</span>
        </div>
      </div>
    );
  }

  const allNavItems: Array<{
    id: DashboardTabId;
    label: string;
    icon: any;
    badge?: number;
  }> = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'pages', label: 'صفحات الهبوط', icon: Layers, badge: landingPages.length },
    {
      id: 'orders',
      label: 'الطلبات والشحن',
      icon: ShoppingBag,
      badge: orders.filter(o => o.status === 'new').length
    },
    {
      id: 'abandoned',
      label: 'الطلبات المتروكة',
      icon: UserX,
      badge: abandonedOrders.filter(a => a.status === 'new').length
    },
    {
      id: 'reviews',
      label: 'تقييمات الزبائن',
      icon: Star,
      badge: customerReviews.filter(r => r.status === 'pending').length
    },
    { id: 'customers', label: 'سجل الزبائن', icon: Users },
    { id: 'api', label: 'الدفع والربط البرمجي', icon: Plug },
    { id: 'billing', label: 'الاشتراك والفوترة', icon: CreditCard },
    { id: 'team', label: 'الفريق والصلاحيات', icon: UserCog, badge: activeTeamCount },
    { id: 'settings', label: 'الإعدادات والتوصيل', icon: Settings }
  ];

  const allowedTabsForRole: Record<typeof staffRole, DashboardTabId[]> = {
    owner: [
      'overview',
      'pages',
      'orders',
      'abandoned',
      'reviews',
      'customers',
      'api',
      'billing',
      'team',
      'settings'
    ],
    order_confirmer: ['orders', 'abandoned'],
    catalog_manager: ['pages']
  };

  const navItems = allNavItems.filter(item => allowedTabsForRole[staffRole].includes(item.id));
  const isStoreSuspended =
    livePlatformStore?.status === 'suspended' || store.status === 'suspended';
  const suspensionReasonText =
    livePlatformStore?.suspendedReason ||
    store.suspendedReason ||
    'تم إيقاف هذا المتجر مؤقتاً من طرف إدارة المنصة.';
  const currentMonthStart = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1
  ).getTime();
  const currentMonthlyOrdersCount = orders.filter(
    o => new Date(o.createdAt).getTime() >= currentMonthStart
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row transition-colors">
      {loginModalOpen && (
        <Suspense fallback={null}>
          <LoginModal
            isOpen={loginModalOpen}
            onClose={() => setLoginModalOpen(false)}
            onSuccess={() => setLoginModalOpen(false)}
          />
        </Suspense>
      )}

      {toastMessage && (
        <div className="fixed bottom-5 left-5 z-50 p-4 rounded-xl bg-slate-900 text-white dark:bg-emerald-600 shadow-2xl flex items-center gap-2.5 text-xs font-bold border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col justify-between w-64 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-5 shrink-0">
        <div className="space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div
              className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-white font-bold shadow-md shrink-0"
              style={{ backgroundColor: store.brandColor || '#754b2d' }}
            >
              {store.logoUrl ? (
                <img
                  src={store.logoUrl}
                  alt={store.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                store.name.slice(0, 1)
              )}
            </div>
            <div className="truncate">
              <h2 className="font-bold text-sm truncate">{store.name}</h2>
              <div className="text-[11px] text-slate-400 truncate">
                {staffRole === 'order_confirmer'
                  ? 'وضع موظف تأكيد الطلبات'
                  : staffRole === 'catalog_manager'
                    ? 'وضع مدير صفحات الهبوط'
                    : activePlan.name}
              </div>
            </div>
          </div>

          <button
            onClick={() => onGoToStorefront()}
            className="w-full py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-between border border-slate-200 dark:border-slate-700/60 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <StoreIcon className="w-3.5 h-3.5 text-emerald-600" />
              <span>معاينة المتجر والصفحات</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </button>

          <PWAInstallButton
            context="merchant"
            variant="sidebar"
            appName={store.name}
            showManualGuideFallback
          />

          <nav className="space-y-1.5 pt-2">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1.5 rounded-full text-[10px] font-mono tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                {(activeStaffMember?.name || currentUser?.name || store.name)[0]}
              </div>
              <div className="truncate">
                <div className="text-xs font-bold truncate">
                  {activeStaffMember?.name || currentUser?.name || store.name}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {activeStaffMember
                    ? activeStaffMember.email
                    : isSupabaseMode
                      ? currentUser?.email
                      : 'وضع محلي تجريبي'}
                </div>
              </div>
            </div>
            <ThemeToggle />
          </div>

          {staffRole !== 'owner' ? (
            <button
              type="button"
              onClick={() => void clearStaffSession()}
              className="w-full py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              إنهاء جلسة الموظف
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              className="w-full py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>دخول بحساب موظف</span>
            </button>
          )}

          {isSupabaseMode && (
            <button
              onClick={logout}
              className="w-full py-1.5 text-center text-xs text-slate-400 hover:text-rose-500 font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0 pb-16 md:pb-6">
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="text-base font-extrabold">
              {navItems.find(i => i.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton
              context="merchant"
              variant="header"
              appName={store.name}
              showManualGuideFallback
            />
            <button
              onClick={() => onGoToStorefront()}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <StoreIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">معاينة واجهة المتجر</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </header>

        {isStoreSuspended && (
          <div className="bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900 px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-black">تنبيه: متجرك موقوف مؤقتاً حالياً ولا يظهر للزبائن.</span>{' '}
                <span>السبب: {suspensionReasonText}</span>
              </div>
            </div>
            {staffRole === 'owner' && (
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                مراجعة الاشتراك
              </button>
            )}
          </div>
        )}

        {mobileMenuOpen && (
          <div className="md:hidden p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-2">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-xl text-xs font-bold ${
                    isActive ? 'bg-emerald-600 text-white' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                </button>
              );
            })}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <PWAInstallButton
                context="merchant"
                variant="sidebar"
                appName={store.name}
                showManualGuideFallback
              />
            </div>
          </div>
        )}

        <div className="p-4 sm:p-8 flex-1">
          {isDataLoading && (
            <div className="p-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
              <p className="text-xs text-slate-500">جارٍ تحميل بيانات المتجر...</p>
            </div>
          )}

          {loadError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{loadError}</span>
              </div>
              <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">
                إعادة المحاولة
              </button>
            </div>
          )}

          {!isDataLoading && (
            <Suspense
              fallback={
                <div className="p-12 text-center space-y-3">
                  <Loader2 className="w-7 h-7 text-emerald-600 animate-spin mx-auto" />
                  <p className="text-xs text-slate-500">جارٍ تحميل القسم...</p>
                </div>
              }
            >
              {activeTab === 'overview' && staffRole === 'owner' && (
                <OverviewTab
                  store={store}
                  orders={orders}
                  landingPages={landingPages}
                  abandonedOrders={abandonedOrders}
                  customerReviews={customerReviews}
                  apiConfig={apiConfig}
                  onSaveAdSpend={handleSaveAdSpend}
                  onSelectOrder={ord => {
                    setSelectedOrder(ord);
                    setActiveTab('orders');
                  }}
                  onGoToPages={() => setActiveTab('pages')}
                  onGoToOrders={() => setActiveTab('orders')}
                  onGoToAbandoned={() => setActiveTab('abandoned')}
                  onGoToReviews={() => setActiveTab('reviews')}
                  onGoToCustomers={() => setActiveTab('customers')}
                  onQuickUpdateOrderStatus={(orderId, newStatus, note) =>
                    handleUpdateOrderStatus(orderId, newStatus, note)
                  }
                  onRestockPage={handleRestockPage}
                />
              )}

              {activeTab === 'pages' &&
                (staffRole === 'owner' || staffRole === 'catalog_manager') && (
                  <LandingPagesTab
                    storeId={store.id}
                    storeCustomDomain={store.customDomain}
                    storeSubdomain={store.subdomain}
                    landingPages={landingPages}
                    onSaveLandingPage={handleSaveLandingPage}
                    onDeleteLandingPage={handleDeleteLandingPage}
                    onPreviewPage={slug => onGoToStorefront(slug)}
                  />
                )}

              {activeTab === 'orders' &&
                (staffRole === 'owner' || staffRole === 'order_confirmer') && (
                  <OrdersTab
                    store={store}
                    orders={orders}
                    landingPages={landingPages}
                    apiConfig={apiConfig}
                    teamMembers={teamMembers}
                    activeStaffMember={activeStaffMember}
                    onSaveCallCenterConfig={handleSaveCallCenterConfig}
                    courierBusyOrderId={courierBusyOrderId}
                    lastCourierError={lastCourierError}
                    onDismissCourierError={() => setLastCourierError(null)}
                    onGoToApiConfig={staffRole === 'owner' ? () => setActiveTab('api') : undefined}
                    onUpdateStatus={handleUpdateOrderStatus}
                    onBulkUpdateStatus={handleBulkUpdateStatus}
                    onBulkSendToCourier={handleBulkSendToCourier}
                    onDeleteOrders={staffRole === 'owner' ? handleDeleteOrders : undefined}
                    onSaveAntiFraudConfig={
                      staffRole === 'owner' ? handleSaveAntiFraudConfig : undefined
                    }
                    onUpdateOrderDetails={handleUpdateOrderDetails}
                    onSendOrderToCourier={handleSendOrderToCourier}
                    onPullCourierStatus={handlePullCourierStatus}
                    onSendOrderWhatsAppApi={handleSendOrderWhatsAppApi}
                    onVerifyOrderPayment={handleVerifyOrderPayment}
                    hideFinancials={staffRole === 'order_confirmer'}
                    onSyncFromGoogleSheet={() =>
                      syncOrdersWithGoogleSheets(
                        orders,
                        landingPages,
                        true,
                        apiConfig?.googleSheetWebhook
                      )
                    }
                    isSyncingSheet={isSyncingSheet}
                    lastSheetSyncError={lastSheetSyncError}
                    onDismissSheetSyncError={() => setLastSheetSyncError(null)}
                    ordersNeedsSql={ordersNeedsSql}
                    onDismissOrdersSql={() => setOrdersNeedsSql(false)}
                    selectedOrder={selectedOrder}
                    onSelectOrder={setSelectedOrder}
                  />
                )}

              {activeTab === 'abandoned' &&
                (staffRole === 'owner' || staffRole === 'order_confirmer') && (
                  <AbandonedOrdersTab
                    store={store}
                    abandonedOrders={abandonedOrders}
                    landingPages={landingPages}
                    apiConfig={apiConfig}
                    isLoading={isDataLoading}
                    isSyncingSheet={isSyncingAbandoned}
                    lastSyncError={lastAbandonedSyncError}
                    needsSqlMigration={abandonedNeedsSql}
                    onDismissSyncError={() => setLastAbandonedSyncError(null)}
                    onDismissSqlNotice={() => setAbandonedNeedsSql(false)}
                    onSyncWithSheet={handleSyncAbandonedWithSheet}
                    onUpdateStatus={handleUpdateAbandonedStatus}
                    onDeleteItems={handleDeleteAbandonedOrders}
                    onConvertToOrder={handleConvertAbandonedToOrder}
                    onSaveReminderTemplate={template =>
                      handleSaveStoreExtras(
                        { whatsappAbandonedTemplate: template },
                        'تم حفظ رسالة تذكير الطلبات المتروكة بنجاح'
                      )
                    }
                    onOpenOrderByNumber={orderNum => {
                      const found = orders.find(
                        o => o.orderNumber.toUpperCase() === orderNum.toUpperCase()
                      );
                      if (found) setSelectedOrder(found);
                      setActiveTab('orders');
                    }}
                  />
                )}

              {activeTab === 'reviews' && staffRole === 'owner' && (
                <ReviewsTab
                  store={store}
                  orders={orders}
                  landingPages={landingPages}
                  apiConfig={apiConfig}
                  reviews={customerReviews}
                  reviewInvites={reviewInvites}
                  isRefreshing={isRefreshingReviews}
                  onRefresh={() => void handleRefreshReviews()}
                  onModerateReview={handleModerateCustomerReview}
                  onDeleteReview={handleDeleteCustomerReview}
                  onSaveReviewSettings={patch =>
                    handleSaveStoreExtras(patch, 'تم حفظ إعدادات تقييمات الزبائن بنجاح')
                  }
                  onPreviewPage={slug => onGoToStorefront(slug)}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'customers' && staffRole === 'owner' && (
                <CustomersTab
                  store={store}
                  orders={orders}
                  abandonedOrders={abandonedOrders}
                  apiConfig={apiConfig}
                  onSaveAntiFraudConfig={handleSaveAntiFraudConfig}
                  onOpenOrder={ord => {
                    setSelectedOrder(ord);
                    setActiveTab('orders');
                  }}
                />
              )}

              {activeTab === 'api' && apiConfig && staffRole === 'owner' && (
                <ApiConfigTab
                  store={store}
                  initialConfig={apiConfig}
                  needsSqlMigration={needsSqlMigration}
                  allowOnlinePayment={activePlan.allowOnlinePayment !== false}
                  onGoToBilling={() => setActiveTab('billing')}
                  onSaveConfig={handleSaveApiConfig}
                  onClearLogs={handleClearDiagnosticLogs}
                />
              )}

              {activeTab === 'billing' && staffRole === 'owner' && (
                <BillingTab
                  store={store}
                  landingPagesCount={landingPages.length}
                  monthlyOrdersCount={currentMonthlyOrdersCount}
                  activeTeamCount={activeTeamCount}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'team' && staffRole === 'owner' && (
                <TeamTab
                  store={store}
                  maxTeamMembers={activePlan.maxTeamMembers ?? 1}
                  onGoToBilling={() => setActiveTab('billing')}
                  onNotify={showToast}
                  onTeamCountChange={setActiveTeamCount}
                />
              )}

              {activeTab === 'settings' && staffRole === 'owner' && (
                <SettingsTab
                  store={store}
                  apiConfig={apiConfig}
                  needsDomainSql={domainNeedsSql}
                  onDismissDomainSql={() => setDomainNeedsSql(false)}
                  onSaveSettings={handleSaveSettings}
                  onSaveStoreExtras={handleSaveStoreExtras}
                />
              )}
            </Suspense>
          )}
        </div>
      </main>
    </div>
  );
};
