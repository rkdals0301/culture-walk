import type { AiBinding } from '@/server/runtimeTypes';
import { logEvent } from '@/server/structuredLog';
import {
  CULTURE_CONTENT_SELECT,
  CULTURE_DETAIL_SELECT,
  toCultureContentRow,
  toCultureTourApiDetailsRow,
} from '@/services/cultureD1Repository';
import { mapCultureRowToCulture, mapTourApiFestivalToCulture } from '@/services/cultureService';
import { normalizeTourApiDetails, parseStoredTourApiDetails } from '@/services/tourApiDetails';
import type { CultureEnglishTexts, CultureTranslationSource } from '@/types/culture';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import { getTourApiContentId } from './cultureIdentity';
import { type EnglishMatchCandidate, matchOfficialEnglish, splitOfficialTitle } from './cultureOfficialEnglish';
import { fetchCulturesFromTourApi, fetchTourApiFestivalDetails } from './cultureSyncSource';
import {
  type D1Binding,
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  TOUR_API_ENGLISH_FESTIVAL_TYPE_ID,
  type TourApiConfig,
  toCount,
} from './cultureSyncTypes';
import { DAILY_NEURON_LIMIT, createTranslationInput, estimateNeurons, translateCulture } from './cultureTranslator';

const RUN_DEADLINE_MS = 4 * 60_000;
const OFFICIAL_DETAIL_LIMIT = 30;
const TRANSLATION_LIMIT = 30;
const TRANSLATION_CONCURRENCY = 3;
const MAX_TRANSLATION_ATTEMPTS = 3;

const PENDING_TRANSLATION_FROM = `
       FROM cultures
       INNER JOIN culture_tour_api_details details
         ON details.source_key = cultures.source_key
        AND details.is_complete = 1
        AND details.source_modified_at IS cultures.registration_date
       LEFT JOIN culture_translations english ON english.source_key = cultures.source_key
       WHERE cultures.is_active = 1 AND cultures.end_date >= ?
         AND cultures.lat IS NOT NULL AND cultures.lng IS NOT NULL
         AND (
           english.source_key IS NULL
           OR (english.origin <> 'official' AND english.source_version IS NOT cultures.registration_date)
           OR (english.origin = 'failed' AND english.fail_count < ?)
         )
`;

interface EnglishSyncOptions {
  official: TourApiConfig;
  ai?: AiBinding;
  /** Renews the lease and throws when it was lost. */
  beforeEach?: () => Promise<void>;
  now?: Date;
}

interface EnglishRecord {
  sourceKey: string;
  origin: CultureTranslationSource;
  sourceVersion: string | null;
  title: string;
  place: string;
  texts: CultureEnglishTexts;
}

const ensureDay = (d1: D1Binding, day: string) =>
  d1.prepare('INSERT INTO culture_translation_days (day) VALUES (?) ON CONFLICT(day) DO NOTHING').bind(day).run();

const readDay = async (d1: D1Binding, day: string) => {
  const result = await d1
    .prepare('SELECT neurons, official_synced_at AS officialSyncedAt FROM culture_translation_days WHERE day = ?')
    .bind(day)
    .all();
  const row = result.results?.[0];
  return { neurons: toCount(row?.neurons), officialSyncedAt: row?.officialSyncedAt ?? null };
};

const addNeurons = (d1: D1Binding, day: string, neurons: number) =>
  d1
    .prepare('UPDATE culture_translation_days SET neurons = MAX(0, neurons + ?) WHERE day = ?')
    .bind(neurons, day)
    .run();

const saveEnglish = (d1: D1Binding, record: EnglishRecord) =>
  d1
    .prepare(
      `INSERT INTO culture_translations (source_key, origin, source_version, title, place, texts_json, fail_count, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)
       ON CONFLICT(source_key) DO UPDATE SET
         origin = excluded.origin, source_version = excluded.source_version, title = excluded.title,
         place = excluded.place, texts_json = excluded.texts_json, fail_count = 0, updated_at = excluded.updated_at`
    )
    .bind(
      record.sourceKey,
      record.origin,
      record.sourceVersion,
      record.title,
      record.place,
      JSON.stringify(record.texts),
      new Date().toISOString()
    )
    .run();

/** Counts attempts per Korean version, so one difficult event cannot use up the allowance every hour. */
const saveFailure = (d1: D1Binding, sourceKey: string, sourceVersion: string | null) =>
  d1
    .prepare(
      `INSERT INTO culture_translations (source_key, origin, source_version, fail_count, updated_at)
       VALUES (?, 'failed', ?, 1, ?)
       ON CONFLICT(source_key) DO UPDATE SET
         fail_count = CASE WHEN source_version IS excluded.source_version THEN fail_count + 1 ELSE 1 END,
         origin = 'failed', source_version = excluded.source_version, updated_at = excluded.updated_at`
    )
    .bind(sourceKey, sourceVersion, new Date().toISOString())
    .run();

