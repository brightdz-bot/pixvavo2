import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  Move,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { encodeCanvasOptimized } from '../../services/branding';

export type ImageAspectPresetId = '4:5' | '1:1' | '4:3' | '16:10' | 'original';

export interface ImageRepositionModalProps {
  isOpen: boolean;
  source: File | string | null;
  title?: string;
  subtitle?: string;
  defaultAspect?: ImageAspectPresetId;
  allowAspectSwitch?: boolean;
  circularMask?: boolean;
  maxOutputSize?: number;
  preserveTransparency?: boolean;
  onUseOriginal?: () => void;
  onCancel: () => void;
  onApply: (croppedDataUrl: string) => void;
}

const ASPECT_PRESETS: Array<{ id: ImageAspectPresetId; label: string; ratio: number | null }> = [
  { id: '4:5', label: '4:5 منتج', ratio: 4 / 5 },
  { id: '1:1', label: '1:1 مربع', ratio: 1 },
  { id: '4:3', label: '4:3 عريض', ratio: 4 / 3 },
  { id: '16:10', label: '16:10 عرض', ratio: 16 / 10 },
  { id: 'original', label: 'الأصلية', ratio: null }
];

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const NUDGE_STEP_PX = 18;

function buildSafeLoadUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return trimmed;
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return `/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}

export const ImageRepositionModal: React.FC<ImageRepositionModalProps> = ({
  isOpen,
  source,
  title = 'تحريك وضبط الصورة',
  subtitle = 'اسحب الصورة بالماوس أو الإصبع، أو استخدم أزرار التقريب والتوجيه لضبط الإطار بدقة.',
  defaultAspect = '4:5',
  allowAspectSwitch = true,
  circularMask = false,
  maxOutputSize = 1080,
  preserveTransparency = false,
  onUseOriginal,
  onCancel,
  onApply
}) => {
  const [aspectId, setAspectId] = useState<ImageAspectPresetId>(defaultAspect);
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [imageUrl, setImageUrl] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 320, h: 400 });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgElementRef = useRef<HTMLImageElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const directFallbackTriedRef = useRef<boolean>(false);

  // Reset state whenever modal opens with a new source
  useEffect(() => {
    if (!isOpen || !source) {
      setImageUrl('');
      setNaturalSize(null);
      setLoadError(null);
      return;
    }

    setAspectId(defaultAspect);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize(null);
    setLoadError(null);
    setIsLoading(true);
    directFallbackTriedRef.current = false;

    if (source instanceof File) {
      const objUrl = URL.createObjectURL(source);
      setImageUrl(objUrl);
      return () => {
        URL.revokeObjectURL(objUrl);
      };
    }

    setImageUrl(buildSafeLoadUrl(source));
  }, [isOpen, source, defaultAspect]);

  // Measure interactive crop frame dimensions whenever aspect or viewport changes
  useEffect(() => {
    if (!isOpen) return;
    const el = frameRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, aspectId, naturalSize]);

  const computeBaseScale = useCallback(
    (nat: { w: number; h: number }, frame: { w: number; h: number }) => {
      if (nat.w <= 0 || nat.h <= 0 || frame.w <= 0 || frame.h <= 0) return 1;
      return Math.max(frame.w / nat.w, frame.h / nat.h);
    },
    []
  );

  const clampOffset = useCallback(
    (
      nextX: number,
      nextY: number,
      targetZoom: number,
      nat: { w: number; h: number } | null = naturalSize,
      frame: { w: number; h: number } = frameSize
    ) => {
      if (!nat) return { x: 0, y: 0 };
      const baseScale = computeBaseScale(nat, frame);
      const dispW = nat.w * baseScale * targetZoom;
      const dispH = nat.h * baseScale * targetZoom;
      const maxX = Math.max(0, (dispW - frame.w) / 2);
      const maxY = Math.max(0, (dispH - frame.h) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, nextX)),
        y: Math.min(maxY, Math.max(-maxY, nextY))
      };
    },
    [naturalSize, frameSize, computeBaseScale]
  );

  // Re-clamp whenever frame size or zoom changes
  useEffect(() => {
    if (!naturalSize) return;
    setOffset(prev => clampOffset(prev.x, prev.y, zoom, naturalSize, frameSize));
  }, [frameSize, zoom, naturalSize, clampOffset]);

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoomRaw.toFixed(3))));
      setZoom(nextZoom);
      setOffset(prev => clampOffset(prev.x, prev.y, nextZoom));
    },
    [clampOffset]
  );

  const handleNudge = useCallback(
    (dx: number, dy: number) => {
      setOffset(prev => clampOffset(prev.x + dx, prev.y + dy, zoom));
    },
    [clampOffset, zoom]
  );

  const handleReset = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  // Keyboard support (Escape to close, Arrows to nudge, +/- to zoom)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleNudge(0, -NUDGE_STEP_PX);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNudge(0, NUDGE_STEP_PX);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNudge(-NUDGE_STEP_PX, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNudge(NUDGE_STEP_PX, 0);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoom(zoom + 0.15);
      } else if (e.key === '-') {
        e.preventDefault();
        applyZoom(zoom - 0.15);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel, handleNudge, applyZoom, zoom]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsDragging(true);

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const prevPt = pointersRef.current.get(e.pointerId)!;
    const nextPt = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, nextPt);

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const scaleFactor = dist / pinchStartRef.current.dist;
      applyZoom(pinchStartRef.current.zoom * scaleFactor);
      return;
    }

    const dx = nextPt.x - prevPt.x;
    const dy = nextPt.y - prevPt.y;
    setOffset(prev => clampOffset(prev.x + dx, prev.y + dy, zoom));
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    applyZoom(zoom + delta);
  };

  const handleImageError = () => {
    if (
      !directFallbackTriedRef.current &&
      typeof source === 'string' &&
      source.trim() &&
      imageUrl.startsWith('/api/image-proxy')
    ) {
      directFallbackTriedRef.current = true;
      setImageUrl(source.trim());
      return;
    }
    setIsLoading(false);
    setLoadError('تعذر تحميل الصورة للتحريك والقص. تأكد من صلاحية الرابط أو ارفع الصورة من جهازك.');
  };

  const handleExport = async () => {
    const img = imgElementRef.current;
    if (!img || !naturalSize || frameSize.w <= 0 || frameSize.h <= 0) return;

    setIsExporting(true);
    setLoadError(null);
    try {
      const baseScale = computeBaseScale(naturalSize, frameSize);
      const totalScale = baseScale * zoom;
      const dispW = naturalSize.w * totalScale;
      const dispH = naturalSize.h * totalScale;

      const imgLeftInFrame = (frameSize.w - dispW) / 2 + offset.x;
      const imgTopInFrame = (frameSize.h - dispH) / 2 + offset.y;

      const srcX = Math.max(0, Math.min(naturalSize.w - 1, -imgLeftInFrame / totalScale));
      const srcY = Math.max(0, Math.min(naturalSize.h - 1, -imgTopInFrame / totalScale));
      const srcW = Math.max(1, Math.min(naturalSize.w - srcX, frameSize.w / totalScale));
      const srcH = Math.max(1, Math.min(naturalSize.h - srcY, frameSize.h / totalScale));

      const targetAspect = frameSize.w / frameSize.h;
      let outW: number;
      let outH: number;

      if (maxOutputSize <= 360) {
        // Fixed crisp output for logo (320px) & favicon (128px)
        if (targetAspect >= 1) {
          outW = maxOutputSize;
          outH = Math.max(1, Math.round(maxOutputSize / targetAspect));
        } else {
          outH = maxOutputSize;
          outW = Math.max(1, Math.round(maxOutputSize * targetAspect));
        }
      } else {
        // Product / detail images: cap at maxOutputSize without unnecessary upscaling
        const maxSrcDim = Math.max(srcW, srcH);
        const cap = Math.min(maxOutputSize, Math.max(480, Math.round(maxSrcDim)));
        if (targetAspect >= 1) {
          outW = cap;
          outH = Math.max(1, Math.round(cap / targetAspect));
        } else {
          outH = cap;
          outW = Math.max(1, Math.round(cap * targetAspect));
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas unavailable');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (!preserveTransparency) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outW, outH);
      }

      ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

      const dataUrl = encodeCanvasOptimized(canvas, {
        preserveTransparency,
        quality: maxOutputSize <= 360 ? 0.86 : 0.82
      });
      onApply(dataUrl);
    } catch {
      setLoadError(
        'لم يسمح الخادم الخارجي بقص هذه الصورة مباشرة. جرّب حفظ الصورة على جهازك ثم رفعها.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  if (!isOpen || !source) return null;

  const currentAspectRatio = (() => {
    const preset = ASPECT_PRESETS.find(p => p.id === aspectId);
    if (preset && preset.ratio) return preset.ratio;
    if (naturalSize && naturalSize.h > 0) {
      return Math.min(2.2, Math.max(0.45, naturalSize.w / naturalSize.h));
    }
    return 4 / 5;
  })();

  const baseScale = naturalSize ? computeBaseScale(naturalSize, frameSize) : 1;
  const renderedW = naturalSize ? naturalSize.w * baseScale * zoom : 0;
  const renderedH = naturalSize ? naturalSize.h * baseScale * zoom : 0;

  return (
    <div
      dir="rtl"
      onClick={e => {
        if (e.target === e.currentTarget && !isExporting) onCancel();
      }}
      className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto sf-fade-in"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto sf-modal-in">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 truncate">
              <Move className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">{title}</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onCancel}
            aria-label="إغلاق"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {loadError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          {/* Aspect Ratio Selector */}
          {allowAspectSwitch && !circularMask && (
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                نسبة الإطار:
              </span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto max-w-full">
                {ASPECT_PRESETS.map(preset => {
                  const active = aspectId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setAspectId(preset.id);
                        setOffset({ x: 0, y: 0 });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main Workspace Grid: Interactive Canvas + Controls */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_210px] gap-4 items-center">
            {/* Interactive Pan & Zoom Frame */}
            <div className="flex items-center justify-center bg-slate-100 dark:bg-slate-950 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 min-h-[290px] sm:min-h-[340px]">
              <div
                ref={frameRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUpOrCancel}
                onPointerCancel={handlePointerUpOrCancel}
                onWheel={handleWheel}
                style={{
                  aspectRatio: String(currentAspectRatio),
                  maxHeight: '320px',
                  maxWidth: '100%',
                  width: currentAspectRatio >= 1 ? '100%' : undefined,
                  height: currentAspectRatio < 1 ? '320px' : undefined,
                  touchAction: 'none'
                }}
                className={`relative overflow-hidden select-none bg-slate-900/90 shadow-inner border-2 border-emerald-500/80 ${
                  circularMask ? 'rounded-full' : 'rounded-xl'
                } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              >
                {isLoading && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-900/70 text-white text-xs font-bold">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                    <span>جارٍ تحميل الصورة...</span>
                  </div>
                )}

                {imageUrl && (
                  <img
                    ref={imgElementRef}
                    src={imageUrl}
                    alt="معاينة الصورة"
                    crossOrigin="anonymous"
                    draggable={false}
                    onLoad={e => {
                      const el = e.currentTarget;
                      setNaturalSize({
                        w: el.naturalWidth || el.width || 1,
                        h: el.naturalHeight || el.height || 1
                      });
                      setIsLoading(false);
                      setLoadError(null);
                    }}
                    onError={handleImageError}
                    style={
                      naturalSize
                        ? {
                            width: `${renderedW}px`,
                            height: `${renderedH}px`,
                            maxWidth: 'none',
                            maxHeight: 'none',
                            transform: `translate(-50%, -50%) translate3d(${offset.x}px, ${offset.y}px, 0)`
                          }
                        : { opacity: 0 }
                    }
                    className="absolute top-1/2 left-1/2 pointer-events-none select-none will-change-transform"
                  />
                )}

                {/* Rule-of-Thirds Framing Guide */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                    isDragging ? 'opacity-90' : 'opacity-45'
                  }`}
                >
                  <div className="absolute inset-x-0 top-1/3 border-t border-white/45" />
                  <div className="absolute inset-x-0 top-2/3 border-t border-white/45" />
                  <div className="absolute inset-y-0 left-1/3 border-l border-white/45" />
                  <div className="absolute inset-y-0 left-2/3 border-l border-white/45" />
                </div>

                {/* Drag Hint Caption */}
                {!isLoading && !isDragging && (
                  <div className="pointer-events-none absolute bottom-2 inset-x-0 flex justify-center">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/65 text-white text-[10px] font-bold backdrop-blur-xs">
                      اسحب لتحريك الصورة
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Right-Hand Precision Controls: Zoom + 4-Way Nudge + Reset */}
            <div className="space-y-4">
              {/* Zoom Control */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 dark:text-slate-200">التقريب</span>
                  <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={zoom <= MIN_ZOOM}
                    onClick={() => applyZoom(zoom - 0.15)}
                    aria-label="تصغير"
                    className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-emerald-500 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <input
                    type="range"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={0.02}
                    value={zoom}
                    onChange={e => applyZoom(Number(e.target.value))}
                    aria-label="مستوى التقريب"
                    className="flex-1 accent-emerald-600 cursor-pointer min-w-0"
                  />
                  <button
                    type="button"
                    disabled={zoom >= MAX_ZOOM}
                    onClick={() => applyZoom(zoom + 0.15)}
                    aria-label="تكبير"
                    className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-emerald-500 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 4-Way Directional Nudge D-Pad */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 text-center">
                  توجيه دقيق للصورة
                </div>
                <div className="grid grid-cols-3 gap-1.5 w-36 mx-auto" dir="ltr">
                  <div />
                  <button
                    type="button"
                    onClick={() => handleNudge(0, -NUDGE_STEP_PX)}
                    title="تحريك للأعلى"
                    aria-label="تحريك للأعلى"
                    className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 active:scale-95 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-all"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <div />

                  <button
                    type="button"
                    onClick={() => handleNudge(-NUDGE_STEP_PX, 0)}
                    title="تحريك لليسار"
                    aria-label="تحريك لليسار"
                    className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 active:scale-95 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-all"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    title="إعادة التوسيط والتصفير"
                    aria-label="إعادة التوسيط"
                    className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-emerald-500 active:scale-95 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNudge(NUDGE_STEP_PX, 0)}
                    title="تحريك لليمين"
                    aria-label="تحريك لليمين"
                    className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 active:scale-95 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-all"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div />
                  <button
                    type="button"
                    onClick={() => handleNudge(0, NUDGE_STEP_PX)}
                    title="تحريك للأسفل"
                    aria-label="تحريك للأسفل"
                    className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 active:scale-95 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-all"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <div />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={onCancel}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              إلغاء
            </button>
            {onUseOriginal && (
              <button
                type="button"
                disabled={isExporting}
                onClick={onUseOriginal}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:border-emerald-500 cursor-pointer whitespace-nowrap"
              >
                استخدام كما هي
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isLoading || isExporting || !naturalSize}
            onClick={handleExport}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارٍ التجهيز...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>تطبيق الصورة</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
