import { writeCultureAccessibilitySyncStatusCache } from '@/cache/kv';
import type { RuntimeEnv } from '@/server/runtimeTypes';
import {
  describeAccessibilitySyncError,
  hasPendingAccessibilityWork,
  syncCultureAccessibility,
} from '@/services/cultureAccessibilitySync';
import { createAdditionalCultureSources } from '@/services/cultureAdditionalSources';
import { hasPendingEnglishWork, syncCultureEnglish } from '@/services/cultureEnglishSync';
import { refreshCultureListSnapshotCache } from '@/services/cultureList';
import {
  hasStaleCachedTourApiDetails,
  refreshStaleCachedTourApiDetails,
} from '@/services/cultureSyncDetails';
import { syncCultures } from '@/services/cultureSyncService';
import {
  TOUR_API_ACCESSIBILITY_BASE_URL,
  TOUR_API_BASE_URL,
  TOUR_API_ENGLISH_BASE_URL,
} from '@/services/cultureSyncTypes';

import {
  createRemoteAiBinding,
  createRemoteD1Binding,
  createRemoteKvBinding,
  purgeCloudflareHostCache,
} from './lib/cloudflare-rest';

const DEFAULT_ACCOUNT_ID = 'b8834ef3e605aca12732c948c4719e63';
const DEFAULT_D1_DATABASE_ID = 'eeb25c40-46ce-46ff-8b13-46ea719ea6a6';
const DEFAULT_KV_NAMESPACE_ID = '5a421575aa4b4466bc15c461152e2b04';
const DEFAULT_APP_BASE_URL = 'https://culturewalk.gangmin.dev';

const SNAPSHOT_MAX_ATTEMPTS = 3;
const SNAPSHOT_REQUEST_TIMEOUT_MS = 25_000;
const SNAPSHOT_DEADLINE_MS = 300_000;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const requireEnv = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const parseMode = (argv: string[]) => {
  const raw = argv.find(arg => arg.startsWith('--mode='))?.split('=')[1] ?? process.env.SYNC_MODE ?? 'all';
  return raw === 'snapshot' || raw === 'enrich' ? raw : 'all';
};

