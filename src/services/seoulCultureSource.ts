import type { NewCultureRow } from '@/db/schema';
import type { TourApiFestivalDetails } from '@/types/culture';
import { getCulturePriceTone } from '@/utils/cultureDisplayUtils';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import type { AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { createSeoulCultureSourceKey, getSeoulCultureCode, SEOUL_CULTURE_SOURCE_KEY_PREFIX } from './cultureIdentity';
import { TourApiDeadlineExceededError } from './cultureSyncSource';
import {
  SOURCE_REQUEST_RETRY_LIMIT,
  SOURCE_REQUEST_TIMEOUT_MS,
  SOURCE_RETRY_BACKOFF_BASE_MS,
  SOURCE_SNAPSHOT_DEADLINE_MS,
  type TourApiRequestOptions,
} from './cultureSyncTypes';
import { formatTourApiDate, parseTourApiDateToIso, resolveRegionName } from './cultureTourApiMapper';
import {
  createTourApiDetailSummary,
  decodeHtmlEntities,
  extractTourApiUrl,
  normalizeTourApiText,
} from './tourApiDetails';

/**
 * 서울시 문화행사 정보 (서울 열린데이터광장 OA-15486).
 * 명세: https://data.seoul.go.kr/dataList/OA-15486/S/1/datasetView.do
 * The API is served over plain HTTP only.
 */
const SEOUL_API_BASE_URL = 'http://openapi.seoul.go.kr:8088';
const SERVICE_NAME = 'culturalEventInfo';
// The API accepts at most 1,000 rows per request.
const PAGE_SIZE = 1_000;
const MAX_PAGES = 10;
const MIN_COLLECTED_RATIO = 0.95;
const LOOKAHEAD_YEARS = 5;
// Keep in sync with images.remotePatterns in next.config.mjs: next/image
// throws while rendering when a host is not configured there.
const IMAGE_HOST = 'culture.seoul.go.kr';

export type SeoulCultureItem = Record<string, string | null | undefined>;

/** Rejections that another attempt cannot fix, such as an invalid key. */
class SeoulApiRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeoulApiRejectedError';
  }
}

type SeoulApiResult = { CODE?: string; MESSAGE?: string };

/** Errors arrive as XML even when JSON was requested. */
const parseResponse = (body: string): { items: SeoulCultureItem[]; totalCount: number } => {
  let result: SeoulApiResult | undefined;
  if (body.trimStart().startsWith('<')) {
    result = {
      CODE: body.match(/<CODE>\s*([^<]*?)\s*<\/CODE>/i)?.[1],
      MESSAGE: body.match(/<MESSAGE>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/MESSAGE>/i)?.[1],
    };
  } else {
    const parsed = JSON.parse(body) as {
      RESULT?: SeoulApiResult;
      [SERVICE_NAME]?: { list_total_count?: number; RESULT?: SeoulApiResult; row?: SeoulCultureItem[] };
    };
    const list = parsed[SERVICE_NAME];
    result = list?.RESULT ?? parsed.RESULT;
    if (list && result?.CODE === 'INFO-000') {
      return { items: list.row ?? [], totalCount: Number(list.list_total_count ?? Number.NaN) };
    }
  }

  const code = result?.CODE ?? 'unknown';
  if (code === 'INFO-200') return { items: [], totalCount: 0 };
  const message = `서울 문화행사 API 응답 오류 ${code}: ${result?.MESSAGE ?? '응답 형식 오류'}`;
  // INFO-100 유효하지 않은 키, ERROR-3xx 잘못된 요청. ERROR-5xx/6xx는 서버 오류.
  throw /^(INFO-100|ERROR-3)/.test(code) ? new SeoulApiRejectedError(message) : new Error(message);
};

const requestPage = async (
  apiKey: string,
  dateTerm: string,
  pageIndex: number,
  deadlineAt: number,
  requestTimeoutMs = SOURCE_REQUEST_TIMEOUT_MS
) => {
  const start = pageIndex * PAGE_SIZE + 1;
  // Optional filters are positional: 분류, 제목, 날짜. A space skips one.
  const url = `${SEOUL_API_BASE_URL}/${encodeURIComponent(apiKey)}/json/${SERVICE_NAME}/${start}/${start + PAGE_SIZE - 1}/%20/%20/${dateTerm}`;

  for (let attempt = 0; ; attempt += 1) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 0) throw new TourApiDeadlineExceededError('서울 문화행사');

    try {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(Math.min(requestTimeoutMs, remainingMs)),
      });
      // The key is part of the path, so the URL must never reach an error message.
      if (!response.ok) throw new Error(`서울 문화행사 API 요청 실패: HTTP ${response.status}`);
      return parseResponse(await response.text());
    } catch (error) {
      if (error instanceof SeoulApiRejectedError || attempt >= SOURCE_REQUEST_RETRY_LIMIT) throw error;
      const backoffMs = SOURCE_RETRY_BACKOFF_BASE_MS * 2 ** attempt;
      if (Date.now() + backoffMs >= deadlineAt) throw new TourApiDeadlineExceededError('서울 문화행사');
      await new Promise(resolve => setTimeout(resolve, backoffMs));
    }
  }
};

