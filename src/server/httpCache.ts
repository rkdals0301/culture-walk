import { getSecondsUntilKoreaMidnight } from '@/utils/dateUtils';

export const CULTURE_EDGE_CACHE_TAGS = {
  all: 'culture-public-data',
  list: 'culture-list',
  detail: 'culture-detail',
  sitemap: 'culture-sitemap',
} as const;

export const getCultureDetailEdgeCacheTag = (id: string | number) => `${CULTURE_EDGE_CACHE_TAGS.detail}-${id}`;

export const NO_STORE_CACHE_HEADERS = {
  'Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
} as const;

interface PublicEdgeCacheHeadersOptions {
  browserMaxAgeSeconds: number;
  edgeMaxAgeSeconds: number;
  staleWhileRevalidateSeconds: number;
  staleIfErrorSeconds: number;
  source?: string;
  tags?: readonly string[];
  now?: Date;
}

const toSeconds = (value: number) => Math.max(0, Math.floor(value));

/**
 * Keep the browser cache conservative while allowing Workers Cache to serve a
 * longer-lived shared copy. Cloudflare's edge cache uses max-age rather than
 * s-maxage here so stale-while-revalidate and stale-if-error remain active.
 *
 * Events leave the public list at midnight in Korea, and their pages then answer
 * 404. No copy made before midnight may be served after it, or visitors open
 * events that are over. Only an origin failure may still fall back to one.
 */
export const createPublicEdgeCacheHeaders = ({
  browserMaxAgeSeconds,
  edgeMaxAgeSeconds,
  staleWhileRevalidateSeconds,
  staleIfErrorSeconds,
  source,
  tags = [],
  now,
}: PublicEdgeCacheHeadersOptions) => {
  const untilMidnight = getSecondsUntilKoreaMidnight(now);
  const edgeMaxAge = Math.min(toSeconds(edgeMaxAgeSeconds), untilMidnight);
  const staleWhileRevalidate = Math.min(toSeconds(staleWhileRevalidateSeconds), untilMidnight - edgeMaxAge);

  return {
    'Cache-Control': `public, max-age=${Math.min(toSeconds(browserMaxAgeSeconds), untilMidnight)}`,
    'Cloudflare-CDN-Cache-Control': [
      'public',
      `max-age=${edgeMaxAge}`,
      `stale-while-revalidate=${staleWhileRevalidate}`,
      `stale-if-error=${toSeconds(staleIfErrorSeconds)}`,
    ].join(', '),
    ...(source ? { 'X-Culture-Data-Source': source } : {}),
    ...(tags.length ? { 'Cache-Tag': tags.join(',') } : {}),
  };
};
