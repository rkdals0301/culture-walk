/**
 * Public culture data is refreshed by scheduled sync jobs and those jobs purge
 * the Cloudflare edge cache after a successful publication. Keeping the edge
 * freshness window materially longer than the browser window absorbs repeat
 * traffic at Cloudflare Edge without making clients hold stale data locally.
 */
export const CULTURE_CACHE_POLICY = {
  document: {
    browserMaxAgeSeconds: 60,
    edgeMaxAgeSeconds: 60 * 60 * 6,
    staleWhileRevalidateSeconds: 60 * 60 * 12,
    staleIfErrorSeconds: 60 * 60 * 24,
  },
  list: {
    browserMaxAgeSeconds: 60,
    edgeMaxAgeSeconds: 60 * 60 * 6,
    staleWhileRevalidateSeconds: 60 * 60 * 12,
    staleIfErrorSeconds: 60 * 60 * 24,
  },
  feed: {
    browserMaxAgeSeconds: 30,
    edgeMaxAgeSeconds: 60 * 60 * 6,
    staleWhileRevalidateSeconds: 60 * 60 * 12,
    staleIfErrorSeconds: 60 * 60 * 24,
  },
  viewport: {
    browserMaxAgeSeconds: 30,
    edgeMaxAgeSeconds: 60 * 60 * 6,
    staleWhileRevalidateSeconds: 60 * 60 * 12,
    staleIfErrorSeconds: 60 * 60 * 24,
  },
  sitemap: {
    browserMaxAgeSeconds: 60 * 5,
    edgeMaxAgeSeconds: 60 * 60 * 6,
    staleWhileRevalidateSeconds: 60 * 60 * 24,
    staleIfErrorSeconds: 60 * 60 * 24,
  },
  detail: {
    browserMaxAgeSeconds: 60,
    edgeMaxAgeSeconds: 60 * 60 * 24,
    staleWhileRevalidateSeconds: 60 * 60 * 24,
    staleIfErrorSeconds: 60 * 60 * 24,
  },
} as const;
