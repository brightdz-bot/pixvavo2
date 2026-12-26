/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { AuthProvider, useAuth } from './services/authContext';
import {
  buildLandingPagePath,
  extractLandingSlugFromLocation,
  isPlatformDefaultHost
} from './utils/urlRouting';

const RoleSwitcherBanner = React.lazy(() =>
  import('./components/common/RoleSwitcherBanner').then(m => ({ default: m.RoleSwitcherBanner }))
);
const MerchantDashboard = React.lazy(() =>
  import('./components/merchant/MerchantDashboard').then(m => ({ default: m.MerchantDashboard }))
);
const loadPublicStorefront = () =>
  import('./components/storefront/PublicStorefront').then(m => ({ default: m.PublicStorefront }));
const PublicStorefront = React.lazy(loadPublicStorefront);
const PlatformOwnerDashboard = React.lazy(() =>
  import('./components/owner/PlatformOwnerDashboard').then(m => ({
    default: m.PlatformOwnerDashboard
  }))
);
const OrderConfirmPage = React.lazy(() =>
  import('./components/storefront/OrderConfirmPage').then(m => ({ default: m.OrderConfirmPage }))
);
const ReviewSubmitPage = React.lazy(() =>
  import('./components/storefront/ReviewSubmitPage').then(m => ({ default: m.ReviewSubmitPage }))
);
const SaasLandingPage = React.lazy(() =>
  import('./components/visitor/SaasLandingPage').then(m => ({ default: m.SaasLandingPage }))
);
const PrivacyPolicyPage = React.lazy(() =>
  import('./components/storefront/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage }))
);
import { OfflineIndicator } from './components/common/OfflineIndicator';

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-[#fdfbf7] dark:bg-slate-950 flex items-center justify-center" dir="rtl">
    <div className="flex flex-col items-center gap-3">
      <div className="w-9 h-9 border-4 border-[#754b2d]/20 border-t-[#754b2d] rounded-full animate-spin" />
      <span className="text-xs text-slate-500 font-bold">جارٍ التحميل...</span>
    </div>
  </div>
);

function extractOrderConfirmTokenFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const direct = params.get('confirm_order');
    if (direct && direct.trim()) return direct.trim();
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (pathname === '/confirm-order') {
      const tok = params.get('token');
      if (tok && tok.trim()) return tok.trim();
    }
    return null;
  } catch {
    return null;
  }
}

function extractReviewTokenFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const direct = params.get('review_order');
    if (direct && direct.trim()) return direct.trim();
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (pathname === '/review') {
      const tok = params.get('token');
      if (tok && tok.trim()) return tok.trim();
    }
    return null;
  } catch {
    return null;
  }
}

function getInitialSlugFromUrl(): string | null {
  return extractLandingSlugFromLocation();
}

function isPrivacyRouteFromUrl(): boolean {
  try {
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (pathname === '/privacy' || pathname === '/privacy-policy') return true;
    const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
    return hash === '#/privacy' || hash === '#/privacy-policy';
  } catch {
    return false;
  }
}

function isSaasRouteFromUrl(): { active: boolean; initialAuthMode: 'register' | null } {
  try {
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
    if (pathname === '/register' || pathname === '/signup' || hash === '#/register') {
      return { active: true, initialAuthMode: 'register' };
    }
    if (pathname === '/start' || pathname.startsWith('/start/') || hash === '#/start') {
      return { active: true, initialAuthMode: null };
    }
    return { active: false, initialAuthMode: null };
  } catch {
    return { active: false, initialAuthMode: null };
  }
}

function isAdminRouteFromUrl(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('banana') === '1' || params.get('banana') === 'true') return true;
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (
      pathname === '/banana' ||
      pathname.startsWith('/banana/') ||
      pathname === '/dashboard' ||
      pathname.startsWith('/dashboard/') ||
      pathname === '/login'
    ) {
      return true;
    }
    const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
    return (
      hash === '#/banana' ||
      hash.startsWith('#/banana/') ||
      hash === '#/dashboard' ||
      hash === '#/login'
    );
  } catch {
    return false;
  }
}

function isOwnerRouteFromUrl(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tomato') === '1' || params.get('tomato') === 'true') return true;
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (pathname === '/tomato' || pathname.startsWith('/tomato/')) return true;
    const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
    return hash === '#/tomato' || hash.startsWith('#/tomato/');
  } catch {
    return false;
  }
}

function resolveInitialView(): 'merchant' | 'storefront' | 'owner' | 'saas' | 'privacy' {
  if (isOwnerRouteFromUrl()) return 'owner';
  if (isPrivacyRouteFromUrl()) return 'privacy';
  if (isSaasRouteFromUrl().active) return 'saas';
  if (isAdminRouteFromUrl()) return 'merchant';
  return 'storefront';
}

// Kick off PublicStorefront chunk download immediately in parallel with React boot on storefront routes
if (
  typeof window !== 'undefined' &&
  resolveInitialView() === 'storefront' &&
  !extractOrderConfirmTokenFromUrl() &&
  !extractReviewTokenFromUrl()
) {
  void loadPublicStorefront();
}

