'use client';

import { useExploreContext } from '@/context/ExploreContext';
import { getEffectiveMapSortMode } from '@/utils/exploreState';
import { createMapExploreUrl } from '@/utils/mapRoute';

import React from 'react';

import { useRouter } from 'next/navigation';

/** Opens the map with the current filters. */
const FloatingMapButton = ({ className, children }: { className?: string; children: React.ReactNode }) => {
  const router = useRouter();
  const { searchQuery, mapCategory, mapRegion, mapFreeOnly, mapPeriod, mapSortMode, currentLocation } =
    useExploreContext();

  const handleNavigateToMap = () => {
    const targetUrl = createMapExploreUrl('/map', {
      searchQuery,
      mapCategory,
      mapRegion,
      mapFreeOnly,
      mapPeriod,
      sortMode: getEffectiveMapSortMode(mapSortMode, Boolean(currentLocation)),
      mapListScrollTop: 0,
      listOpen: false,
    });
    router.push(targetUrl);
  };

  return (
    <button type='button' onClick={handleNavigateToMap} aria-label='지도에서 보기' className={className}>
      {children}
    </button>
  );
};

export default React.memo(FloatingMapButton);
