import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const hasGoogleAnalytics = Boolean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim());
const hasGoogleAdsense = Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim());

const scriptSources = [
  "'self'",
  // Next App Router still emits inline Flight/bootstrap payloads. Keeping this
  // exception avoids forcing nonce-based dynamic rendering, while app-owned
  // executable bootstrap code lives in same-origin external assets.
  "'unsafe-inline'",
  'https://static.cloudflareinsights.com',
];
const connectSources = [
  "'self'",
  'https://tiles.openfreemap.org',
  'https://cloudflareinsights.com',
  'https://*.cloudflareinsights.com',
];
const frameSources = ["'self'"];

// Development bundles run through eval(), and the dev server is also opened over plain HTTP from
// other devices. Both exceptions stay out of production builds.
const isDevelopment = process.env.NODE_ENV === 'development';

if (isDevelopment) {
  scriptSources.push("'unsafe-eval'");
}

if (hasGoogleAnalytics) {
  scriptSources.push('https://www.googletagmanager.com');
  connectSources.push('https://www.google-analytics.com', 'https://*.google-analytics.com');
}

if (hasGoogleAdsense) {
  scriptSources.push(
    'https://pagead2.googlesyndication.com',
    'https://googleads.g.doubleclick.net',
    'https://tpc.googlesyndication.com'
  );
  connectSources.push('https://pagead2.googlesyndication.com', 'https://googleads.g.doubleclick.net');
  frameSources.push(
    'https://pagead2.googlesyndication.com',
    'https://googleads.g.doubleclick.net',
    'https://tpc.googlesyndication.com',
    'https://*.googlesyndication.com'
  );
}

const BASE_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  `script-src ${scriptSources.join(' ')}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https:",
  `connect-src ${connectSources.join(' ')}`,
  `frame-src ${frameSources.join(' ')}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  ...(isDevelopment ? [] : ['upgrade-insecure-requests']),
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Keep static/edge-cacheable rendering while adding browser-verifiable
    // integrity metadata to webpack-emitted JavaScript assets. A nonce-based
    // CSP would force dynamic rendering for every page in Next.js.
    sri: {
      algorithm: 'sha384',
    },
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Feed posters are refreshed by the scheduled sync, so keep optimized
    // variants reusable for a day without making stale images permanent.
    minimumCacheTTL: 60 * 60 * 24,
    qualities: [65, 75],
    // Cloudflare resizes 5,000 image and width pairs a month for free. With thousands of
    // events each poster gets one width for every list and thumbnail, and one for its own
    // page. The full screen viewer shows the original.
    imageSizes: [],
    deviceSizes: [640, 1080],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'tong.visitkorea.or.kr',
        port: '',
        pathname: '/**',
      },
      // 서울시 문화행사 포스터. src/services/seoulCultureSource.ts의 IMAGE_HOST,
      // src/server/cultureEdgeCache.ts의 IMAGE_SOURCE_HOSTS와 같아야 합니다.
      {
        protocol: 'https',
        hostname: 'culture.seoul.go.kr',
        port: '',
        pathname: '/**',
      },
      // KOPIS 공연 포스터. src/services/kopisCultureSource.ts의 IMAGE_HOST와 같아야 합니다.
      {
        protocol: 'https',
        hostname: 'kopis.or.kr',
        port: '',
        pathname: '/upload/**',
      },
      // 대구 문화행사 포스터. src/services/daeguCultureSource.ts의 IMAGE_HOST와 같아야 합니다.
      {
        protocol: 'https',
        hostname: 'dgfca.or.kr',
        port: '',
        pathname: '/files/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'Content-Security-Policy', value: BASE_CONTENT_SECURITY_POLICY },
        ],
      },
      {
        source: '/assets/fonts/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=604800, stale-while-revalidate=2592000',
          },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        ],
      },
      {
        source: '/vendor/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
  webpack: config => {
    config.module.rules.push({
      test: /\.svg$/,
      use: ['@svgr/webpack'],
    });

    return config;
  },
};

const createConfig = phase => {
  if (phase === PHASE_DEVELOPMENT_SERVER) initOpenNextCloudflareForDev();

  return nextConfig;
};

export default createConfig;
