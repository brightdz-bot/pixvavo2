import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  Lock,
  Database,
  Truck,
  Cookie,
  UserCheck,
  Phone,
  MessageCircle,
  Globe,
  FileText
} from 'lucide-react';
import type { Store, StorefrontLocale } from '../../types';
import { storage } from '../../services/storage';
import {
  getSavedStorefrontLocale,
  saveStorefrontLocale
} from '../../utils/storefrontI18n';

interface Props {
  initialStore?: Store | null;
  subdomain?: string;
  onReturnToStore: () => void;
}

const normalizeWhatsappHref = (raw?: string): string => {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) return `https://wa.me/213${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
};

interface PolicySection {
  id: string;
  icon: React.FC<{ className?: string }>;
  title: string;
  intro: string;
  bullets: string[];
}

export const PrivacyPolicyPage: React.FC<Props> = ({
  initialStore = null,
  subdomain = '',
  onReturnToStore
}) => {
  const [store, setStore] = useState<Store | null>(initialStore);
  const [locale, setLocale] = useState<StorefrontLocale>(() => getSavedStorefrontLocale());
  const isFr = locale === 'fr';

  useEffect(() => {
    if (initialStore) {
      setStore(initialStore);
      return;
    }
    let mounted = true;
    storage
      .resolveStoreForRequest({
        hostname: typeof window !== 'undefined' ? window.location.hostname : '',
        subdomainHint: subdomain
      })
      .then(res => {
        if (mounted && res.store) {
          setStore(res.store);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [initialStore, subdomain]);

  const storeName = store?.name || 'Bright DZ';
  const isDark = (store?.storefrontTheme || 'dark') === 'dark';
  const whatsappHref = normalizeWhatsappHref(store?.defaultWhatsapp || store?.phone);
  const currentHost =
    typeof window !== 'undefined' ? window.location.host : store?.customDomain || 'brightdz.vercel.app';
  const lastUpdatedYear = new Date().getFullYear();

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = isFr
      ? `Politique de confidentialité — ${storeName}`
      : `سياسة الخصوصية — ${storeName}`;
  }, [storeName, isFr]);

  const toggleLocale = () => {
    const next: StorefrontLocale = isFr ? 'ar' : 'fr';
    setLocale(next);
    saveStorefrontLocale(next);
  };

  const sections: PolicySection[] = isFr
    ? [
        {
          id: 'collected-data',
          icon: Database,
          title: '1. Données personnelles collectées',
          intro: `Lorsque vous passez une commande ou naviguez sur ${storeName}, nous collectons uniquement les informations nécessaires au traitement et à la livraison de votre commande :`,
          bullets: [
            'Nom complet du client pour identifier le destinataire du colis.',
            'Numéro de téléphone algérien pour la confirmation de commande et la coordination avec le livreur.',
            'Adresse de livraison : wilaya, commune et mode de livraison (à domicile ou bureau Stop Desk).',
            'Détails de la commande (produits choisis, variantes, quantités, remarques éventuelles) ainsi que les avis clients soumis volontairement.'
          ]
        },
        {
          id: 'usage',
          icon: FileText,
          title: '2. Utilisation de vos informations',
          intro: 'Vos informations sont utilisées strictement dans le cadre de nos services commerciaux :',
          bullets: [
            'Confirmation téléphonique ou via WhatsApp afin de valider les détails de votre commande avant expédition.',
            'Préparation, expédition et suivi des colis à travers les 58 wilayas d’Algérie.',
            'Service après-vente, gestion des échanges/retours et réponse à vos questions.',
            'Amélioration continue de la rapidité du site et de la qualité des produits proposés.'
          ]
        },
        {
          id: 'sharing',
          icon: Truck,
          title: '3. Partage avec des tiers de confiance',
          intro: `${storeName} ne vend, ne loue et ne cède jamais vos données personnelles à des tiers à des fins commerciales. Les données indispensables peuvent être transmises uniquement à :`,
          bullets: [
            'Nos partenaires de livraison nationaux (tels que Yalidine, ZR Express, Ecotrack, Guepex ou Maystro) afin d’assurer l’acheminement de votre colis.',
            'Les prestataires de paiement sécurisé (comme Chargily) uniquement si vous choisissez un paiement électronique en ligne.'
          ]
        },
        {
          id: 'cookies',
          icon: Cookie,
          title: '4. Cookies et outils de mesure (Meta / TikTok)',
          intro: 'Notre boutique peut utiliser des cookies techniques et des outils de mesure statistique :',
          bullets: [
            'Mémoriser votre panier d’achat et vos préférences d’affichage localement sur votre navigateur.',
            'Mesurer l’efficacité de nos campagnes publicitaires (tels que Meta Pixel ou TikTok Pixel) de manière agrégée afin de vous présenter des offres pertinentes.',
            'Vous pouvez à tout moment désactiver ou effacer les cookies depuis les paramètres de votre navigateur.'
          ]
        },
        {
          id: 'security',
          icon: Lock,
          title: '5. Sécurité et conservation des données',
          intro: 'Nous mettons en place des mesures techniques et organisationnelles strictes pour protéger vos informations :',
          bullets: [
            'Chiffrement de toutes les communications entre votre appareil et notre boutique via HTTPS.',
            'Accès restreint aux données de commande uniquement au personnel autorisé chargé de la confirmation et de l’expédition.',
            'Aucune donnée bancaire ou code secret de carte Edahabia/CIB n’est stocké sur notre boutique.'
          ]
        },
        {
          id: 'rights',
          icon: UserCheck,
          title: '6. Vos droits',
          intro: 'Conformément aux bonnes pratiques de protection des données personnelles, vous disposez des droits suivants :',
          bullets: [
            'Demander l’accès, la rectification ou la mise à jour des informations liées à votre commande.',
            'Demander la suppression de vos coordonnées de nos registres après la finalisation de votre commande.',
            'Refuser toute communication promotionnelle ultérieure à tout moment.'
          ]
        }
      ]
    : [
        {
          id: 'collected-data',
          icon: Database,
          title: '1. المعلومات التي نقوم بجمعها',
          intro: `عند قيامك بالطلب أو التصفح في متجر ${storeName}، نجمع فقط المعلومات الضرورية لتأكيد طلبك وإيصاله إليك بدقة:`,
          bullets: [
            'الاسم الكامل لتحديد مستلم الطرد عند التوصيل.',
            'رقم الهاتف للتواصل معك لتأكيد الطلب وتنسيق موعد التسليم مع الموزّع.',
            'عنوان التوصيل: الولاية، البلدية، وطريقة التوصيل المختارة (إلى المنزل أو إلى مكتب الشحن Stop Desk).',
            'تفاصيل الطلب (المنتجات المختارة، المقاسات والألوان، الكميات، والملاحظات) بالإضافة إلى التقييمات التي تختار إرسالها طوعاً بعد الاستلام.'
          ]
        },
        {
          id: 'usage',
          icon: FileText,
          title: '2. كيف نستخدم بياناتك',
          intro: 'تُستخدم بياناتك الشخصية حصرياً للأغراض المشروعة التالية:',
          bullets: [
            'تأكيد طلبك هاتفياً أو عبر واتساب قبل شحن الطرد لضمان دقة العنوان والطلب.',
            'تجهيز وشحن وتتبع طلبك عبر شركات التوصيل إلى كافة الـ 58 ولاية في الجزائر.',
            'تقديم خدمة ما بعد البيع، معالجة الاستبدال أو الاستفسارات، والرد على رسائلك.',
            'تحسين سرعة المتجر وجودة المنتجات وتجربة التسوق بشكل مستمر.'
          ]
        },
        {
          id: 'sharing',
          icon: Truck,
          title: '3. مشاركة البيانات مع الأطراف الثالثة',
          intro: `يتعهد متجر ${storeName} بعدم بيع أو تأجير أو مشاركة بياناتك الشخصية مع أي جهة تسويقية خارجية. تتم مشاركة الحد الأدنى اللازم فقط مع:`,
          bullets: [
            'شركات التوصيل المعتمدة داخل الجزائر (مثل Yalidine وZR Express وEcotrack وGuepex وMaystro) لغرض توصيل الطرد إليك فقط.',
            'بوابات الدفع الإلكتروني المرخصة (مثل Chargily) فقط في حال اخترت الدفع الإلكتروني المسبق بدلاً من الدفع عند الاستلام.'
          ]
        },
        {
          id: 'cookies',
          icon: Cookie,
          title: '4. ملفات تعريف الارتباط وأدوات القياس (Cookies & Pixels)',
          intro: 'قد يستخدم المتجر ملفات تعريف الارتباط وتقنيات قياس إحصائية لتحسين تجربتك:',
          bullets: [
            'حفظ سلة مشترياتك وتفضيلات اللغة والمظهر محلياً على متصفحك لتسهيل التصفح.',
            'قياس أداء الحملات الإعلانية (مثل Meta Pixel أو TikTok Pixel) بشكل إحصائي لعرض منتجات مناسبة لاهتماماتك.',
            'يمكنك في أي وقت مسح ملفات تعريف الارتباط أو تعطيلها من إعدادات متصفحك.'
          ]
        },
        {
          id: 'security',
          icon: Lock,
          title: '5. حماية البيانات وأمانها',
          intro: 'نحرص على حماية معلومات زبائننا عبر إجراءات تقنية وتنظيمية صارمة:',
          bullets: [
            'تشفير كامل لجميع الاتصالات بين جهازك والمتجر عبر بروتوكول HTTPS الآمن.',
            'حصر الوصول إلى بيانات الطلبات على فريق تأكيد وتجهيز الطلبات المخوّل داخل المتجر فقط.',
            'لا يقوم المتجر بتخزين أي أرقام بطاقات بنكية أو بطاقة الذهبية أو كلمات سر دفع.'
          ]
        },
        {
          id: 'rights',
          icon: UserCheck,
          title: '6. حقوقك كزبون',
          intro: 'نحترم خصوصيتك الكاملة، ويمكنك في أي وقت ممارسة الحقوق التالية:',
          bullets: [
            'طلب الاطلاع على بيانات طلبك أو تصحيح أي خطأ في الاسم أو رقم الهاتف أو العنوان.',
            'طلب حذف بيانات التواصل الخاصة بك من سجلاتنا بعد انتهاء معالجة الطلب.',
            'رفض استلام أي رسائل ترويجية مستقبلية في أي وقت.'
          ]
        }
      ];

  return (
    <div
      dir={isFr ? 'ltr' : 'rtl'}
      className={`min-h-screen flex flex-col transition-colors ${
        isDark ? 'bg-[#0b0e14] text-slate-100' : 'bg-[#faf8f4] text-slate-900'
      }`}
    >
      {/* Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b ${
          isDark
            ? 'bg-[#0b0e14]/95 border-slate-800/90'
            : 'bg-[#faf8f4]/95 border-slate-200/90'
        }`}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onReturnToStore}
            className={`inline-flex items-center gap-2 text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl border transition-colors cursor-pointer ${
              isDark
                ? 'border-slate-800 bg-slate-900/80 text-slate-200 hover:border-amber-400/60 hover:text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-950'
            }`}
          >
            <ArrowRight className={`w-4 h-4 ${isFr ? 'rotate-180' : ''}`} />
            <span>{isFr ? `Retour à ${storeName}` : `العودة إلى ${storeName}`}</span>
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
              isDark
                ? 'border-slate-800 text-slate-300 hover:bg-slate-900'
                : 'border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isFr ? 'العربية' : 'Français'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        {/* Hero Header */}
        <section
          className={`rounded-2xl border p-6 sm:p-9 space-y-4 ${
            isDark
              ? 'bg-slate-900/60 border-slate-800'
              : 'bg-white border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: isDark ? 'rgba(212, 168, 83, 0.14)' : 'rgba(16, 185, 129, 0.12)',
                color: isDark ? '#e6c27a' : '#047857'
              }}
            >
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <p
                className={`text-xs font-bold ${
                  isDark ? 'text-amber-300/90' : 'text-emerald-700'
                }`}
              >
                {storeName}
              </p>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {isFr ? 'Politique de confidentialité' : 'سياسة الخصوصية وحماية البيانات'}
              </h1>
            </div>
          </div>

          <p
            className={`text-sm leading-relaxed ${
              isDark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {isFr
              ? `Chez ${storeName}, la confidentialité de vos données personnelles est une priorité absolue. Cette page explique de manière transparente quelles informations nous collectons lors de vos achats sur ${currentHost}, comment nous les utilisons et comment nous les protégeons.`
              : `في متجر ${storeName}، نولي خصوصية بياناتك الشخصية أهمية قصوى. توضح هذه الصفحة بشفافية كاملة نوع البيانات التي نجمعها عند تسوقك عبر ${currentHost}، وكيفية استخدامها وحمايتها، وحقوقك الكاملة كزبون.`}
          </p>

          <div
            className={`pt-3 border-t text-xs flex flex-wrap items-center gap-x-4 gap-y-1 ${
              isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
            }`}
          >
            <span>
              {isFr ? `Dernière mise à jour : ${lastUpdatedYear}` : `آخر تحديث: ${lastUpdatedYear}`}
            </span>
            <span className="opacity-40">·</span>
            <span dir="ltr" className="font-mono">
              {currentHost}/privacy
            </span>
          </div>
        </section>

        {/* Policy Sections */}
        <div className="space-y-4">
          {sections.map(sec => {
            const Icon = sec.icon;
            return (
              <section
                key={sec.id}
                className={`rounded-2xl border p-5 sm:p-7 space-y-3.5 ${
                  isDark
                    ? 'bg-slate-900/45 border-slate-800/90'
                    : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      isDark ? 'text-amber-300' : 'text-emerald-600'
                    }`}
                  />
                  <h2 className="text-base sm:text-lg font-extrabold">{sec.title}</h2>
                </div>
                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    isDark ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {sec.intro}
                </p>
                <ul className="space-y-2 pt-0.5">
                  {sec.bullets.map((item, idx) => (
                    <li
                      key={idx}
                      className={`text-xs sm:text-sm leading-relaxed flex items-start gap-2.5 ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-2 shrink-0 ${
                          isDark ? 'bg-amber-400/80' : 'bg-emerald-500'
                        }`}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        {/* Contact Card */}
        <section
          className={`rounded-2xl border p-5 sm:p-7 space-y-4 ${
            isDark
              ? 'bg-slate-900/70 border-slate-800'
              : 'bg-emerald-50/60 border-emerald-200/80'
          }`}
        >
          <h2 className="text-base sm:text-lg font-extrabold">
            {isFr ? '7. Nous contacter' : '7. التواصل بخصوص الخصوصية'}
          </h2>
          <p
            className={`text-xs sm:text-sm leading-relaxed ${
              isDark ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            {isFr
              ? `Pour toute question concernant cette politique de confidentialité ou pour exercer vos droits sur vos données, contactez directement l’équipe de ${storeName} :`
              : `لأي استفسار حول سياسة الخصوصية أو لطلب تعديل أو حذف بيانات طلبك، يمكنك التواصل مباشرة مع إدارة متجر ${storeName}:`}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {store?.phone && (
              <a
                href={`tel:${store.phone}`}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                  isDark
                    ? 'bg-slate-950 border-slate-700 text-slate-100 hover:border-amber-400/60'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-emerald-400'
                }`}
              >
                <Phone className="w-4 h-4 text-emerald-500" />
                <span dir="ltr" className="font-mono">
                  {store.phone}
                </span>
              </a>
            )}
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{isFr ? 'Contacter sur WhatsApp' : 'تواصل عبر واتساب'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onReturnToStore}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{isFr ? 'Retourner à la boutique' : 'العودة إلى المتجر'}</span>
            </button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={`border-t py-6 text-center text-xs ${
          isDark ? 'border-slate-800/90 text-slate-500' : 'border-slate-200 text-slate-500'
        }`}
      >
        <p>
          {isFr
            ? `© ${lastUpdatedYear} ${storeName} — Tous droits réservés`
            : `جميع الحقوق محفوظة © ${lastUpdatedYear} - ${storeName}`}
        </p>
      </footer>
    </div>
  );
};
