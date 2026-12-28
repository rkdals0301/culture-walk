import { localizePath } from '@/i18n/locale';
import { getRuntimeDeps } from '@/server/cloudflare';
import { getCulturePublicListSnapshot } from '@/services/cultureList';
import { SITE_URL } from '@/utils/siteMetadata';

import type { MetadataRoute } from 'next';

// The sitemap is generated from the same KV-first read model as the public app.
// Paid D1 is only used to recover a missing KV model, not on the normal crawler path.
export const dynamic = 'force-dynamic';

const withLanguages = (path: string) => {
  const korean = path === '/' ? SITE_URL : `${SITE_URL}${path}`;
  const english = `${SITE_URL}${localizePath(path, 'en')}`;
  return { korean, english, alternates: { languages: { ko: korean, en: english, 'x-default': korean } } };
};

const STATIC_PAGES = [
  { path: '/', changeFrequency: 'daily', priority: 1 },
  { path: '/map', changeFrequency: 'daily', priority: 0.9 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/contact', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/privacy', changeFrequency: 'yearly', priority: 0.3 },
] as const;

const STATIC_ENTRIES: MetadataRoute.Sitemap = STATIC_PAGES.flatMap(({ path, ...entry }) => {
  const { korean, english, alternates } = withLanguages(path);
  return [
    { ...entry, url: korean, alternates },
    { ...entry, url: english, alternates },
  ];
});

const toSitemapImage = (value: string | null) => {
  const imageUrl = value?.trim();
  if (!imageUrl) {
    return undefined;
  }

  try {
    const parsedUrl = new URL(imageUrl);
    return parsedUrl.protocol === 'https:' ? parsedUrl.toString() : undefined;
  } catch {
    return undefined;
  }
};

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  const snapshot = await getCulturePublicListSnapshot(await getRuntimeDeps());
  if (!snapshot) return STATIC_ENTRIES;

  const cultureEntries: MetadataRoute.Sitemap = [...snapshot.items]
    .sort((left, right) => left.id - right.id)
    .flatMap(row => {
      const image = toSitemapImage(row.mainImage);

      const { korean, english, alternates } = withLanguages(`/cultures/${row.id}`);
      const entry = {
        changeFrequency: 'daily' as const,
        priority: 0.8,
        ...(image ? { images: [image] } : {}),
      };

      // English detail pages are listed once their content is in English.
      return row.en
        ? [
            { ...entry, url: korean, alternates },
            { ...entry, url: english, alternates },
          ]
        : [{ ...entry, url: korean }];
    });

  return [...STATIC_ENTRIES, ...cultureEntries];
};

export default sitemap;
