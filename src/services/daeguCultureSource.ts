import type { NewCultureRow } from '@/db/schema';
import { logEvent } from '@/server/structuredLog';
import type { TourApiFestivalDetails } from '@/types/culture';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import type { AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { DAEGU_CULTURE_SOURCE_KEY_PREFIX, createDaeguCultureSourceKey, getDaeguCultureCode } from './cultureIdentity';
import { combineFee, toDescription, toPlainText, toRevisionDate } from './cultureSourceValues';
import { type D1Binding, SOURCE_SNAPSHOT_DEADLINE_MS, type TourApiConfig } from './cultureSyncTypes';
import { formatTourApiDate, parseTourApiDateToIso } from './cultureTourApiMapper';
import { type Venue, createVenueLocator, fetchVenues } from './cultureVenueDirectory';
import { requestPublicApi } from './publicApiRequest';
import { extractTourApiUrl } from './tourApiDetails';

/**
 * 대구광역시 공연·전시 정보 (대구문화예술진흥원, 인증키 없음, 이용허락범위 제한 없음).
 * 이번 달에 열리는 행사를 한 번에 반환합니다.
 * 명세: https://www.data.go.kr/data/15084620/openapi.do
 */
const DAEGU_CULTURE_URL = 'https://dgfca.or.kr/api/daegu/cultural-events';
const REGION = '대구';
// Keep in sync with images.remotePatterns in next.config.mjs:
// next/image throws when a host is not configured there.
const IMAGE_HOST = 'dgfca.or.kr';

export type DaeguCultureItem = {
  event_seq?: string;
  event_gubun?: string;
  subject?: string;
  start_date?: string;
  end_date?: string;
  place?: string;
  host?: string;
  contact?: string;
  pay_gubun?: string;
  pay?: string;
  homepage?: string;
  content?: string;
  poster_url?: string;
};

const CLASSIFICATIONS: Record<string, string> = { 공연: '공연', 전시: '전시', 교육: '교육·체험' };

const parseResponse = (body: string) => {
  const items: unknown = JSON.parse(body);
  if (!Array.isArray(items)) throw new Error('대구 문화행사 API 응답 형식 오류');
  return items as DaeguCultureItem[];
};

const fetchDaeguCultureItems = async () => {
  const items = await requestPublicApi(
    '대구 문화행사',
    DAEGU_CULTURE_URL,
    parseResponse,
    Date.now() + SOURCE_SNAPSHOT_DEADLINE_MS
  );
  const today = getKoreaDateStartIso().slice(0, 10);
  return new Map(
    items
      .filter(item => /^\d+$/.test(item.event_seq ?? '') && (item.end_date ?? '') >= today)
      .map(item => [String(item.event_seq), item])
  );
};

const toImageUrl = (value?: string) => {
  const imageUrl = extractTourApiUrl(value);
  if (!imageUrl) return null;
  const url = new URL(imageUrl);
  return url.origin === `https://${IMAGE_HOST}` && url.pathname.startsWith('/files/') ? imageUrl : null;
};

export const mapDaeguCultureDetail = (item: DaeguCultureItem): TourApiFestivalDetails => {
  const homepage = extractTourApiUrl(item.homepage);
  // Small organisers often enter a personal mobile number. Any other number remains.
  const contact = toPlainText(item.contact)
    .replace(/(?<!\d)01\d[-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g, '')
    .replace(/^[\s,/()]+|[\s,/(]+$/g, '')
    .replace(/^([^(]*)\)$/, '$1');
  const fee = item.pay?.trim() ?? '';
  return {
    common: { overview: toDescription(item.content), homepage },
    intro: {
      sponsor1: toPlainText(item.host),
      sponsor1tel: contact,
      eventplace: toPlainText(item.place),
      usetimefestival: combineFee(item.pay_gubun, /^\d+$/.test(fee) ? (Number(fee) ? `${fee}원` : '') : fee),
    },
    info: [],
    images: [],
    complete: true,
  };
};

export const mapDaeguCultureItem = (
  code: string,
  item: DaeguCultureItem,
  venue: Venue,
  registeredAt: string
): NewCultureRow => {
  const startDate = (item.start_date ?? '').replaceAll('-', '');
  const endDate = (item.end_date ?? '').replaceAll('-', '');
  return {
    sourceKey: createDaeguCultureSourceKey(code),
    classification: CLASSIFICATIONS[item.event_gubun ?? ''] ?? '기타',
    date: `${formatTourApiDate(startDate)} ~ ${formatTourApiDate(endDate)}`,
    startDate: parseTourApiDateToIso(startDate),
    endDate: parseTourApiDateToIso(endDate),
    guName: venue.guName,
    isFree: '정보 없음',
    lat: venue.lat,
    lng: venue.lng,
    mainImage: toImageUrl(item.poster_url),
    place: toPlainText(item.place) || null,
    registrationDate: toRevisionDate(registeredAt, mapDaeguCultureDetail(item)),
    themeClassification: toPlainText(item.event_gubun) || null,
    title: toPlainText(item.subject) || null,
    useFee: '요금 정보 확인 필요',
    useTarget: '정보 없음',
  };
};

const readFirstSeenDays = async (d1: D1Binding) => {
  const result = await d1
    .prepare(
      `SELECT source_key AS sourceKey, registration_date AS registrationDate FROM cultures
       WHERE source_key GLOB '${DAEGU_CULTURE_SOURCE_KEY_PREFIX}*' AND registration_date IS NOT NULL`
    )
    .all();
  return new Map(
    (result.results ?? []).map(row => [
      String(row.sourceKey),
      `${String(row.registrationDate).slice(0, 10)}T00:00:00.000Z`,
    ])
  );
};

/** Create one per run: the list already holds every field, so details reuse it. */
export const createDaeguCultureSource = (config: TourApiConfig): AdditionalCultureSource => {
  let request: ReturnType<typeof fetchDaeguCultureItems> | undefined;
  const readItems = () => (request ??= fetchDaeguCultureItems());

  return {
    name: 'daegu',
    prefix: DAEGU_CULTURE_SOURCE_KEY_PREFIX,
    minRows: 1,
    fetchRows: async d1 => {
      const items = await readItems();
      const [venues, firstSeenDays] = [await fetchVenues(config, d1, '4'), await readFirstSeenDays(d1)];
      const locate = createVenueLocator(venues, REGION);
      const today = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
      const unlocated: string[] = [];
      const rows = Array.from(items).flatMap(([code, item]) => {
        const venue = locate(toPlainText(item.place));
        if (!venue) {
          unlocated.push(toPlainText(item.place));
          return [];
        }
        const registeredAt = firstSeenDays.get(createDaeguCultureSourceKey(code)) ?? today;
        return [mapDaeguCultureItem(code, item, venue, registeredAt)];
      });
      logEvent('info', 'culture.daegu.located', { located: rows.length, unlocated: unlocated.join(' | ') });
      return rows;
    },
    fetchDetails: async sourceKey => {
      const item = (await readItems()).get(getDaeguCultureCode(sourceKey) ?? '');
      return item ? { details: mapDaeguCultureDetail(item) } : null;
    },
  };
};