const main = async () => {
  const startedAt = Date.now();
  const mode = parseMode(process.argv.slice(2));
  const apiToken = requireEnv('CLOUDFLARE_API_TOKEN');
  const tourApiKey = requireEnv('TOUR_API_KEY');
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || DEFAULT_ACCOUNT_ID;
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim() || DEFAULT_D1_DATABASE_ID;
  const namespaceId = process.env.CLOUDFLARE_KV_NAMESPACE_ID?.trim() || DEFAULT_KV_NAMESPACE_ID;
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim() || '';
  const appBaseUrl = process.env.APP_BASE_URL?.trim() || DEFAULT_APP_BASE_URL;
  const tourApiBaseUrl = process.env.TOUR_API_BASE_URL?.trim() || TOUR_API_BASE_URL;
  const enableAi = process.env.ENABLE_WORKERS_AI === 'true';

  const d1 = createRemoteD1Binding({ accountId, databaseId, apiToken });
  const cache = createRemoteKvBinding({ accountId, namespaceId, apiToken });
  const ai = enableAi ? createRemoteAiBinding({ accountId, apiToken }) : undefined;

  const env: RuntimeEnv = {
    APP_BASE_URL: appBaseUrl,
    SITE_URL: appBaseUrl,
    TOUR_API_BASE_URL: tourApiBaseUrl,
    TOUR_API_KEY: tourApiKey,
    SEOUL_OPEN_API_KEY: process.env.SEOUL_OPEN_API_KEY?.trim() || undefined,
    KOPIS_API_KEY: process.env.KOPIS_API_KEY?.trim() || undefined,
    DB: d1,
    CULTURE_CACHE: cache,
    AI: ai,
  };
  const additionalSources = createAdditionalCultureSources(env);
  console.log(
    `[culture-walk-sync] starting mode=${mode}, sources=tourapi+${additionalSources.map(s => s.name).join('+') || 'none'}`
  );

  if (mode === 'all' || mode === 'snapshot') {
    let result: Awaited<ReturnType<typeof syncCultures>> | null = null;
    let lastError: unknown;

    for (let attempt = 1; attempt <= SNAPSHOT_MAX_ATTEMPTS; attempt += 1) {
      try {
        result = await syncCultures({ baseUrl: tourApiBaseUrl, serviceKey: tourApiKey }, d1, {
          trigger: 'github-actions',
          cache,
          additionalSources,
          requestOptions: {
            requestTimeoutMs: SNAPSHOT_REQUEST_TIMEOUT_MS,
            deadlineAt: Date.now() + SNAPSHOT_DEADLINE_MS,
          },
        });
        break;
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        if (attempt < SNAPSHOT_MAX_ATTEMPTS) {
          const delayMs = attempt * 5_000;
          console.warn(
            `[culture-walk-sync] snapshot attempt ${attempt}/${SNAPSHOT_MAX_ATTEMPTS} failed (${message}); retrying in ${delayMs / 1000}s...`
          );
          await sleep(delayMs);
        }
      }
    }

    if (!result) {
      throw lastError instanceof Error ? lastError : new Error('Culture snapshot sync failed after retries');
    }

    console.log(
      `[culture-walk-sync] snapshot ok: runId=${result.runId}, fetched=${result.fetched}, inserted=${result.inserted}, updated=${result.updated}, deactivated=${result.deactivated}`
    );
  }

  let enrichmentChanged = 0;

  if (mode === 'all' || mode === 'enrich') {
    if (await hasStaleCachedTourApiDetails(d1)) {
      const detailResult = await refreshStaleCachedTourApiDetails(
        { baseUrl: tourApiBaseUrl, serviceKey: tourApiKey },
        d1,
        { additionalSources }
      );
      enrichmentChanged += detailResult.refreshedCultureIds.length;
      console.log(`[culture-walk-sync] detail refresh ok: refreshed=${detailResult.refreshed}`);
    }

    try {
      if (await hasPendingEnglishWork(d1, { canTranslate: Boolean(ai) })) {
        const english = await syncCultureEnglish(d1, {
          official: { baseUrl: TOUR_API_ENGLISH_BASE_URL, serviceKey: tourApiKey },
          ai,
        });
        enrichmentChanged += english.changedCultureIds.length;
        console.log(`[culture-walk-sync] english sync ok: changed=${english.changedCultureIds.length}`);
      }
    } catch (error) {
      console.warn('[culture-walk-sync] english sync skipped:', error instanceof Error ? error.message : String(error));
    }

    try {
      if (await hasPendingAccessibilityWork(d1)) {
        const { changedCultureIds, complete, ...summary } = await syncCultureAccessibility(d1, {
          source: { baseUrl: TOUR_API_ACCESSIBILITY_BASE_URL, serviceKey: tourApiKey },
        });
        enrichmentChanged += changedCultureIds.length;
        await writeCultureAccessibilitySyncStatusCache(
          {
            checkedAt: new Date().toISOString(),
            outcome: complete ? 'completed' : 'incomplete',
            ...summary,
          },
          cache
        );
        console.log(
          `[culture-walk-sync] accessibility sync ok: complete=${complete}, changed=${changedCultureIds.length}`
        );
      }
    } catch (error) {
      const reason = describeAccessibilitySyncError(error);
      console.warn('[culture-walk-sync] accessibility sync skipped:', reason);
      await writeCultureAccessibilitySyncStatusCache(
        {
          checkedAt: new Date().toISOString(),
          outcome: 'failed',
          reason,
          places: 0,
          matchedEvents: 0,
          matchedVenues: 0,
        },
        cache
      );
    }

    if (enrichmentChanged > 0) {
      const published = await refreshCultureListSnapshotCache({ d1, cache });
      console.log(`[culture-walk-sync] republished KV read model: published=${published.published}`);
    }
  }

  if (zoneId) {
    const host = new URL(appBaseUrl).host;
    await purgeCloudflareHostCache({ zoneId, apiToken, hosts: [host] });
    console.log(`[culture-walk-sync] purged Cloudflare edge cache for host=${host}`);
  }

  console.log(`[culture-walk-sync] completed in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
};

main().catch(error => {
  console.error('[culture-walk-sync] fatal:', error);
  process.exitCode = 1;
});
