import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Check,
  Truck,
  ShieldCheck,
  Zap,
  Globe,
  BarChart3,
  MessageCircle,
  ArrowLeft,
  Store,
  UserPlus,
  LogIn
} from 'lucide-react';
import { DEFAULT_PLATFORM_PLANS } from '../../data/plans';
import { Plan } from '../../types';
import { useAuth } from '../../services/authContext';
import { LoginModal, type AuthModalMode } from './LoginModal';

interface Props {
  initialAuthMode?: AuthModalMode | null;
  onEnterDashboard: () => void;
  onBrowseDemoStore: () => void;
}

export const SaasLandingPage: React.FC<Props> = ({
  initialAuthMode = null,
  onEnterDashboard,
  onBrowseDemoStore
}) => {
  const { currentUser } = useAuth();
  const [plans, setPlans] = useState<Plan[]>(DEFAULT_PLATFORM_PLANS);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(Boolean(initialAuthMode));
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>(initialAuthMode || 'register');

  useEffect(() => {
    let active = true;
    fetch('/api/billing/plans', { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        if (active && data?.ok && Array.isArray(data.plans) && data.plans.length > 0) {
          setPlans(data.plans);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openAuth = (mode: AuthModalMode) => {
    if (currentUser) {
      onEnterDashboard();
      return;
    }
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-white"
      dir="rtl"
    >
      <LoginModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          onEnterDashboard();
        }}
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-black text-base tracking-tight text-white">Bright DZ</span>
              <span className="hidden sm:inline-block mr-2 text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                منصة التجارة الإلكترونية في الجزائر
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {currentUser ? (
              <button
                type="button"
                onClick={onEnterDashboard}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-emerald-600/20 flex items-center gap-2 cursor-pointer"
              >
                <span>الدخول إلى لوحة متجرك</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth('owner')}
                  className="px-3.5 py-2 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-emerald-600/20 flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>افتح متجرك مجاناً</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.16),_transparent_60%)] pointer-events-none" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center relative">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-bold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>تجربة مجانية لمدة 14 يوماً — بدون بطاقة بنكية</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight tracking-tight mb-5">
            أطلق متجرك وصفحات الهبوط في دقائق
            <span className="block text-emerald-400 mt-1">
              وضاعف مبيعاتك في 58 ولاية جزائرية
            </span>
          </h1>
          <p className="max-w-2xl mx-auto text-sm sm:text-base text-slate-300 leading-relaxed mb-8">
            منصة متكاملة صُممت خصيصاً للتجارة الإلكترونية والدفع عند الاستلام في الجزائر: صفحات هبوط
            فائقة السرعة، ربط مباشر مع شركات الشحن (ياليدين، ZR Express، Ecotrack)، تتبع Meta وTikTok
            CAPI، استرجاع الطلبات المتروكة، وبوابة Chargily وبريدي موب.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base shadow-xl shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-5 h-5" />
              <span>أنشئ حسابك وافتح متجرك الآن</span>
            </button>
            <button
              type="button"
              onClick={onBrowseDemoStore}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm sm:text-base transition-all cursor-pointer"
            >
              معاينة متجر نموذجي
            </button>
          </div>
        </div>
      </section>

      {/* Core Features Grid */}
      <section className="py-16 border-t border-slate-900 bg-slate-900/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">
              كل ما تحتاجه لتنمية متجرك في مكان واحد
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              مبنية لتعمل بسرعة فائقة مع إعلانات فيسبوك وتيك توك وبدون أي تعقيد تقني
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Zap,
                title: 'صفحات هبوط جاهزة للتحويل',
                desc: 'نموذج طلب مباشر في نفس الصفحة (COD)، باقات كميات، عروض Order Bump وUpsell، ومخزون مستقل للألوان والمقاسات.'
              },
              {
                icon: Truck,
                title: 'ربط آلي مع شركات الشحن',
                desc: 'إرسال الطرود بضغطة زر إلى Yalidine وZR Express وEcotrack وGuepex وMaystro مع سحب حالات التوصيل والـ Stop Desk.'
              },
              {
                icon: BarChart3,
                title: 'Meta CAPI و TikTok Events',
                desc: 'تتبع دقيق على مستوى الخادم (Server-Side) لتجاوز حظر المتصفحات وتحسين عائد حملاتك الإعلانية.'
              },
              {
                icon: MessageCircle,
                title: 'تأكيد تلقائي وطلبات متروكة',
                desc: 'التقاط الطلبات المتروكة فور كتابة رقم الهاتف، وروابط تأكيد فورية وتنبيهات Telegram وWhatsApp.'
              },
              {
                icon: ShieldCheck,
                title: 'حماية ذكية من الطلبات الوهمية',
                desc: 'فلترة الأرقام الجزائرية، منع التكرار، القائمة السوداء، والدفع الإلكتروني عبر Chargily (الذهبية/CIB) وبريدي موب.'
              },
              {
                icon: Globe,
                title: 'نطاقك الخاص وفريق عملك',
                desc: 'اربط دومينك الخاص (.com / .dz) وأضف موظفي تأكيد الطلبات بصلاحيات مخصصة لكل عضو.'
              }
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="p-6 rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-base text-white mb-2">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Plans */}
      <section className="py-16 border-t border-slate-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">باقات واضحة وبدون عمولة على مبيعاتك</h2>
            <p className="text-xs sm:text-sm text-slate-400">
              ابدأ مجاناً وقم بالترقية في أي وقت عبر بريدي موب أو البطاقة الذهبية (Chargily)
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map(plan => (
              <div
                key={plan.id}
                className={`rounded-3xl p-6 flex flex-col justify-between border ${
                  plan.isPopular
                    ? 'bg-gradient-to-b from-emerald-950/60 to-slate-900 border-emerald-500/60 shadow-2xl shadow-emerald-500/10'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-black text-white">{plan.nameAr}</h3>
                    {plan.isPopular && (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950">
                        الأكثر طلباً
                      </span>
                    )}
                  </div>
                  {plan.taglineAr && (
                    <p className="text-xs text-slate-400 mb-5">{plan.taglineAr}</p>
                  )}
                  <div className="flex items-baseline gap-1.5 mb-6">
                    <span className="text-3xl font-black text-white">
                      {plan.priceDZD === 0 ? 'مجاناً' : `${plan.priceDZD.toLocaleString('en-US')} دج`}
                    </span>
                    {plan.priceDZD > 0 && (
                      <span className="text-xs text-slate-400">/ {plan.billingPeriod}</span>
                    )}
                  </div>

                  <ul className="space-y-2.5 mb-8">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-200">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className={`w-full py-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    plan.isPopular
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20'
                      : 'bg-slate-800 hover:bg-slate-700 text-white'
                  }`}
                >
                  {plan.priceDZD === 0 ? 'ابدأ مجاناً الآن' : `اختر باقة ${plan.nameAr}`}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="py-8 border-t border-slate-900 text-center text-xs text-slate-500 space-y-2">
        <p>© {new Date().getFullYear()} Bright DZ — منصة إنشاء المتاجر الإلكترونية وصفحات الهبوط في الجزائر</p>
        <p>
          <a
            href="/privacy"
            onClick={e => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              window.history.pushState({}, '', '/privacy');
              window.dispatchEvent(new PopStateEvent('popstate'));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-slate-400 hover:text-emerald-400 underline underline-offset-4 transition-colors"
          >
            سياسة الخصوصية وحماية البيانات
          </a>
        </p>
      </footer>
    </div>
  );
};
