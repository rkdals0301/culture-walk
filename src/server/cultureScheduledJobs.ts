import { readCultureSourceSyncStatusCache, writeCultureAccessibilitySyncStatusCache } from '@/cache/kv';
import { CULTURE_EDGE_CACHE_TAGS, getCultureDetailEdgeCacheTag } from '@/server/httpCache';
import { hasD1DailyRowReadLimitError, hasD1DailyRowWriteLimitError } from '@/server/sqliteError';
import { logEvent } from '@/server/structuredLog';
import type { RuntimeEnv } from '@/server/runtimeTypes';
import {
  hasStaleCachedTourApiDetails,
  refreshStaleCachedTourApiDetails,
} from '@/services/cultureSyncDetails';
import {
  getD1Binding,
  runWithInitializeLock,
} from '@/services/cultureSyncLock';
import {
  getCultureScheduledJob,
  MAINTENANCE_SYNC_MAX_AGE_HOURS,
  RECOVERY_FRESHNESS_HOURS,
  RECOVERY_SYNC_UTC_HOUR,
  shouldRunScheduledSync,
} from '@/services/cultureSyncSchedule';
import { createAdditionalCultureSources } from '@/services/cultureAdditionalSources';
import {
  describeAccessibilitySyncError,
  hasPendingAccessibilityWork,
  syncCultureAccessibility,
} from '@/services/cultureAccessibilitySync';
import { hasPendingEnglishWork, syncCultureEnglish } from '@/services/cultureEnglishSync';
import { refreshCultureListSnapshotCache } from '@/services/cultureList';
import { syncCultures } from '@/services/cultureSyncService';
import { inspectCulturePublicReadModelRecovery, recoverCulturePublicReadModels } from '@/services/cultureSyncRecovery';
import { type CultureSyncRunState, readLatestCultureSyncRun } from '@/services/cultureSyncRunRepository';
import {
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  TOUR_API_ACCESSIBILITY_BASE_URL,
  TOUR_API_BASE_URL,
  TOUR_API_ENGLISH_BASE_URL,
} from '@/services/cultureSyncTypes';

import {
  CULTURE_PUBLIC_CACHE_TAGS,
  type CultureEdgeCacheContext,
  purgeCultureEdgeCache,
} from './cultureEdgeCache';

interface CultureScheduledEvent {
  cron: string;
  scheduledTime: number;
}

const needsSourceSync = (run: CultureSyncRunState | null, maxAgeHours: number) =>
  shouldRunScheduledSync({
    latestSync: run ? {
      status: run.status,
      ageHours: run.completedAt ? (Date.now() - Date.parse(run.completedAt)) / 3_600_000 : null,
    } : null,
  }, maxAgeHours);

/** A source whose key was just added has no record yet. It should not wait for the next daily run. */
const hasUncollectedSource = async (env: RuntimeEnv) => {
  const collected = new Set((await readCultureSourceSyncStatusCache(env.CULTURE_CACHE))?.map(({ source }) => source));
  return createAdditionalCultureSources(env).some(({ name }) => !collected.has(name));
};

