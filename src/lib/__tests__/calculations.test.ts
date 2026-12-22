import {
  countryTotals,
  defaultCurrencyFor,
  totalsByCurrency,
  currentStay,
  dayOfStay,
  financialYearRange,
  groupTrips,
  monthsAndDays,
  periodToRange,
  stayDays,
  stayOnDate,
  summarizeExpenses,
  uniqueDaysAbroad,
  validateStay,
} from '../calculations';
import type { Expense, Stay } from '../types';

const HOME = 'IN';
const ALL = { start: null, end: null };

let nextId = 1;
const stay = (country: string, entryDate: string, exitDate: string | null, note = ''): Stay => ({
  id: nextId++,
  country,
  entryDate,
  exitDate,
  note,
});

let nextExp = 1;
const exp = (p: Partial<Expense> & { amount: number; currency: string; date: string; country: string }): Expense => ({
  id: nextExp++,
  category: 'Food',
  note: '',
  ...p,
});

describe('one-day stay', () => {
  const s = stay('AE', '2026-03-10', '2026-03-10');
  it('counts as one day', () => {
    expect(stayDays(s, '2026-12-01')).toBe(1);
    expect(uniqueDaysAbroad([s], ALL, '2026-12-01', HOME)).toBe(1);
    expect(countryTotals([s], ALL, '2026-12-01', HOME)).toEqual([{ country: 'AE', days: 1, visits: 1, share: 1 }]);
  });
});

describe('ongoing stay', () => {
  const s = stay('IT', '2026-12-01', null);
  it('counts through today', () => {
    expect(stayDays(s, '2026-12-20')).toBe(20);
    expect(uniqueDaysAbroad([s], ALL, '2026-12-20', HOME)).toBe(20);
  });
  it('is reported as the current stay with the right day number', () => {
    expect(currentStay([s], '2026-12-20', HOME)?.country).toBe('IT');
    expect(dayOfStay(s, '2026-12-20')).toBe(20);
    expect(dayOfStay(s, '2026-12-01')).toBe(1);
  });
  it('counts zero days if it starts in the future', () => {
    const future = stay('FR', '2027-01-05', null);
    expect(stayDays(future, '2026-12-20')).toBe(0);
    expect(currentStay([future], '2026-12-20', HOME)).toBeNull();
  });
  it('is clipped by a period that ends before today', () => {
    const r = { start: '2026-12-01', end: '2026-12-10' };
    expect(uniqueDaysAbroad([s], r, '2026-12-20', HOME)).toBe(10);
  });
});

describe('same-day country switch (India → UAE → Albania → Italy → India)', () => {
  const stays = [
    stay('AE', '2026-05-01', '2026-05-04'), // 4 days
    stay('AL', '2026-05-04', '2026-05-10'), // 7 days, shares 4 May with UAE
    stay('IT', '2026-05-10', '2026-05-15'), // 6 days, shares 10 May with Albania
  ];
  const today = '2026-12-20';
  it('counts the travel day for both countries', () => {
    const t = countryTotals(stays, ALL, today, HOME);
    expect(Object.fromEntries(t.map((c) => [c.country, c.days]))).toEqual({ AL: 7, IT: 6, AE: 4 });
    expect(t.map((c) => c.country)).toEqual(['AL', 'IT', 'AE']);
  });
  it('counts each date only once in the total', () => {
    expect(uniqueDaysAbroad(stays, ALL, today, HOME)).toBe(15); // 1–15 May
  });
  it('picks the arrival country for a travel-day expense', () => {
    expect(stayOnDate(stays, '2026-05-04', today, HOME)?.country).toBe('AL');
    expect(stayOnDate(stays, '2026-05-03', today, HOME)?.country).toBe('AE');
    expect(stayOnDate(stays, '2026-06-01', today, HOME)).toBeNull();
  });
  it('groups the stays into one trip', () => {
    const trips = groupTrips(stays, today, HOME);
    expect(trips).toHaveLength(1);
    expect(trips[0].days).toBe(15);
    expect(trips[0].start).toBe('2026-05-01');
    expect(trips[0].end).toBe('2026-05-15');
  });
});

