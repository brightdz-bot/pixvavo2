export type ParsedProductVideo =
  | { kind: 'youtube'; embedUrl: string; label: string }
  | { kind: 'vimeo'; embedUrl: string; label: string }
  | { kind: 'tiktok'; embedUrl: string; label: string }
  | { kind: 'direct'; src: string; label: string };

/**
 * Safely parses a merchant-supplied product video URL into a playable embed or direct video source.
 * Strictly permits only http(s) or data:video/ sources.
 */
export function parseProductVideo(rawUrl?: string | null): ParsedProductVideo | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  if (/^data:video\/(mp4|webm|ogg);base64,/i.test(trimmed)) {
    return { kind: 'direct', src: trimmed, label: 'فيديو مباشر' };
  }

  // Same-origin local static video assets (e.g. /assets/videos/demo.mp4)
  if (/^\/(?!\/)[^\s?#]+\.(mp4|webm|ogg|mov)(\?[^\s#]*)?$/i.test(trimmed)) {
    return { kind: 'direct', src: trimmed, label: 'MP4' };
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname;

  // YouTube (watch, shorts, embed, youtu.be)
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = path.replace(/^\//, '').split('/')[0] || '';
    } else if (path.startsWith('/shorts/')) {
      videoId = path.split('/')[2] || '';
    } else if (path.startsWith('/embed/')) {
      videoId = path.split('/')[2] || '';
    } else {
      videoId = url.searchParams.get('v') || '';
    }
    const cleanId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanId.length >= 6) {
      return {
        kind: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${cleanId}?rel=0&modestbranding=1`,
        label: 'YouTube'
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = path.match(/\/(?:video\/)?(\d{5,14})/);
    if (match?.[1]) {
      return {
        kind: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${match[1]}`,
        label: 'Vimeo'
      };
    }
  }

  // TikTok
  if (host === 'tiktok.com' || host === 'm.tiktok.com') {
    const match = path.match(/\/video\/(\d{8,25})/);
    if (match?.[1]) {
      return {
        kind: 'tiktok',
        embedUrl: `https://www.tiktok.com/embed/v2/${match[1]}`,
        label: 'TikTok'
      };
    }
  }

  // Direct video file (.mp4, .webm, .ogg, .mov)
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(path)) {
    return {
      kind: 'direct',
      src: url.toString(),
      label: 'MP4'
    };
  }

  return null;
}
