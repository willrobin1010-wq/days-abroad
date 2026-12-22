/** Pure helpers to build and parse backups and CSV exports. */
import { isValidISODate, stayDays } from './calculations';
import { getCountry } from './countries';
import type { Backup } from './db';
import { CATEGORIES, type Expense, type Settings, type Stay } from './types';

export function buildBackup(
  settings: Settings,
  stays: Stay[],
  expenses: Expense[],
  countryCurrencies: Record<string, string>,
): Backup {
  return { app: 'days-abroad', version: 2, exportedAt: new Date().toISOString(), settings, stays, expenses, countryCurrencies };
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isCurrency = (v: unknown): v is string => isStr(v) && /^[A-Z]{3}$/.test(v);

/**
 * Validate an imported JSON backup. Throws an Error with a readable message.
 * Also reads version-1 backups (which had exchange rates): the original amount
 * and currency are kept and the rate fields are ignored.
 */
export function parseBackup(text: string): Backup {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (!data || data.app !== 'days-abroad' || (data.version !== 1 && data.version !== 2)) {
    throw new Error('This is not a Days Abroad backup file.');
  }
  if (!Array.isArray(data.stays) || !Array.isArray(data.expenses)) throw new Error('Backup is missing stays or expenses.');
  const settings: Settings = {
    homeCountry: isStr(data.settings?.homeCountry) ? data.settings.homeCountry : 'IN',
  };
  data.stays.forEach((s: any, i: number) => {
    if (!isStr(s.country) || !isValidISODate(s.entryDate) || !(s.exitDate === null || isValidISODate(s.exitDate))) {
      throw new Error(`Stay #${i + 1} is invalid.`);
    }
  });
  data.expenses.forEach((e: any, i: number) => {
    if (!isNum(e.amount) || !isCurrency(e.currency) || !isStr(e.country) || !isValidISODate(e.date) || !CATEGORIES.includes(e.category)) {
      throw new Error(`Expense #${i + 1} is invalid.`);
    }
  });
  const countryCurrencies: Record<string, string> = {};
  if (data.countryCurrencies && typeof data.countryCurrencies === 'object') {
    for (const [k, v] of Object.entries(data.countryCurrencies)) if (isCurrency(v)) countryCurrencies[k] = v;
  }
  return {
    app: 'days-abroad',
    version: 2,
    exportedAt: isStr(data.exportedAt) ? data.exportedAt : '',
    settings,
    stays: data.stays.map((s: any) => ({ id: isNum(s.id) ? s.id : 0, country: s.country, entryDate: s.entryDate, exitDate: s.exitDate, note: isStr(s.note) ? s.note : '' })),
    expenses: data.expenses.map((e: any) => ({
      id: isNum(e.id) ? e.id : 0,
      amount: e.amount,
      currency: e.currency,
      country: e.country,
      date: e.date,
      category: e.category,
      note: isStr(e.note) ? e.note : '',
    })),
    countryCurrencies,
  };
}

/**
 * The order to insert a backup's rows so new ids keep the original order:
 * oldest first, ties broken by the original id. (Exports list expenses newest first.)
 */
export function insertionOrder(b: Backup): { stays: Stay[]; expenses: Expense[] } {
  const by = <T extends { id: number }>(key: (x: T) => string) => (a: T, b: T) =>
    key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : a.id - b.id;
  return {
    stays: [...b.stays].sort(by((s) => s.entryDate)),
    expenses: [...b.expenses].sort(by((e) => e.date)),
  };
}

const csvCell = (v: string | number | null) => {
  const s = v === null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: (string | number | null)[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

export function staysCsv(stays: Stay[], today: string): string {
  return csv([
    ['country_code', 'country', 'entry_date', 'exit_date', 'days', 'note'],
    ...stays.map((s) => [s.country, getCountry(s.country).name, s.entryDate, s.exitDate, stayDays(s, today), s.note]),
  ]);
}

export function expensesCsv(expenses: Expense[]): string {
  return csv([
    ['date', 'country_code', 'country', 'category', 'amount', 'currency', 'note'],
    ...expenses.map((e) => [e.date, e.country, getCountry(e.country).name, e.category, e.amount, e.currency, e.note]),
  ]);
}

/** "Imported 5 stays and 42 expenses" */
export function importSummary(stays: number, expenses: number): string {
  const p = (n: number, w: string) => `${n} ${n === 1 ? w : `${w}s`}`;
  return `Imported ${p(stays, 'stay')} and ${p(expenses, 'expense')}`;
}

export const BACKUP_NUDGE_DAYS = 14;

export interface BackupStatus {
  /** Whole days since the last backup, or null if never. */
  daysAgo: number | null;
  /** True when there is data and no backup in the last BACKUP_NUDGE_DAYS days. */
  overdue: boolean;
}

export function backupStatus(lastBackupAt: string | null, now: Date, hasData: boolean): BackupStatus {
  const t = lastBackupAt ? Date.parse(lastBackupAt) : NaN;
  if (Number.isNaN(t)) return { daysAgo: null, overdue: hasData };
  const daysAgo = Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
  return { daysAgo, overdue: hasData && daysAgo > BACKUP_NUDGE_DAYS };
}
