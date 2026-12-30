'use client';

import { MAPLIBRE_SCRIPT_SRC, OPENFREEMAP_ORIGIN } from '@/utils/mapLibreSdk';

import { preconnect, preload } from 'react-dom';

const MapResourceHints = () => {
  preconnect(OPENFREEMAP_ORIGIN);
  preload(MAPLIBRE_SCRIPT_SRC, { as: 'script' });

  return null;
};

export default MapResourceHints;
