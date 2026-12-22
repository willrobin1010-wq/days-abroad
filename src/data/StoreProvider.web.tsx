import { use, useMemo, type ReactNode } from 'react';
import { idbStore, openIdb } from '../lib/idbStore';
import { requestPersistentStorage } from '../lib/persist';
import { StoreCtx } from './storeContext';

let opening: Promise<IDBDatabase> | null = null;
function openOnce() {
  if (!opening) {
    opening = openIdb();
    // Ask the browser not to clear our data under storage pressure. No prompt on Safari.
    opening.then(() => requestPersistentStorage()).catch(() => {});
  }
  return opening;
}

/** Web: IndexedDB in this browser. Suspends until the database is open. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const db = use(openOnce());
  const store = useMemo(() => idbStore(db), [db]);
  return <StoreCtx.Provider value={store}>{children}</StoreCtx.Provider>;
}