const runScheduledSync = async (
  env: RuntimeEnv,
  ctx: CultureEdgeCacheContext,
  trigger: string,
  maxAgeHours = RECOVERY_FRESHNESS_HOURS
) => {
  const startedAt = Date.now();
  logEvent('info', 'culture.snapshot.check_started', { trigger });
  const d1 = getD1Binding(env);
  if (!d1) throw new Error('DB binding is required for scheduled synchronization');

  // Healthy hourly maintenance is read-only. Recheck after taking the lease
  // whenever collection or publication is actually needed.
  const candidate = await readLatestCultureSyncRun(d1);
  const hasNewSource = await hasUncollectedSource(env);
  if (candidate && !hasNewSource && !needsSourceSync(candidate, maxAgeHours)) {
    const status = await inspectCulturePublicReadModelRecovery(d1, env.CULTURE_CACHE, candidate, {
      lightweight: trigger === 'cron-maintenance',
    });
    if (!status.needsReadModelRepair && !status.needsSyncHealthRepair) {
      logEvent('info', 'culture.snapshot.skipped', { trigger, reason: 'fresh-sync', runId: candidate.id });
      return;
    }
  }

  const lockedRun = await runWithInitializeLock(env, async heartbeat => {
    // Public health is an eventually consistent serving signal. Source-sync
    // decisions must use D1 history, checked after acquiring the lease.
    const latest = await readLatestCultureSyncRun(d1);
    if (latest && !hasNewSource && !needsSourceSync(latest, maxAgeHours)) {
      const recovery = await recoverCulturePublicReadModels(d1, env.CULTURE_CACHE, latest, heartbeat.ensureHeld);
      if (recovery.readModelRepaired) {
        await purgeCultureEdgeCache(ctx, CULTURE_PUBLIC_CACHE_TAGS, 'snapshot-read-model-recovery');
      }
      logEvent('info', 'culture.snapshot.skipped', {
        trigger, reason: 'fresh-sync', runId: latest.id, ...recovery,
      });
      return null;
    }

    const serviceKey = env.TOUR_API_KEY;
    if (!serviceKey) throw new Error('TOUR_API_KEY is required for scheduled synchronization');
    const result = await syncCultures(
      { baseUrl: env.TOUR_API_BASE_URL || TOUR_API_BASE_URL, serviceKey },
      d1,
      {
        trigger,
        beforeEach: () => heartbeat.renew(),
        beforeApply: heartbeat.ensureHeld,
        cache: env.CULTURE_CACHE,
        additionalSources: createAdditionalCultureSources(env),
      }
    );
    logEvent('info', 'culture.snapshot.completed', {
      trigger,
      runId: result.runId,
      fetched: result.fetched,
      inserted: result.inserted,
      updated: result.updated,
      durationMs: Date.now() - startedAt,
    });
    await purgeCultureEdgeCache(ctx, CULTURE_PUBLIC_CACHE_TAGS, `snapshot-${trigger}`);
    return result;
  });

  if (!lockedRun.acquired) {
    logEvent('warn', 'culture.snapshot.skipped', { trigger, reason: 'lock-busy' });
    return;
  }
};

// Purging by event stays useful for small changes. Beyond this, all details are purged with one tag.
const MAX_PURGED_DETAIL_TAGS = 100;

/** Every hourly step only stores its changes; the public list is rebuilt once for all of them. */
const publishScheduledChanges = async (
  env: RuntimeEnv,
  ctx: CultureEdgeCacheContext,
  changedCultureIds: ReadonlySet<number>
) => {
  const d1 = getD1Binding(env);
  if (!d1 || changedCultureIds.size === 0) return;

  try {
    const publication = await refreshCultureListSnapshotCache({ d1, cache: env.CULTURE_CACHE });
    if (!publication.published) {
      logEvent('warn', 'culture.scheduled_changes.publish_failed', { changed: changedCultureIds.size });
    }
  } catch (error) {
    // The next hourly run compares the list with D1 and repairs it.
    logEvent('warn', 'culture.scheduled_changes.publish_failed', { changed: changedCultureIds.size }, error);
  }
  // Hourly enrichment (detail/translation/accessibility) only purges the changed
  // detail pages so list/feed/viewport/sitemap edge caches stay warm until the
  // daily snapshot or 6h edge TTL expiry.
  await purgeCultureEdgeCache(
    ctx,
    changedCultureIds.size > MAX_PURGED_DETAIL_TAGS
      ? [CULTURE_EDGE_CACHE_TAGS.detail]
      : Array.from(changedCultureIds, getCultureDetailEdgeCacheTag),
    'scheduled-changes'
  );
};

const runScheduledDetailRefresh = async (env: RuntimeEnv): Promise<number[]> => {
  const serviceKey = env.TOUR_API_KEY;
  if (!serviceKey) return [];
  const d1 = getD1Binding(env);
  if (!d1) return [];

  if (!(await hasStaleCachedTourApiDetails(d1))) {
    logEvent('info', 'culture.detail_refresh.skipped', { reason: 'no-pending-details' });
    return [];
  }

  const startedAt = Date.now();
  const lockedRun = await runWithInitializeLock(env, async heartbeat => {
    const result = await refreshStaleCachedTourApiDetails(
      { baseUrl: env.TOUR_API_BASE_URL || TOUR_API_BASE_URL, serviceKey },
      d1,
      { beforeEach: () => heartbeat.renew(), additionalSources: createAdditionalCultureSources(env) }
    );
    logEvent('info', 'culture.detail_refresh.completed', {
      refreshed: result.refreshed,
      durationMs: Date.now() - startedAt,
    });
    return result;
  });

  if (!lockedRun.acquired) {
    logEvent('info', 'culture.detail_refresh.skipped', { reason: 'lock-busy' });
    return [];
  }
  return lockedRun.value.refreshedCultureIds;
};

