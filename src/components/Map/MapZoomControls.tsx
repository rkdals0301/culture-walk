'use client';

import IconButton from '@/components/Common/IconButton';
import { useI18n } from '@/i18n/useI18n';
import type { MapLibreMapInstance } from '@/types/maplibre';

import React, { useCallback } from 'react';

import MapAddIcon from '../../../public/assets/images/map-add-icon.svg';
import MapRemoveIcon from '../../../public/assets/images/map-remove-icon.svg';

interface MapZoomControlsProps {
  map: Pick<MapLibreMapInstance, 'getZoom' | 'easeTo'> | null;
}

const MapZoomControls = ({ map }: MapZoomControlsProps) => {
  const { t } = useI18n();
  const handleZoomIn = useCallback(() => {
    if (map) {
      map.easeTo({ zoom: Math.min(18, map.getZoom() + 1), duration: 180 });
    }
  }, [map]);

  const handleZoomOut = useCallback(() => {
    if (map) {
      map.easeTo({ zoom: Math.max(5, map.getZoom() - 1), duration: 180 });
    }
  }, [map]);

  return (
    <div className='surface-panel flex flex-col items-center justify-center'>
      <IconButton
        className='size-11 border-transparent hover:border-transparent'
        icon={<MapAddIcon className='size-4' />}
        ariaLabel={t('지도 확대', 'Zoom in')}
        onClick={handleZoomIn}
        variant='secondary'
      />
      <IconButton
        icon={<MapRemoveIcon className='size-4' />}
        className='size-11 border-transparent hover:border-transparent'
        ariaLabel={t('지도 축소', 'Zoom out')}
        onClick={handleZoomOut}
        variant='secondary'
      />
    </div>
  );
};

export default React.memo(MapZoomControls);
