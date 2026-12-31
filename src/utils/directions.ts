import type { GeoPoint } from '@/utils/geo';

/** KakaoMap's public route link to a named point. */
export const getKakaoDirectionsUrl = (name: string, { lat, lng }: GeoPoint) =>
  `https://map.kakao.com/link/to/${encodeURIComponent(name)},${lat},${lng}`;
