import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';
import { DB_NAME, migrate } from '../lib/db';
import { sqliteStore } from '../lib/store';
import { StoreCtx } from './storeContext';

function Bridge({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const store = useMemo(() => sqliteStore(db), [db]);
  return <StoreCtx.Provider value={store}>{children}</StoreCtx.Provider>;
}

/** iPhone/Android: SQLite. Suspends until the database is open and migrated. */
export function StoreProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={migrate} useSuspense>
      <Bridge>{children}</Bridge>
    </SQLiteProvider>
  );
}
