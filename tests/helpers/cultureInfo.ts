export const FUTURE_API_DATE = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');

const DEFAULT_ITEM: Record<string, string> = {
  title: '겨울 음악회',
  startDate: '20261201',
  endDate: FUTURE_API_DATE,
  place: '세종문화회관',
  realmName: '음악/콘서트',
  area: '서울',
  sigungu: '종로구',
  thumbnail: 'http://www.culture.go.kr/upload/rdf/poster.jpg',
  gpsX: '126.9757',
  gpsY: '37.5725',
};

/** Values are inserted as raw XML so tests control escaping. */
export const createCultureInfoItemXml = (seq: string, fields: Record<string, string> = {}) =>
  `<item>${Object.entries({ seq, ...DEFAULT_ITEM, ...fields })
    .map(([tag, value]) => `<${tag}>${value}</${tag}>`)
    .join('')}</item>`;

export const createCultureInfoXml = (items: string[], totalCount = items.length) =>
  `<?xml version="1.0" encoding="UTF-8"?><response><header><resultCode>00</resultCode><resultMsg>NORMAL SERVICE.</resultMsg></header><body><totalCount>${totalCount}</totalCount><items>${items.join('')}</items></body></response>`;

export const withFetch = async (handler: (url: URL) => Response, run: () => Promise<unknown>) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async input => handler(new URL(String(input)))) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
};
