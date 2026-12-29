import type { RuntimeEnv } from '@/server/runtimeTypes';

import type { AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { createKopisCultureSource } from './kopisCultureSource';
import { createSeoulCultureSource } from './seoulCultureSource';

const createSources = {
  SEOUL_OPEN_API_KEY: createSeoulCultureSource,
  KOPIS_API_KEY: createKopisCultureSource,
};

/** Sources next to TourAPI whose key is configured, in order of preference for duplicates. */
export const createAdditionalCultureSources = (env: RuntimeEnv): AdditionalCultureSource[] =>
  (Object.keys(createSources) as Array<keyof typeof createSources>).flatMap(name => {
    const apiKey = env[name];
    return apiKey ? [createSources[name](apiKey)] : [];
  });
