import type { NewCultureRow } from '@/db/schema';
import { logEvent } from '@/server/structuredLog';

import { excludeDuplicateCultures } from './cultureDuplicates';
import { CULTURE_INFO_SOURCE_KEY_PREFIX } from './cultureIdentity';
import { fetchCultureInfoItems, mapCultureInfoItemToCulture } from './cultureInfoSource';
import { normalizeAndValidateCultureRows } from './cultureSyncNormalize';
import { reconcileCulturesViaStaging } from './cultureSyncRepository';
import {
  type D1Binding,
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  type SyncResult,
  type TourApiConfig,
} from './cultureSyncTypes';

export type CultureInfoSyncStats = Omit<SyncResult, 'runId'>;

/**
 * Reconciles 문화포털 rows as their own snapshot after TourAPI. This source is
 * additive: when it fails (including before the key is granted access) its
 * existing rows stay untouched and the TourAPI result still stands.
 */
export const syncCultureInfoSource = async (
  config: TourApiConfig,
  d1: D1Binding,
  tourApiRows: readonly NewCultureRow[],
  stagingRunKey: string,
  options: { beforeEach?: () => Promise<boolean>; beforeApply?: () => Promise<void> } = {}
): Promise<CultureInfoSyncStats | null> => {
  try {
    const items = await fetchCultureInfoItems(config);
    // Venues without coordinates are common here and cannot be shown on the
    // map or the list, so they are dropped instead of failing the snapshot.
    const normalization = normalizeAndValidateCultureRows(
      items.map(({ item, serviceType }) => mapCultureInfoItemToCulture(item, serviceType)),
      new Date(),
      { minValidCoordinateRatio: 0 }
    );
    const locatedRows = normalization.rows.filter(row => row.lat !== null && row.lng !== null);
    const rows = excludeDuplicateCultures(locatedRows, tourApiRows);
    const snapshot = await reconcileCulturesViaStaging(d1, rows, stagingRunKey, {
      beforeEach: options.beforeEach,
      beforeApply: options.beforeApply,
      sourceKeyPrefix: CULTURE_INFO_SOURCE_KEY_PREFIX,
    });

    const stats: CultureInfoSyncStats = {
      fetched: items.length,
      inserted: snapshot.inserted,
      updated: snapshot.updated,
      reactivated: snapshot.reactivated,
      deactivated: snapshot.deactivated,
      skipped:
        snapshot.skipped +
        normalization.invalidDateCount +
        normalization.missingRequiredFieldCount +
        normalization.invalidCoordinateCount,
      normalized: normalization.rows.length,
      deduplicated: rows.length,
      invalidCoordinates: normalization.invalidCoordinateCount,
      invalidDates: normalization.invalidDateCount,
      missingRequiredFields: normalization.missingRequiredFieldCount,
    };
    logEvent('info', 'culture.culture_info.completed', {
      ...stats,
      duplicates: locatedRows.length - rows.length,
    });
    return stats;
  } catch (error) {
    if (error instanceof Error && error.message === INITIALIZE_LOCK_LEASE_LOST_MESSAGE) throw error;
    logEvent('warn', 'culture.culture_info.skipped', {}, error);
    return null;
  }
};