/**
 * The full list holds about 20,000 events, nearly all of them over. The date
 * filter matches any part of "시작일~종료일", so asking for the remaining months
 * of this year and each following year returns every event that has not ended.
 */
export const createDateTerms = (koreaToday: string) => {
  const year = Number(koreaToday.slice(0, 4));
  const month = Number(koreaToday.slice(5, 7));
  return [
    ...Array.from({ length: 13 - month }, (_, index) => `${year}-${String(month + index).padStart(2, '0')}`),
    ...Array.from({ length: LOOKAHEAD_YEARS }, (_, index) => String(year + index + 1)),
  ];
};

const readCultureCode = (item: SeoulCultureItem) => item.HMPG_ADDR?.match(/[?&]cultcode=(\d+)/)?.[1] ?? null;

const toApiDate = (value?: string | null) => value?.slice(0, 10).replaceAll('-', '');

export const fetchSeoulCultureItems = async (
  apiKey: string,
  now = new Date(),
  options: TourApiRequestOptions = {}
) => {
  const deadlineAt = options.deadlineAt ?? Date.now() + SOURCE_SNAPSHOT_DEADLINE_MS;
  const koreaToday = getKoreaDateStartIso(now).slice(0, 10);
  const items = new Map<string, SeoulCultureItem>();

  for (const dateTerm of createDateTerms(koreaToday)) {
    let received = 0;
    let totalCount = 0;
    let totalPages = 1;
    for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
      const page = await requestPage(apiKey, dateTerm, pageIndex, deadlineAt, options.requestTimeoutMs);
      if (!Number.isSafeInteger(page.totalCount) || page.totalCount < 0) {
        throw new Error('서울 문화행사 API가 유효한 전체 건수를 반환하지 않았습니다.');
      }
      if (pageIndex === 0) {
        totalCount = page.totalCount;
        totalPages = Math.ceil(totalCount / PAGE_SIZE);
        // A truncated list would retire the events that were left out.
        if (totalPages > MAX_PAGES) throw new Error(`서울 문화행사 전체 건수가 수집 한도를 넘었습니다. total=${totalCount}`);
      }
      received += page.items.length;
      for (const item of page.items) {
        const code = readCultureCode(item);
        if (code && (item.END_DATE ?? '').slice(0, 10) >= koreaToday) items.set(code, item);
      }
    }
    if (received < totalCount * MIN_COLLECTED_RATIO) {
      throw new Error(
        `서울 문화행사 전체 건수와 수집 건수가 다릅니다. date=${dateTerm}, expected=${totalCount}, received=${received}`
      );
    }
  }

  return items;
};

export const resolveSeoulClassification = (codeName: string) => {
  if (/전시|미술/.test(codeName)) return '전시';
  if (/교육|체험/.test(codeName)) return '교육·체험';
  if (/축제/.test(codeName)) return '축제';
  return /연극|음악|콘서트|클래식|국악|무용|뮤지컬|오페라|독주|독창/.test(codeName) ? '공연' : '기타';
};

/** Angle brackets in titles are quotation marks (<봄날>), not markup. */
const toPlainText = (value?: string | null) => decodeHtmlEntities(value ?? '').replace(/\s+/g, ' ').trim();

const toDescription = (value?: string | null) =>
  normalizeTourApiText(decodeHtmlEntities(value ?? '').replace(/<([^<>a-zA-Z/!][^<>]*)>/g, '〈$1〉'));

const toImageUrl = (value?: string | null) => {
  const imageUrl = extractTourApiUrl(value);
  if (!imageUrl) return null;
  const url = new URL(imageUrl);
  if (url.hostname !== IMAGE_HOST) return null;
  url.protocol = 'https:';
  return url.toString();
};

const toCoordinate = (value?: string | null) => {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : null;
};

