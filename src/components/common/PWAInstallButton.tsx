import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  /** 'merchant' shows dashboard-tailored copy; 'storefront' adapts to shopper UI */
  context?: 'merchant' | 'storefront';
  /** Visual placement style */
  variant?: 'header' | 'sidebar' | 'storefront_header' | 'storefront_footer';
  /** Store or app name shown in guide dialog */
  appName?: string;
  /** Locale for bilingual storefront support */
  locale?: 'ar' | 'fr';
  /** Show install button with guided modal even if beforeinstallprompt hasn't fired yet */
  showManualGuideFallback?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  context = 'merchant',
  variant = 'header',
  appName,
  locale = 'ar',
  showManualGuideFallback = false
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  // Never render once running in installed standalone PWA mode
  if (isInstalled || justInstalled) {
    return null;
  }

  // On compact header bars without fallback, only appear when browser prompt or iOS is detected
  if (!isInstallable && !isIOS && !showManualGuideFallback) {
    return null;
  }

  const isFr = locale === 'fr';
  const displayName =
    appName?.trim() ||
    (context === 'merchant'
      ? 'لوحة التاجر'
      : isFr
        ? 'la boutique'
        : 'المتجر');

  const buttonLabel =
    context === 'merchant'
      ? isInstallable
        ? 'تثبيت التطبيق'
        : 'تثبيت على الهاتف'
      : isFr
        ? "Installer l'app"
        : 'تثبيت التطبيق';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) setJustInstalled(true);
      return;
    }
    setShowGuideModal(true);
  };

  const renderTrigger = () => {
    if (variant === 'sidebar') {
      return (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-4 h-4 shrink-0 text-emerald-400 dark:text-white" />
            <span className="truncate">تثبيت كتطبيق هاتف (PWA)</span>
          </span>
          <Download className="w-3.5 h-3.5 shrink-0 opacity-85" />
        </button>
      );
    }

    if (variant === 'storefront_header') {
      return (
        <button
          type="button"
          onClick={() => void handleClick()}
          title={buttonLabel}
          className="px-2.5 sm:px-3 py-2 text-xs font-semibold border border-[color:var(--sf-line)] text-[color:var(--sf-ivory)] hover:border-[color:var(--sf-gold)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          style={{ borderRadius: 'var(--sf-radius-btn)' }}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sf-gold)' }} />
          <span className="hidden sm:inline">{buttonLabel}</span>
        </button>
      );
    }

    if (variant === 'storefront_footer') {
      return (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border border-[color:var(--sf-line-strong)] text-[color:var(--sf-ivory)] hover:border-[color:var(--sf-gold)] transition-colors cursor-pointer"
          style={{ borderRadius: 'var(--sf-radius-btn)' }}
        >
          <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--sf-gold)' }} />
          <span>
            {isFr
              ? `Installer ${displayName} sur votre téléphone`
              : `تثبيت تطبيق ${displayName} على هاتفك`}
          </span>
        </button>
      );
    }

    // Default: merchant header button
    return (
      <button
        type="button"
        onClick={() => void handleClick()}
        className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">{buttonLabel}</span>
      </button>
    );
  };

  return (
    <>
      {renderTrigger()}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          dir={isFr ? 'ltr' : 'rtl'}
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5 text-slate-900 dark:text-slate-100"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">
                    {isFr
                      ? `Installer ${displayName}`
                      : `تثبيت ${displayName} كتطبيق`}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isFr
                      ? 'Accès instantané en plein écran depuis votre écran d’accueil'
                      : 'وصول فوري وسريع من الشاشة الرئيسية بدون شريط المتصفح'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                  <Share className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    {isFr ? (
                      <>
                        Appuyez sur le bouton <strong>Partager</strong> en bas de Safari.
                      </>
                    ) : (
                      <>
                        1. اضغط على زر <strong>المشاركة (Share)</strong> في أسفل متصفح Safari.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                  <PlusSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    {isFr ? (
                      <>
                        Faites défiler et touchez <strong>Sur l’écran d’accueil</strong> puis{' '}
                        <strong>Ajouter</strong>.
                      </>
                    ) : (
                      <>
                        2. اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط{' '}
                        <strong>إضافة</strong>.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                  <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    {isFr ? (
                      <>
                        Ouvrez le menu de votre navigateur (<strong>⋮</strong>) ou cliquez sur
                        l’icône d’installation dans la barre d’adresse.
                      </>
                    ) : (
                      <>
                        1. افتح قائمة المتصفح (<strong>⋮</strong> في Chrome / Edge) أو اضغط أيقونة
                        التثبيت في شريط العنوان.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    {isFr ? (
                      <>
                        Sélectionnez <strong>Installer l’application</strong> ou{' '}
                        <strong>Ajouter à l’écran d’accueil</strong>.
                      </>
                    ) : (
                      <>
                        2. اختر <strong>تثبيت التطبيق (Install App)</strong> أو{' '}
                        <strong>إضافة إلى الشاشة الرئيسية</strong>.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isFr ? 'Compris' : 'حسناً، فهمت'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
