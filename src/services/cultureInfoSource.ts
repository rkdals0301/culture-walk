import type { NewCultureRow } from '@/db/schema';
import type { TourApiFestivalDetails } from '@/types/culture';

import { createCultureInfoSourceKey } from './cultureIdentity';
import { TourApiDeadlineExceededError } from './cultureSyncSource';
import {
  INITIAL_PAGE_NUMBER,
  SOURCE_DETAIL_DEADLINE_MS,
  SOURCE_REQUEST_RETRY_LIMIT,
  SOURCE_REQUEST_TIMEOUT_MS,
  SOURCE_RETRY_BACKOFF_BASE_MS,
  SOURCE_SNAPSHOT_DEADLINE_MS,
  type TourApiConfig,
  type TourApiRequestOptions,
} from './cultureSyncTypes';
import { formatTourApiDate, parseTourApiDateToIso, resolveRegionName } from './cultureTourApiMapper';
import { decodeHtmlEntities, extractTourApiUrl, normalizeTourApiText } from './tourApiDetails';

/**
 * 문화포털 한눈에보는문화정보 (한국문화정보원, data.go.kr 15138937).
 * 명세: https://www.culture.go.kr/guide/docs/new_ppds_guide.zip
 * A = 공연/전시, C = 교육/체험. B(행사/축제)는 TourAPI와 겹쳐 수집하지 않습니다.
 */
const SERVICE_TYPES = ['A', 'C'] as const;
type CultureInfoServiceType = (typeof SERVICE_TYPES)[number];

const LOOKAHEAD_DAYS = 365;
// The official guide allows 3–100 rows per page.
const CULTURE_INFO_PAGE_SIZE = 100;
const MAX_PAGES = 50;
const MIN_COLLECTED_RATIO = 0.95;
// Keep in sync with images.remotePatterns in next.config.mjs: next/image
// throws while rendering when a host is not configured there.
const IMAGE_HOSTS = new Set(['www.culture.go.kr', 'culture.go.kr']);

export type CultureInfoItem = Record<string, string>;

/** Rejections that another attempt cannot fix, such as a key without access. */
class CultureInfoRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CultureInfoRejectedError';
  }
}

const readTag = (xml: string, tag: string) => {
  const value = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1];
  if (value === undefined) return '';
  const cdata = value.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)?.[1];
  return (cdata ?? decodeHtmlEntities(value)).trim();
};

const parseItem = (xml: string): CultureInfoItem => {
  const item: CultureInfoItem = {};
  for (const [, tag] of Array.from(xml.matchAll(/<([A-Za-z]\w*)(?:\s[^>]*)?>/g))) {
    item[tag] ??= readTag(xml, tag);
  }
  return item;
};

export const parseCultureInfoResponse = (xml: string) => {
  const gatewayCode = readTag(xml, 'returnReasonCode');
  if (gatewayCode) {
    const message = `문화포털 API 거부 ${gatewayCode}: ${readTag(xml, 'returnAuthMsg') || readTag(xml, 'errMsg')}`;
    // 20 접근 거부, 22 일일 한도, 30 미등록 키, 31 만료 키, 32 미등록 IP
    throw ['20', '22', '30', '31', '32'].includes(gatewayCode)
      ? new CultureInfoRejectedError(message)
      : new Error(message);
  }

  const resultCode = readTag(xml, 'resultCode');
  if (!/^0+$/.test(resultCode)) {
    throw new Error(`문화포털 API 응답 오류 ${resultCode || 'unknown'}: ${readTag(xml, 'resultMsg') || '응답 형식 오류'}`);
  }

  return {
    items: Array.from(xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g), match => parseItem(match[1])),
    totalCount: Number(readTag(xml, 'totalCount') || Number.NaN),
  };
};

const requestCultureInfo = async (
  config: TourApiConfig,
  path: string,
  params: Record<string, string | number>,
  deadlineAt: number,
  requestTimeoutMs = SOURCE_REQUEST_TIMEOUT_MS
) => {
  const url = new URL(`${config.baseUrl.replace(/\/$/, '')}/${path}`);
  url.searchParams.set('serviceKey', config.serviceKey);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));

  for (let attempt = 0; ; attempt += 1) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 0) throw new TourApiDeadlineExceededError(`문화포털 ${path}`);

    try {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(Math.min(requestTimeoutMs, remainingMs)),
      });
      if (response.status === 401 || response.status === 403) {
        throw new CultureInfoRejectedError(`문화포털 API 접근 거부: HTTP ${response.status}`);
      }
      if (!response.ok) throw new Error(`문화포털 API 요청 실패: HTTP ${response.status}`);
      return parseCultureInfoResponse(await response.text());
    } catch (error) {
      if (error instanceof CultureInfoRejectedError || attempt >= SOURCE_REQUEST_RETRY_LIMIT) throw error;
      const backoffMs = SOURCE_RETRY_BACKOFF_BASE_MS * 2 ** attempt;
      if (Date.now() + backoffMs >= deadlineAt) throw new TourApiDeadlineExceededError(`문화포털 ${path}`);
      await new Promise(resolve => setTimeout(resolve, backoffMs));
    }
  }
};

const toKoreaApiDate = (date: Date) =>
  new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10).replaceAll('-', '');

