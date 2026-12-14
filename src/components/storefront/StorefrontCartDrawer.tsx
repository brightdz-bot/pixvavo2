import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Store, DeliveryType } from '../../types';
import { ALGERIA_WILAYAS, formatDZD } from '../../data/wilayas';
import { storage } from '../../services/storage';
import {
  buildOrderConfirmationWhatsAppUrl,
  sendOrderToGoogleSheet,
  triggerMerchantOrderAlert
} from '../../services/integrations';
import { validateAlgerianPhone, validateCustomerName } from '../../utils/orderValidation';
import {
  X,
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  Truck,
  CheckCircle2,
  Copy,
  Check,
  MessageCircle,
  Home,
  Building2,
  ArrowRight,
  Loader2,
  AlertCircle
} from 'lucide-react';

export interface StorefrontCartItem {
  key: string;
  landingPageId: string;
  slug: string;
  offerId: string;
  offerTitle: string;
  title: string;
  unitPrice: number;
  quantity: number;
  variantLabel?: string;
  imageUrl?: string;
}

interface Props {
  isOpen: boolean;
  store: Store;
  items: StorefrontCartItem[];
  onClose: () => void;
  onUpdateQty: (key: string, nextQty: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
}

export const StorefrontCartDrawer: React.FC<Props> = ({
  isOpen,
  store,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart
}) => {
  const [step, setStep] = useState<'bag' | 'checkout' | 'success'>('bag');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [wilayaId, setWilayaId] = useState('16');
  const [commune, setCommune] = useState('الجزائر الوسطى');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('home');
  const [address, setAddress] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    total: number;
    subtotal: number;
    shippingFee: number;
    summaryLabel: string;
    wilayaName: string;
    whatsappUrl: string;
  } | null>(null);
  const formOpenedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && step === 'success' && items.length > 0) {
      setStep('bag');
    }
  }, [isOpen, items.length, step]);

  const selectedWilaya = useMemo(
    () => ALGERIA_WILAYAS.find(w => w.id === wilayaId) || ALGERIA_WILAYAS[15],
    [wilayaId]
  );

  useEffect(() => {
    if (selectedWilaya?.communes?.length) {
      setCommune(selectedWilaya.communes[0]);
    }
  }, [selectedWilaya]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const baseShippingFee = useMemo(() => {
    const customRate = store.customWilayaRates?.[wilayaId];
    if (customRate) {
      return deliveryType === 'stop' ? customRate.stop : customRate.home;
    }
    if (deliveryType === 'home' && typeof store.customWilayaFees?.[wilayaId] === 'number') {
      return store.customWilayaFees[wilayaId];
    }
    return deliveryType === 'stop' ? selectedWilaya.stopFee : selectedWilaya.homeFee;
  }, [store.customWilayaRates, store.customWilayaFees, wilayaId, deliveryType, selectedWilaya]);

  const freeThreshold = Number(store.freeShippingThreshold || 0);
  const freeShippingUnlocked = freeThreshold > 0 && subtotal >= freeThreshold;
  const shippingFee = freeShippingUnlocked ? 0 : baseShippingFee;
  const grandTotal = subtotal + shippingFee;
  const remainingForFreeShipping = Math.max(0, freeThreshold - subtotal);
  const freeShippingProgress =
    freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 0;

  if (!isOpen) return null;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('السلة فارغة حالياً.');
      return;
    }

    const nameCheck = validateCustomerName(fullName);
    if (!nameCheck.valid) {
      setError(nameCheck.error || 'يرجى إدخال الاسم الكامل بشكل صحيح.');
      return;
    }
    const phoneCheck = validateAlgerianPhone(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'يرجى إدخال رقم هاتف جزائري صحيح.');
      return;
    }

    setIsSubmitting(true);
    try {
      const primary = items[0];
      const cartSummaryLines = items.map(
        it =>
          `${it.title} (${it.offerTitle}${it.variantLabel ? ` - ${it.variantLabel}` : ''}) × ${it.quantity} = ${formatDZD(it.unitPrice * it.quantity)}`
      );

      const res = await storage.placeOrder({
        storeId: store.id,
        landingPageId: primary.landingPageId,
        offerId: primary.offerId,
        customerName: fullName.trim(),
        customerPhone: phone.trim(),
        wilayaId,
        wilayaName: selectedWilaya.nameAr,
        commune,
        deliveryType,
        address:
          address.trim() ||
          `${selectedWilaya.nameAr} - ${commune} (${deliveryType === 'stop' ? 'مكتب الشحن' : 'توصيل للمنزل'})`,
        variantLabel: primary.variantLabel,
        notes:
          items.length > 1 || primary.quantity > 1
            ? `طلب متعدد من السلة:\n${cartSummaryLines.join('\n')}`
            : undefined,
        antiBot: {
          honeypot,
          fillTimeMs: Date.now() - formOpenedAtRef.current
        }
      });

      if (!res.success || !res.order) {
        setError(res.error || 'تعذر تسجيل الطلب حالياً. يرجى المحاولة مجدداً.');
        return;
      }

      let currentOrder = res.order;

      // Append extra quantity of the first item if quantity > 1
      if (primary.quantity > 1) {
        const extraQty = primary.quantity - 1;
        const extraRes = await storage.appendOrderAddon({
          storeId: store.id,
          orderNumber: currentOrder.orderNumber,
          kind: 'upsell',
          title: `${primary.title} (${primary.offerTitle}) × ${extraQty}`,
          price: primary.unitPrice * extraQty,
          imageUrl: primary.imageUrl,
          fallbackOrder: {
            bundleLabel: currentOrder.bundleLabel || primary.title,
            subtotal: currentOrder.subtotal,
            shippingFee: currentOrder.shippingFee,
            total: currentOrder.total,
            status: currentOrder.status
          }
        });
        if (extraRes.success && extraRes.updated) {
          currentOrder = {
            ...currentOrder,
            bundleLabel: extraRes.updated.bundleLabel,
            subtotal: extraRes.updated.subtotal,
            total: extraRes.updated.total
          };
        }
      }

      // Append every additional product in the cart cleanly
      for (let i = 1; i < items.length; i++) {
        const extra = items[i];
        const addonTitle = `${extra.title}${extra.variantLabel ? ` (${extra.variantLabel})` : ''}${
          extra.quantity > 1 ? ` × ${extra.quantity}` : ''
        }`;
        const extraRes = await storage.appendOrderAddon({
          storeId: store.id,
          orderNumber: currentOrder.orderNumber,
          kind: 'upsell',
          title: addonTitle,
          price: extra.unitPrice * extra.quantity,
          imageUrl: extra.imageUrl,
          fallbackOrder: {
            bundleLabel: currentOrder.bundleLabel || primary.title,
            subtotal: currentOrder.subtotal,
            shippingFee: currentOrder.shippingFee,
            total: currentOrder.total,
            status: currentOrder.status
          }
        });
        if (extraRes.success && extraRes.updated) {
          currentOrder = {
            ...currentOrder,
            bundleLabel: extraRes.updated.bundleLabel,
            subtotal: extraRes.updated.subtotal,
            total: extraRes.updated.total
          };
        }
      }

      const summaryLabel = items
        .map(it => `${it.title}${it.quantity > 1 ? ` ×${it.quantity}` : ''}`)
        .join(' + ');

      const finalSubtotal = Math.max(currentOrder.subtotal, subtotal);
      const finalShipping = freeShippingUnlocked ? 0 : currentOrder.shippingFee;
      const finalTotal = finalSubtotal + finalShipping;

      void sendOrderToGoogleSheet(
        store.googleSheetWebhook,
        {
          orderId: currentOrder.orderNumber,
          fullName: fullName.trim(),
          phone: phone.trim(),
          wilaya: selectedWilaya.nameAr,
          commune,
          deliveryType,
          orderDetails: summaryLabel,
          statusLabel: 'جديد',
          shippingCost: finalShipping,
          productPrice: finalSubtotal,
          totalPrice: finalTotal
        },
        { storeId: store.id }
      );

      void triggerMerchantOrderAlert({
        storeId: store.id,
        storeName: store.name,
        eventType: 'new_order',
        dedupeKey: `${store.id}:cart:${currentOrder.orderNumber}`,
        orderNumber: currentOrder.orderNumber,
        customerName: fullName.trim(),
        customerPhone: phone.trim(),
        wilayaName: selectedWilaya.nameAr,
        commune,
        deliveryType,
        bundleDetails: summaryLabel,
        total: finalTotal,
        paymentMethod: 'cod'
      });

      const localCfg = storage.getLocalStoreApiConfig(store.id);
      const waUrl = buildOrderConfirmationWhatsAppUrl(
        store.defaultWhatsapp || store.phone,
        store.name,
        {
          orderNumber: currentOrder.orderNumber,
          customerName: fullName.trim(),
          bundleDetails: summaryLabel,
          deliveryType,
          shippingCost: finalShipping,
          total: finalTotal,
          wilayaName: selectedWilaya.nameAr,
          commune
        },
        localCfg?.whatsappConfirmTemplate
      );

      setConfirmedOrder({
        orderNumber: currentOrder.orderNumber,
        subtotal: finalSubtotal,
        shippingFee: finalShipping,
        total: finalTotal,
        summaryLabel,
        wilayaName: selectedWilaya.nameAr,
        whatsappUrl: waUrl
      });
      onClearCart();
      setStep('success');
    } catch {
      setError('حدث خطأ أثناء إرسال الطلب، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex justify-end sf-fade-in"
    >
      <div className="w-full max-w-md h-full bg-[var(--sf-panel)] text-[color:var(--sf-ivory)] border-r border-[color:var(--sf-line-strong)] shadow-2xl flex flex-col sf-drawer-in">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[color:var(--sf-line)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setStep('bag');
                  setError(null);
                }}
                aria-label="العودة للسلة"
                className="w-8 h-8 flex items-center justify-center border border-[color:var(--sf-line)] hover:border-[color:var(--sf-gold)] cursor-pointer"
                style={{ borderRadius: 'var(--sf-radius-btn)' }}
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <ShoppingBag className="w-4 h-4" style={{ color: 'var(--sf-gold)' }} />
            <h3 className="text-base font-bold">
              {step === 'checkout'
                ? 'إتمام الطلب السريع'
                : step === 'success'
                ? 'تم تأكيد طلبك'
                : 'سلة المشتريات'}
            </h3>
            {step === 'bag' && totalCount > 0 && (
              <span className="text-xs text-[color:var(--sf-mute)] tabular-nums">
                ({totalCount})
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="w-9 h-9 flex items-center justify-center text-[color:var(--sf-mute)] hover:text-[color:var(--sf-ivory)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {step !== 'success' && freeThreshold > 0 && items.length > 0 && (
          <div className="px-5 py-3 bg-[var(--sf-ink)]/60 border-b border-[color:var(--sf-line)] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold">
                <Truck className="w-3.5 h-3.5" style={{ color: 'var(--sf-gold)' }} />
                {freeShippingUnlocked ? (
                  <span style={{ color: 'var(--sf-gold)' }}>مبروك! حصلت على توصيل مجاني</span>
                ) : (
                  <span>
                    أضف <strong className="tabular-nums">{formatDZD(remainingForFreeShipping)}</strong> للحصول على توصيل مجاني
                  </span>
                )}
              </span>
              <span className="text-[11px] text-[color:var(--sf-mute)] tabular-nums">
                {freeShippingProgress}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[var(--sf-panel-2)] overflow-hidden rounded-full">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${freeShippingProgress}%`,
                  backgroundColor: 'var(--sf-gold)'
                }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 'success' && confirmedOrder ? (
            <div className="py-6 text-center space-y-5 sf-slide-up">
              <div
                className="w-14 h-14 mx-auto flex items-center justify-center text-[color:var(--sf-on-accent)]"
                style={{ backgroundColor: 'var(--sf-gold)', borderRadius: '9999px' }}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xl font-bold">شكراً لطلبك!</h4>
                <p className="text-xs text-[color:var(--sf-mute)] leading-relaxed">
                  تم تسجيل طلبك بنجاح وسيتصل بك فريقنا قريباً لتأكيد التوصيل.
                </p>
              </div>

              <div
                className="p-4 border border-[color:var(--sf-line)] bg-[var(--sf-ink)]/70 space-y-2.5 text-right text-xs"
                style={{ borderRadius: 'var(--sf-radius-card)' }}
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-[color:var(--sf-line)]">
                  <span className="text-[color:var(--sf-mute)]">رقم الطلب</span>
                  <div className="flex items-center gap-2">
                    <strong className="font-mono text-sm" style={{ color: 'var(--sf-gold)' }}>
                      {confirmedOrder.orderNumber}
                    </strong>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(confirmedOrder.orderNumber);
                        setCopiedId(true);
                        setTimeout(() => setCopiedId(false), 1800);
                      }}
                      className="p-1.5 border border-[color:var(--sf-line)] hover:border-[color:var(--sf-gold)] cursor-pointer"
                      style={{ borderRadius: 'var(--sf-radius-btn)' }}
                      title="نسخ رقم الطلب"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[color:var(--sf-mute)]">المنتجات</span>
                  <strong className="text-left">{confirmedOrder.summaryLabel}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[color:var(--sf-mute)]">الولاية</span>
                  <strong>{confirmedOrder.wilayaName}</strong>
                </div>
                <div className="flex justify-between pt-2 border-t border-[color:var(--sf-line)] text-sm">
                  <span className="font-bold">الإجمالي عند الاستلام</span>
                  <strong className="tabular-nums" style={{ color: 'var(--sf-gold)' }}>
                    {formatDZD(confirmedOrder.total)}
                  </strong>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                {confirmedOrder.whatsappUrl && (
                  <a
                    href={confirmedOrder.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full h-11 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    style={{ borderRadius: 'var(--sf-radius-btn)' }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>تأكيد الطلب عبر واتساب</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setStep('bag');
                    onClose();
                  }}
                  className="w-full h-11 px-4 border border-[color:var(--sf-line-strong)] text-xs font-bold hover:border-[color:var(--sf-gold)] transition-colors cursor-pointer"
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                >
                  متابعة التسوق
                </button>
              </div>
            </div>
          ) : step === 'bag' ? (
            items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-14 space-y-4">
                <div className="w-16 h-16 rounded-full border border-[color:var(--sf-line)] flex items-center justify-center text-[color:var(--sf-mute)]">
                  <ShoppingBag className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold">سلة المشتريات فارغة</p>
                  <p className="text-xs text-[color:var(--sf-mute)] max-w-[240px]">
                    أضف منتجاً أو أكثر من المتجر للاستفادة من توصيل موحّد في طرد واحد.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 text-xs font-bold text-[color:var(--sf-on-accent)] cursor-pointer"
                  style={{ backgroundColor: 'var(--sf-gold)', borderRadius: 'var(--sf-radius-btn)' }}
                >
                  تصفح المنتجات
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map(item => (
                  <div
                    key={item.key}
                    className="p-3 border border-[color:var(--sf-line)] bg-[var(--sf-ink)]/50 flex gap-3 items-start"
                    style={{ borderRadius: 'var(--sf-radius-card)' }}
                  >
                    <div
                      className="w-16 h-20 overflow-hidden bg-[var(--sf-panel-2)] border border-[color:var(--sf-line)] shrink-0"
                      style={{ borderRadius: 'var(--sf-radius-btn)' }}
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold leading-snug line-clamp-2">{item.title}</h4>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label="حذف من السلة"
                          className="text-[color:var(--sf-mute)] hover:text-rose-400 p-1 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[color:var(--sf-mute)] truncate">
                        {item.offerTitle}
                        {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <div
                          className="flex items-center border border-[color:var(--sf-line)] bg-[var(--sf-panel)]"
                          style={{ borderRadius: 'var(--sf-radius-btn)' }}
                        >
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center cursor-pointer"
                            aria-label="تقليل الكمية"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, item.quantity + 1)}
                            className="w-7 h-7 flex items-center justify-center cursor-pointer"
                            aria-label="زيادة الكمية"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span
                          className="text-xs font-black tabular-nums"
                          style={{ color: 'var(--sf-gold)' }}
                        >
                          {formatDZD(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <form id="sf-cart-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-3.5">
              {/* Honeypot */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={e => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              {error && (
                <div
                  className="p-3 border border-rose-500/40 bg-rose-950/30 text-rose-300 text-xs font-semibold flex items-center gap-2"
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold block">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="الاسم واللقب"
                  className="w-full px-3.5 py-2.5 border border-[color:var(--sf-line)] bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] text-xs focus:outline-none focus:border-[color:var(--sf-gold)]"
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold block">رقم الهاتف *</label>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="05 / 06 / 07 ..."
                  className="w-full px-3.5 py-2.5 border border-[color:var(--sf-line)] bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] text-xs font-mono focus:outline-none focus:border-[color:var(--sf-gold)]"
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold block">الولاية *</label>
                  <select
                    value={wilayaId}
                    onChange={e => setWilayaId(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[color:var(--sf-line)] bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] text-xs focus:outline-none focus:border-[color:var(--sf-gold)]"
                    style={{ borderRadius: 'var(--sf-radius-btn)' }}
                  >
                    {ALGERIA_WILAYAS.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.code} - {w.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold block">البلدية *</label>
                  <select
                    value={commune}
                    onChange={e => setCommune(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[color:var(--sf-line)] bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] text-xs focus:outline-none focus:border-[color:var(--sf-gold)]"
                    style={{ borderRadius: 'var(--sf-radius-btn)' }}
                  >
                    {selectedWilaya.communes.map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold block">طريقة التوصيل</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'home', label: 'التوصيل للمنزل', icon: Home },
                      { id: 'stop', label: 'مكتب الشحن', icon: Building2 }
                    ] as const
                  ).map(opt => {
                    const Icon = opt.icon;
                    const active = deliveryType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDeliveryType(opt.id)}
                        className="p-2.5 border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        style={{
                          borderRadius: 'var(--sf-radius-btn)',
                          borderColor: active ? 'var(--sf-gold)' : 'var(--sf-line)',
                          backgroundColor: active ? 'var(--sf-panel-2)' : 'transparent'
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" style={{ color: 'var(--sf-gold)' }} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold block">العنوان أو ملاحظة (اختياري)</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="الحي / الشارع / وقت الاتصال المفضل..."
                  className="w-full px-3.5 py-2.5 border border-[color:var(--sf-line)] bg-[var(--sf-ink)] text-[color:var(--sf-ivory)] text-xs focus:outline-none focus:border-[color:var(--sf-gold)]"
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer Summary & Primary CTA */}
        {step !== 'success' && items.length > 0 && (
          <div className="p-5 border-t border-[color:var(--sf-line)] bg-[var(--sf-ink)]/70 space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[color:var(--sf-mute)]">
                <span>المجموع الفرعي ({totalCount} قطع)</span>
                <span className="tabular-nums">{formatDZD(subtotal)}</span>
              </div>
              {step === 'checkout' && (
                <div className="flex justify-between text-[color:var(--sf-mute)]">
                  <span>التوصيل ({selectedWilaya.nameAr})</span>
                  <span className="tabular-nums">
                    {shippingFee === 0 ? 'مجاني' : formatDZD(shippingFee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black pt-2 border-t border-[color:var(--sf-line)]">
                <span>الإجمالي</span>
                <span className="tabular-nums" style={{ color: 'var(--sf-gold)' }}>
                  {formatDZD(step === 'checkout' ? grandTotal : subtotal)}
                </span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => {
                  formOpenedAtRef.current = Date.now();
                  setStep('checkout');
                }}
                className="w-full h-12 text-sm font-bold text-[color:var(--sf-on-accent)] flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
                style={{ backgroundColor: 'var(--sf-gold)', borderRadius: 'var(--sf-radius-btn)' }}
              >
                <span>إتمام الطلب الآن — الدفع عند الاستلام</span>
              </button>
            ) : (
              <button
                type="submit"
                form="sf-cart-checkout-form"
                disabled={isSubmitting}
                className="w-full h-12 text-sm font-bold text-[color:var(--sf-on-accent)] flex items-center justify-center gap-2 disabled:opacity-60 transition-transform active:scale-[0.98] cursor-pointer"
                style={{ backgroundColor: 'var(--sf-gold)', borderRadius: 'var(--sf-radius-btn)' }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ تأكيد الطلب...</span>
                  </>
                ) : (
                  <span>تأكيد الطلب — {formatDZD(grandTotal)}</span>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
