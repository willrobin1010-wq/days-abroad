/** Persistent storage only matters on the web; the native app's files are never evicted. */
export type PersistState = 'native' | 'granted' | 'denied' | 'unsupported';

export async function persistState(): Promise<PersistState> {
  return 'native';
}

export async function requestPersistentStorage(): Promise<PersistState> {
  return 'native';
}
