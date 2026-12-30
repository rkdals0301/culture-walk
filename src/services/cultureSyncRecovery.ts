import {
  readCultureReadModelCache,
  readCultureReadModelMetadataCache,
  readCultureSearchIndexCache,
  readCultureSyncHealthMetadataCache,
  serializeCultureReadModel,
  writeCultureSyncHealthMetadataCache,
} from '@/cache/kv';
import type { CultureCacheBinding, D1Binding } from '@/server/runtimeTypes';
import { filterCurrentCultureListItems, refreshCultureListSnapshotCache } from '@/services/cultureList';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import type { CultureSyncRunState } from '@/services/cultureSyncRunRepository';

export const inspectCulturePublicReadModelRecovery = async (
  d1: D1Binding,
  cache: CultureCacheBinding | undefined,
  run: CultureSyncRunState,
  options: { lightweight?: boolean } = {}
) => {
  if (!cache) throw new Error('Public read model recovery requires a KV binding');

  // On healthy hourly maintenance runs, avoid a full D1 scan + multi-MB KV
  // byte-for-byte comparison whenever fresh read-model metadata already matches.
  if (options.lightweight) {
    const [metadata, syncHealth] = await Promise.all([
      readCultureReadModelMetadataCache(cache),
      readCultureSyncHealthMetadataCache(cache),
    ]);
    const syncHealthMatches =
      run.completedAt !== null &&
      Math.floor(Date.parse(syncHealth?.completedAt ?? '') / 1000) === Math.floor(Date.parse(run.completedAt) / 1000);
    const metadataFresh =
      metadata !== null &&
      metadata.itemCount > 0 &&
      Date.parse(metadata.cachedAt) >= Date.parse(run.startedAt ?? '');
    if (metadataFresh && syncHealthMatches) {
      return { needsReadModelRepair: false, needsSyncHealthRepair: false };
    }
  }

  const [snapshot, searchIndex, expected, syncHealth] = await Promise.all([
    readCultureReadModelCache(cache),
    readCultureSearchIndexCache(cache),
    queryCultureListFromD1(d1),
    readCultureSyncHealthMetadataCache(cache),
  ]);
  const currentSnapshotItems = snapshot ? filterCurrentCultureListItems(snapshot.items) : null;
  const snapshotMatches =
    snapshot !== null &&
    currentSnapshotItems !== null &&
    Date.parse(snapshot.cachedAt) >= Date.parse(run.startedAt ?? '') &&
    serializeCultureReadModel('', currentSnapshotItems) === serializeCultureReadModel('', expected.items) &&
    searchIndex !== null &&
    searchIndex.size === expected.searchIndex.size &&
    Array.from(expected.searchIndex).every(([id, text]) => searchIndex.get(id) === text);

  // D1 timestamps have second precision while the initial KV completion time
  // may include milliseconds. Do not rewrite matching metadata unnecessarily.
  const syncHealthMatches =
    run.completedAt !== null &&
    Math.floor(Date.parse(syncHealth?.completedAt ?? '') / 1000) === Math.floor(Date.parse(run.completedAt) / 1000);
  return { needsReadModelRepair: !snapshotMatches, needsSyncHealthRepair: !syncHealthMatches };
};

/** Recover cache publication after a successful source sync without applying
 * another snapshot or incrementing the missing-event counters. The caller
 * holds the same lease used by source and detail synchronization. */
export const recoverCulturePublicReadModels = async (
  d1: D1Binding,
  cache: CultureCacheBinding | undefined,
  run: CultureSyncRunState,
  ensureHeld: () => Promise<void>
) => {
  const status = await inspectCulturePublicReadModelRecovery(d1, cache, run);
  let readModelRepaired = false;
  if (status.needsReadModelRepair) {
    await ensureHeld();
    const publication = await refreshCultureListSnapshotCache({ d1, cache });
    if (!publication.published) throw new Error('Public read model recovery publication failed');
    readModelRepaired = true;
  }
  let syncHealthRepaired = false;
  if (status.needsSyncHealthRepair && run.completedAt) {
    await ensureHeld();
    syncHealthRepaired = await writeCultureSyncHealthMetadataCache({ completedAt: run.completedAt }, cache);
    if (!syncHealthRepaired) throw new Error('Public read model sync health recovery publication failed');
  }
  return { readModelRepaired, syncHealthRepaired };
};
