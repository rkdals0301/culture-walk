import type { CultureDisplayFields, CultureEnglish, CultureListItemDto } from '@/types/culture';

export const SAVED_CULTURES_STORAGE_KEY = 'culture-walk:saved-cultures';
export const MAX_SAVED_CULTURES = 200;

/** A copy of the list item is kept so an event stays readable after it leaves the public list. */
export type SavedCulture = CultureListItemDto;

type SavableCulture = Omit<CultureListItemDto, 'startDate' | 'endDate' | 'en'> & {
  en?: CultureEnglish;
  original?: CultureDisplayFields['original'];
  startDate: Date | string;
  endDate: Date | string;
};

export type SaveCultureResult = 'saved' | 'removed' | 'full' | 'unavailable';

const EMPTY: readonly SavedCulture[] = [];

const toIsoOrNull = (value: unknown) => {
  if (!(value instanceof Date) && typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const toText = (value: unknown) => (typeof value === 'string' ? value : '');

const toSavedEnglish = (value: unknown): SavedCulture['en'] => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { source, title, place } = value as Record<string, unknown>;
  if ((source !== 'official' && source !== 'machine') || typeof title !== 'string' || !title) return undefined;
  return { source, title, place: toText(place) };
};

const toSavedCulture = (value: unknown): SavedCulture | null => {
  if (typeof value !== 'object' || value === null) return null;
  const item = value as Record<string, unknown>;
  const startDate = toIsoOrNull(item.startDate);
  const endDate = toIsoOrNull(item.endDate);
  if (!Number.isSafeInteger(item.id) || (item.id as number) <= 0 || !startDate || !endDate) return null;

  // An item saved from an English page still keeps its Korean title as the title.
  const original = item.original as { title?: unknown; place?: unknown } | undefined;
  const en = toSavedEnglish(item.en);

  return {
    id: item.id as number,
    classification: toText(item.classification),
    guName: toText(item.guName),
    isFree: toText(item.isFree),
    lat: Number(item.lat),
    lng: Number(item.lng),
    mainImage: toText(item.mainImage),
    place: toText(original?.place ?? item.place),
    title: toText(original?.title ?? item.title),
    useFee: toText(item.useFee),
    startDate,
    endDate,
    ...(en ? { en } : {}),
  };
};

export const parseSavedCultures = (raw: string | null): readonly SavedCulture[] => {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.flatMap(value => toSavedCulture(value) ?? []);
  } catch {
    return EMPTY;
  }
};

type SavedCultureStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * localStorage is the source of truth, so every write re-reads it first and a
 * second tab cannot overwrite what the first one saved.
 */
export const createSavedCulturesStore = (getStorage: () => SavedCultureStorage | null) => {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedItems = EMPTY;

  const getSnapshot = () => {
    let raw: string | null = null;
    try {
      raw = getStorage()?.getItem(SAVED_CULTURES_STORAGE_KEY) ?? null;
    } catch {
      raw = null;
    }
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedItems = parseSavedCultures(raw);
    }
    return cachedItems;
  };

  const notify = () => listeners.forEach(listener => listener());

  const write = (items: readonly SavedCulture[]) => {
    try {
      const storage = getStorage();
      if (!storage) return false;
      storage.setItem(SAVED_CULTURES_STORAGE_KEY, JSON.stringify(items));
    } catch {
      return false;
    }
    notify();
    return true;
  };

  return {
    getSnapshot,
    getServerSnapshot: () => EMPTY,
    notify,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    toggle: (culture: SavableCulture): SaveCultureResult => {
      const current = getSnapshot();
      if (current.some(item => item.id === culture.id)) {
        return write(current.filter(item => item.id !== culture.id)) ? 'removed' : 'unavailable';
      }
      if (current.length >= MAX_SAVED_CULTURES) return 'full';
      const saved = toSavedCulture(culture);
      return saved && write([saved, ...current]) ? 'saved' : 'unavailable';
    },
    remove: (ids: readonly number[]) => write(getSnapshot().filter(item => !ids.includes(item.id))),
    /** Replace stored copies with current data without adding or reordering events. */
    refresh: (latest: readonly CultureListItemDto[]) => {
      const current = getSnapshot();
      const latestById = new Map(latest.map(item => [item.id, item]));
      const next = current.map(item => toSavedCulture(latestById.get(item.id)) ?? item);
      if (JSON.stringify(next) !== JSON.stringify(current)) write(next);
    },
  };
};

export const savedCulturesStore = createSavedCulturesStore(() =>
  typeof window === 'undefined' ? null : window.localStorage
);
