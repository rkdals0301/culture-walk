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

export const CULTURE_INFO_SOURCE_KEY_PREFIX = 'cultureinfo:';

export const getCultureInfoSeq = (sourceKey: string | null | undefined) =>
  sourceKey?.trim().match(/^cultureinfo:(\d+)$/)?.[1] ?? null;

export const createCultureInfoSourceKey = (seq: string) => {
  const normalizedSeq = seq.trim();
  if (!/^\d+$/.test(normalizedSeq)) {
    throw new Error(`문화포털 seq가 유효하지 않습니다: ${seq}`);
  }

  return `${CULTURE_INFO_SOURCE_KEY_PREFIX}${normalizedSeq}`;
};

export const CULTURE_SOURCE_KEY_PREFIXES = [TOUR_API_SOURCE_KEY_PREFIX, CULTURE_INFO_SOURCE_KEY_PREFIX] as const;
export type CultureSourceKeyPrefix = (typeof CULTURE_SOURCE_KEY_PREFIXES)[number];

export const isCultureSourceKey = (sourceKey: string | null | undefined): sourceKey is string =>
  isTourApiSourceKey(sourceKey) || getCultureInfoSeq(sourceKey) !== null;