describe('overlapping stays', () => {
  const a = stay('FR', '2026-02-01', '2026-02-10');
  const b = stay('CH', '2026-02-05', '2026-02-12');
  it('counts overlapping dates once in the total but fully per country', () => {
    expect(uniqueDaysAbroad([a, b], ALL, '2026-12-20', HOME)).toBe(12);
    const t = countryTotals([a, b], ALL, '2026-12-20', HOME);
    expect(t.find((c) => c.country === 'FR')?.days).toBe(10);
    expect(t.find((c) => c.country === 'CH')?.days).toBe(8);
  });
  it('handles a stay fully inside another', () => {
    const inner = stay('MC', '2026-02-03', '2026-02-04');
    expect(uniqueDaysAbroad([a, inner], ALL, '2026-12-20', HOME)).toBe(10);
  });
  it('warns when a new stay overlaps by more than one day', () => {
    const v = validateStay({ country: 'CH', entryDate: '2026-02-05', exitDate: '2026-02-12', note: '' }, [a], '2026-12-20', HOME);
    expect(v.error).toBeNull();
    expect(v.overlaps).toHaveLength(1);
    expect(v.overlaps[0].days).toBe(6);
  });
  it('does not warn for a single shared travel day', () => {
    const v = validateStay({ country: 'DE', entryDate: '2026-02-10', exitDate: '2026-02-14', note: '' }, [a], '2026-12-20', HOME);
    expect(v.overlaps).toHaveLength(0);
  });
});

describe('stay crossing the Indian financial-year boundary', () => {
  const s = stay('US', '2026-03-25', '2026-04-05'); // 12 days: 7 in FY25-26, 5 in FY26-27
  it('computes the financial year from today', () => {
    expect(financialYearRange('2026-03-31')).toEqual({ start: '2025-04-01', end: '2026-03-31' });
    expect(financialYearRange('2026-04-01')).toEqual({ start: '2026-04-01', end: '2027-03-31' });
    expect(financialYearRange('2027-01-15')).toEqual({ start: '2026-04-01', end: '2027-03-31' });
  });
  it('counts only the days inside each financial year', () => {
    const prevFy = periodToRange({ kind: 'fy' }, '2026-03-30');
    const curFy = periodToRange({ kind: 'fy' }, '2026-12-20');
    expect(uniqueDaysAbroad([s], prevFy, '2026-12-20', HOME)).toBe(7);
    expect(uniqueDaysAbroad([s], curFy, '2026-12-20', HOME)).toBe(5);
    expect(countryTotals([s], curFy, '2026-12-20', HOME)[0]).toMatchObject({ days: 5, visits: 1 });
  });
  it('clips to the calendar year too', () => {
    const s2 = stay('TH', '2025-12-28', '2026-01-03');
    expect(uniqueDaysAbroad([s2], periodToRange({ kind: 'year' }, '2026-06-01'), '2026-06-01', HOME)).toBe(3);
  });
});

describe('home country', () => {
  it('never counts days at home', () => {
    const stays = [stay('IN', '2026-01-01', '2026-01-31'), stay('NP', '2026-02-01', '2026-02-02')];
    expect(uniqueDaysAbroad(stays, ALL, '2026-12-20', HOME)).toBe(2);
    expect(countryTotals(stays, ALL, '2026-12-20', HOME).map((c) => c.country)).toEqual(['NP']);
  });
  it('rejects a stay in the home country and exit before entry', () => {
    expect(validateStay({ country: 'IN', entryDate: '2026-01-01', exitDate: null, note: '' }, [], '2026-12-20', HOME).error).toMatch(/home/);
    expect(validateStay({ country: 'NP', entryDate: '2026-01-05', exitDate: '2026-01-04', note: '' }, [], '2026-12-20', HOME).error).toMatch(/before/);
  });
});

describe('trips', () => {
  it('starts a new trip after a gap of more than one day', () => {
    const stays = [
      stay('AE', '2026-01-01', '2026-01-05'),
      stay('OM', '2026-01-07', '2026-01-08'), // 1-day gap (6 Jan): same trip
      stay('SG', '2026-01-11', '2026-01-12'), // 2-day gap: new trip
    ];
    const trips = groupTrips(stays, '2026-12-20', HOME);
    expect(trips.map((t) => t.stays.length)).toEqual([2, 1]);
    expect(trips[0].days).toBe(7);
  });
});

describe('monthsAndDays', () => {
  it('splits into 30-day months', () => {
    expect(monthsAndDays(0)).toEqual({ months: 0, days: 0 });
    expect(monthsAndDays(29)).toEqual({ months: 0, days: 29 });
    expect(monthsAndDays(75)).toEqual({ months: 2, days: 15 });
  });
});

describe('totalsByCurrency', () => {
  it('never adds different currencies together', () => {
    const t = totalsByCurrency([
      exp({ amount: 400, currency: 'EUR', date: '2026-05-01', country: 'IT' }),
      exp({ amount: 20, currency: 'EUR', date: '2026-05-01', country: 'IT' }),
      exp({ amount: 18500, currency: 'INR', date: '2026-05-01', country: 'IT' }),
      exp({ amount: 3200, currency: 'ALL', date: '2026-05-01', country: 'AL' }),
    ]);
    expect(t).toEqual([
      { currency: 'EUR', amount: 420 },
      { currency: 'ALL', amount: 3200 },
      { currency: 'INR', amount: 18500 },
    ]);
  });
  it('returns an empty list for no expenses', () => {
    expect(totalsByCurrency([])).toEqual([]);
  });
});

