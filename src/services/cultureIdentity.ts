export const TOUR_API_SOURCE_KEY_PREFIX = 'tourapi:';

export const isTourApiSourceKey = (sourceKey: string | null | undefined): sourceKey is string =>
  /^tourapi:\d+$/.test(sourceKey?.trim() ?? '');

export const getTourApiContentId = (sourceKey: string | null | undefined) =>
  isTourApiSourceKey(sourceKey) ? sourceKey.slice(TOUR_API_SOURCE_KEY_PREFIX.length) : null;

export const createTourApiSourceKey = (contentId: string) => {
  const normalizedContentId = contentId.trim();
  if (!/^\d+$/.test(normalizedContentId)) {
    throw new Error(`TourAPI contentid가 유효하지 않습니다: ${contentId}`);
  }

  return `${TOUR_API_SOURCE_KEY_PREFIX}${normalizedContentId}`;
};

export const SEOUL_CULTURE_SOURCE_KEY_PREFIX = 'seoul:';

export const getSeoulCultureCode = (sourceKey: string | null | undefined) =>
  sourceKey?.trim().match(/^seoul:(\d+)$/)?.[1] ?? null;

export const createSeoulCultureSourceKey = (code: string) => {
  const normalizedCode = code.trim();
  if (!/^\d+$/.test(normalizedCode)) {
    throw new Error(`서울 문화행사 cultcode가 유효하지 않습니다: ${code}`);
  }

  return `${SEOUL_CULTURE_SOURCE_KEY_PREFIX}${normalizedCode}`;
};

export const KOPIS_SOURCE_KEY_PREFIX = 'kopis:';

export const getKopisPerformanceId = (sourceKey: string | null | undefined) =>
  sourceKey?.trim().match(/^kopis:(PF\d+)$/)?.[1] ?? null;

export const createKopisSourceKey = (id: string) => {
  const normalizedId = id.trim();
  if (!/^PF\d+$/.test(normalizedId)) throw new Error(`KOPIS 공연 ID가 유효하지 않습니다: ${id}`);
  return `${KOPIS_SOURCE_KEY_PREFIX}${normalizedId}`;
};

export const DAEGU_CULTURE_SOURCE_KEY_PREFIX = 'daegu:';

export const getDaeguCultureCode = (sourceKey: string | null | undefined) =>
  sourceKey?.trim().match(/^daegu:(\d+)$/)?.[1] ?? null;

export const createDaeguCultureSourceKey = (code: string) => {
  const normalizedCode = code.trim();
  if (!/^\d+$/.test(normalizedCode)) throw new Error(`대구 문화행사 코드가 유효하지 않습니다: ${code}`);
  return `${DAEGU_CULTURE_SOURCE_KEY_PREFIX}${normalizedCode}`;
};

export const CULTURE_SOURCE_KEY_PREFIXES = [
  TOUR_API_SOURCE_KEY_PREFIX,
  SEOUL_CULTURE_SOURCE_KEY_PREFIX,
  KOPIS_SOURCE_KEY_PREFIX,
  DAEGU_CULTURE_SOURCE_KEY_PREFIX,
] as const;
export type CultureSourceKeyPrefix = (typeof CULTURE_SOURCE_KEY_PREFIXES)[number];

export const isCultureSourceKey = (sourceKey: string | null | undefined): sourceKey is string =>
  isTourApiSourceKey(sourceKey) ||
  getSeoulCultureCode(sourceKey) !== null ||
  getKopisPerformanceId(sourceKey) !== null ||
  getDaeguCultureCode(sourceKey) !== null;
