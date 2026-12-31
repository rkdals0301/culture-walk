'use client';

import MapView from '@/components/Map/MapView';
import type { CultureMapCluster, CultureMapViewport, FormattedCultureListItem } from '@/types/culture';

interface MapViewClientOnlyProps {
  visibleClusters: CultureMapCluster[];
  isClustered: boolean;
  visibleCultures: FormattedCultureListItem[];
  isLoading: boolean;
  error: Error | null;
  onViewportChange: (viewport: CultureMapViewport) => void;
  onMapSdkError?: () => void;
  onContinueWithList?: () => void;
  focusedId: number | null;
  onFocusCulture: (id: number) => void;
}

const MapViewClientOnly = ({
  visibleClusters,
  isClustered,
  visibleCultures,
  isLoading,
  error,
  onViewportChange,
  onMapSdkError,
  onContinueWithList,
  focusedId,
  onFocusCulture,
}: MapViewClientOnlyProps) => {
  return (
    <MapView
      visibleClusters={visibleClusters}
      isClustered={isClustered}
      visibleCultures={visibleCultures}
      isLoading={isLoading}
      error={error}
      onViewportChange={onViewportChange}
      onMapSdkError={onMapSdkError}
      onContinueWithList={onContinueWithList}
      focusedId={focusedId}
      onFocusCulture={onFocusCulture}
    />
  );
};

export default MapViewClientOnly;
