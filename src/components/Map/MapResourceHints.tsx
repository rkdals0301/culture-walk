'use client';

import { KAKAO_MAPS_SDK_ORIGIN, createKakaoMapsSdkUrl, isValidKakaoMapsAppKey } from '@/utils/kakaoMapsSdk';

import { preconnect, preload } from 'react-dom';

const KAKAO_MAPS_TILE_ORIGINS = ['https://t1.kakaocdn.net', 'https://mts.kakaocdn.net'] as const;

interface MapResourceHintsProps {
  kakaoMapAppKey?: string | null;
}

const MapResourceHints = ({ kakaoMapAppKey }: MapResourceHintsProps) => {
  const normalizedAppKey = kakaoMapAppKey?.trim() ?? '';
  if (!isValidKakaoMapsAppKey(normalizedAppKey)) {
    return null;
  }

  preconnect(KAKAO_MAPS_SDK_ORIGIN);
  KAKAO_MAPS_TILE_ORIGINS.forEach(origin => preconnect(origin));
  preload(createKakaoMapsSdkUrl(normalizedAppKey), { as: 'script' });

  return null;
};

export default MapResourceHints;
