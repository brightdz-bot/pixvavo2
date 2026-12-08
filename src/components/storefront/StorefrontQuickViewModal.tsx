import React, { useState, useEffect, useMemo } from 'react';
import { LandingPage, ProductVariant, StorefrontLocale } from '../../types';
import { formatDZD } from '../../data/wilayas';
import { parseProductVideo } from '../../utils/videoMedia';
import { STOREFRONT_STRINGS, getSavedStorefrontLocale } from '../../utils/storefrontI18n';
import {
  getOptionStock,
  getSelectedVariantsMaxStock,
  isOptionOutOfStock,
  pickDefaultVariantSelections
} from '../../utils/variantStock';
import { SmartImage } from '../common/SmartImage';
import {
  X,
  ShoppingBag,
  ArrowLeft,
  Check,
  Minus,
  Plus,
  ImageOff,
  Loader2,
  ShieldCheck,
  Truck,
  Play,
  Image as ImageIcon
} from 'lucide-react';
import type { StorefrontCartItem } from './StorefrontCartDrawer';

interface Props {
  page: LandingPage;
  locale?: StorefrontLocale;
  isLoadingDetails?: boolean;
  onClose: () => void;
  onAddToCart: (item: StorefrontCartItem) => void;
  onOpenFullPage: (slug: string) => void;
}