const syncOfficialEnglish = async (
  d1: D1Binding,
  options: EnglishSyncOptions,
  day: string,
  deadlineAt: number
): Promise<number[]> => {
  const festivals = await fetchCulturesFromTourApi(options.official, options.now, {
    deadlineAt: Math.min(deadlineAt, Date.now() + 60_000),
  });
  const versions = new Map(
    festivals.map(item => [item.contentid, `${item.contentid}:${item.modifiedtime ?? ''}`] as const)
  );

  const active = await d1
    .prepare(
      `SELECT cultures.id AS id, cultures.source_key AS sourceKey, cultures.title AS title,
              cultures.start_date AS startDate, cultures.end_date AS endDate, cultures.lat AS lat, cultures.lng AS lng,
              english.origin AS origin, english.source_version AS sourceVersion
       FROM cultures
       LEFT JOIN culture_translations english ON english.source_key = cultures.source_key
       WHERE cultures.is_active = 1 AND cultures.end_date >= ?
         AND cultures.lat IS NOT NULL AND cultures.lng IS NOT NULL`
    )
    .bind(getKoreaDateStartIso(options.now))
    .all();
  const rows = active.results ?? [];
  const rowByKey = new Map(rows.map(row => [String(row.sourceKey), row]));
  const matches = matchOfficialEnglish(
    festivals.map(mapTourApiFestivalToCulture),
    rows as unknown as EnglishMatchCandidate[]
  );

  const pending = Array.from(matches).flatMap(([sourceKey, official]) => {
    const row = rowByKey.get(sourceKey);
    const contentId = getTourApiContentId(official.sourceKey);
    const version = contentId ? versions.get(contentId) : undefined;
    if (!row || !contentId || !version) return [];
    return row.origin === 'official' && row.sourceVersion === version
      ? []
      : [{ id: Number(row.id), sourceKey, contentId, version, official }];
  });

  const changed: number[] = [];
  let failed = 0;
  for (const item of pending.slice(0, OFFICIAL_DETAIL_LIMIT)) {
    if (Date.now() >= deadlineAt) break;
    await options.beforeEach?.();
    try {
      const raw = await fetchTourApiFestivalDetails(
        options.official,
        item.contentId,
        TOUR_API_ENGLISH_FESTIVAL_TYPE_ID,
        { deadlineAt }
      );
      if (!raw.complete) throw new Error('Official English details are incomplete');
      const details = normalizeTourApiDetails(raw);
      const texts: CultureEnglishTexts = {
        overview: details.overview,
        programIntroduction: Array.from(new Set([details.program, details.subevent].filter(Boolean))).join('\n\n'),
        eventTime: details.eventTime,
        duration: details.duration,
        useFee: details.useFee,
        useTarget: details.useTarget,
        bookingPlace: details.bookingPlace,
        placeInformation: details.placeInformation,
        festivalGrade: details.festivalGrade,
        discountInformation: details.discountInformation,
        organizationName: details.organizationName,
      };
      await saveEnglish(d1, {
        sourceKey: item.sourceKey,
        origin: 'official',
        sourceVersion: item.version,
        title: splitOfficialTitle(item.official.title ?? '').english,
        place: details.eventPlace || item.official.place || '',
        texts,
      });
      changed.push(item.id);
    } catch (error) {
      failed += 1;
      logEvent('warn', 'culture.english.official_detail_failed', { sourceKey: item.sourceKey }, error);
    }
  }

  logEvent('info', 'culture.english.official_completed', {
    fetched: festivals.length,
    matched: matches.size,
    changed: changed.length,
    failed,
    pending: pending.length - changed.length,
  });
  // Unfinished work is picked up by the next hourly run instead of the next day.
  if (changed.length === pending.length) {
    await d1
      .prepare('UPDATE culture_translation_days SET official_synced_at = ? WHERE day = ?')
      .bind(new Date().toISOString(), day)
      .run();
  }
  return changed;
};

