'use client';

import { CultureCategoryKey } from '@/utils/cultureCategory';
import type { CulturePeriodKey } from '@/utils/culturePeriod';
import { type LocationStatus, type MapSortMode } from '@/utils/exploreState';
import { markCurrentLocationUsed, resetExploreNavigationMemory } from '@/utils/exploreNavigationMemory';
import { GeoPoint, LocationRequestError, requestCurrentLocation } from '@/utils/geo';

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

interface ExploreContextValue {
  searchQuery: string;
  mapCategory: CultureCategoryKey;
  mapRegion: string;
  mapFreeOnly: boolean;
  mapPeriod: CulturePeriodKey;
  currentLocation: GeoPoint | null;
  mapSortMode: MapSortMode;
  locationStatus: LocationStatus;
  locationError: LocationRequestError | null;
  setSearchQuery: (query: string) => void;
  setMapCategory: (category: CultureCategoryKey) => void;
  setMapRegion: (region: string) => void;
  setMapFreeOnly: (freeOnly: boolean) => void;
  setMapPeriod: (period: CulturePeriodKey) => void;
  setCurrentLocation: (location: GeoPoint | null) => void;
  setMapSortMode: (mode: MapSortMode) => void;
  requestLocation: () => Promise<GeoPoint | null>;
  cancelLocation: () => void;
  resetMapFilters: () => void;
}

const ExploreContext = createContext<ExploreContextValue | undefined>(undefined);

export const ExploreProvider = ({ children }: { children: React.ReactNode }) => {
  const [searchQuery, setSearchQueryState] = useState('');
  const [mapCategory, setMapCategory] = useState<CultureCategoryKey>('all');
  const [mapRegion, setMapRegion] = useState('all');
  const [mapFreeOnly, setMapFreeOnly] = useState(false);
  const [mapPeriod, setMapPeriod] = useState<CulturePeriodKey>('all');
  const [currentLocation, setCurrentLocation] = useState<GeoPoint | null>(null);
  const [mapSortMode, setMapSortMode] = useState<MapSortMode>('date');
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
  const [locationError, setLocationError] = useState<LocationRequestError | null>(null);

  const locationRequestRef = useRef<{
    controller: AbortController;
    promise: Promise<GeoPoint | null>;
  } | null>(null);

  const setSearchQuery = useCallback((query: string) => {
    setSearchQueryState(query);
  }, []);

  const updateCurrentLocation = useCallback((location: GeoPoint | null) => {
    setCurrentLocation(location);
    if (location) {
      markCurrentLocationUsed();
      setLocationStatus('success');
      setLocationError(null);
    } else {
      setLocationStatus('idle');
      setLocationError(null);
    }
  }, []);

  const requestLocation = useCallback(async (): Promise<GeoPoint | null> => {
    if (currentLocation) {
      setLocationStatus('success');
      setLocationError(null);
      return currentLocation;
    }

    if (locationRequestRef.current) {
      return locationRequestRef.current.promise;
    }

    const controller = new AbortController();
    setLocationStatus('requesting');
    setLocationError(null);

    const promise = (async () => {
      try {
        const location = await requestCurrentLocation({ signal: controller.signal });
        if (locationRequestRef.current?.controller !== controller) return null;
        updateCurrentLocation(location);
        return location;
      } catch (error) {
        const normalizedError =
          error instanceof LocationRequestError ? error : new LocationRequestError('unavailable', error);
        if (locationRequestRef.current?.controller === controller) {
          setLocationError(normalizedError);
          setLocationStatus(normalizedError.status);
        }
        throw normalizedError;
      } finally {
        if (locationRequestRef.current?.controller === controller) {
          locationRequestRef.current = null;
        }
      }
    })();

    locationRequestRef.current = { controller, promise };
    return promise;
  }, [currentLocation, updateCurrentLocation]);

  const cancelLocation = useCallback(() => {
    const request = locationRequestRef.current;
    if (!request) {
      return;
    }

    locationRequestRef.current = null;
    setLocationStatus('cancelled');
    setLocationError(new LocationRequestError('cancelled'));
    request.controller.abort();
  }, []);

  const resetMapFilters = useCallback(() => {
    const pendingLocationRequest = locationRequestRef.current;
    locationRequestRef.current = null;
    pendingLocationRequest?.controller.abort();

    setSearchQueryState('');
    setMapCategory('all');
    setMapRegion('all');
    setMapFreeOnly(false);
    setMapPeriod('all');
    setMapSortMode('date');
    resetExploreNavigationMemory();
    updateCurrentLocation(null);
  }, [updateCurrentLocation]);

  const value = useMemo(
    () => ({
      searchQuery,
      mapCategory,
      mapRegion,
      mapFreeOnly,
      mapPeriod,
      currentLocation,
      mapSortMode,
      locationStatus,
      locationError,
      setSearchQuery,
      setMapCategory,
      setMapRegion,
      setMapFreeOnly,
      setMapPeriod,
      setCurrentLocation: updateCurrentLocation,
      setMapSortMode,
      requestLocation,
      cancelLocation,
      resetMapFilters,
    }),
    [
      searchQuery,
      mapCategory,
      mapRegion,
      mapFreeOnly,
      mapPeriod,
      currentLocation,
      mapSortMode,
      locationStatus,
      locationError,
      setSearchQuery,
      updateCurrentLocation,
      setMapSortMode,
      requestLocation,
      cancelLocation,
      resetMapFilters,
    ]
  );

  return <ExploreContext.Provider value={value}>{children}</ExploreContext.Provider>;
};

export const useExploreContext = () => {
  const context = useContext(ExploreContext);
  if (!context) {
    throw new Error('useExploreContext must be used within an ExploreProvider');
  }

  return context;
};
