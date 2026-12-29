import type { RuntimeEnv } from '@/server/runtimeTypes';

import type { AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { TOUR_API_BASE_URL } from './cultureSyncTypes';
import { createDaeguCultureSource } from './daeguCultureSource';
import { createKopisCultureSource } from './kopisCultureSource';
import { createSeoulCultureSource } from './seoulCultureSource';

const createSources = {
  SEOUL_OPEN_API_KEY: createSeoulCultureSource,
  KOPIS_API_KEY: createKopisCultureSource,
};

/** Sources next to TourAPI whose key is configured, in order of preference for duplicates. */
export const createAdditionalCultureSources = (env: RuntimeEnv): AdditionalCultureSource[] => [
  ...(Object.keys(createSources) as Array<keyof typeof createSources>).flatMap(name => {
    const apiKey = env[name];
    return apiKey ? [createSources[name](apiKey)] : [];
  }),
  // 대구 needs no key of its own, but TourAPI supplies the positions of its venues.
  ...(env.TOUR_API_KEY
    ? [
        createDaeguCultureSource({
          baseUrl: env.TOUR_API_BASE_URL || TOUR_API_BASE_URL,
          serviceKey: env.TOUR_API_KEY,
        }),
      ]
    : []),
];
