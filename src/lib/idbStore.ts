/**
 * IndexedDB storage for the web app. Data stays in this browser on this device,
 * and works offline. Same behaviour as the SQLite store (see store.ts).
 */
import { insertionOrder } from './backup';
import type { Backup, ExpenseInput, StayInput } from './db';
import type { Store } from './store';
import { DEFAULT_SETTINGS, type Expense, type Settings, type Stay } from './types';

export const IDB_NAME = 'days-abroad';
const VERSION = 1;

const STAYS = 'stays';
const EXPENSES = 'expenses';
const SETTINGS = 'settings';
const CURRENCY = 'country_currency';
const META = 'meta';
const ALL = [STAYS, EXPENSES, SETTINGS, CURRENCY, META];

const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

export function openIdb(factory: IDBFactory = indexedDB, name = IDB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(name, VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      // Future schema changes: check event.oldVersion and add steps here, never edit old ones.
      if (!db.objectStoreNames.contains(STAYS)) db.createObjectStore(STAYS, { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains(EXPENSES)) db.createObjectStore(EXPENSES, { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains(SETTINGS)) db.createObjectStore(SETTINGS);
      if (!db.objectStoreNames.contains(CURRENCY)) db.createObjectStore(CURRENCY);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('The database is open in another tab. Close it and try again.'));
  });
}

export function idbStore(db: IDBDatabase): Store {
  /** Run fn inside one transaction; resolves when it commits, rejects (and rolls back) on any error. */
  function tx<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => Promise<T> | T): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const t = db.transaction(stores, mode);
      let result: T;
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error ?? new Error('Transaction aborted'));
      Promise.resolve()
        .then(() => fn(t))
        .then((r) => {
          result = r;
        })
        .catch((e) => {
          try {
            t.abort();
          } catch {
            /* already finished */
          }
          reject(e);
        });
    });
  }

  const getAll = <T>(store: string) => tx([store], 'readonly', (t) => req(t.objectStore(store).getAll() as IDBRequest<T[]>));
  const kvAll = (store: string) =>
    tx([store], 'readonly', async (t) => {
      const os = t.objectStore(store);
      const [keys, values] = await Promise.all([req(os.getAllKeys()), req(os.getAll())]);
      return Object.fromEntries(keys.map((k, i) => [String(k), String(values[i])])) as Record<string, string>;
    });

  // Records are stored without undefined fields and with an explicit id, matching the SQLite rows.
  const stayRecord = (s: StayInput) => ({ country: s.country, entryDate: s.entryDate, exitDate: s.exitDate ?? null, note: s.note ?? '' });
  const expenseRecord = (e: ExpenseInput) => ({
    amount: e.amount,
    currency: e.currency,
    country: e.country,
    date: e.date,
    category: e.category,
    note: e.note ?? '',
  });
  const add = (t: IDBTransaction, store: string, value: object) => req(t.objectStore(store).add(value)).then(Number);

  async function writeAll(t: IDBTransaction, stays: StayInput[], expenses: ExpenseInput[]) {
    // Queue every request at once; IndexedDB keeps their order within the transaction.
    await Promise.all([...stays.map((s) => add(t, STAYS, stayRecord(s))), ...expenses.map((e) => add(t, EXPENSES, expenseRecord(e)))]);
  }

  const ordered = (b: Backup): [Stay[], Expense[]] => {
    const r = insertionOrder(b);
    return [r.stays, r.expenses];
  };

  return {
    async getStays() {
      const rows = await getAll<Stay>(STAYS);
      return rows.sort((a, b) => (a.entryDate < b.entryDate ? -1 : a.entryDate > b.entryDate ? 1 : a.id - b.id));
    },
    insertStay: (s) => tx([STAYS], 'readwrite', (t) => add(t, STAYS, stayRecord(s))),
    updateStay: (s) => tx([STAYS], 'readwrite', (t) => req(t.objectStore(STAYS).put({ id: s.id, ...stayRecord(s) })).then(() => undefined)),
    deleteStay: (id) => tx([STAYS], 'readwrite', (t) => req(t.objectStore(STAYS).delete(id)).then(() => undefined)),

    async getExpenses() {
      const rows = await getAll<Expense>(EXPENSES);
      return rows.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : b.id - a.id));
    },
    insertExpense: (e) => tx([EXPENSES], 'readwrite', (t) => add(t, EXPENSES, expenseRecord(e))),
    updateExpense: (e) =>
      tx([EXPENSES], 'readwrite', (t) => req(t.objectStore(EXPENSES).put({ id: e.id, ...expenseRecord(e) })).then(() => undefined)),
    deleteExpense: (id) => tx([EXPENSES], 'readwrite', (t) => req(t.objectStore(EXPENSES).delete(id)).then(() => undefined)),

    async getSettings(): Promise<Settings> {
      const map = await kvAll(SETTINGS);
      return { homeCountry: map.homeCountry ?? DEFAULT_SETTINGS.homeCountry };
    },
    setSetting: (key, value) => tx([SETTINGS], 'readwrite', (t) => req(t.objectStore(SETTINGS).put(value, key)).then(() => undefined)),
    getCountryCurrencies: () => kvAll(CURRENCY),
    setCountryCurrency: (country, currency) =>
      tx([CURRENCY], 'readwrite', (t) => req(t.objectStore(CURRENCY).put(currency, country)).then(() => undefined)),

    getMeta: (key) => tx([META], 'readonly', async (t) => ((await req(t.objectStore(META).get(key))) as string | undefined) ?? null),
    setMeta: (key, value) => tx([META], 'readwrite', (t) => req(t.objectStore(META).put(value, key)).then(() => undefined)),

    addMany: (stays, expenses, countryCurrencies) =>
      tx([STAYS, EXPENSES, CURRENCY], 'readwrite', async (t) => {
        const os = t.objectStore(CURRENCY);
        const known = new Set((await req(os.getAllKeys())).map(String));
        await Promise.all([
          writeAll(t, stays, expenses),
          ...Object.entries(countryCurrencies)
            .filter(([k]) => !known.has(k))
            .map(([k, v]) => req(os.put(v, k))),
        ]);
      }),

    restoreBackup: (b: Backup) =>
      tx(ALL, 'readwrite', async (t) => {
        // Clear everything except meta (the last-backup date is about this device, not the data).
        await Promise.all([STAYS, EXPENSES, SETTINGS, CURRENCY].map((s) => req(t.objectStore(s).clear())));
        await Promise.all([
          req(t.objectStore(SETTINGS).put(b.settings.homeCountry, 'homeCountry')),
          writeAll(t, ...ordered(b)),
          ...Object.entries(b.countryCurrencies).map(([k, v]) => req(t.objectStore(CURRENCY).put(v, k))),
        ]);
      }),

    deleteAllData: () =>
      tx(ALL, 'readwrite', async (t) => {
        await Promise.all(ALL.map((s) => req(t.objectStore(s).clear())));
      }),
  };
}
