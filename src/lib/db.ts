import type { SQLiteDatabase } from 'expo-sqlite';
import { insertionOrder } from './backup';
import { MIGRATIONS } from './migrations';
import { DEFAULT_SETTINGS, type Category, type Expense, type Settings, type Stay } from './types';

export const DB_NAME = 'days-abroad.db';

/** Run any migrations not applied yet. Each one and its version bump commit together. */
export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}

// ---------- row mapping ----------

interface StayRow {
  id: number;
  country: string;
  entry_date: string;
  exit_date: string | null;
  note: string;
}
interface ExpenseRow {
  id: number;
  amount: number;
  currency: string;
  country: string;
  date: string;
  category: string;
  note: string;
}

const toStay = (r: StayRow): Stay => ({
  id: r.id,
  country: r.country,
  entryDate: r.entry_date,
  exitDate: r.exit_date,
  note: r.note,
});
const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id,
  amount: r.amount,
  currency: r.currency,
  country: r.country,
  date: r.date,
  category: r.category as Category,
  note: r.note,
});

// ---------- stays ----------

export type StayInput = Omit<Stay, 'id'>;

export async function getStays(db: SQLiteDatabase): Promise<Stay[]> {
  const rows = await db.getAllAsync<StayRow>('SELECT * FROM stays ORDER BY entry_date, id');
  return rows.map(toStay);
}

export async function insertStay(db: SQLiteDatabase, s: StayInput): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO stays (country, entry_date, exit_date, note) VALUES (?, ?, ?, ?)',
    s.country,
    s.entryDate,
    s.exitDate,
    s.note,
  );
  return r.lastInsertRowId;
}

export async function updateStay(db: SQLiteDatabase, s: Stay): Promise<void> {
  await db.runAsync(
    'UPDATE stays SET country = ?, entry_date = ?, exit_date = ?, note = ? WHERE id = ?',
    s.country,
    s.entryDate,
    s.exitDate,
    s.note,
    s.id,
  );
}

export async function deleteStay(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM stays WHERE id = ?', id);
}

// ---------- expenses ----------

export type ExpenseInput = Omit<Expense, 'id'>;

export async function getExpenses(db: SQLiteDatabase): Promise<Expense[]> {
  const rows = await db.getAllAsync<ExpenseRow>('SELECT * FROM expenses ORDER BY date DESC, id DESC');
  return rows.map(toExpense);
}

export async function insertExpense(db: SQLiteDatabase, e: ExpenseInput): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO expenses (amount, currency, country, date, category, note) VALUES (?, ?, ?, ?, ?, ?)',
    e.amount,
    e.currency,
    e.country,
    e.date,
    e.category,
    e.note,
  );
  return r.lastInsertRowId;
}

export async function updateExpense(db: SQLiteDatabase, e: Expense): Promise<void> {
  await db.runAsync(
    'UPDATE expenses SET amount = ?, currency = ?, country = ?, date = ?, category = ?, note = ? WHERE id = ?',
    e.amount,
    e.currency,
    e.country,
    e.date,
    e.category,
    e.note,
    e.id,
  );
}

export async function deleteExpense(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM expenses WHERE id = ?', id);
}

// ---------- settings & remembered currencies ----------

export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { homeCountry: map.homeCountry ?? DEFAULT_SETTINGS.homeCountry };
}

export async function setSetting(db: SQLiteDatabase, key: keyof Settings, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

/** Last currency used in each country, e.g. { AL: 'EUR' }. */
export async function getCountryCurrencies(db: SQLiteDatabase): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ country: string; currency: string }>('SELECT country, currency FROM country_currency');
  return Object.fromEntries(rows.map((r) => [r.country, r.currency]));
}

export async function setCountryCurrency(db: SQLiteDatabase, country: string, currency: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO country_currency (country, currency) VALUES (?, ?)
     ON CONFLICT(country) DO UPDATE SET currency = excluded.currency`,
    country,
    currency,
  );
}

// ---------- bulk ----------

const WIPE = 'DELETE FROM stays; DELETE FROM expenses; DELETE FROM settings; DELETE FROM country_currency;';

export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(WIPE);
  });
}

export interface Backup {
  app: 'days-abroad';
  version: 2;
  exportedAt: string;
  settings: Settings;
  stays: Stay[];
  expenses: Expense[];
  /** Last currency used per country. */
  countryCurrencies: Record<string, string>;
}

/** Replace everything with the contents of a backup, in one transaction. */
export async function restoreBackup(db: SQLiteDatabase, b: Backup): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(WIPE);
    await setSetting(db, 'homeCountry', b.settings.homeCountry);
    const rows = insertionOrder(b);
    for (const s of rows.stays) await insertStay(db, s);
    for (const e of rows.expenses) await insertExpense(db, e);
    for (const [country, currency] of Object.entries(b.countryCurrencies)) {
      await setCountryCurrency(db, country, currency);
    }
  });
}
