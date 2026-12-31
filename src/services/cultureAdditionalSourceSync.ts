import type { NewCultureRow } from '@/db/schema';
import { logEvent } from '@/server/structuredLog';
import type { TourApiFestivalDetails } from '@/types/culture';

/** The last collection of one source next to TourAPI, such as 서울시 문화행사 정보. */
export interface CultureSourceSyncStatus {
  source: string;
  checkedAt: string;
  outcome: 'completed' | 'failed';
  /** Why it failed, without internal details. */
  reason: string | null;
  /** Events the source returned. */
  fetched: number;
  /** Events kept after validation and removal of duplicates. */
  stored: number;
  /** Kept events with a position. Only these are public. */
  located: number;
}

import { excludeDuplicateCultures } from './cultureDuplicates';
import type { CultureSourceKeyPrefix } from './cultureIdentity';
import { normalizeAndValidateCultureRows } from './cultureSyncNormalize';
import { reconcileCultureSnapshot } from './cultureSyncRepository';
import {
  type D1Binding,
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  type SyncResult,
  type TourApiRequestOptions,
} from './cultureSyncTypes';

/** A source collected next to TourAPI, such as 서울시 문화행사 정보. */
export type AdditionalCultureDetails = {
  details: TourApiFestivalDetails;
  /** Set by sources whose list has no coordinates. */
  location?: { lat: number; lng: number; guName: string | null };
};

export type AdditionalCultureSource = {
  name: string;
  prefix: CultureSourceKeyPrefix;
  /** Stores rows without coordinates. They stay hidden until their details add a location. */
  keepsUnlocatedRows?: boolean;
  /** Fewest rows to accept. Lower it for sources that list only a few events. */
  minRows?: number;
  /** Details stored per run. */
  detailLimit?: number;
  /** Details requested at the same time. */
  detailConcurrency?: number;
  fetchRows: (d1: D1Binding) => Promise<NewCultureRow[]>;
  /** Null when the source no longer lists the event. */
  fetchDetails: (sourceKey: string, options: TourApiRequestOptions) => Promise<AdditionalCultureDetails | null>;
};

export type AdditionalSourceSyncStats = Omit<SyncResult, 'runId'>;

/** Only messages written for the sources are safe to publish, without the text an API returned. */
export const describeSourceSyncError = (error: unknown) => {
  if (!(error instanceof Error)) return 'unknown';
  return /^(?:TourAPI|서울 문화행사|KOPIS|대구 문화행사|장소 목록|스냅샷|좌표 데이터)/.test(error.message)
    ? error.message.replace(/(응답 오류 [\w-]+):[\s\S]*/, '$1').slice(0, 200)
    : error.name;
};

/**
 * Reconciles the rows of one additional source as their own snapshot after
 * TourAPI. When the source fails, its existing rows stay untouched and the
 * TourAPI result still stands. Rows already covered by `preferredRows` are left out.
 */
export const syncAdditionalCultureSource = async (
  source: AdditionalCultureSource,
  d1: D1Binding,
  preferredRows: readonly NewCultureRow[],
  options: { beforeApply?: () => Promise<void> } = {}
): Promise<{ stats: AdditionalSourceSyncStats | null; rows: NewCultureRow[]; status: CultureSourceSyncStatus }> => {
  try {
    const fetchedRows = await source.fetchRows(d1);
    // Venues without coordinates cannot be shown on the map or the list,
    // so they are dropped, or kept hidden, instead of failing the snapshot.
    const normalization = normalizeAndValidateCultureRows(fetchedRows, new Date(), {
      minValidCoordinateRatio: 0,
      minValidCoordinateCount: source.keepsUnlocatedRows ? 0 : source.minRows,
    });
    const candidateRows = source.keepsUnlocatedRows
      ? normalization.rows
      : normalization.rows.filter(row => row.lat !== null && row.lng !== null);
    const rows = excludeDuplicateCultures(candidateRows, preferredRows);
    const snapshot = await reconcileCultureSnapshot(d1, rows, {
      beforeApply: options.beforeApply,
      sourceKeyPrefix: source.prefix,
      minRows: source.minRows,
    });

    const stats: AdditionalSourceSyncStats = {
      fetched: fetchedRows.length,
      inserted: snapshot.inserted,
      updated: snapshot.updated,
      reactivated: snapshot.reactivated,
      deactivated: snapshot.deactivated,
      skipped:
        normalization.invalidDateCount +
        normalization.missingRequiredFieldCount +
        (source.keepsUnlocatedRows ? 0 : normalization.invalidCoordinateCount),
      normalized: normalization.rows.length,
      deduplicated: rows.length,
      invalidCoordinates: normalization.invalidCoordinateCount,
      invalidDates: normalization.invalidDateCount,
      missingRequiredFields: normalization.missingRequiredFieldCount,
    };
    logEvent('info', 'culture.additional_source.completed', {
      source: source.name,
      ...stats,
      duplicates: candidateRows.length - rows.length,
    });
    return {
      stats,
      rows,
      status: {
        source: source.name,
        checkedAt: new Date().toISOString(),
        outcome: 'completed',
        reason: null,
        fetched: fetchedRows.length,
        stored: rows.length,
        located: rows.filter(row => row.lat != null && row.lng != null).length,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === INITIALIZE_LOCK_LEASE_LOST_MESSAGE) throw error;
    logEvent('warn', 'culture.additional_source.skipped', { source: source.name }, error);
    return {
      stats: null,
      rows: [],
      status: {
        source: source.name,
        checkedAt: new Date().toISOString(),
        outcome: 'failed',
        reason: describeSourceSyncError(error),
        fetched: 0,
        stored: 0,
        located: 0,
      },
    };
  }
};