const translatePending = async (
  d1: D1Binding,
  ai: AiBinding,
  options: EnglishSyncOptions,
  day: string,
  deadlineAt: number
): Promise<number[]> => {
  const result = await d1
    .prepare(
      `SELECT ${CULTURE_CONTENT_SELECT}, ${CULTURE_DETAIL_SELECT}
       ${PENDING_TRANSLATION_FROM}
       ORDER BY cultures.start_date, cultures.id
       LIMIT ?`
    )
    .bind(getKoreaDateStartIso(options.now), MAX_TRANSLATION_ATTEMPTS, TRANSLATION_LIMIT)
    .all();

  const pending = (result.results ?? []).flatMap(raw => {
    const row = toCultureContentRow(raw);
    const details = toCultureTourApiDetailsRow(raw);
    const culture = row && details ? mapCultureRowToCulture(row, parseStoredTourApiDetails(details)) : null;
    return row?.sourceKey && culture?.title
      ? [
          {
            id: culture.id,
            sourceKey: row.sourceKey,
            version: row.registrationDate,
            input: createTranslationInput(culture),
          },
        ]
      : [];
  });
  if (pending.length === 0) return [];

  const changed: number[] = [];
  let failed = 0;
  let { neurons: usedNeurons } = await readDay(d1, day);
  let limitReached = false;

  for (let index = 0; index < pending.length && !limitReached; index += TRANSLATION_CONCURRENCY) {
    if (Date.now() >= deadlineAt) break;
    await options.beforeEach?.();

    const batch: Array<(typeof pending)[number] & { reserved: number }> = [];
    for (const item of pending.slice(index, index + TRANSLATION_CONCURRENCY)) {
      const reserved = estimateNeurons(item.input);
      if (usedNeurons + reserved > DAILY_NEURON_LIMIT) {
        limitReached = true;
        break;
      }
      usedNeurons += reserved;
      batch.push({ ...item, reserved });
    }
    if (batch.length === 0) break;

    // Written before the requests, so a crash can only overcount.
    await addNeurons(
      d1,
      day,
      batch.reduce((sum, item) => sum + item.reserved, 0)
    );
    const answers = await Promise.all(batch.map(item => translateCulture(ai, item.input)));

    for (let answerIndex = 0; answerIndex < answers.length; answerIndex += 1) {
      const answer = answers[answerIndex];
      const item = batch[answerIndex];
      if (answer.neurons !== null) {
        const correction = answer.neurons - item.reserved;
        usedNeurons += correction;
        await addNeurons(d1, day, correction);
      }
      if (answer.result) {
        await saveEnglish(d1, {
          sourceKey: item.sourceKey,
          origin: 'machine',
          sourceVersion: item.version,
          ...answer.result,
        });
        changed.push(item.id);
      } else {
        failed += 1;
        await saveFailure(d1, item.sourceKey, item.version);
        logEvent('warn', 'culture.english.translation_failed', { sourceKey: item.sourceKey }, answer.error);
      }
    }
  }

  logEvent('info', 'culture.english.translated', {
    translated: changed.length,
    failed,
    usedNeurons,
    neuronLimit: DAILY_NEURON_LIMIT,
    limitReached,
  });
  return changed;
};

const toUtcDay = (now = new Date()) => now.toISOString().slice(0, 10);

/** Read-only check, so an hourly run with nothing to do needs no lock and no writes. */
export const hasPendingEnglishWork = async (d1: D1Binding, options: { canTranslate: boolean; now?: Date }) => {
  const { neurons, officialSyncedAt } = await readDay(d1, toUtcDay(options.now));
  if (!officialSyncedAt) return true;
  if (!options.canTranslate || neurons >= DAILY_NEURON_LIMIT) return false;
  const pending = await d1
    .prepare(`SELECT 1 AS found ${PENDING_TRANSLATION_FROM} LIMIT 1`)
    .bind(getKoreaDateStartIso(options.now), MAX_TRANSLATION_ATTEMPTS)
    .all();
  return Boolean(pending.results?.length);
};

/** Official text first; events without it are translated within the free daily allowance. */
export const syncCultureEnglish = async (d1: D1Binding, options: EnglishSyncOptions) => {
  const deadlineAt = Date.now() + RUN_DEADLINE_MS;
  const day = toUtcDay(options.now);
  const changedCultureIds = new Set<number>();
  await ensureDay(d1, day);

  if (!(await readDay(d1, day)).officialSyncedAt) {
    try {
      (await syncOfficialEnglish(d1, options, day, deadlineAt)).forEach(id => changedCultureIds.add(id));
    } catch (error) {
      if (error instanceof Error && error.message === INITIALIZE_LOCK_LEASE_LOST_MESSAGE) throw error;
      // Expected until the key is approved for the English service.
      logEvent('warn', 'culture.english.official_skipped', {}, error);
    }
  }

  if (options.ai) {
    (await translatePending(d1, options.ai, options, day, deadlineAt)).forEach(id => changedCultureIds.add(id));
  }
  return { changedCultureIds: Array.from(changedCultureIds) };
};
