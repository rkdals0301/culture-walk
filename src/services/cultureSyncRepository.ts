import type { NewCultureRow } from '@/db/schema';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import {
  CULTURE_SOURCE_KEY_PREFIXES,
  type CultureSourceKeyPrefix,
  TOUR_API_SOURCE_KEY_PREFIX,
} from './cultureIdentity';
import {
  CULTURE_CONTENT_COLUMNS,
  type D1Binding,
  type D1Statement,
  INACTIVE_RETENTION_DAYS,
  MIN_SNAPSHOT_EXISTING_RATIO,
  MIN_VALID_COORDINATE_COUNT,
  type SnapshotStats,
  toCount,
  toCultureContentValues,
} from './cultureSyncTypes';

// Rows that belong to no current source. Each source reconciles only its own rows.
const LEGACY_SOURCE_CONDITION = `(source_key IS NULL OR ${CULTURE_SOURCE_KEY_PREFIXES.map(
  prefix => `source_key NOT GLOB '${prefix}*'`
).join(' AND ')})`;
/** Filled in by the detail refresh. A list entry must not put its placeholders back. */
const DETAIL_ENRICHED_COLUMNS = new Set<string>([
  'homepage_detail_address',
  'is_free',
  'homepage_address',
  'organization_name',
  'performer_information',
  'program_introduction',
  'use_fee',
  'use_target',
]);
const SOURCE_KEY_INDEX = CULTURE_CONTENT_COLUMNS.indexOf('source_key');
const MUTABLE_COLUMNS = CULTURE_CONTENT_COLUMNS.flatMap((column, index) =>
  column === 'source_key' || DETAIL_ENRICHED_COLUMNS.has(column) ? [] : [{ column, index }]
);
// D1 accepts strings of up to 2,000,000 bytes, and a Korean character takes three.
const MAX_PAYLOAD_CHARACTERS = 500_000;

type ContentValues = ReturnType<typeof toCultureContentValues>;

/** Splits the values into JSON arrays that each fit one bound parameter. */
export const toJsonPayloads = (values: readonly unknown[], maxCharacters = MAX_PAYLOAD_CHARACTERS) => {
  const payloads: string[] = [];
  let entries: string[] = [];
  let length = 0;
  for (const value of values) {
    const entry = JSON.stringify(value);
    if (entries.length > 0 && length + entry.length > maxCharacters) {
      payloads.push(`[${entries.join(',')}]`);
      entries = [];
      length = 0;
    }
    entries.push(entry);
    length += entry.length + 1;
  }
  if (entries.length > 0) payloads.push(`[${entries.join(',')}]`);
  return payloads;
};

const jsonValue = (index: number) => `json_extract(incoming.value, '$[${index}]')`;

const INSERT_SQL = `
  INSERT INTO cultures (${CULTURE_CONTENT_COLUMNS.join(', ')}, is_active, last_seen_at)
  SELECT ${CULTURE_CONTENT_COLUMNS.map((_, index) => jsonValue(index)).join(', ')}, 1, CURRENT_TIMESTAMP
  FROM json_each(?) AS incoming
`;

const UPDATE_SQL = `
  UPDATE cultures
  SET ${MUTABLE_COLUMNS.map(({ column, index }) => `${column} = ${jsonValue(index)}`).join(', ')},
      is_active = 1, last_seen_at = CURRENT_TIMESTAMP, missing_snapshot_count = 0,
      deactivated_at = NULL, updated_at = CURRENT_TIMESTAMP
  FROM json_each(?) AS incoming
  WHERE cultures.source_key = ${jsonValue(SOURCE_KEY_INDEX)}
`;

/** An event disappears after it was missing twice, so one incomplete answer hides nothing. */
const MISSING_SQL = `
  UPDATE cultures
  SET missing_snapshot_count = missing_snapshot_count + 1,
      is_active = CASE WHEN missing_snapshot_count + 1 >= 2 THEN 0 ELSE 1 END,
      deactivated_at = CASE WHEN missing_snapshot_count + 1 >= 2 THEN CURRENT_TIMESTAMP ELSE deactivated_at END,
      updated_at = CURRENT_TIMESTAMP
  WHERE is_active = 1 AND source_key IN (SELECT value FROM json_each(?))
`;