describe('defaultCurrencyFor', () => {
  const own = (code: string) => ({ AL: 'ALL', IT: 'EUR', AE: 'AED' })[code] ?? 'USD';
  it("uses the country's currency when nothing is remembered", () => {
    expect(defaultCurrencyFor('AL', {}, own)).toBe('ALL');
  });
  it('uses the last currency you used in that country', () => {
    expect(defaultCurrencyFor('AL', { AL: 'EUR' }, own)).toBe('EUR');
    expect(defaultCurrencyFor('IT', { AL: 'EUR' }, own)).toBe('EUR');
    expect(defaultCurrencyFor('AE', { AL: 'EUR' }, own)).toBe('AED');
  });
});

describe('summarizeExpenses', () => {
  const stays = [stay('AE', '2026-05-01', '2026-05-04'), stay('AL', '2026-05-04', '2026-05-10')];
  const expenses = [
    exp({ amount: 100, currency: 'AED', date: '2026-05-01', country: 'AE', category: 'Food' }),
    exp({ amount: 18500, currency: 'INR', date: '2026-05-01', country: 'AE', category: 'Flights' }),
    exp({ amount: 3500, currency: 'ALL', date: '2026-05-04', country: 'AL', category: 'Stay/Hotel' }),
    exp({ amount: 700, currency: 'ALL', date: '2026-05-04', country: 'AL', category: 'Food' }),
    exp({ amount: 40, currency: 'EUR', date: '2026-05-04', country: 'AL', category: 'Food' }),
    exp({ amount: 9999, currency: 'AED', date: '2025-01-01', country: 'AE' }), // outside the range below
  ];
  const range = { start: '2026-05-01', end: '2026-05-31' };
  const s = summarizeExpenses(expenses, stays, range, '2026-05-04', HOME);

  it('totals the period and today per currency', () => {
    expect(s.totals).toEqual([
      { currency: 'ALL', amount: 4200 },
      { currency: 'AED', amount: 100 },
      { currency: 'EUR', amount: 40 },
      { currency: 'INR', amount: 18500 },
    ]);
    expect(s.today).toEqual([
      { currency: 'ALL', amount: 4200 },
      { currency: 'EUR', amount: 40 },
    ]);
    expect(s.count).toBe(5);
  });
  it('averages per day abroad in each currency', () => {
    expect(s.daysAbroad).toBe(10);
    expect(s.perDayAbroad).toEqual([
      { currency: 'ALL', amount: 420 },
      { currency: 'AED', amount: 10 },
      { currency: 'EUR', amount: 4 },
      { currency: 'INR', amount: 1850 },
    ]);
  });
  it('breaks down by country with per-day averages', () => {
    expect(s.byCountry.map((x) => [x.country, x.days, x.totals, x.perDay])).toEqual([
      ['AL', 7, [{ currency: 'ALL', amount: 4200 }, { currency: 'EUR', amount: 40 }], [{ currency: 'ALL', amount: 600 }, { currency: 'EUR', amount: 5.71 }]],
      ['AE', 4, [{ currency: 'AED', amount: 100 }, { currency: 'INR', amount: 18500 }], [{ currency: 'AED', amount: 25 }, { currency: 'INR', amount: 4625 }]],
    ]);
  });
  it('breaks down by category and day per currency', () => {
    expect(s.byCategory.map((c) => [c.category, c.totals])).toEqual([
      ['Food', [{ currency: 'AED', amount: 100 }, { currency: 'ALL', amount: 700 }, { currency: 'EUR', amount: 40 }]],
      ['Flights', [{ currency: 'INR', amount: 18500 }]],
      ['Stay/Hotel', [{ currency: 'ALL', amount: 3500 }]],
    ]);
    expect(s.byDay).toEqual([
      { date: '2026-05-04', count: 3, totals: [{ currency: 'ALL', amount: 4200 }, { currency: 'EUR', amount: 40 }] },
      { date: '2026-05-01', count: 2, totals: [{ currency: 'AED', amount: 100 }, { currency: 'INR', amount: 18500 }] },
    ]);
  });
  it('builds category shares within each currency only', () => {
    const all = s.categoryShares.find((x) => x.currency === 'ALL')!;
    expect(all.total).toBe(4200);
    expect(all.parts).toEqual([
      { category: 'Stay/Hotel', amount: 3500 },
      { category: 'Food', amount: 700 },
    ]);
  });
  it('returns null per-day average when there are no days abroad', () => {
    expect(summarizeExpenses([], [], ALL, '2026-05-04', HOME).perDayAbroad).toBeNull();
  });
});
