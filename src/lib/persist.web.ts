import type { PersistState } from './persist';
export type { PersistState } from './persist';

const storage = () => (typeof navigator !== 'undefined' ? navigator.storage : undefined);

export async function persistState(): Promise<PersistState> {
  const s = storage();
  if (!s?.persisted) return 'unsupported';
  return (await s.persisted()) ? 'granted' : 'denied';
}

/** Ask the browser to keep our data even when the device is low on space (navigator.storage.persist). */
export async function requestPersistentStorage(): Promise<PersistState> {
  const s = storage();
  if (!s?.persist) return 'unsupported';
  try {
    if (s.persisted && (await s.persisted())) return 'granted';
    return (await s.persist()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