const createCleanupStatements = (d1: D1Binding): D1Statement[] => [
  d1.prepare(
    `UPDATE cultures SET is_active = 0, deactivated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE is_active = 1 AND ${LEGACY_SOURCE_CONDITION}`
  ),
  d1.prepare(`DELETE FROM cultures WHERE is_active = 0 AND ${LEGACY_SOURCE_CONDITION}`),
  d1.prepare(
    `DELETE FROM cultures
     WHERE is_active = 0 AND datetime(deactivated_at) < datetime('now', '-${INACTIVE_RETENTION_DAYS} days')`
  ),
  d1.prepare(
    `DELETE FROM culture_tour_api_details
     WHERE source_key NOT IN (SELECT source_key FROM cultures WHERE source_key IS NOT NULL)`
  ),
  d1.prepare(
    `DELETE FROM culture_translations
     WHERE source_key NOT IN (SELECT source_key FROM cultures WHERE source_key IS NOT NULL)`
  ),
  d1.prepare(
    `DELETE FROM culture_accessibility
     WHERE source_key NOT IN (SELECT source_key FROM cultures WHERE source_key IS NOT NULL)`
  ),
];

/**
 * Makes the stored events of one source match its latest snapshot. The rows are
 * compared here and only differences are written, in one transaction: a normal
 * day changes a few rows out of thousands.
 */
export const reconcileCultureSnapshot = async (
  d1: D1Binding,
  rows: readonly NewCultureRow[],
  options: {
    beforeApply?: () => Promise<void>;
    sourceKeyPrefix?: CultureSourceKeyPrefix;
    minRows?: number;
  } = {}
): Promise<SnapshotStats> => {
  const sourceKeyPrefix = options.sourceKeyPrefix ?? TOUR_API_SOURCE_KEY_PREFIX;
  if (rows.length < (options.minRows ?? MIN_VALID_COORDINATE_COUNT)) {
    throw new Error(`스냅샷 건수가 너무 적습니다. source=${sourceKeyPrefix} rows=${rows.length}`);
  }

  const stored = await d1
    .prepare(
      `SELECT source_key, is_active, missing_snapshot_count, ${MUTABLE_COLUMNS.map(({ column }) => column).join(', ')}
       FROM cultures WHERE source_key GLOB '${sourceKeyPrefix}*'`
    )
    .all();
  const storedByKey = new Map((stored.results ?? []).map(row => [String(row.source_key), row]));

  const incomingKeys = new Set<string>();
  const inserts: ContentValues[] = [];
  const updates: ContentValues[] = [];
  let updated = 0;
  let reactivated = 0;
  for (const row of rows) {
    const values = toCultureContentValues(row);
    const sourceKey = String(values[SOURCE_KEY_INDEX]);
    if (!sourceKey.startsWith(sourceKeyPrefix) || incomingKeys.has(sourceKey)) {
      throw new Error(`스냅샷에 다른 출처이거나 중복된 행사가 있습니다. sourceKey=${sourceKey}`);
    }
    incomingKeys.add(sourceKey);

    const current = storedByKey.get(sourceKey);
    if (!current) {
      inserts.push(values);
      continue;
    }
    const isActive = toCount(current.is_active) === 1;
    const differs = MUTABLE_COLUMNS.some(({ column, index }) => (current[column] ?? null) !== values[index]);
    if (!isActive) reactivated += 1;
    else if (differs) updated += 1;
    if (!isActive || differs || toCount(current.missing_snapshot_count) !== 0) updates.push(values);
  }

  const active = Array.from(storedByKey.values()).filter(row => toCount(row.is_active) === 1);
  const koreaToday = getKoreaDateStartIso();
  const currentSourceActive = active.filter(row => String(row.end_date ?? '') >= koreaToday).length;
  if (
    currentSourceActive >= MIN_VALID_COORDINATE_COUNT &&
    rows.length / currentSourceActive < MIN_SNAPSHOT_EXISTING_RATIO
  ) {
    throw new Error(
      `스냅샷 건수가 기존 활성 데이터 대비 급감했습니다. source=${sourceKeyPrefix} staged=${rows.length}, currentSourceActive=${currentSourceActive}`
    );
  }
  const missing = active.filter(row => !incomingKeys.has(String(row.source_key)));

  await options.beforeApply?.();
  const statements = [
    ...toJsonPayloads(updates).map(payload => d1.prepare(UPDATE_SQL).bind(payload)),
    ...toJsonPayloads(inserts).map(payload => d1.prepare(INSERT_SQL).bind(payload)),
    ...toJsonPayloads(missing.map(row => row.source_key)).map(payload => d1.prepare(MISSING_SQL).bind(payload)),
    ...(sourceKeyPrefix === TOUR_API_SOURCE_KEY_PREFIX ? createCleanupStatements(d1) : []),
  ];
  if (statements.length > 0) await d1.batch(statements);

  return {
    inserted: inserts.length,
    updated,
    reactivated,
    deactivated: missing.filter(row => toCount(row.missing_snapshot_count) >= 1).length,
  };
};
