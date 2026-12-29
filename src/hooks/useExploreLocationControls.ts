'use client';

import { useExploreContext } from '@/context/ExploreContext';
import type { Locale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { MapSortMode } from '@/utils/exploreState';
import { LocationRequestError, getGeolocationErrorMessage } from '@/utils/geo';

import { useCallback } from 'react';
import { toast } from 'react-toastify';

const showLocationError = (error: unknown, locale: Locale) => {
  if (error instanceof LocationRequestError && error.status === 'cancelled') {
    toast.info(getGeolocationErrorMessage(error, locale));
    return;
  }
  toast.error(getGeolocationErrorMessage(error, locale));
};

export const useExploreLocationControls = () => {
  const { locale } = useI18n();
  const {
    cancelLocation,
    currentLocation,
    locationStatus,
    mapSortMode,
    requestLocation,
    setCurrentLocation,
    setMapSortMode,
  } = useExploreContext();

  const requestLocationWithFeedback = useCallback(async () => {
    try {
      return await requestLocation();
    } catch (error) {
      showLocationError(error, locale);
      return null;
    }
  }, [locale, requestLocation]);

  const toggleLocation = useCallback(async () => {
    if (locationStatus === 'requesting') {
      cancelLocation();
      return;
    }
    if (currentLocation) {
      setCurrentLocation(null);
      if (mapSortMode === 'distance') setMapSortMode('date');
      return;
    }
    await requestLocationWithFeedback();
  }, [
    cancelLocation,
    currentLocation,
    locationStatus,
    mapSortMode,
    requestLocationWithFeedback,
    setCurrentLocation,
    setMapSortMode,
  ]);

  const changeSortMode = useCallback(
    async (nextMode: MapSortMode) => {
      if (nextMode === 'date') {
        setMapSortMode('date');
        return;
      }
      if (currentLocation) {
        setMapSortMode('distance');
        return;
      }
      const location = await requestLocationWithFeedback();
      if (location) setMapSortMode('distance');
    },
    [currentLocation, requestLocationWithFeedback, setMapSortMode]
  );

  return {
    changeSortMode,
    currentLocation,
    isLocating: locationStatus === 'requesting',
    requestLocationWithFeedback,
    toggleLocation,
  };
};
