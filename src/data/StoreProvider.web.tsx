import { use, useMemo, type ReactNode } from 'react';
import { idbStore, openIdb } from '../lib/idbStore';
import { requestPersistentStorage } from '../lib/persist';
import { StoreCtx } from './storeContext';

const OPEN_TIMEOUT_MS = 10_000;

/** Open IndexedDB, retrying once: iOS occasionally never answers the first open after launch. */
async function openWithRetry(): Promise<IDBDatabase> {
  const attempt = () =>
    Promise.race([
      openIdb(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Storage did not respond. Close the app completely and open it again.')), OPEN_TIMEOUT_MS),
      ),
    ]);
  try {
    return await attempt();
  } catch {
    return attempt();
  }
}

let opening: Promise<IDBDatabase> | null = null;
function openOnce() {
  if (!opening) {
    opening = openWithRetry();
    // Ask the browser not to clear our data under storage pressure. No prompt on Safari.
    // On failure keep the rejected promise: React then shows the error screen
    // ("Try again" reloads the page, which starts fresh).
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