/** English text is an extra: whatever goes wrong here must not fail the Korean collection. */
const runScheduledEnglishSync = async (env: RuntimeEnv): Promise<number[]> => {
  const d1 = getD1Binding(env);
  const serviceKey = env.TOUR_API_KEY;
  if (!d1 || !serviceKey) return [];

  try {
    if (!(await hasPendingEnglishWork(d1, { canTranslate: Boolean(env.AI) }))) return [];
    const lockedRun = await runWithInitializeLock(env, async heartbeat => {
      const result = await syncCultureEnglish(d1, {
        official: { baseUrl: TOUR_API_ENGLISH_BASE_URL, serviceKey },
        ai: env.AI,
        beforeEach: async () => {
          if (!(await heartbeat.renew())) throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
        },
      });
      return result.changedCultureIds;
    });
    if (!lockedRun.acquired) logEvent('info', 'culture.english.skipped', { reason: 'lock-busy' });
    return lockedRun.value ?? [];
  } catch (error) {
    logEvent('warn', 'culture.english.failed', {}, error);
    return [];
  }
};

/** Also an extra. It fails quietly every hour until the key is approved for the barrier-free service. */
const runScheduledAccessibilitySync = async (env: RuntimeEnv): Promise<number[]> => {
  const d1 = getD1Binding(env);
  const serviceKey = env.TOUR_API_KEY;
  if (!d1 || !serviceKey) return [];

  try {
    if (!(await hasPendingAccessibilityWork(d1))) return [];
    const lockedRun = await runWithInitializeLock(env, async heartbeat => {
      const { changedCultureIds, complete, ...summary } = await syncCultureAccessibility(d1, {
        source: { baseUrl: TOUR_API_ACCESSIBILITY_BASE_URL, serviceKey },
        beforeEach: async () => {
          if (!(await heartbeat.renew())) throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
        },
      });
      await writeCultureAccessibilitySyncStatusCache(
        {
          checkedAt: new Date().toISOString(),
          outcome: complete ? 'completed' : 'incomplete',
          ...summary,
        },
        env.CULTURE_CACHE
      );
      return changedCultureIds;
    });
    if (!lockedRun.acquired) logEvent('info', 'culture.accessibility.skipped', { reason: 'lock-busy' });
    return lockedRun.value ?? [];
  } catch (error) {
    logEvent('warn', 'culture.accessibility.failed', {}, error);
    await writeCultureAccessibilitySyncStatusCache(
      {
        checkedAt: new Date().toISOString(),
        outcome: 'failed',
        reason: describeAccessibilitySyncError(error),
        places: 0,
        matchedEvents: 0,
        matchedVenues: 0,
      },
      env.CULTURE_CACHE
    );
    return [];
  }
};

export const runCultureScheduledEvent = async (
  event: CultureScheduledEvent,
  env: RuntimeEnv,
  ctx: CultureEdgeCacheContext
) => {
  const job = getCultureScheduledJob(event.cron);
  logEvent('info', 'culture.cron.received', {
    job,
    cron: event.cron,
    scheduledAt: new Date(event.scheduledTime).toISOString(),
  });

  try {
    if (job === 'detail-refresh') {
      try {
        await runScheduledSync(env, ctx, 'cron-maintenance', MAINTENANCE_SYNC_MAX_AGE_HOURS);
        const changedCultureIds = new Set([
          ...(await runScheduledDetailRefresh(env)),
          ...(await runScheduledEnglishSync(env)),
          ...(await runScheduledAccessibilitySync(env)),
        ]);
        await publishScheduledChanges(env, ctx, changedCultureIds);
      } catch (error) {
        if (hasD1DailyRowReadLimitError(error)) {
          logEvent('warn', 'culture.detail_refresh.skipped', { reason: 'd1-daily-row-read-limit' });
          return;
        }
        if (hasD1DailyRowWriteLimitError(error)) {
          logEvent('warn', 'culture.detail_refresh.skipped', { reason: 'd1-daily-row-write-limit' });
          return;
        }
        throw error;
      }
      return;
    }

    if (job === 'snapshot') {
      const scheduledHour = new Date(event.scheduledTime).getUTCHours();
      const trigger = scheduledHour === RECOVERY_SYNC_UTC_HOUR ? 'cron-recovery' : 'cron';
      await runScheduledSync(env, ctx, trigger);
      return;
    }

    logEvent('warn', 'culture.cron.ignored', { cron: event.cron, reason: 'unknown-schedule' });
  } catch (error) {
    logEvent(
      'error',
      'culture.cron.failed',
      {
        job,
        reason: hasD1DailyRowWriteLimitError(error) ? 'd1-daily-row-write-limit' : 'unexpected-error',
      },
      error
    );
    throw error;
  }
};