export const fetchCultureInfoItems = async (
  config: TourApiConfig,
  now = new Date(),
  options: TourApiRequestOptions = {}
) => {
  const deadlineAt = options.deadlineAt ?? Date.now() + SOURCE_SNAPSHOT_DEADLINE_MS;
  const rows: Array<{ item: CultureInfoItem; serviceType: CultureInfoServiceType }> = [];

  for (const serviceType of SERVICE_TYPES) {
    // The list can shift between pages, so repeated ids are merged and a small
    // shortfall is tolerated. A larger one means the collection is incomplete.
    const items = new Map<string, CultureInfoItem>();
    let totalCount = 0;
    let totalPages = 1;

    for (let pageNo = INITIAL_PAGE_NUMBER; pageNo <= totalPages; pageNo += 1) {
      const page = await requestCultureInfo(
        config,
        'period2',
        {
          PageNo: pageNo,
          numOfrows: CULTURE_INFO_PAGE_SIZE,
          from: toKoreaApiDate(now),
          to: toKoreaApiDate(new Date(now.getTime() + LOOKAHEAD_DAYS * 86_400_000)),
          serviceTp: serviceType,
        },
        deadlineAt,
        options.requestTimeoutMs
      );
      if (!Number.isSafeInteger(page.totalCount) || page.totalCount < 0) {
        throw new Error('문화포털 API가 유효한 전체 건수를 반환하지 않았습니다.');
      }
      if (pageNo === INITIAL_PAGE_NUMBER) {
        totalCount = page.totalCount;
        totalPages = Math.ceil(totalCount / CULTURE_INFO_PAGE_SIZE);
        // A truncated list would retire the events that were left out.
        if (totalPages > MAX_PAGES) throw new Error(`문화포털 전체 건수가 수집 한도를 넘었습니다. total=${totalCount}`);
      }
      for (const item of page.items) {
        if (/^\d+$/.test(item.seq ?? '')) items.set(item.seq, item);
      }
    }

    if (items.size < totalCount * MIN_COLLECTED_RATIO) {
      throw new Error(
        `문화포털 전체 건수와 수집 건수가 다릅니다. type=${serviceType}, expected=${totalCount}, received=${items.size}`
      );
    }
    rows.push(...Array.from(items.values(), item => ({ item, serviceType })));
  }

  return rows;
};

export const resolveCultureInfoClassification = (realmName: string, serviceType: CultureInfoServiceType) => {
  if (/전시|미술/.test(realmName)) return '전시';
  if (/교육|체험/.test(realmName)) return '교육·체험';
  if (/축제/.test(realmName)) return '축제';
  if (serviceType === 'C') return '교육·체험';
  return /연극|음악|콘서트|국악|무용|발레|뮤지컬|오페라|아동|가족/.test(realmName) ? '공연' : '기타';
};

/** Titles arrive double-escaped, and angle brackets in them are quotation
 * marks (<봄날>) rather than markup, so entities are decoded but not stripped. */
const toPlainText = (value?: string) => decodeHtmlEntities(value ?? '').replace(/\s+/g, ' ').trim() || null;

const toImageUrl = (value?: string) => {
  const imageUrl = extractTourApiUrl(value);
  if (!imageUrl) return null;
  const url = new URL(imageUrl);
  if (!IMAGE_HOSTS.has(url.hostname)) return null;
  url.protocol = 'https:';
  return url.toString();
};

const toCoordinate = (value?: string) => {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : null;
};

export const mapCultureInfoItemToCulture = (
  item: CultureInfoItem,
  serviceType: CultureInfoServiceType
): NewCultureRow => {
  // Dates are documented as YYYYMMDD; tolerate separators.
  const startDate = item.startDate?.replace(/\D/g, '');
  const endDate = item.endDate?.replace(/\D/g, '');

  return {
    sourceKey: createCultureInfoSourceKey(item.seq),
    classification: resolveCultureInfoClassification(item.realmName ?? '', serviceType),
    date: `${formatTourApiDate(startDate)} ~ ${formatTourApiDate(endDate)}`,
    startDate: parseTourApiDateToIso(startDate),
    endDate: parseTourApiDateToIso(endDate),
    guName: resolveRegionName([item.area, item.sigungu].filter(Boolean).join(' ')),
    isFree: '정보 없음',
    lat: toCoordinate(item.gpsY),
    lng: toCoordinate(item.gpsX),
    mainImage: toImageUrl(item.thumbnail),
    place: toPlainText(item.place),
    themeClassification: toPlainText(item.realmName),
    title: toPlainText(item.title),
    useFee: '요금 정보 확인 필요',
    useTarget: '정보 없음',
  };
};

const toDescription = (value?: string) =>
  normalizeTourApiText(decodeHtmlEntities(value ?? '').replace(/<([^<>a-zA-Z/!][^<>]*)>/g, '〈$1〉'));

/** Stored in the TourAPI detail shape so both sources share one read path. */
export const mapCultureInfoDetail = (item: CultureInfoItem | undefined): TourApiFestivalDetails => {
  const image = toImageUrl(item?.imgUrl);
  return {
    common: {
      overview: toDescription(item?.contents1),
      homepage: extractTourApiUrl(item?.url),
      tel: toPlainText(item?.phone) ?? '',
    },
    intro: {
      eventplace: toPlainText(item?.place) ?? '',
      placeinfo: toPlainText(item?.placeAddr) ?? '',
      usetimefestival: toDescription(item?.price),
    },
    info: [],
    images: image ? [{ originimgurl: image }] : [],
    complete: Boolean(item?.seq && item.title),
  };
};

export const fetchCultureInfoDetails = async (
  config: TourApiConfig,
  seq: string,
  options: TourApiRequestOptions = {}
) => {
  const deadlineAt = options.deadlineAt ?? Date.now() + SOURCE_DETAIL_DEADLINE_MS;
  const { items } = await requestCultureInfo(config, 'detail2', { seq }, deadlineAt, options.requestTimeoutMs);
  return mapCultureInfoDetail(items[0]);
};