/** The free/paid flag is more reliable than the free-form fee text (빈 값, "없음", "R석 8만원"). */
const toUseFee = (item: SeoulCultureItem) => {
  const text = toDescription(item.USE_FEE).replace(/^없음$/, '');
  const flag = item.IS_FREE?.trim();
  if (flag !== '무료' && flag !== '유료') return text;
  if (!text) return flag;
  const tone = getCulturePriceTone({ isFree: '', useFee: text });
  return tone === 'unknown' || (flag === '무료' && tone === 'paid') ? `${flag} · ${text}` : text;
};

/** Stored in the TourAPI detail shape so every source shares one read path. */
export const mapSeoulCultureDetail = (item: SeoulCultureItem): TourApiFestivalDetails => {
  const organization = toPlainText(item.ORG_NAME);
  const performer = toPlainText(item.PLAYER);
  return {
    common: {
      overview: toDescription(item.ETC_DESC),
      homepage: extractTourApiUrl(item.ORG_LINK) || extractTourApiUrl(item.HMPG_ADDR),
    },
    intro: {
      sponsor1: organization === '기타' ? '' : organization,
      sponsor1tel: toPlainText(item.INQUIRY),
      eventplace: toPlainText(item.PLACE),
      playtime: toPlainText(item.PRO_TIME),
      agelimit: toPlainText(item.USE_TRGT),
      program: [performer && `출연·작가: ${performer}`, toDescription(item.PROGRAM)].filter(Boolean).join('\n'),
      usetimefestival: toUseFee(item),
    },
    info: [],
    images: [],
    complete: true,
  };
};

/**
 * RGSTDATE is only the day an event was submitted, but this value also decides
 * whether stored details are stale. The time of day is derived from the content
 * so that edited fees, hours or links are picked up.
 */
const toRevisionDate = (item: SeoulCultureItem, details: TourApiFestivalDetails) => {
  const registeredAt = parseTourApiDateToIso(toApiDate(item.RGSTDATE)) ?? '2000-01-01T00:00:00.000Z';
  const content = JSON.stringify(details);
  let hash = 0;
  for (let index = 0; index < content.length; index += 1) hash = (hash * 31 + content.charCodeAt(index)) >>> 0;
  return new Date(Date.parse(registeredAt) + (hash % 86_400_000)).toISOString();
};

export const mapSeoulCultureItem = (code: string, item: SeoulCultureItem): NewCultureRow => {
  const startDate = toApiDate(item.STRTDATE);
  const endDate = toApiDate(item.END_DATE);
  const district = item.GUNAME?.trim();
  const details = mapSeoulCultureDetail(item);

  return {
    sourceKey: createSeoulCultureSourceKey(code),
    classification: resolveSeoulClassification(item.CODENAME ?? ''),
    date: `${formatTourApiDate(startDate)} ~ ${formatTourApiDate(endDate)}`,
    startDate: parseTourApiDateToIso(startDate),
    endDate: parseTourApiDateToIso(endDate),
    // Venues run by the city outside Seoul (서울대공원) come without a district.
    guName: district ? resolveRegionName(`서울 ${district}`) : null,
    lat: toCoordinate(item.LAT),
    lng: toCoordinate(item.LOT),
    mainImage: toImageUrl(item.MAIN_IMG),
    place: toPlainText(item.PLACE) || null,
    registrationDate: toRevisionDate(item, details),
    themeClassification: toPlainText(item.CODENAME) || null,
    title: toPlainText(item.TITLE) || null,
    ...createTourApiDetailSummary(details),
  };
};

/** Create one per run: the list already carries the details, so it is fetched once and shared. */
export const createSeoulCultureSource = (apiKey: string): AdditionalCultureSource => {
  let pendingItems: ReturnType<typeof fetchSeoulCultureItems> | undefined;
  const readItems = (options?: TourApiRequestOptions) =>
    (pendingItems ??= fetchSeoulCultureItems(apiKey, new Date(), options));

  return {
    name: 'seoul',
    prefix: SEOUL_CULTURE_SOURCE_KEY_PREFIX,
    fetchRows: async () => Array.from(await readItems(), ([code, item]) => mapSeoulCultureItem(code, item)),
    fetchDetails: async (sourceKey, options) => {
      const code = getSeoulCultureCode(sourceKey);
      const item = code ? (await readItems(options)).get(code) : undefined;
      return item ? mapSeoulCultureDetail(item) : null;
    },
  };
};
