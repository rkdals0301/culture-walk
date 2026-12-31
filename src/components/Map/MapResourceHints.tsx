'use client';

import { MAPLIBRE_SCRIPT_SRC, MAPLIBRE_SCRIPT_SRI, OPENFREEMAP_ORIGIN } from '@/utils/mapLibreSdk';

import { preconnect, preload } from 'react-dom';

const MapResourceHints = () => {
  preconnect(OPENFREEMAP_ORIGIN);
  // Matches the script tag, or the browser discards the preloaded copy and fetches it again.
  preload(MAPLIBRE_SCRIPT_SRC, { as: 'script', integrity: MAPLIBRE_SCRIPT_SRI, crossOrigin: 'anonymous' });

  return null;
};

export default MapResourceHints;
