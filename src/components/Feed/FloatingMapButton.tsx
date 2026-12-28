'use client';

import { useExploreContext } from '@/context/ExploreContext';
import { useI18n } from '@/i18n/useI18n';
import { getEffectiveMapSortMode } from '@/utils/exploreState';
import { createMapExploreUrl } from '@/utils/mapRoute';

import React from 'react';

import { useRouter } from 'next/navigation';

/** Opens the map with the current filters. */
const FloatingMapButton = ({ className, children }: { className?: string; children: React.ReactNode }) => {
  const { locale, t } = useI18n();
  const router = useRouter();
  const { searchQuery, mapCategory, mapRegion, mapFreeOnly, mapPeriod, mapSortMode, currentLocation } =
    useExploreContext();

  const handleNavigateToMap = () => {
    const targetUrl = createMapExploreUrl(
      '/map',
      {
        searchQuery,
        mapCategory,
        mapRegion,
        mapFreeOnly,
        mapPeriod,
        sortMode: getEffectiveMapSortMode(mapSortMode, Boolean(currentLocation)),
        mapListScrollTop: 0,
        listOpen: false,
      },
      locale
    );
    router.push(targetUrl);
  };

  return (
    <button
      type='button'
      onClick={handleNavigateToMap}
      aria-label={t('지도에서 보기', 'View on the map')}
      className={className}
    >
      {children}
    </button>
  );
};

export default React.memo(FloatingMapButton);
