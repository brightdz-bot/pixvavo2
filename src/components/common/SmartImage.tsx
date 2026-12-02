import React, { useState, useEffect, useMemo } from 'react';
import {
  buildProxiedImageUrl,
  isExternalHttpUrl,
  normalizeImageUrl
} from '../../utils/imageUrl';
import { resolveLocalWebpVariant } from '../../data/defaultAssets';

export interface SmartImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  eager?: boolean;
  priority?: 'high' | 'low' | 'auto';
  width?: number;
  height?: number;
  sizes?: string;
  fallback?: React.ReactNode;
  onFinalError?: () => void;
}

/**
 * Resilient, LCP-aware <img> / <picture> component engineered for fast mobile networks
 * and Facebook In-App Browser (FBAN/FBAV):
 * - Serves WebP with automatic JPEG fallback via <picture> for bundled/local assets
 * - Strictly separates LCP priority (eager + fetchPriority="high") from below-the-fold lazy loading
 * - Normalizes URLs (HTTPS upgrade, Google Drive/Dropbox share URLs)
 * - Automatic 3-stage fallback on error:
 *   0) Direct URL with referrerPolicy="no-referrer"
 *   1) Direct URL with referrerPolicy="origin-when-cross-origin"
 *   2) Same-origin /api/image-proxy?url=... (bypasses WebView hotlink/CDN/CORS blocks)
 */
export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = '',
  eager = false,
  priority,
  width,
  height,
  sizes,
  fallback = null,
  onFinalError
}) => {
  const normalized = useMemo(() => normalizeImageUrl(src), [src]);
  const [stage, setStage] = useState<number>(0);

  useEffect(() => {
    setStage(0);
  }, [normalized]);

  if (!normalized) {
    return <>{fallback}</>;
  }

  const external = isExternalHttpUrl(normalized);
  const maxStage = external ? 2 : 0;

  if (stage > maxStage) {
    return <>{fallback}</>;
  }

  const effectiveSrc =
    stage === 2 && external ? buildProxiedImageUrl(normalized) : normalized;
  const effectiveReferrer: React.HTMLAttributeReferrerPolicy =
    stage === 1 ? 'origin-when-cross-origin' : 'no-referrer';
  const resolvedPriority: 'high' | 'low' | 'auto' =
    priority || (eager ? 'high' : 'low');

  const webpSrc = stage === 0 ? resolveLocalWebpVariant(effectiveSrc) : null;

  const handleError = () => {
    if (stage < maxStage) {
      setStage(prev => prev + 1);
    } else {
      setStage(maxStage + 1);
      onFinalError?.();
    }
  };

  const imgEl = (
    <img
      key={`${effectiveSrc}::${stage}`}
      src={effectiveSrc}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      referrerPolicy={effectiveReferrer}
      loading={eager ? 'eager' : 'lazy'}
      decoding={eager ? 'sync' : 'async'}
      fetchPriority={resolvedPriority}
      onError={handleError}
      className={className}
    />
  );

  if (webpSrc) {
    return (
      <picture className="contents">
        <source srcSet={webpSrc} type="image/webp" sizes={sizes} />
        {imgEl}
      </picture>
    );
  }

  return imgEl;
};