export const StorefrontQuickViewModal: React.FC<Props> = ({
  page,
  locale: propLocale,
  isLoadingDetails = false,
  onClose,
  onAddToCart,
  onOpenFullPage
}) => {
  const activeLocale: StorefrontLocale = propLocale || getSavedStorefrontLocale();
  const tr = STOREFRONT_STRINGS[activeLocale];
  const isLtr = activeLocale === 'fr';

  const parsedVideo = useMemo(
    () => parseProductVideo(page.integrations?.productVideoUrl),
    [page.integrations?.productVideoUrl]
  );
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);

  const gallery = useMemo(() => {
    const baseImgs = [page.mainImage, ...(page.galleryImages || [])].filter(Boolean);
    const variantImgs = (page.variants || []).flatMap(v =>
      Object.values(v.optionImages || {}).filter(Boolean)
    );
    return Array.from(new Set([...baseImgs, ...variantImgs])).slice(0, 8);
  }, [page.mainImage, page.galleryImages, page.variants]);

  const offers = useMemo(() => (Array.isArray(page.offers) ? page.offers : []), [page.offers]);
  const defaultOffer = offers.find(o => o.isDefault) || offers[0];

  const [activeImage, setActiveImage] = useState<string>(gallery[0] || '');
  const [selectedOfferId, setSelectedOfferId] = useState<string>(defaultOffer?.id || '');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setIsPlayingVideo(false);
    setActiveImage(gallery[0] || '');
  }, [page.id, gallery]);

  useEffect(() => {
    const nextDefault = offers.find(o => o.isDefault) || offers[0];
    setSelectedOfferId(nextDefault?.id || '');
  }, [page.id, offers]);

  useEffect(() => {
    setSelectedVariants(pickDefaultVariantSelections(page.variants));
  }, [page.id, page.variants]);

  const handlePickVariant = (variant: ProductVariant, opt: string) => {
    if (isOptionOutOfStock(variant, opt)) return;
    setSelectedVariants(prev => ({ ...prev, [variant.name]: opt }));
    const linkedImg = variant.optionImages?.[opt];
    if (linkedImg) {
      setIsPlayingVideo(false);
      setActiveImage(linkedImg);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeOffer = offers.find(o => o.id === selectedOfferId) || defaultOffer;
  const unitPrice = Number(activeOffer?.price || 0);
  const comparePrice = Number(activeOffer?.comparePrice || 0);
  const savingsPercent =
    comparePrice > unitPrice && unitPrice > 0
      ? Math.round(((comparePrice - unitPrice) / comparePrice) * 100)
      : 0;

  const variantLabel = useMemo(() => {
    const entries = Object.entries(selectedVariants).filter(([, v]) => Boolean(v));
    if (entries.length === 0) return '';
    return entries.map(([k, v]) => `${k}: ${v}`).join(' · ');
  }, [selectedVariants]);

  const variantStockInfo = useMemo(
    () => getSelectedVariantsMaxStock(page.variants, selectedVariants),
    [page.variants, selectedVariants]
  );
  const maxSelectableQty = useMemo(() => {
    const baseCap = page.stock > 0 ? Math.min(10, page.stock) : 0;
    if (variantStockInfo.maxStock !== null) {
      return Math.max(0, Math.min(baseCap || 10, variantStockInfo.maxStock));
    }
    return baseCap;
  }, [page.stock, variantStockInfo.maxStock]);
  const isSelectedUnavailable = maxSelectableQty <= 0;

  useEffect(() => {
    if (maxSelectableQty > 0 && quantity > maxSelectableQty) {
      setQuantity(maxSelectableQty);
    }
  }, [maxSelectableQty, quantity]);

  const handleAdd = () => {
    if (isSelectedUnavailable) return;
    const offerId = activeOffer?.id || 'default';
    const itemKey = `${page.id}__${offerId}__${variantLabel}`;
    onAddToCart({
      key: itemKey,
      landingPageId: page.id,
      slug: page.slug,
      offerId,
      offerTitle: activeOffer?.title || page.title,
      title: page.title,
      unitPrice,
      quantity,
      variantLabel: variantLabel || undefined,
      imageUrl: activeImage || page.mainImage || ''
    });
    setJustAdded(true);
    setTimeout(() => {
      setJustAdded(false);
    }, 1400);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة سريعة - ${page.title}`}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 sf-fade-in"
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[var(--sf-panel)] text-[color:var(--sf-ivory)] border border-[color:var(--sf-line-strong)] shadow-2xl sf-modal-in"
        style={{ borderRadius: 'var(--sf-radius-card)' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق المعاينة السريعة"
          className="absolute top-3.5 left-3.5 z-20 w-10 h-10 flex items-center justify-center border border-[color:var(--sf-line)] bg-[var(--sf-ink)]/85 text-[color:var(--sf-ivory)] hover:border-[color:var(--sf-gold)] transition-colors cursor-pointer"
          style={{ borderRadius: 'var(--sf-radius-btn)' }}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Image Column */}
          <div className="md:col-span-6 p-4 sm:p-6 bg-[var(--sf-ink)]/50 border-b md:border-b-0 md:border-l border-[color:var(--sf-line)] flex flex-col justify-between gap-3">
            <div
              className="relative aspect-[4/5] w-full overflow-hidden bg-[var(--sf-panel-2)] border border-[color:var(--sf-line)]"
              style={{ borderRadius: 'var(--sf-radius-card)' }}
            >
              {isPlayingVideo && parsedVideo ? (
                <div className="w-full h-full bg-black relative">
                  {parsedVideo.kind === 'direct' ? (
                    <video
                      src={parsedVideo.src}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <iframe
                      src={parsedVideo.embedUrl}
                      title={page.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setIsPlayingVideo(false)}
                    className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{tr.backToPhotos}</span>
                  </button>
                </div>
              ) : (
                <>
                  {savingsPercent > 0 && (
                    <span
                      className="absolute top-3 right-3 z-10 px-2.5 py-1 text-[11px] font-bold text-[color:var(--sf-on-accent)] tabular-nums"
                      style={{ backgroundColor: 'var(--sf-gold)', borderRadius: 'var(--sf-radius-btn)' }}
                    >
                      -{savingsPercent}%
                    </span>
                  )}
                  {activeImage ? (
                    <SmartImage
                      src={activeImage}
                      alt={page.title}
                      eager
                      priority="high"
                      sizes="(max-width: 768px) 100vw, 45vw"
                      fallback={
                        <div className="w-full h-full flex items-center justify-center text-[color:var(--sf-mute)]">
                          <ImageOff className="w-10 h-10" />
                        </div>
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[color:var(--sf-mute)]">
                      <ImageOff className="w-10 h-10" />
                    </div>
                  )}
                </>
              )}
            </div>

            {(gallery.length > 1 || parsedVideo) && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {gallery.map((imgUrl, idx) => {
                  const isSelected = !isPlayingVideo && activeImage === imgUrl;
                  return (
                    <button
                      key={`qv-thumb-${idx}`}
                      type="button"
                      onClick={() => {
                        setIsPlayingVideo(false);
                        setActiveImage(imgUrl);
                      }}
                      className={`relative w-14 h-16 overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                        isSelected ? 'opacity-100' : 'opacity-65 hover:opacity-100'
                      }`}
                      style={{
                        borderColor: isSelected ? 'var(--sf-gold)' : 'transparent',
                        borderRadius: 'var(--sf-radius-btn)'
                      }}
                    >
                      <img
                        src={imgUrl}
                        alt={`${page.title} ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
                {parsedVideo && (
                  <button
                    type="button"
                    onClick={() => setIsPlayingVideo(true)}
                    className="w-14 h-16 border-2 flex flex-col items-center justify-center gap-1 text-[10px] font-bold cursor-pointer shrink-0"
                    style={{
                      borderColor: isPlayingVideo ? 'var(--sf-gold)' : 'var(--sf-line)',
                      backgroundColor: isPlayingVideo ? 'var(--sf-gold)' : 'var(--sf-panel-2)',
                      color: isPlayingVideo ? 'var(--sf-on-accent)' : 'var(--sf-ivory)',
                      borderRadius: 'var(--sf-radius-btn)'
                    }}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{tr.videoLabel}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Product Details & Quick Add Column */}
          <div className="md:col-span-6 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-[color:var(--sf-mute)]">
                <span>{page.category}</span>
                {page.badgeText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: 'var(--sf-gold)' }} className="font-semibold">
                      {page.badgeText}
                    </span>
                  </>
                )}
              </div>

              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
                  {page.title}{' '}
                  {page.highlightTitle && (
                    <span style={{ color: 'var(--sf-gold)' }}>{page.highlightTitle}</span>
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-[color:var(--sf-mute)] leading-relaxed line-clamp-3">
                  {page.description}
                </p>
              </div>

              <div className="flex items-baseline gap-3 pt-1 tabular-nums">
                <span className="text-2xl font-black" style={{ color: 'var(--sf-gold)' }}>
                  {formatDZD(unitPrice)}
                </span>
                {comparePrice > unitPrice && (
                  <span className="text-sm text-[color:var(--sf-mute)] line-through">
                    {formatDZD(comparePrice)}
                  </span>
                )}
              </div>

              {/* Offers / Bundles */}
              {offers.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-[color:var(--sf-line)]">
                  <span className="text-xs font-bold text-[color:var(--sf-mute)] block">
                    اختر الباقة
                  </span>
                  <div className="space-y-2">
                    {offers.slice(0, 3).map(offer => {
                      const active = offer.id === activeOffer?.id;
                      return (
                        <button
                          key={offer.id}
                          type="button"
                          onClick={() => setSelectedOfferId(offer.id)}
                          className="w-full p-3 border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          style={{
                            borderRadius: 'var(--sf-radius-btn)',
                            borderColor: active ? 'var(--sf-gold)' : 'var(--sf-line)',
                            backgroundColor: active ? 'var(--sf-panel-2)' : 'transparent'
                          }}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold block truncate">{offer.title}</span>
                            {offer.subtitle && (
                              <span className="text-[11px] text-[color:var(--sf-mute)] block truncate">
                                {offer.subtitle}
                              </span>
                            )}
                          </div>
                          <span
                            className="text-xs font-black tabular-nums shrink-0"
                            style={{ color: 'var(--sf-gold)' }}
                          >
                            {formatDZD(offer.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Variants */}
              {isLoadingDetails ? (
                <div className="flex items-center gap-2 text-xs text-[color:var(--sf-mute)] pt-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جارٍ تحميل الخيارات والصور...</span>
                </div>
              ) : (
                (page.variants || []).length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-[color:var(--sf-line)]">
                    {(page.variants || []).map(v => (
                      <div key={v.id} className="space-y-1.5">
                        <span className="text-xs font-bold text-[color:var(--sf-mute)] block">
                          {v.name}:{' '}
                          <strong className="text-[color:var(--sf-ivory)]">
                            {selectedVariants[v.name] || v.options[0]}
                          </strong>
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {v.options.map(opt => {
                            const selected = (selectedVariants[v.name] || v.options[0]) === opt;
                            const optImg = v.optionImages?.[opt];
                            const optColor = v.optionColors?.[opt];
                            const optStock = getOptionStock(v, opt);
                            const soldOut = optStock !== null && optStock <= 0;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={soldOut}
                                onClick={() => handlePickVariant(v, opt)}
                                className={`px-3 py-1.5 text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                                  soldOut ? 'opacity-45 cursor-not-allowed line-through' : 'cursor-pointer'
                                }`}
                                style={{
                                  borderRadius: 'var(--sf-radius-btn)',
                                  borderColor: soldOut
                                    ? 'var(--sf-line)'
                                    : selected
                                      ? 'var(--sf-gold)'
                                      : 'var(--sf-line)',
                                  backgroundColor: soldOut
                                    ? 'transparent'
                                    : selected
                                      ? 'var(--sf-gold)'
                                      : 'transparent',
                                  color: soldOut
                                    ? 'var(--sf-mute)'
                                    : selected
                                      ? 'var(--sf-on-accent)'
                                      : 'var(--sf-ivory)'
                                }}
                              >
                                {optColor && (
                                  <span
                                    className="w-3 h-3 rounded-full border border-black/25 shrink-0"
                                    style={{ backgroundColor: optColor }}
                                  />
                                )}
                                {optImg && (
                                  <img
                                    src={optImg}
                                    alt={opt}
                                    referrerPolicy="no-referrer"
                                    className="w-4 h-4 rounded-sm object-cover shrink-0"
                                  />
                                )}
                                <span>{opt}</span>
                                {soldOut && (
                                  <span className="no-underline text-[9px] font-black text-rose-400">
                                    ({tr.soldOutShort})
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>

            {/* Actions */}
            <div className="space-y-3 pt-4 border-t border-[color:var(--sf-line)]">
              <div className="flex items-center gap-3">
                <div
                  className="flex items-center border border-[color:var(--sf-line)] bg-[var(--sf-ink)] shrink-0"
                  style={{ borderRadius: 'var(--sf-radius-btn)' }}
                >
                  <button
                    type="button"
                    disabled={isSelectedUnavailable}
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    aria-label="إنقاص الكمية"
                    className="w-10 h-11 flex items-center justify-center hover:text-[color:var(--sf-gold)] cursor-pointer disabled:opacity-40"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-bold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    disabled={isSelectedUnavailable || quantity >= maxSelectableQty}
                    onClick={() => setQuantity(q => Math.min(Math.max(1, maxSelectableQty), q + 1))}
                    aria-label="زيادة الكمية"
                    className="w-10 h-11 flex items-center justify-center hover:text-[color:var(--sf-gold)] cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isSelectedUnavailable}
                  onClick={handleAdd}
                  className="flex-1 h-11 px-4 text-xs sm:text-sm font-bold text-[color:var(--sf-on-accent)] flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--sf-gold)',
                    borderRadius: 'var(--sf-radius-btn)'
                  }}
                >
                  {isSelectedUnavailable ? (
                    <span>{tr.unavailableBtn}</span>
                  ) : justAdded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>تمت الإضافة للسلة</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {tr.addToCart} — {formatDZD(unitPrice * quantity)}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullPage(page.slug);
                }}
                className="w-full h-11 px-4 border border-[color:var(--sf-line-strong)] hover:border-[color:var(--sf-gold)] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                style={{ borderRadius: 'var(--sf-radius-btn)' }}
              >
                <span>{isLtr ? 'Voir la fiche produit & commander' : 'عرض صفحة المنتج والطلب السريع'}</span>
                <ArrowLeft className={`w-3.5 h-3.5 ${isLtr ? 'rotate-180' : ''}`} />
              </button>

              <div className="flex items-center justify-between text-[11px] text-[color:var(--sf-mute)] pt-1">
                <span className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" style={{ color: 'var(--sf-gold)' }} />
                  <span>{tr.guarantees[0].title}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--sf-gold)' }} />
                  <span>{tr.guarantees[1].title}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
