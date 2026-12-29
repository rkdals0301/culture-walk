import { SAVED_CULTURES_STORAGE_KEY, savedCulturesStore } from '@/utils/savedCultures';

import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
  const unsubscribe = savedCulturesStore.subscribe(listener);
  const handleStorage = (event: StorageEvent) => {
    // key is null when another tab clears the whole storage.
    if (event.key === null || event.key === SAVED_CULTURES_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    unsubscribe();
    window.removeEventListener('storage', handleStorage);
  };
};

export const useSavedCultures = () =>
  useSyncExternalStore(subscribe, savedCulturesStore.getSnapshot, savedCulturesStore.getServerSnapshot);

export const useIsCultureSaved = (id: number) =>
  useSyncExternalStore(
    subscribe,
    () => savedCulturesStore.getSnapshot().some(item => item.id === id),
    () => false
  );
