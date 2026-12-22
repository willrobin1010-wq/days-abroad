/**
 * @jest-environment node
 *
 * Moving data from the iPhone app to the web app:
 * iPhone app (real migrations + db.ts on SQLite) → "Export JSON" → web app "Import" (IndexedDB),
 * then check nothing was lost or changed. Also checks the web store on its own.
 */
import 'fake-indexeddb/auto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { backupStatus, buildBackup, importSummary, parseBackup } from '../backup';
import { migrate } from '../db';
import { DEMO_COUNTRY_CURRENCIES, DEMO_EXPENSES, DEMO_STAYS } from '../demo';
import { idbStore, openIdb } from '../idbStore';
import { sqliteStore, type Store } from '../store';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');

/** Just enough of expo-sqlite's async API, on top of Node's built-in SQLite. */
function nodeSqlite(): SQLiteDatabase {
  const db = new DatabaseSync(':memory:');
  const api = {
    execAsync: async (sql: string) => void db.exec(sql),
    getFirstAsync: async (sql: string, ...args: unknown[]) => db.prepare(sql).get(...args) ?? null,
    getAllAsync: async (sql: string, ...args: unknown[]) => db.prepare(sql).all(...args),
    runAsync: async (sql: string, ...args: unknown[]) => {
      const r = db.prepare(sql).run(...args);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    withTransactionAsync: async (fn: () => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return api as unknown as SQLiteDatabase;
}

let n = 0;
const freshWebStore = async () => idbStore(await openIdb(indexedDB, `test-${++n}`));

async function snapshot(store: Store) {
  const [settings, stays, expenses, countryCurrencies] = await Promise.all([
    store.getSettings(),
    store.getStays(),
    store.getExpenses(),
    store.getCountryCurrencies(),
  ]);
  return { settings, stays, expenses, countryCurrencies };
}

/** Everything a backup carries, minus database ids (which are re-assigned on import). */
const content = (s: Awaited<ReturnType<typeof snapshot>>) => ({
  settings: s.settings,
  stays: s.stays.map(({ id, ...rest }) => rest),
  expenses: s.expenses.map(({ id, ...rest }) => rest),
  countryCurrencies: s.countryCurrencies,
});

describe('iPhone app → web app transfer', () => {
  it('imports an iPhone "Export JSON" file into the web app with nothing lost or changed', async () => {
    // 1. The iPhone app, with demo data plus awkward real-world values.
    const sqlite = nodeSqlite();
    await migrate(sqlite);
    const phone = sqliteStore(sqlite);
    await phone.addMany(DEMO_STAYS, DEMO_EXPENSES, DEMO_COUNTRY_CURRENCIES);
    await phone.insertStay({ country: 'TH', entryDate: '2026-12-20', exitDate: null, note: 'Ongoing — "Bangkok", 曼谷\nline 2 🇹🇭' });
    await phone.insertExpense({ amount: 1234.56, currency: 'THB', country: 'TH', date: '2026-12-21', category: 'Food', note: 'Pad thai, 2× 🍜' });
    await phone.insertExpense({ amount: 0.01, currency: 'USD', country: 'TH', date: '2026-12-21', category: 'Other', note: '' });
    await phone.setSetting('homeCountry', 'IN');
    await phone.setCountryCurrency('TH', 'THB');
    const before = await snapshot(phone);

    // 2. Export exactly as the Settings screen does.
    const file = JSON.stringify(buildBackup(before.settings, before.stays, before.expenses, before.countryCurrencies), null, 2);

    // 3. Import into the web app.
    const web = await freshWebStore();
    await web.restoreBackup(parseBackup(file));
    const after = await snapshot(web);

    expect(content(after)).toEqual(content(before));
    expect(after.stays).toHaveLength(DEMO_STAYS.length + 1);
    expect(after.expenses).toHaveLength(DEMO_EXPENSES.length + 2);
    expect(after.stays.find((s) => s.country === 'TH')?.exitDate).toBeNull();
    expect(Object.keys(after.countryCurrencies).length).toBeGreaterThan(0);
    expect(importSummary(after.stays.length, after.expenses.length)).toBe(
      `Imported ${DEMO_STAYS.length + 1} stays and ${DEMO_EXPENSES.length + 2} expenses`,
    );

    // 4. And back again: a web export is byte-for-byte the same content as the phone's.
    const again = buildBackup(after.settings, after.stays, after.expenses, after.countryCurrencies);
    const original = JSON.parse(file);
    expect({ ...content({ ...again }), exportedAt: 0 }).toEqual({ ...content(original), exportedAt: 0 });
  });

  it('replaces existing web data on import, and keeps ids and order consistent', async () => {
    const web = await freshWebStore();
    await web.insertStay({ country: 'FR', entryDate: '2025-01-01', exitDate: '2025-01-05', note: 'old' });
    await web.setSetting('homeCountry', 'GB');
    const b = buildBackup({ homeCountry: 'IN' }, DEMO_STAYS.map((s, i) => ({ ...s, id: i + 1 })), [], { AL: 'EUR' });
    await web.restoreBackup(parseBackup(JSON.stringify(b)));
    const s = await snapshot(web);
    expect(s.settings.homeCountry).toBe('IN');
    expect(s.stays.map((x) => x.country)).toEqual(['AE', 'AL', 'IT']);
    expect(s.countryCurrencies).toEqual({ AL: 'EUR' });
  });

  it('a failed import leaves the existing web data untouched', async () => {
    const web = await freshWebStore();
    await web.insertStay({ country: 'FR', entryDate: '2025-01-01', exitDate: null, note: 'keep me' });
    const bad = parseBackup(JSON.stringify(buildBackup({ homeCountry: 'IN' }, [], [], {})));
    // An expense IndexedDB cannot store (a function can't be cloned) makes the transaction fail midway.
    (bad.expenses as any[]).push({ id: 0, amount: 1, currency: 'EUR', country: 'FR', date: '2025-01-02', category: 'Food', note: () => 0 });
    await expect(web.restoreBackup(bad)).rejects.toBeTruthy();
    const s = await snapshot(web);
    expect(s.stays.map((x) => x.note)).toEqual(['keep me']);
  });
});

describe('web store', () => {
  it('supports add, edit, delete, sorting and remembered currencies like the SQLite store', async () => {
    const web = await freshWebStore();
    const a = await web.insertStay({ country: 'IT', entryDate: '2026-10-14', exitDate: '2026-10-24', note: '' });
    const b = await web.insertStay({ country: 'AL', entryDate: '2026-10-06', exitDate: '2026-10-14', note: '' });
    expect((await web.getStays()).map((s) => s.id)).toEqual([b, a]);
    await web.updateStay({ id: a, country: 'IT', entryDate: '2026-10-14', exitDate: null, note: 'edited' });
    expect((await web.getStays())[1]).toEqual({ id: a, country: 'IT', entryDate: '2026-10-14', exitDate: null, note: 'edited' });
    await web.deleteStay(b);
    expect((await web.getStays()).map((s) => s.id)).toEqual([a]);

    const e1 = await web.insertExpense({ amount: 10, currency: 'EUR', country: 'IT', date: '2026-10-15', category: 'Food', note: '' });
    const e2 = await web.insertExpense({ amount: 20, currency: 'EUR', country: 'IT', date: '2026-10-16', category: 'Food', note: '' });
    expect((await web.getExpenses()).map((e) => e.id)).toEqual([e2, e1]);
    await web.updateExpense({ id: e1, amount: 11.5, currency: 'EUR', country: 'IT', date: '2026-10-15', category: 'Transport', note: 'x' });
    expect((await web.getExpenses())[1]).toMatchObject({ amount: 11.5, category: 'Transport' });
    await web.deleteExpense(e2);
    expect(await web.getExpenses()).toHaveLength(1);

    await web.setCountryCurrency('IT', 'EUR');
    await web.addMany([], [], { IT: 'USD', AL: 'ALL' });
    expect(await web.getCountryCurrencies()).toEqual({ IT: 'EUR', AL: 'ALL' }); // existing choice kept

    await web.setMeta('lastBackupAt', '2026-12-01T10:00:00.000Z');
    expect(await web.getMeta('lastBackupAt')).toBe('2026-12-01T10:00:00.000Z');
    await web.deleteAllData();
    expect(await snapshot(web)).toEqual({ settings: { homeCountry: 'IN' }, stays: [], expenses: [], countryCurrencies: {} });
    expect(await web.getMeta('lastBackupAt')).toBeNull();
  });

  it('keeps data between app launches', async () => {
    const name = 'reopen-test';
    const first = await openIdb(indexedDB, name);
    await idbStore(first).insertStay({ country: 'JP', entryDate: '2026-04-01', exitDate: null, note: '' });
    first.close();
    const second = idbStore(await openIdb(indexedDB, name));
    expect((await second.getStays()).map((s) => s.country)).toEqual(['JP']);
  });
});

describe('backup reminder', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  it('nudges after more than 14 days, or when there was never a backup', () => {
    expect(backupStatus(null, now, true)).toEqual({ daysAgo: null, overdue: true });
    expect(backupStatus(null, now, false)).toEqual({ daysAgo: null, overdue: false });
    expect(backupStatus('2026-12-09T12:00:00Z', now, true)).toEqual({ daysAgo: 14, overdue: false });
    expect(backupStatus('2026-12-08T11:00:00Z', now, true)).toEqual({ daysAgo: 15, overdue: true });
    expect(backupStatus('2026-12-23T08:00:00Z', now, true)).toEqual({ daysAgo: 0, overdue: false });
  });
});