function AppContent() {
  const { currentStore, isSupabaseMode, isLoading, currentSubdomain } = useAuth();
  const [initialSlug, setInitialSlug] = useState<string | null>(() => getInitialSlugFromUrl());
  const [confirmOrderToken, setConfirmOrderToken] = useState<string | null>(() =>
    extractOrderConfirmTokenFromUrl()
  );
  const [reviewToken, setReviewToken] = useState<string | null>(() =>
    extractReviewTokenFromUrl()
  );
  const [currentView, setCurrentView] = useState<'merchant' | 'storefront' | 'owner' | 'saas' | 'privacy'>(() =>
    resolveInitialView()
  );
  const [saasAuthMode, setSaasAuthMode] = useState<'register' | null>(
    () => isSaasRouteFromUrl().initialAuthMode
  );
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    // Normalize legacy /admin and /owner paths to clean root storefront /
    try {
      const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (
        pathname === '/admin' ||
        pathname.startsWith('/admin/') ||
        pathname === '/owner' ||
        pathname.startsWith('/owner/')
      ) {
        const url = new URL(window.location.href);
        url.pathname = '/';
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!isLoading && !hasInitializedRef.current) {
      hasInitializedRef.current = true;
      const view = resolveInitialView();
      if (view === 'storefront') {
        setInitialSlug(getInitialSlugFromUrl());
      }
      setSaasAuthMode(isSaasRouteFromUrl().initialAuthMode);
      setCurrentView(view);
    }
  }, [isLoading]);

  useEffect(() => {
    const onPopState = () => {
      setConfirmOrderToken(extractOrderConfirmTokenFromUrl());
      setReviewToken(extractReviewTokenFromUrl());
      const view = resolveInitialView();
      if (view === 'storefront') {
        setInitialSlug(getInitialSlugFromUrl());
      } else {
        setInitialSlug(null);
      }
      setSaasAuthMode(isSaasRouteFromUrl().initialAuthMode);
      setCurrentView(view);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (isLoading && !hasInitializedRef.current) {
    return (
      <div className="min-h-screen bg-[#fdfbf7] flex items-center justify-center" dir="rtl">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-4 border-[#754b2d]/20 border-t-[#754b2d] rounded-full animate-spin" />
          <span className="text-xs text-slate-500 font-bold">جارٍ تحميل المتجر...</span>
        </div>
      </div>
    );
  }

  const handleGoToDashboard = () => {
    setConfirmOrderToken(null);
    setReviewToken(null);
    setInitialSlug(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('p');
      url.pathname = '/dashboard';
      window.history.pushState({}, '', url.toString());
    } catch {
      // ignore
    }
    setCurrentView('merchant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToStorefront = (slug?: string) => {
    setConfirmOrderToken(null);
    setReviewToken(null);
    setInitialSlug(slug || null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('banana');
      url.searchParams.delete('tomato');
      url.searchParams.delete('owner');
      url.searchParams.delete('confirm_order');
      url.searchParams.delete('review_order');
      url.searchParams.delete('token');
      url.searchParams.delete('shop');
      url.searchParams.delete('view');
      url.searchParams.delete('p');
      if (
        !slug &&
        currentStore?.subdomain &&
        currentStore.subdomain !== 'bright-dz' &&
        isPlatformDefaultHost(window.location.hostname)
      ) {
        url.searchParams.set('store', currentStore.subdomain);
      } else {
        url.searchParams.delete('store');
      }
      url.pathname = slug ? buildLandingPagePath(slug) : '/';
      window.history.pushState({}, '', url.toString());
    } catch {
      // ignore
    }
    setCurrentView('storefront');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (confirmOrderToken) {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <OrderConfirmPage
          token={confirmOrderToken}
          onReturnToStore={() => handleGoToStorefront()}
        />
        <OfflineIndicator />
      </Suspense>
    );
  }

  if (reviewToken) {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <ReviewSubmitPage
          token={reviewToken}
          onReturnToStore={slug => handleGoToStorefront(slug)}
        />
        <OfflineIndicator />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans" dir="rtl">
      {!isSupabaseMode && currentView !== 'owner' && currentView !== 'saas' && currentView !== 'privacy' && (
        <Suspense fallback={null}>
          <RoleSwitcherBanner
            currentView={currentView}
            setCurrentView={view => {
              try {
                const url = new URL(window.location.href);
                url.searchParams.delete('banana');
                url.searchParams.delete('tomato');
                url.searchParams.delete('owner');
                url.searchParams.delete('shop');
                url.searchParams.delete('view');
                if (view === 'owner') {
                  url.searchParams.delete('p');
                  url.pathname = '/tomato';
                } else if (view === 'merchant') {
                  url.searchParams.delete('p');
                  url.pathname = '/dashboard';
                } else {
                  url.pathname = '/';
                }
                window.history.pushState({}, '', url.toString());
              } catch {
                // ignore
              }
              if (view === 'storefront') {
                setInitialSlug(null);
              }
              setCurrentView(view);
            }}
          />
        </Suspense>
      )}

      <div className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          {currentView === 'owner' ? (
            <PlatformOwnerDashboard onExitToStorefront={() => handleGoToStorefront()} />
          ) : currentView === 'privacy' ? (
            <PrivacyPolicyPage
              initialStore={currentStore}
              subdomain={currentStore?.subdomain || currentSubdomain}
              onReturnToStore={() => handleGoToStorefront()}
            />
          ) : currentView === 'saas' ? (
            <SaasLandingPage
              initialAuthMode={saasAuthMode}
              onEnterDashboard={handleGoToDashboard}
              onBrowseDemoStore={() => handleGoToStorefront()}
            />
          ) : currentView === 'merchant' ? (
            <MerchantDashboard onGoToStorefront={handleGoToStorefront} />
          ) : (
            <PublicStorefront
              subdomain={currentStore?.subdomain || currentSubdomain}
              initialStore={currentStore}
              initialSlug={initialSlug}
            />
          )}
        </Suspense>
      </div>
      <OfflineIndicator />
    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع' };
  }

  componentDidCatch(error: Error) {
    console.error('App render boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6 text-center"
          dir="rtl"
        >
          <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              تعذر عرض هذه الصفحة مؤقتاً
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </AppErrorBoundary>
  );
}
