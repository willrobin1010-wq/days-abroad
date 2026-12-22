/**
 * The app's storage, as one interface with two implementations:
 * - iPhone/Android app: SQLite (sqliteStore, below, wrapping db.ts)
 * - Web app (PWA): IndexedDB (idbStore.ts)
 * Screens only talk to a Store, so both behave the same.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import * as sql from './db';
import type { Backup, ExpenseInput, StayInput } from './db';
import type { Expense, Settings, Stay } from './types';

/** Small values that are not part of a backup. */
export type MetaKey = 'lastBackupAt';

export interface Store {
  getStays(): Promise<Stay[]>;
  insertStay(s: StayInput): Promise<number>;
  updateStay(s: Stay): Promise<void>;
  deleteStay(id: number): Promise<void>;

  getExpenses(): Promise<Expense[]>;
  insertExpense(e: ExpenseInput): Promise<number>;
  updateExpense(e: Expense): Promise<void>;
  deleteExpense(id: number): Promise<void>;

  getSettings(): Promise<Settings>;
  setSetting(key: keyof Settings, value: string): Promise<void>;
  getCountryCurrencies(): Promise<Record<string, string>>;
  setCountryCurrency(country: string, currency: string): Promise<void>;

  getMeta(key: MetaKey): Promise<string | null>;
  setMeta(key: MetaKey, value: string): Promise<void>;

  /** Add stays and expenses, and remember currencies for countries that have none yet. All or nothing. */
  addMany(stays: StayInput[], expenses: ExpenseInput[], countryCurrencies: Record<string, string>): Promise<void>;
  /** Replace everything with the contents of a backup. All or nothing. */
  restoreBackup(b: Backup): Promise<void>;
  deleteAllData(): Promise<void>;
}

const META_PREFIX = 'meta:';

export function sqliteStore(db: SQLiteDatabase): Store {
  return {
    getStays: () => sql.getStays(db),
    insertStay: (s) => sql.insertStay(db, s),
    updateStay: (s) => sql.updateStay(db, s),
    deleteStay: (id) => sql.deleteStay(db, id),
    getExpenses: () => sql.getExpenses(db),
    insertExpense: (e) => sql.insertExpense(db, e),
    updateExpense: (e) => sql.updateExpense(db, e),
    deleteExpense: (id) => sql.deleteExpense(db, id),
    getSettings: () => sql.getSettings(db),
    setSetting: (k, v) => sql.setSetting(db, k, v),
    getCountryCurrencies: () => sql.getCountryCurrencies(db),
    setCountryCurrency: (c, cur) => sql.setCountryCurrency(db, c, cur),
    async getMeta(key) {
      const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', META_PREFIX + key);
      return row?.value ?? null;
    },
    async setMeta(key, value) {
      await db.runAsync(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        META_PREFIX + key,
        value,
      );
    },
    async addMany(stays, expenses, countryCurrencies) {
      const known = await sql.getCountryCurrencies(db);
      await db.withTransactionAsync(async () => {
        for (const s of stays) await sql.insertStay(db, s);
        for (const e of expenses) await sql.insertExpense(db, e);
        for (const [k, v] of Object.entries(countryCurrencies)) if (!known[k]) await sql.setCountryCurrency(db, k, v);
      });
    },
    restoreBackup: (b) => sql.restoreBackup(db, b),
    deleteAllData: () => sql.deleteAllData(db),
  };
}
