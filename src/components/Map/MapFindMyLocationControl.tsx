'use client';

import IconButton from '@/components/Common/IconButton';
import { useExploreLocationControls } from '@/hooks/useExploreLocationControls';
import { useI18n } from '@/i18n/useI18n';

import React, { useCallback } from 'react';

import MapFindMyLocationIcon from '../../../public/assets/images/map-find-my-location-icon.svg';

const MapFindMyLocationControl = () => {
  const { t } = useI18n();
  const { isLocating: loading, requestLocationWithFeedback, toggleLocation } = useExploreLocationControls();

  const handleFindMyLocation = useCallback(async () => {
    if (loading) {
      await toggleLocation();
      return;
    }
    await requestLocationWithFeedback();
  }, [loading, requestLocationWithFeedback, toggleLocation]);

  return (
    <div className='surface-panel max-md:hidden'>
      {loading ? (
        <button
          type='button'
          onClick={handleFindMyLocation}
          className='flex size-11 items-center justify-center text-sm font-bold text-[var(--color-text-secondary)] transition hover:bg-[var(--color-interactive-hover)] hover:text-[var(--color-text-primary)] active:bg-[var(--color-interactive-active)]'
          aria-label={t('위치 확인 취소', 'Cancel location request')}
        >
          {t('취소', 'Cancel')}
        </button>
      ) : (
        <IconButton
          ariaLabel={t('내 위치 찾기', 'Find my location')}
          fullWidth={false}
          onClick={handleFindMyLocation}
          className='size-11 border-transparent hover:border-transparent'
          icon={<MapFindMyLocationIcon className='size-4' />}
          variant='secondary'
        />
      )}
    </div>
  );
};

export default React.memo(MapFindMyLocationControl);
