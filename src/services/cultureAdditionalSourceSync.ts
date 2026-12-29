import type { NewCultureRow } from '@/db/schema';
import { logEvent } from '@/server/structuredLog';
import type { TourApiFestivalDetails } from '@/types/culture';

import { excludeDuplicateCultures } from './cultureDuplicates';
import type { CultureSourceKeyPrefix } from './cultureIdentity';
import { normalizeAndValidateCultureRows } from './cultureSyncNormalize';
import { reconcileCulturesViaStaging } from './cultureSyncRepository';
import {
  type D1Binding,
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  type SyncResult,
  type TourApiRequestOptions,
} from './cultureSyncTypes';

/** A source collected next to TourAPI, such as 서울시 문화행사 정보. */
export type AdditionalCultureSource = {
  name: string;
  prefix: CultureSourceKeyPrefix;
  fetchRows: () => Promise<NewCultureRow[]>;
  /** Null when the source no longer lists the event. */
  fetchDetails: (sourceKey: string, options: TourApiRequestOptions) => Promise<TourApiFestivalDetails | null>;
};

export type AdditionalSourceSyncStats = Omit<SyncResult, 'runId'>;

/**
 * Reconciles the rows of one additional source as their own snapshot after
 * TourAPI. When the source fails, its existing rows stay untouched and the
 * TourAPI result still stands. Rows already covered by `preferredRows` are left out.
 */
export const syncAdditionalCultureSource = async (
  source: AdditionalCultureSource,
  d1: D1Binding,
  preferredRows: readonly NewCultureRow[],
  stagingRunKey: string,
  options: { beforeEach?: () => Promise<boolean>; beforeApply?: () => Promise<void> } = {}
): Promise<{ stats: AdditionalSourceSyncStats; rows: NewCultureRow[] } | null> => {
  try {
    const fetchedRows = await source.fetchRows();
    // Venues without coordinates cannot be shown on the map or the list,
    // so they are dropped instead of failing the snapshot.
    const normalization = normalizeAndValidateCultureRows(fetchedRows, new Date(), { minValidCoordinateRatio: 0 });
    const locatedRows = normalization.rows.filter(row => row.lat !== null && row.lng !== null);
    const rows = excludeDuplicateCultures(locatedRows, preferredRows);
    const snapshot = await reconcileCulturesViaStaging(d1, rows, stagingRunKey, {
      beforeEach: options.beforeEach,
      beforeApply: options.beforeApply,
      sourceKeyPrefix: source.prefix,
    });

    const stats: AdditionalSourceSyncStats = {
      fetched: fetchedRows.length,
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
    logEvent('info', 'culture.additional_source.completed', {
      source: source.name,
      ...stats,
      duplicates: locatedRows.length - rows.length,
    });
    return { stats, rows };
  } catch (error) {
    if (error instanceof Error && error.message === INITIALIZE_LOCK_LEASE_LOST_MESSAGE) throw error;
    logEvent('warn', 'culture.additional_source.skipped', { source: source.name }, error);
    return null;
  }
};
