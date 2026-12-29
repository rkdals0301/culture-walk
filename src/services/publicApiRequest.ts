import { TourApiDeadlineExceededError } from './cultureSyncSource';
import {
  SOURCE_REQUEST_RETRY_LIMIT,
  SOURCE_REQUEST_TIMEOUT_MS,
  SOURCE_RETRY_BACKOFF_BASE_MS,
} from './cultureSyncTypes';

/** Rejections that another attempt cannot fix, such as an invalid key. */
export class PublicApiRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PublicApiRejectedError';
  }
}

/** Fetches and parses with retries. The URL holds the key, so it must never reach an error message. */
export const requestPublicApi = async <T>(
  label: string,
  url: string | URL,
  parse: (body: string) => T,
  deadlineAt: number,
  requestTimeoutMs = SOURCE_REQUEST_TIMEOUT_MS
): Promise<T> => {
  for (let attempt = 0; ; attempt += 1) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 0) throw new TourApiDeadlineExceededError(label);

    try {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(Math.min(requestTimeoutMs, remainingMs)),
      });
      if (!response.ok) throw new Error(`${label} API 요청 실패: HTTP ${response.status}`);
      return parse(await response.text());
    } catch (error) {
      if (error instanceof PublicApiRejectedError || attempt >= SOURCE_REQUEST_RETRY_LIMIT) throw error;
      const backoffMs = SOURCE_RETRY_BACKOFF_BASE_MS * 2 ** attempt;
      if (Date.now() + backoffMs >= deadlineAt) throw new TourApiDeadlineExceededError(label);
      await new Promise(resolve => setTimeout(resolve, backoffMs));
    }
  }
};
