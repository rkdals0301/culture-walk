import { useExploreContext } from '@/context/ExploreContext';
import { getMapCamera } from '@/utils/exploreNavigationMemory';

import { useEffect, useRef } from 'react';

/**
 * Opens a fresh phone map around the visitor, but only when the browser already allows it,
 * so arriving on the page never raises a permission prompt.
 */
export const useAutoLocate = () => {
  const { requestLocation } = useExploreContext();
  const requestRef = useRef(requestLocation);

  useEffect(() => {
    requestRef.current = requestLocation;
  }, [requestLocation]);

  useEffect(() => {
    // A shared link or a map the visitor has already moved keeps its own view.
    if (!window.matchMedia('(max-width: 767px)').matches || window.location.search || getMapCamera()) return;

    let cancelled = false;
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then(({ state }) => {
        if (!cancelled && state === 'granted') return requestRef.current();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
};
