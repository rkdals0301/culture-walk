import { formatRegionName } from '@/i18n/koreanNames';
import {
  CULTURE_ENGLISH_JOIN,
  CULTURE_ENGLISH_SUMMARY_SELECT,
  toCultureListItem,
} from '@/services/cultureD1Repository';
import {
  type D1Binding,
  KOREA_LAT_MAX,
  KOREA_LAT_MIN,
  KOREA_LNG_MAX,
  KOREA_LNG_MIN,
} from '@/services/cultureSyncTypes';
import type { CultureListItem } from '@/types/culture';
import { sortCulturesByRelevantDate } from '@/utils/cultureSort';
import { getKoreaDateStartIso } from '@/utils/dateUtils';
import { normalizeSearchText } from '@/utils/searchText';

// Keeps one long description from crowding the shared search index.
const MAX_SEARCH_TEXT_LENGTH = 2_000;

/** Descriptions make rows large, so a nationwide list is read in several answers. */
const PAGE_SIZE = 1_000;

const buildCultureSearchText = (item: CultureListItem, row: Record<string, unknown>) =>
  normalizeSearchText(
    [
      item.title,
      item.guName,
      item.place,
      row.programIntroduction,
      row.useTarget,
      row.organizationName,
      row.themeClassification,
      row.overview,
      // Lets visitors search in English on the same index.
      ...(item.en ? [item.en.title, item.en.place, formatRegionName(item.guName, 'en')] : []),
    ]
      .filter(value => typeof value === 'string' && value.trim())
      .join('\n')
  ).slice(0, MAX_SEARCH_TEXT_LENGTH);

export const queryCultureListFromD1 = async (d1: D1Binding) => {
  const koreaToday = getKoreaDateStartIso();
  const statement = d1.prepare(
    `SELECT cultures.id AS id, cultures.classification AS classification, cultures.end_date AS endDate,
              cultures.gu_name AS guName, cultures.is_free AS isFree, cultures.lat AS lat, cultures.lng AS lng,
              cultures.main_image AS mainImage, cultures.place AS place, cultures.start_date AS startDate,
              cultures.title AS title, cultures.use_fee AS useFee,
              cultures.program_introduction AS programIntroduction, cultures.use_target AS useTarget,
              cultures.organization_name AS organizationName, cultures.theme_classification AS themeClassification,
              substr(json_extract(details.common_json, '$.overview'), 1, ${MAX_SEARCH_TEXT_LENGTH}) AS overview,
              ${CULTURE_ENGLISH_SUMMARY_SELECT}
       FROM cultures
       LEFT JOIN culture_tour_api_details details
         ON details.source_key = cultures.source_key
        AND details.is_complete = 1
        AND details.source_modified_at IS cultures.registration_date
       ${CULTURE_ENGLISH_JOIN}
       WHERE cultures.is_active = 1
         AND cultures.lat IS NOT NULL
         AND cultures.lng IS NOT NULL
         AND cultures.start_date IS NOT NULL
         AND cultures.end_date IS NOT NULL
         AND (
           (cultures.lat BETWEEN ? AND ? AND cultures.lng BETWEEN ? AND ?)
           OR (cultures.lng BETWEEN ? AND ? AND cultures.lat BETWEEN ? AND ?)
         )
         AND cultures.end_date >= ?
         AND cultures.id > ?
       ORDER BY cultures.id
       LIMIT ${PAGE_SIZE}`
  );
  const rows: Array<Record<string, unknown>> = [];
  let page: Array<Record<string, unknown>>;
  do {
    const result = await statement
      .bind(
        KOREA_LAT_MIN,
        KOREA_LAT_MAX,
        KOREA_LNG_MIN,
        KOREA_LNG_MAX,
        KOREA_LAT_MIN,
        KOREA_LAT_MAX,
        KOREA_LNG_MIN,
        KOREA_LNG_MAX,
        koreaToday,
        Number(rows.at(-1)?.id ?? 0)
      )
      .all();
    page = result.results ?? [];
    rows.push(...page);
  } while (page.length === PAGE_SIZE);

  const searchIndex = new Map<number, string>();
  const items = rows.flatMap<CultureListItem>(row => {
    const item = toCultureListItem(row);
    if (!item) return [];
    searchIndex.set(item.id, buildCultureSearchText(item, row));
    return [item];
  });

  return { items: sortCulturesByRelevantDate(items, koreaToday), searchIndex };
};
