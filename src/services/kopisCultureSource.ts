import type { NewCultureRow } from '@/db/schema';
import { logEvent } from '@/server/structuredLog';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import type { AdditionalCultureDetails, AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { KOPIS_SOURCE_KEY_PREFIX, createKopisSourceKey, getKopisPerformanceId } from './cultureIdentity';
import { toDescription } from './cultureSourceValues';
import { type D1Binding, SOURCE_DETAIL_DEADLINE_MS, type TourApiRequestOptions } from './cultureSyncTypes';
import { formatTourApiDate, parseTourApiDateToIso, resolveRegionName } from './cultureTourApiMapper';
import { PublicApiRejectedError, requestPublicApi } from './publicApiRequest';
import { decodeHtmlEntities, extractTourApiUrl } from './tourApiDetails';

/**
 * 공연예술통합전산망 KOPIS (예술경영지원센터). 전국 공연만 제공하며 출처 표기가 필수입니다.
 * 명세: https://kopis.or.kr/por/cs/openapi/openApiInfo.do?menuId=MNU_00074
 */
const KOPIS_API_BASE_URL = 'https://kopis.or.kr/openApi/restful';
const PAGE_SIZE = 100;
const MAX_PAGES_PER_WINDOW = 60;
// KOPIS limits some services to 31 days per request, so the list is read in windows of that length.
const WINDOW_DAYS = 31;
const WINDOW_COUNT = 3;
const LIST_DEADLINE_MS = 180_000;
const MODIFIED_LOOKBACK_DAYS = 2;
const DAY_MS = 86_400_000;
// www.kopis.or.kr only redirects here. Keep in sync with images.remotePatterns
// in next.config.mjs: next/image throws when a host is not configured there.
const IMAGE_HOST = 'kopis.or.kr';

type KopisItem = Record<string, string>;

const readTag = (xml: string, tag: string) => {
  const value = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1];
  if (value === undefined) return '';
  const cdata = value.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)?.[1];
  return (cdata ?? decodeHtmlEntities(value)).trim();
};

