import { CULTURE_CONTENT_SELECT, toCultureContentRow } from '@/services/cultureD1Repository';
import type { CultureContentRow } from '@/services/cultureService';
import { createTourApiDetailSummary, serializeTourApiDetails } from '@/services/tourApiDetails';
import type { TourApiFestivalDetails } from '@/types/culture';

import {
  type CultureSourceKeyPrefix,
  TOUR_API_SOURCE_KEY_PREFIX,
} from './cultureIdentity';
import type { D1Binding } from './cultureSyncTypes';

const STALE_DETAIL_REFRESH_LIMIT = 12;

export type StaleDetailRow = CultureContentRow & { detailSyncFailCount?: number | null };

export const hasStaleCachedTourApiDetails = async (d1: D1Binding) => {
  const result = await d1
    .prepare(
      `SELECT 1 AS pending
       FROM cultures
       LEFT JOIN culture_tour_api_details details ON details.source_key = cultures.source_key
       WHERE cultures.is_active = 1
         AND (cultures.detail_next_retry_at IS NULL OR datetime(cultures.detail_next_retry_at) <= CURRENT_TIMESTAMP)
         AND (
           cultures.detail_refresh_requested_at IS NOT NULL
           OR details.source_key IS NULL
           OR details.is_complete != 1
           OR details.source_modified_at IS NOT cultures.registration_date
         )
       LIMIT 1`
    )
    .all();

  return (result.results?.length ?? 0) > 0;
};

export const readStaleCultureDetailRows = async (
  d1: D1Binding,
  sourceKeyPrefix: CultureSourceKeyPrefix = TOUR_API_SOURCE_KEY_PREFIX,
  limit = STALE_DETAIL_REFRESH_LIMIT
): Promise<StaleDetailRow[]> => {
  // Events without a position are hidden, and one answer locates every event at
  // the same venue. So each unknown venue is asked for once before anything else.
  const result = await d1
    .prepare(
      `SELECT ${CULTURE_CONTENT_SELECT}, cultures.detail_sync_fail_count AS "detailSyncFailCount"
       FROM cultures
       LEFT JOIN culture_tour_api_details details ON details.source_key = cultures.source_key
       WHERE cultures.is_active = 1
         AND cultures.source_key GLOB '${sourceKeyPrefix}*'
         AND (cultures.detail_next_retry_at IS NULL OR datetime(cultures.detail_next_retry_at) <= CURRENT_TIMESTAMP)
         AND (
           cultures.detail_refresh_requested_at IS NOT NULL
           OR details.source_key IS NULL
           OR details.is_complete != 1
           OR details.source_modified_at IS NOT cultures.registration_date
         )
       ORDER BY cultures.detail_refresh_priority DESC,
                CASE WHEN cultures.lat IS NULL AND ROW_NUMBER() OVER (
                  PARTITION BY cultures.lat IS NULL, cultures.gu_name, cultures.place ORDER BY cultures.id
                ) = 1 THEN 0 ELSE 1 END,
                cultures.detail_refresh_requested_at ASC,
                details.synced_at ASC,
                cultures.id
       LIMIT ?`
    )
    .bind(limit)
    .all();

  return (result.results ?? []).flatMap(rawRow => {
    const row = toCultureContentRow(rawRow);
    if (!row) return [];

    const detailSyncFailCount = Number(rawRow.detailSyncFailCount ?? 0);
    return [{ ...row, detailSyncFailCount: Number.isFinite(detailSyncFailCount) ? detailSyncFailCount : 0 }];
  });
};

export const persistCultureDetailRefreshSuccess = async (
  d1: D1Binding,
  row: StaleDetailRow,
  details: TourApiFestivalDetails,
  syncedAt: string,
  location?: { lat: number; lng: number; guName: string | null }
) => {
  const cultureId = Number(row.id);
  const sourceKey = row.sourceKey;
  const serialized = serializeTourApiDetails(details);
  const summary = createTourApiDetailSummary(details);

  await d1.batch([
    d1
      .prepare(
        `INSERT INTO culture_tour_api_details (
          source_key, source_modified_at, common_json, intro_json, info_json, images_json, is_complete, synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(source_key) DO UPDATE SET
          source_modified_at = excluded.source_modified_at,
          common_json = excluded.common_json,
          intro_json = excluded.intro_json,
          info_json = excluded.info_json,
          images_json = excluded.images_json,
          is_complete = excluded.is_complete,
          synced_at = excluded.synced_at`
      )
      .bind(
        sourceKey,
        row.registrationDate ?? null,
        serialized.commonJson,
        serialized.introJson,
        serialized.infoJson,
        serialized.imagesJson,
        serialized.isComplete ? 1 : 0,
        syncedAt
      ),
    d1
      .prepare(
        `UPDATE cultures SET
          homepage_detail_address = ?,
          is_free = ?,
          homepage_address = ?,
          organization_name = ?,
          performer_information = ?,
          program_introduction = ?,
          use_fee = ?,
          use_target = ?,
          lat = COALESCE(?, lat),
          lng = COALESCE(?, lng),
          gu_name = COALESCE(?, gu_name),
          detail_refresh_requested_at = NULL,
          detail_refresh_priority = 0,
          detail_sync_fail_count = 0,
          detail_next_retry_at = NULL,
          detail_last_error = NULL,
          updated_at = ?
        WHERE id = ?`
      )
      .bind(
        summary.homepageDetailAddress,
        summary.isFree,
        summary.homepageAddress,
        summary.organizationName,
        summary.performerInformation,
        summary.programIntroduction,
        summary.useFee,
        summary.useTarget,
        location?.lat ?? null,
        location?.lng ?? null,
        location?.guName ?? null,
        syncedAt,
        cultureId
      ),
    ...(location && row.lat == null && row.place
      ? [
          d1
            .prepare(
              `UPDATE cultures SET lat = ?, lng = ?, gu_name = COALESCE(?, gu_name), updated_at = ?
               WHERE source_key GLOB ? AND lat IS NULL AND place = ? AND gu_name IS ?`
            )
            .bind(
              location.lat,
              location.lng,
              location.guName,
              syncedAt,
              `${String(sourceKey).split(':')[0]}:*`,
              row.place,
              row.guName ?? null
            ),
        ]
      : []),
  ]);
};

export const persistCultureDetailRefreshFailure = async (
  d1: D1Binding,
  sourceKey: string,
  failCount: number,
  retryAt: string,
  message: string
) => {
  await d1
    .prepare(
      `UPDATE cultures
       SET detail_sync_fail_count = ?, detail_next_retry_at = ?, detail_last_error = ?, updated_at = CURRENT_TIMESTAMP
       WHERE source_key = ?`
    )
    .bind(failCount, retryAt, message.slice(0, 1000), sourceKey)
    .run();
};
