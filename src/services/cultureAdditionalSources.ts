import type { RuntimeEnv } from '@/server/runtimeTypes';

import type { AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { createSeoulCultureSource } from './seoulCultureSource';

/** Sources next to TourAPI whose key is configured, in order of preference for duplicates. */
export const createAdditionalCultureSources = (env: RuntimeEnv): AdditionalCultureSource[] =>
  env.SEOUL_OPEN_API_KEY ? [createSeoulCultureSource(env.SEOUL_OPEN_API_KEY)] : [];
