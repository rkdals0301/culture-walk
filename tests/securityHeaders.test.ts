import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const readProjectFile = (relativePath: string) =>
  readFile(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

test('CSP restricts default resources while allowing required OpenFreeMap tile access', async () => {
  const nextConfig = await readProjectFile('../next.config.mjs');

  assert.match(nextConfig, /"default-src 'self'"/);
  assert.match(nextConfig, /"object-src 'none'"/);
  assert.match(nextConfig, /const scriptSources = \[/);
  assert.match(nextConfig, /"'unsafe-inline'"/);
  assert.doesNotMatch(nextConfig, /https:\/\/dapi\.kakao\.com/);
  assert.doesNotMatch(nextConfig, /https:\/\/\*\.kakaocdn\.net/);
  assert.match(nextConfig, /https:\/\/tiles\.openfreemap\.org/);
  assert.match(nextConfig, /https:\/\/static\.cloudflareinsights\.com/);
  assert.match(nextConfig, /https:\/\/cloudflareinsights\.com/);
  assert.match(nextConfig, /"script-src-attr 'none'"/);
  assert.match(nextConfig, /"style-src 'self' 'unsafe-inline'"/);
  assert.match(nextConfig, /"font-src 'self' data:"/);
  assert.doesNotMatch(nextConfig, /cdn\.jsdelivr\.net/);
  assert.match(nextConfig, /"img-src 'self' data: blob: https:"/);
  assert.match(nextConfig, /const connectSources = \[/);
  assert.match(nextConfig, /const frameSources = \["'self'"\]/);
  assert.match(nextConfig, /"worker-src 'self' blob:"/);
  assert.match(nextConfig, /"manifest-src 'self'"/);
});

const readContentSecurityPolicy = async (nodeEnv: string) => {
  const env = process.env as Record<string, string | undefined>;
  const previous = env.NODE_ENV;
  env.NODE_ENV = nodeEnv;

  try {
    // The query string gives each environment its own module instance.
    const { default: createConfig } = await import(`../next.config.mjs?env=${nodeEnv}`);
    const routes = await createConfig('phase-production-build').headers();
    const header = routes[0].headers.find((entry: { key: string }) => entry.key === 'Content-Security-Policy');

    return String(header.value).split('; ');
  } finally {
    env.NODE_ENV = previous;
  }
};

test('only development relaxes eval and plain HTTP restrictions', async () => {
  const production = await readContentSecurityPolicy('production');
  const development = await readContentSecurityPolicy('development');

  assert.ok(!production.join(' ').includes("'unsafe-eval'"));
  assert.ok(production.includes('upgrade-insecure-requests'));
  assert.ok(development.some(directive => directive.startsWith('script-src ') && directive.includes("'unsafe-eval'")));
  assert.ok(!development.includes('upgrade-insecure-requests'));
});

test('webpack assets use SRI without forcing nonce-based dynamic rendering', async () => {
  const nextConfig = await readProjectFile('../next.config.mjs');

  assert.match(nextConfig, /sri:\s*\{[\s\S]*?algorithm:\s*'sha384'/);
  assert.doesNotMatch(nextConfig, /crypto\.randomUUID\(\)/);
  assert.doesNotMatch(nextConfig, /x-nonce/);
});

test('optional Google integrations extend CSP only when their environment flags are configured', async () => {
  const nextConfig = await readProjectFile('../next.config.mjs');

  assert.match(nextConfig, /hasGoogleAnalytics.*NEXT_PUBLIC_GA_MEASUREMENT_ID/);
  assert.match(nextConfig, /if \(hasGoogleAnalytics\)/);
  assert.match(nextConfig, /https:\/\/www\.googletagmanager\.com/);
  assert.match(nextConfig, /https:\/\/www\.google-analytics\.com/);

  assert.match(nextConfig, /hasGoogleAdsense.*NEXT_PUBLIC_ADSENSE_CLIENT_ID/);
  assert.match(nextConfig, /if \(hasGoogleAdsense\)/);
  assert.match(nextConfig, /https:\/\/pagead2\.googlesyndication\.com/);
  assert.match(nextConfig, /https:\/\/googleads\.g\.doubleclick\.net/);
});

test('Pretendard dynamic font subsets are self-hosted without a runtime stylesheet dependency', async () => {
  const [layout, dynamicFontStyles] = await Promise.all([
    readProjectFile('../src/app/_shared/RootDocument.tsx'),
    readProjectFile('../src/styles/_pretendard-dynamic.scss'),
  ]);

  assert.doesNotMatch(layout, /cdn\.jsdelivr\.net/);
  assert.match(dynamicFontStyles, /@font-face/);
  assert.match(dynamicFontStyles, /font-family: 'Pretendard Variable'/);
  assert.match(dynamicFontStyles, /url\(\/assets\/fonts\/pretendard-1\.3\.9\/split\/PretendardVariable\.subset\.0\.woff2\)/);
  assert.match(dynamicFontStyles, /font-display: swap/);
  assert.doesNotMatch(dynamicFontStyles, /src:\s*url\(['"]?https?:\/\//);
});
