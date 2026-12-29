import {
  readCultureDetailCache,
  readCultureReadModelCache,
  writeCultureDetailCache,
} from '@/cache/kv';
import {
  CULTURE_ACCESSIBILITY_JOIN,
  CULTURE_ACCESSIBILITY_SELECT,
  CULTURE_CONTENT_SELECT,
  CULTURE_DETAIL_SELECT,
  CULTURE_ENGLISH_JOIN,
  CULTURE_ENGLISH_SUMMARY_SELECT,
  toCultureAccessibility,
  toCultureContentRow,
  toCultureEnglish,
  toCultureTourApiDetailsRow,
} from '@/services/cultureD1Repository';
import { mapCultureRowToCulture } from '@/services/cultureService';
import type { CultureCacheBinding } from '@/server/runtimeTypes';
import { parseStoredTourApiDetails } from '@/services/tourApiDetails';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import { TOUR_API_SOURCE_KEY_PREFIX } from './cultureIdentity';
import type { D1Binding } from './cultureSyncTypes';

export const DETAIL_READ_MODEL_TTL_SECONDS = 60 * 60 * 24 * 7;
const DETAIL_READ_MODEL_WRITE_BATCH_SIZE = 25;

export const publishCurrentCultureDetailReadModels = async (
  d1: D1Binding,
  cache?: CultureCacheBinding,
  readModelRevisions?: Record<string, string>,
  refreshedCultureIds: readonly number[] = []
) => {
  if (!cache) return { attempted: 0, published: 0 };

  // Every candidate costs a KV read. TourAPI rows are few enough to publish
  // eagerly; the much larger additional sources are published only when a detail
  // changed and are otherwise served by the on-demand D1 read-through.
  const result = await d1
    .prepare(
      `SELECT ${CULTURE_CONTENT_SELECT}, ${CULTURE_DETAIL_SELECT}, ${CULTURE_ENGLISH_SUMMARY_SELECT},
              english.texts_json AS "enTextsJson", ${CULTURE_ACCESSIBILITY_SELECT}
       FROM cultures
       INNER JOIN culture_tour_api_details details ON details.source_key = cultures.source_key
       ${CULTURE_ENGLISH_JOIN}
       ${CULTURE_ACCESSIBILITY_JOIN}
       WHERE cultures.is_active = 1
         AND cultures.end_date >= ?
         AND (
           cultures.source_key LIKE '${TOUR_API_SOURCE_KEY_PREFIX}%'
           OR cultures.id IN (SELECT value FROM json_each(?))
         )
         AND details.is_complete = 1
         AND details.source_modified_at IS cultures.registration_date
       ORDER BY cultures.id`
    )
    .bind(getKoreaDateStartIso(), JSON.stringify(refreshedCultureIds))
    .all();

  const rows = result.results ?? [];
  const readModel = readModelRevisions ? null : await readCultureReadModelCache(cache);
  const revisions = readModelRevisions ?? readModel?.revisions ?? {};
  let published = 0;
  let skipped = 0;

  for (let index = 0; index < rows.length; index += DETAIL_READ_MODEL_WRITE_BATCH_SIZE) {
    const batch = rows.slice(index, index + DETAIL_READ_MODEL_WRITE_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async rawRow => {
        const row = toCultureContentRow(rawRow);
        if (!row) return 'skipped' as const;
        const cultureId = Number(row.id);
        if (!Number.isInteger(cultureId) || cultureId < 1) return 'skipped' as const;
        const cacheVersion = revisions[String(cultureId)] ?? 'legacy-read-model';

        const existing = await readCultureDetailCache(cultureId, cache);
        const existingUpdatedAt = existing?.culture?.updatedAt
          ? new Date(existing.culture.updatedAt).getTime()
          : Number.NaN;
        const rowUpdatedAt = row.updatedAt ? new Date(row.updatedAt).getTime() : Number.NaN;
        if (
          existing?.cacheVersion === cacheVersion &&
          Number.isFinite(existingUpdatedAt) &&
          Number.isFinite(rowUpdatedAt) &&
          existingUpdatedAt === rowUpdatedAt
        ) {
          return 'skipped' as const;
        }

        const detailRow = toCultureTourApiDetailsRow(rawRow);
        if (!detailRow) return 'skipped' as const;
        const culture = mapCultureRowToCulture(
          row,
          parseStoredTourApiDetails(detailRow),
          toCultureEnglish(rawRow),
          toCultureAccessibility(rawRow)
        );
        if (!culture) return 'skipped' as const;
        const written = await writeCultureDetailCache(
          culture.id,
          cacheVersion,
          culture,
          DETAIL_READ_MODEL_TTL_SECONDS,
          cache
        );
        return written ? 'published' as const : 'failed' as const;
      })
    );
    published += results.filter(result => result === 'published').length;
    skipped += results.filter(result => result === 'skipped').length;
  }

  console.info(`[read-model] detail publish attempted=${rows.length} published=${published} skipped=${skipped}`);
  return { attempted: rows.length, published, skipped };
};
