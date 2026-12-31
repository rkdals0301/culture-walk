import {
  CULTURE_EDGE_CACHE_TAGS,
  createPublicEdgeCacheHeaders,
  NO_STORE_CACHE_HEADERS,
} from '@/server/httpCache';
import { CULTURE_CACHE_POLICY } from '@/server/cultureCachePolicy';
import {
  withCulturePageEdgeCache,
  withOptimizedImageEdgeCache,
  withOriginalImageFallback,
  withSitemapEdgeCache,
  withStaticAssetEdgeCache,
} from '@/server/cultureEdgeCache';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { mock } from 'node:test';
import { fileURLToPath } from 'node:url';

// Noon in Korea: far enough from midnight for every policy to apply in full.
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-29T03:00:00Z') });

const readProjectFile = (relativePath: string) =>
  readFile(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

test('edge cache headers keep browser and Cloudflare freshness windows separate', () => {
  const headers = createPublicEdgeCacheHeaders({
    browserMaxAgeSeconds: 30,
    edgeMaxAgeSeconds: 600,
    staleWhileRevalidateSeconds: 1800,
    staleIfErrorSeconds: 86400,
    source: 'd1',
    tags: [CULTURE_EDGE_CACHE_TAGS.all, CULTURE_EDGE_CACHE_TAGS.list],
  });

  assert.equal(headers['Cache-Control'], 'public, max-age=30');
  assert.doesNotMatch(headers['Cache-Control'], /s-maxage/);
  assert.equal(
    headers['Cloudflare-CDN-Cache-Control'],
    'public, max-age=600, stale-while-revalidate=1800, stale-if-error=86400'
  );
  assert.equal(headers['X-Culture-Data-Source'], 'd1');
  assert.equal(headers['Cache-Tag'], 'culture-public-data,culture-list');
});

test('no public copy made before midnight in Korea is served after it', () => {
  const at = (time: string) =>
    createPublicEdgeCacheHeaders({ ...CULTURE_CACHE_POLICY.feed, now: new Date(time) })['Cloudflare-CDN-Cache-Control'];

  // The stored list that sent visitors to ended events was made at 23:38.
  assert.equal(at('2026-12-29T14:38:00Z'), 'public, max-age=1320, stale-while-revalidate=0, stale-if-error=86400');
  assert.equal(at('2026-12-29T12:00:00Z'), 'public, max-age=10800, stale-while-revalidate=0, stale-if-error=86400');
  assert.equal(at('2026-12-29T15:00:00Z'), 'public, max-age=21600, stale-while-revalidate=43200, stale-if-error=86400');

  const lastSeconds = createPublicEdgeCacheHeaders({
    ...CULTURE_CACHE_POLICY.feed,
    now: new Date('2026-12-29T14:59:50Z'),
  });
  assert.equal(lastSeconds['Cache-Control'], 'public, max-age=10');

  const sitemap = withSitemapEdgeCache(new Response('<urlset></urlset>'));
  assert.equal(
    sitemap.headers.get('Cloudflare-CDN-Cache-Control'),
    'public, max-age=21600, stale-while-revalidate=21600, stale-if-error=86400'
  );
});

test('non-success responses explicitly bypass browser and Workers Cache storage', () => {
  assert.equal(NO_STORE_CACHE_HEADERS['Cache-Control'], 'no-store');
  assert.equal(NO_STORE_CACHE_HEADERS['Cloudflare-CDN-Cache-Control'], 'no-store');
});

test('home and map document responses use a short browser and longer edge policy', async () => {
  for (const path of ['/', '/map']) {
    const response = new Response('<html><body>culture walk</body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });

    const cached = withCulturePageEdgeCache(new Request(`https://culturewalk.gangmin.dev${path}`), response);

    assert.notStrictEqual(cached, response);
    assert.equal(cached.headers.get('Cache-Control'), 'public, max-age=60');
    assert.equal(
      cached.headers.get('Cloudflare-CDN-Cache-Control'),
      'public, max-age=21600, stale-while-revalidate=21600, stale-if-error=86400'
    );
    assert.equal(cached.headers.get('Cache-Tag'), 'culture-public-data,culture-list');
    assert.equal(await cached.text(), '<html><body>culture walk</body></html>');
  }
});

test('culture and map detail documents use per-culture cache tags', async () => {
  for (const path of ['/cultures/123', '/map/123']) {
    const response = new Response('<html><body>detail</body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });

    const cached = withCulturePageEdgeCache(new Request(`https://culturewalk.gangmin.dev${path}`), response);

    assert.notStrictEqual(cached, response);
    assert.equal(
      cached.headers.get('Cache-Tag'),
      'culture-public-data,culture-detail,culture-detail-123'
    );
    assert.equal(
      cached.headers.get('Cloudflare-CDN-Cache-Control'),
      'public, max-age=21600, stale-while-revalidate=21600, stale-if-error=86400'
    );
  }
});

test('public culture cache policy keeps D1-backed routes warm at the edge', () => {
  assert.equal(CULTURE_CACHE_POLICY.list.edgeMaxAgeSeconds, 21600);
  assert.equal(CULTURE_CACHE_POLICY.feed.edgeMaxAgeSeconds, 21600);
  assert.equal(CULTURE_CACHE_POLICY.detail.edgeMaxAgeSeconds, 86400);
  assert.equal(CULTURE_CACHE_POLICY.detail.staleWhileRevalidateSeconds, 86400);
  assert.equal(CULTURE_CACHE_POLICY.viewport.edgeMaxAgeSeconds, 21600);
  assert.ok(CULTURE_CACHE_POLICY.feed.edgeMaxAgeSeconds > CULTURE_CACHE_POLICY.feed.browserMaxAgeSeconds);
  assert.ok(CULTURE_CACHE_POLICY.detail.edgeMaxAgeSeconds > CULTURE_CACHE_POLICY.detail.browserMaxAgeSeconds);
});

test('hashed Next static assets use immutable browser and edge caching', async () => {
  const response = new Response('asset', {
    status: 200,
    headers: { 'Content-Type': 'text/css' },
  });

  const cached = withStaticAssetEdgeCache(
    new Request('https://culturewalk.gangmin.dev/_next/static/css/app.abc123.css'),
    response
  );

  assert.notStrictEqual(cached, response);
  assert.equal(cached.headers.get('Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal(cached.headers.get('Cloudflare-CDN-Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal(await cached.text(), 'asset');
});

test('optimized Next images use a bounded browser and stale-tolerant edge policy', async () => {
  const response = new Response('image-bytes', {
    status: 200,
    headers: { 'Content-Type': 'image/avif' },
  });

  const cached = withOptimizedImageEdgeCache(
    new Request('https://culturewalk.gangmin.dev/_next/image?url=https%3A%2F%2Fexample.com%2Fposter.jpg&w=256&q=65'),
    response
  );

  assert.notStrictEqual(cached, response);
  assert.equal(cached.headers.get('Cache-Control'), 'public, max-age=86400');
  assert.equal(
    cached.headers.get('Cloudflare-CDN-Cache-Control'),
    'public, max-age=604800, stale-while-revalidate=604800, stale-if-error=2592000'
  );
  assert.equal(await cached.text(), 'image-bytes');
});

test('optimized image cache bypasses non-image and error responses', () => {
  const response = new Response('unchanged', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

  assert.strictEqual(
    withOptimizedImageEdgeCache(
      new Request('https://culturewalk.gangmin.dev/_next/image?url=https%3A%2F%2Fexample.com%2Fposter.jpg&w=256&q=65'),
      response
    ),
    response
  );
});

test('a failed image resize falls back to the original poster on known hosts only', async () => {
  const failed = async () => new Response(null, { status: 500 });
  const throwing = async () => {
    throw new Error('IMAGES_TRANSFORM_ERROR 9422');
  };
  const request = (source: string) =>
    new Request(`https://culturewalk.gangmin.dev/_next/image?url=${encodeURIComponent(source)}&w=640&q=65`);
  const poster = 'https://tong.visitkorea.or.kr/cms/resource/46/1.jpg';

  for (const run of [failed, throwing]) {
    const fallback = await withOriginalImageFallback(request(poster), run);
    assert.equal(fallback.status, 302);
    assert.equal(fallback.headers.get('Location'), poster);
    assert.equal(fallback.headers.get('Cache-Control'), 'public, max-age=3600');
    assert.equal(fallback.headers.get('Cloudflare-CDN-Cache-Control'), 'public, max-age=3600');
    assert.equal(fallback.headers.get('Content-Type'), 'text/plain');
  }
  for (const source of ['https://example.com/a.jpg', 'http://tong.visitkorea.or.kr/a.jpg', '/a.jpg', '']) {
    assert.equal((await withOriginalImageFallback(request(source), failed)).status, 500);
  }
  await assert.rejects(withOriginalImageFallback(new Request('https://culturewalk.gangmin.dev/'), throwing));
  const ok = new Response('image', { status: 200 });
  assert.strictEqual(await withOriginalImageFallback(request(poster), async () => ok), ok);
});

test('static asset cache bypasses routes that are not hashed build assets', () => {
  const response = new Response('unchanged', { status: 200 });

  for (const request of [
    new Request('https://culturewalk.gangmin.dev/'),
    new Request('https://culturewalk.gangmin.dev/assets/images/logo.svg'),
    new Request('https://culturewalk.gangmin.dev/_next/image?url=https%3A%2F%2Fexample.com%2Fposter.jpg&w=256&q=65'),
    new Request('https://culturewalk.gangmin.dev/_next/static/app.js', { method: 'POST' }),
  ]) {
    assert.strictEqual(withStaticAssetEdgeCache(request, response), response);
  }
});

test('HTML cache wrapper leaves RSC, prefetch, API, error, and personalized responses untouched', () => {
  const cases = [
    { url: 'https://culturewalk.gangmin.dev/', request: { headers: { rsc: '1' } } },
    { url: 'https://culturewalk.gangmin.dev/map?_rsc=abc', request: {} },
    {
      url: 'https://culturewalk.gangmin.dev/map',
      request: { headers: { 'next-router-prefetch': '1' } },
    },
    { url: 'https://culturewalk.gangmin.dev/api/cultures', request: {} },
    { url: 'https://culturewalk.gangmin.dev/cultures/not-a-number', request: {} },
    { url: 'https://culturewalk.gangmin.dev/', request: { method: 'POST' } },
    { url: 'https://culturewalk.gangmin.dev/map', request: { headers: { authorization: 'Bearer token' } } },
  ] as const;

  for (const { url, request } of cases) {
    const response = new Response('<html>not cacheable</html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    });

    assert.strictEqual(withCulturePageEdgeCache(new Request(url, request), response), response);
  }

  const nonHtmlResponse = new Response('{"ok":true}', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  assert.strictEqual(
    withCulturePageEdgeCache(new Request('https://culturewalk.gangmin.dev/'), nonHtmlResponse),
    nonHtmlResponse
  );

  const errorResponse = new Response('<html>error</html>', {
    status: 500,
    headers: { 'Content-Type': 'text/html' },
  });
  assert.strictEqual(
    withCulturePageEdgeCache(new Request('https://culturewalk.gangmin.dev/map'), errorResponse),
    errorResponse
  );

  const personalizedResponse = new Response('<html>private</html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html', 'Set-Cookie': 'session=secret; HttpOnly' },
  });
  assert.strictEqual(
    withCulturePageEdgeCache(new Request('https://culturewalk.gangmin.dev/map'), personalizedResponse),
    personalizedResponse
  );
});

test('Workers Cache is version isolated and culture routes opt into edge-only cache directives', async () => {
  const [wrangler, worker, edgeCache, scheduledJobs, feed, viewport, detail] = await Promise.all([
    readProjectFile('../wrangler.jsonc'),
    readProjectFile('../worker.js'),
    readProjectFile('../src/server/cultureEdgeCache.ts'),
    readProjectFile('../src/server/cultureScheduledJobs.ts'),
    readProjectFile('../src/app/api/cultures/feed/route.ts'),
    readProjectFile('../src/app/api/cultures/viewport/route.ts'),
    readProjectFile('../src/app/api/cultures/[id]/route.ts'),
  ]);

  assert.match(wrangler, /"cache"\s*:\s*\{[\s\S]*?"enabled"\s*:\s*true/);
  assert.match(wrangler, /"cross_version_cache"\s*:\s*false/);

  for (const route of [feed, viewport, detail]) {
    assert.match(route, /createPublicEdgeCacheHeaders/);
    assert.match(route, /NO_STORE_CACHE_HEADERS/);
    assert.doesNotMatch(route, /s-maxage=/);
  }

  assert.match(worker, /withSitemapEdgeCache/);
  assert.match(worker, /manual-sync/);
  assert.match(edgeCache, /ctx\.cache\.purge/);
  assert.match(edgeCache, /Cloudflare-CDN-Cache-Control/);
  assert.match(scheduledJobs, /snapshot-\$\{trigger\}/);
  assert.match(scheduledJobs, /scheduled-changes/);
});
