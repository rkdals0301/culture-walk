import { logEvent } from '@/server/structuredLog';
import { CULTURE_ACCESSIBILITY_FIELDS, type CultureAccessibilityFields } from '@/types/culture';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import {
  type AccessibilityCandidate,
  type AccessibilityMatch,
  type AccessiblePlace,
  matchAccessiblePlaces,
} from './cultureAccessibilityMatch';
import { fetchTourApiPage } from './cultureSyncSource';
import { type D1Binding, INITIALIZE_LOCK_LEASE_LOST_MESSAGE, type TourApiConfig } from './cultureSyncTypes';
import { normalizeTourApiText } from './tourApiDetails';

const RUN_DEADLINE_MS = 6 * 60_000;
// The list service answers slowly: 1,000 rows did not arrive within the usual 8 seconds.
const REQUEST_TIMEOUT_MS = 30_000;
const LIST_PAGE_SIZE = 500;
const LIST_PAGE_LIMIT = 60;
const DETAIL_LIMIT = 60;
/** One missing row in thousands must not stop every event from being linked. */
const LIST_SHORTFALL_RATIO = 0.01;
/** Attractions, cultural facilities, events, sports and shopping. Lodging, restaurants and courses host no events. */
const CONTENT_TYPE_IDS = ['12', '14', '15', '28', '38'];

type AccessiblePlaceItem = {
  contentid?: string;
  contenttypeid?: string;
  title?: string;
  mapx?: string;
  mapy?: string;
  modifiedtime?: string;
};

interface AccessibilitySyncOptions {
  source: TourApiConfig;
  /** Renews the lease and throws when it was lost. */
  beforeEach?: () => Promise<void>;
  now?: Date;
}

const toUtcDay = (now = new Date()) => now.toISOString().slice(0, 10);

/** Only messages written for the source itself are safe to publish. */
export const describeAccessibilitySyncError = (error: unknown) => {
  if (!(error instanceof Error)) return 'unknown';
  return /^(?:TourAPI|Barrier-free) /.test(error.message) ? error.message.slice(0, 200) : error.name;
};

const fetchAccessiblePlaces = async (
  options: AccessibilitySyncOptions,
  deadlineAt: number
): Promise<{ places: AccessiblePlace[]; missing: number }> => {
  const places: AccessiblePlace[] = [];
  let missing = 0;
  for (const contentTypeId of CONTENT_TYPE_IDS) {
    const contentIds = new Set<string>();
    let totalCount = 0;
    let pageNo = 1;
    do {
      if (pageNo > LIST_PAGE_LIMIT) throw new Error(`Barrier-free list exceeds the page limit. type=${contentTypeId}`);
      await options.beforeEach?.();
      const page = await fetchTourApiPage<AccessiblePlaceItem>(
        options.source,
        'areaBasedList2',
        { contentTypeId, arrange: 'A', numOfRows: LIST_PAGE_SIZE, pageNo },
        1,
        { deadlineAt, requestTimeoutMs: REQUEST_TIMEOUT_MS }
      ).catch((error: unknown) => {
        throw new Error(
          `Barrier-free list failed at type=${contentTypeId}, page=${pageNo}: ${describeAccessibilitySyncError(error)}`,
          { cause: error }
        );
      });
      totalCount = page.totalCount;
      for (const item of page.items) {
        const contentId = String(item.contentid ?? '');
        if (!contentId || contentIds.has(contentId)) continue;
        contentIds.add(contentId);
        if (!/^\d+$/.test(contentId)) continue;
        places.push({
          contentId,
          typeId: contentTypeId,
          title: normalizeTourApiText(item.title),
          lat: Number(item.mapy),
          lng: Number(item.mapx),
          modifiedTime: String(item.modifiedtime ?? ''),
        });
      }
      pageNo += 1;
    } while ((pageNo - 1) * LIST_PAGE_SIZE < totalCount);
    // The source repeats or drops a row between pages now and then. More than that is a broken answer.
    const shortfall = Math.max(0, totalCount - contentIds.size);
    if (shortfall > Math.floor(totalCount * LIST_SHORTFALL_RATIO)) {
      throw new Error(
        `Barrier-free list is incomplete. type=${contentTypeId}, expected=${totalCount}, received=${contentIds.size}`
      );
    }
    missing += shortfall;
  }
  if (places.length === 0) throw new Error('Barrier-free list is empty');
  return { places, missing };
};

/** The source ends most values with a fixed "_무장애 편의시설" tag that says nothing to a reader. */
export const normalizeAccessibilityFields = (item: Record<string, unknown> | undefined): CultureAccessibilityFields =>
  Object.fromEntries(
    CULTURE_ACCESSIBILITY_FIELDS.flatMap(field => {
      const value = item?.[field];
      const text = normalizeTourApiText(typeof value === 'string' ? value : '')
        .replace(/[\s_]*무장애\s*편의시설\s*$/gm, '')
        .trim();
      return /[가-힣A-Za-z0-9]/.test(text) ? [[field, text]] : [];
    })
  );

const getVersion = ({ basis, place }: AccessibilityMatch) => `${basis}:${place.contentId}:${place.modifiedTime}`;

/** Read-only check, so an hourly run with nothing to do needs no lock and no writes. */
export const hasPendingAccessibilityWork = async (d1: D1Binding, now?: Date) => {
  const result = await d1
    .prepare('SELECT 1 AS found FROM culture_accessibility_days WHERE day = ?')
    .bind(toUtcDay(now))
    .all();
  return !result.results?.length;
};

