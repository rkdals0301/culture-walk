import type { SeoulCultureItem } from '@/services/seoulCultureSource';

export const FUTURE_DATE = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

export const createSeoulItem = (code: string, fields: SeoulCultureItem = {}): SeoulCultureItem => ({
  CODENAME: '클래식',
  GUNAME: '종로구',
  TITLE: '겨울 음악회',
  PLACE: '세종문화회관 ',
  ORG_NAME: '기타',
  USE_TRGT: '누구나',
  USE_FEE: '',
  INQUIRY: '02-000-0000',
  PLAYER: '',
  PROGRAM: '',
  ETC_DESC: '',
  ORG_LINK: `https://tickets.example.com/${code}?a=1&b=2`,
  MAIN_IMG: `https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=${code}&thumb=Y`,
  RGSTDATE: '2026-12-23',
  STRTDATE: '2026-12-01 00:00:00.0',
  END_DATE: `${FUTURE_DATE} 00:00:00.0`,
  LOT: '126.9757',
  LAT: '37.5725',
  IS_FREE: '무료',
  HMPG_ADDR: `https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=${code}&menuNo=200008`,
  PRO_TIME: '19:30 ',
  ...fields,
});

export const seoulResponse = (row: SeoulCultureItem[], totalCount = row.length) =>
  row.length === 0
    ? Response.json({ RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } })
    : Response.json({
        culturalEventInfo: { list_total_count: totalCount, RESULT: { CODE: 'INFO-000', MESSAGE: '정상' }, row },
      });

export const seoulErrorResponse = (code: string) =>
  new Response(`<RESULT><CODE>${code}</CODE><MESSAGE><![CDATA[요청 거부]]></MESSAGE></RESULT>`);

export const withFetch = async (handler: (url: URL) => Response, run: () => Promise<unknown>) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async input => handler(new URL(String(input)))) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
};