const readTags = (xml: string, tag: string) =>
  Array.from(xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g')), match => match[1]);

/** Returns the raw XML of each <db> entry. */
const parseResponse = (body: string) => {
  const code = readTag(body, 'returncode');
  if (code && !/^0+$/.test(code)) {
    const message = `KOPIS API 응답 오류 ${code}: ${readTag(body, 'errmsg')}`;
    throw code === '02' ? new PublicApiRejectedError(message) : new Error(message);
  }
  if (!/<dbs\b/.test(body)) throw new Error('KOPIS API 응답 형식 오류');
  return readTags(body, 'db');
};

const requestKopis = (
  apiKey: string,
  path: string,
  params: Record<string, string | number>,
  deadlineAt: number,
  requestTimeoutMs?: number
) => {
  const url = new URL(`${KOPIS_API_BASE_URL}/${path}`);
  url.searchParams.set('service', apiKey);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  return requestPublicApi('KOPIS', url, parseResponse, deadlineAt, requestTimeoutMs);
};

const toKoreaApiDate = (date: Date) => getKoreaDateStartIso(date).slice(0, 10).replaceAll('-', '');

const LIST_FIELDS = ['mt20id', 'prfnm', 'prfpdfrom', 'prfpdto', 'fcltynm', 'poster', 'area', 'genrenm'];

/** Performances running in the coming three months. Later ones appear as their date comes closer. */
export const fetchKopisPerformances = async (
  apiKey: string,
  now: Date,
  extraParams: Record<string, string> = {},
  deadlineAt = Date.now() + LIST_DEADLINE_MS
) => {
  const performances = new Map<string, KopisItem>();
  for (let index = 0; index < WINDOW_COUNT; index += 1) {
    const start = new Date(now.getTime() + index * WINDOW_DAYS * DAY_MS);
    const end = new Date(start.getTime() + (WINDOW_DAYS - 1) * DAY_MS);
    // The list has no total count: a page that is not full is the last one.
    for (let page = 1; ; page += 1) {
      // A truncated list would retire the events that were left out.
      if (page > MAX_PAGES_PER_WINDOW) throw new Error('KOPIS 공연 목록이 수집 한도를 넘었습니다.');
      const entries = await requestKopis(
        apiKey,
        'pblprfr',
        { stdate: toKoreaApiDate(start), eddate: toKoreaApiDate(end), cpage: page, rows: PAGE_SIZE, ...extraParams },
        deadlineAt
      );
      for (const entry of entries) {
        const item = Object.fromEntries(LIST_FIELDS.map(tag => [tag, readTag(entry, tag)]));
        if (/^PF\d+$/.test(item.mt20id)) performances.set(item.mt20id, item);
      }
      if (entries.length < PAGE_SIZE) break;
    }
  }
  return performances;
};

const toImageUrl = (value: string) => {
  const imageUrl = extractTourApiUrl(value);
  if (!imageUrl) return null;
  const url = new URL(imageUrl);
  if (url.hostname.replace(/^www\./, '') !== IMAGE_HOST || !url.pathname.startsWith('/upload/')) return null;
  return `https://${IMAGE_HOST}${url.pathname}${url.search}`;
};

type KnownPerformance = Pick<NewCultureRow, 'lat' | 'lng' | 'guName' | 'registrationDate'>;

export const mapKopisPerformance = (item: KopisItem, known?: KnownPerformance): NewCultureRow => {
  const startDate = item.prfpdfrom.replace(/\D/g, '');
  const endDate = item.prfpdto.replace(/\D/g, '');
  return {
    sourceKey: createKopisSourceKey(item.mt20id),
    classification: '공연',
    date: `${formatTourApiDate(startDate)} ~ ${formatTourApiDate(endDate)}`,
    startDate: parseTourApiDateToIso(startDate),
    endDate: parseTourApiDateToIso(endDate),
    guName: known?.guName ?? resolveRegionName(item.area),
    isFree: '정보 없음',
    lat: known?.lat ?? null,
    lng: known?.lng ?? null,
    mainImage: toImageUrl(item.poster),
    place: item.fcltynm || null,
    registrationDate: known?.registrationDate ?? null,
    themeClassification: item.genrenm || null,
    title: item.prfnm.replace(/\s+/g, ' ') || null,
    useFee: '요금 정보 확인 필요',
    useTarget: '정보 없음',
  };
};

/** The list names the venue without its position, so positions found earlier are carried over. */
const readKnownPerformances = async (d1: D1Binding) => {
  const result = await d1
    .prepare(
      `SELECT source_key AS sourceKey, place, lat, lng, gu_name AS guName, registration_date AS registrationDate
       FROM cultures WHERE source_key GLOB '${KOPIS_SOURCE_KEY_PREFIX}*'`
    )
    .all();
  const byKey = new Map<string, KnownPerformance & { place: string }>();
  const byPlace = new Map<string, KnownPerformance>();
  for (const row of result.results ?? []) {
    const known = {
      place: String(row.place ?? ''),
      lat: row.lat == null ? null : Number(row.lat),
      lng: row.lng == null ? null : Number(row.lng),
      guName: resolveRegionName(row.guName == null ? undefined : String(row.guName)),
      registrationDate: row.registrationDate == null ? null : String(row.registrationDate),
    };
    byKey.set(String(row.sourceKey), known);
    if (known.lat !== null && known.guName) byPlace.set(`${known.guName.split(' ')[0]}|${known.place}`, known);
  }
  return { byKey, byPlace };
};

const fetchKopisRows = async (apiKey: string, d1: D1Binding, now = new Date()) => {
  const performances = await fetchKopisPerformances(apiKey, now);
  // Only the detail service tells when an entry was edited. Asking for recent edits
  // moves their registration date, which marks the stored details as stale.
  const modified = await fetchKopisPerformances(apiKey, now, {
    afterdate: toKoreaApiDate(new Date(now.getTime() - MODIFIED_LOOKBACK_DAYS * DAY_MS)),
  }).catch(error => {
    logEvent('warn', 'culture.kopis.modified_list_failed', {}, error);
    return new Map<string, KopisItem>();
  });
  const { byKey, byPlace } = await readKnownPerformances(d1);
  const today = getKoreaDateStartIso(now);

  return Array.from(performances.values(), item => {
    const known = byKey.get(createKopisSourceKey(item.mt20id));
    const samePlace = known?.lat != null && known.place === item.fcltynm;
    const located = samePlace ? known : byPlace.get(`${resolveRegionName(item.area)}|${item.fcltynm}`);
    return mapKopisPerformance(item, {
      lat: located?.lat,
      lng: located?.lng,
      guName: located?.guName,
      registrationDate: modified.has(item.mt20id) ? today : (known?.registrationDate ?? today),
    });
  });
};

export const mapKopisDetail = (entry: string, venueEntry?: string): AdditionalCultureDetails => {
  const read = (tag: string) => toDescription(readTag(entry, tag));
  const cast = read('prfcast');
  const bookings = readTags(entry, 'relate').map(relate => ({
    name: readTag(relate, 'relatenm'),
    url: extractTourApiUrl(readTag(relate, 'relateurl')),
  }));
  const booking = bookings.find(({ url }) => url);
  const address = venueEntry ? readTag(venueEntry, 'adres') : '';
  const lat = Number.parseFloat(venueEntry ? readTag(venueEntry, 'la') : '');
  const lng = Number.parseFloat(venueEntry ? readTag(venueEntry, 'lo') : '');

  return {
    details: {
      common: { overview: read('sty') },
      intro: {
        sponsor1: read('entrpsnmH') || read('entrpsnmP') || read('entrpsnm'),
        eventplace: read('fcltynm'),
        placeinfo: address,
        playtime: read('dtguidance'),
        spendtimefestival: read('prfruntime'),
        agelimit: read('prfage'),
        usetimefestival: read('pcseguidance'),
        program: cast && `출연: ${cast}`,
        eventhomepage: booking?.url ?? '',
        bookingplace: booking ? `${booking.name} ${booking.url}`.trim() : '',
      },
      info: [],
      images: readTags(entry, 'styurl').flatMap(value => {
        const url = toImageUrl(value);
        return url ? [{ originimgurl: url }] : [];
      }),
      complete: Boolean(readTag(entry, 'mt20id')),
    },
    location: lat > 0 && lng > 0 ? { lat, lng, guName: resolveRegionName(address) } : undefined,
  };
};

/** Create one per run: performances at the same venue share its request. */
export const createKopisCultureSource = (apiKey: string): AdditionalCultureSource => {
  const venues = new Map<string, Promise<string | undefined>>();

  return {
    name: 'kopis',
    prefix: KOPIS_SOURCE_KEY_PREFIX,
    keepsUnlocatedRows: true,
    detailLimit: 200,
    detailConcurrency: 4,
    fetchRows: d1 => fetchKopisRows(apiKey, d1),
    fetchDetails: async (sourceKey, options: TourApiRequestOptions) => {
      const id = getKopisPerformanceId(sourceKey);
      if (!id) return null;
      const deadlineAt = options.deadlineAt ?? Date.now() + SOURCE_DETAIL_DEADLINE_MS;
      const request = async (path: string) =>
        (await requestKopis(apiKey, path, {}, deadlineAt, options.requestTimeoutMs))[0] as string | undefined;

      const entry = await request(`pblprfr/${id}`);
      if (!entry) return null;
      const venueId = readTag(entry, 'mt10id');
      if (!/^FC\d+$/.test(venueId)) return mapKopisDetail(entry);
      const venue = venues.get(venueId) ?? request(`prfplc/${venueId}`);
      venues.set(venueId, venue);
      return mapKopisDetail(entry, await venue);
    },
  };
};