/** Once a day, links events to the Korea Tourism Organization's barrier-free entries. */
export const syncCultureAccessibility = async (d1: D1Binding, options: AccessibilitySyncOptions) => {
  const deadlineAt = Date.now() + RUN_DEADLINE_MS;
  const { places, missing } = await fetchAccessiblePlaces(options, deadlineAt);
  const listedIds = new Set(places.map(place => place.contentId));

  const active = await d1
    .prepare(
      `SELECT cultures.id AS id, cultures.source_key AS sourceKey, cultures.lat AS lat, cultures.lng AS lng,
              COALESCE(json_extract(details.intro_json, '$.eventplace'), '') AS venue,
              accessibility.source_version AS sourceVersion
       FROM cultures
       LEFT JOIN culture_tour_api_details details ON details.source_key = cultures.source_key
       LEFT JOIN culture_accessibility accessibility ON accessibility.source_key = cultures.source_key
       WHERE cultures.is_active = 1 AND cultures.end_date >= ?
         AND cultures.lat IS NOT NULL AND cultures.lng IS NOT NULL`
    )
    .bind(getKoreaDateStartIso(options.now))
    .all();
  const rows = active.results ?? [];
  const matches = matchAccessiblePlaces(places, rows as unknown as AccessibilityCandidate[]);

  const changed: number[] = [];
  const detailRequests = new Map<string, Promise<CultureAccessibilityFields>>();
  const fetchFields = (contentId: string) => {
    const request =
      detailRequests.get(contentId) ??
      fetchTourApiPage<Record<string, unknown>>(
        options.source,
        'detailWithTour2',
        { contentId, pageNo: 1, numOfRows: 1 },
        1,
        { deadlineAt, requestTimeoutMs: REQUEST_TIMEOUT_MS }
      ).then(page => normalizeAccessibilityFields(page.items[0]));
    detailRequests.set(contentId, request);
    return request;
  };

  let pending = 0;
  let failed = 0;
  let failure: unknown;
  let removed = 0;
  for (const row of rows) {
    const sourceKey = String(row.sourceKey);
    const match = matches.get(sourceKey);
    if (!match) {
      if (!row.sourceVersion) continue;
      const storedId = String(row.sourceVersion).split(':')[1] ?? '';
      await options.beforeEach?.();
      if (missing > 0 && /^\d+$/.test(storedId) && !listedIds.has(storedId)) {
        // The place may be the row the list left out, so ask for it directly before taking it down.
        if (Date.now() >= deadlineAt || detailRequests.size >= DETAIL_LIMIT) {
          pending += 1;
          continue;
        }
        try {
          if (Object.keys(await fetchFields(storedId)).length > 0) continue;
        } catch (error) {
          failed += 1;
          failure ??= error;
          logEvent('warn', 'culture.accessibility.detail_failed', { sourceKey }, error);
          continue;
        }
      }
      await d1.prepare('DELETE FROM culture_accessibility WHERE source_key = ?').bind(sourceKey).run();
      changed.push(Number(row.id));
      removed += 1;
      continue;
    }

    const version = getVersion(match);
    if (row.sourceVersion === version) continue;
    if (Date.now() >= deadlineAt || detailRequests.size >= DETAIL_LIMIT) {
      pending += 1;
      continue;
    }
    await options.beforeEach?.();
    try {
      const fields = await fetchFields(match.place.contentId);
      await d1
        .prepare(
          `INSERT INTO culture_accessibility (source_key, basis, place_name, source_version, fields_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(source_key) DO UPDATE SET
             basis = excluded.basis, place_name = excluded.place_name, source_version = excluded.source_version,
             fields_json = excluded.fields_json, updated_at = excluded.updated_at`
        )
        .bind(sourceKey, match.basis, match.place.title, version, JSON.stringify(fields), new Date().toISOString())
        .run();
      changed.push(Number(row.id));
    } catch (error) {
      if (error instanceof Error && error.message === INITIALIZE_LOCK_LEASE_LOST_MESSAGE) throw error;
      failed += 1;
      failure ??= error;
      logEvent('warn', 'culture.accessibility.detail_failed', { sourceKey }, error);
    }
  }

  const matchedEvents = Array.from(matches.values()).filter(match => match.basis === 'event').length;
  const summary = { places: places.length, matchedEvents, matchedVenues: matches.size - matchedEvents };
  logEvent('info', 'culture.accessibility.completed', {
    ...summary,
    missing,
    events: rows.length,
    changed: changed.length,
    removed,
    failed,
    pending,
  });
  // Unfinished work is picked up by the next hourly run instead of the next day.
  const complete = failed === 0 && pending === 0;
  if (complete) {
    await d1
      .prepare('INSERT INTO culture_accessibility_days (day, synced_at) VALUES (?, ?) ON CONFLICT(day) DO NOTHING')
      .bind(toUtcDay(options.now), new Date().toISOString())
      .run();
  }
  const reasons = [
    ...(failed > 0 ? [`상세 ${failed}건 실패: ${describeAccessibilitySyncError(failure)}`] : []),
    ...(pending > 0 ? [`${pending}건은 다음 수집으로 미룸`] : []),
  ];
  return { changedCultureIds: changed, complete, reason: reasons.join(', ') || null, ...summary };
};
