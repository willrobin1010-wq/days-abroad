import { buildBackup, expensesCsv, parseBackup, staysCsv } from '../backup';
import { formatTotals } from '../format';
import type { Expense, Stay } from '../types';

const stays: Stay[] = [{ id: 1, country: 'AE', entryDate: '2026-10-03', exitDate: '2026-10-06', note: 'Dubai, "stopover"' }];
const expenses: Expense[] = [
  { id: 1, amount: 45, currency: 'AED', country: 'AE', date: '2026-10-03', category: 'Transport', note: 'Metro, taxi' },
];

describe('backup', () => {
  it('round-trips through JSON', () => {
    const b = buildBackup({ homeCountry: 'IN' }, stays, expenses, { AE: 'AED' });
    const parsed = parseBackup(JSON.stringify(b));
    expect(parsed.version).toBe(2);
    expect(parsed.stays[0]).toMatchObject({ country: 'AE', entryDate: '2026-10-03', exitDate: '2026-10-06' });
    expect(parsed.expenses[0]).toEqual({ id: 1, amount: 45, currency: 'AED', country: 'AE', date: '2026-10-03', category: 'Transport', note: 'Metro, taxi' });
    expect(parsed.countryCurrencies).toEqual({ AE: 'AED' });
  });

  it('imports an old version-1 backup, keeping the original amount and currency', () => {
    const v1 = {
      app: 'days-abroad',
      version: 1,
      settings: { homeCountry: 'IN', baseCurrency: 'INR' },
      stays: [],
      expenses: [
        { id: 7, amount: 45, currency: 'AED', rate: 24.1, amountBase: 1084.5, baseCurrency: 'INR', country: 'AE', date: '2026-10-03', category: 'Transport', note: '' },
      ],
      lastRates: [{ currency: 'AED', base: 'INR', rate: 24.1 }],
    };
    const parsed = parseBackup(JSON.stringify(v1));
    expect(parsed.settings).toEqual({ homeCountry: 'IN' });
    expect(parsed.expenses[0]).toEqual({ id: 7, amount: 45, currency: 'AED', country: 'AE', date: '2026-10-03', category: 'Transport', note: '' });
    expect(parsed.countryCurrencies).toEqual({});
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('not json')).toThrow(/valid JSON/);
    expect(() => parseBackup('{"foo":1}')).toThrow(/not a Days Abroad backup/);
    const bad = buildBackup({ homeCountry: 'IN' }, [{ ...stays[0], entryDate: '2026-13-40' }], [], {});
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(/Stay #1/);
    const badCur = buildBackup({ homeCountry: 'IN' }, [], [{ ...expenses[0], currency: 'euro' }], {});
    expect(() => parseBackup(JSON.stringify(badCur))).toThrow(/Expense #1/);
  });
});

describe('csv', () => {
  it('escapes quotes and commas', () => {
    const s = staysCsv(stays, '2026-12-20').split('\r\n');
    expect(s[0]).toBe('country_code,country,entry_date,exit_date,days,note');
    expect(s[1]).toBe('AE,United Arab Emirates,2026-10-03,2026-10-06,4,"Dubai, ""stopover"""');
    const e = expensesCsv(expenses).split('\r\n');
    expect(e[0]).toBe('date,country_code,country,category,amount,currency,note');
    expect(e[1]).toBe('2026-10-03,AE,United Arab Emirates,Transport,45,AED,"Metro, taxi"');
  });
});

describe('formatTotals', () => {
  it('shows one entry per currency', () => {
    expect(
      formatTotals(
        [
          { currency: 'EUR', amount: 420 },
          { currency: 'INR', amount: 18500 },
          { currency: 'ALL', amount: 3200 },
        ],
        'INR',
      ),
    ).toBe('€420 · ₹18,500 · 3,200 ALL');
  });
  it('shows a single currency on its own, and zero in the fallback currency', () => {
    expect(formatTotals([{ currency: 'EUR', amount: 12.5 }], 'INR')).toBe('€12.5');
    expect(formatTotals([], 'INR')).toBe('₹0');
  });
  it('uses Indian digit grouping for INR', () => {
    expect(formatTotals([{ currency: 'INR', amount: 123456 }], 'INR')).toBe('₹1,23,456');
  });
});
