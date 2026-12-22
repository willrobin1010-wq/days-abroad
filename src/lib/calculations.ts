/**
 * Pure day-counting and expense-aggregation logic.
 * No React, no storage, no clock: "today" is always passed in.
 * All dates are local calendar dates as YYYY-MM-DD strings.
 */
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { Category, DateRange, Expense, ISODate, Period, Stay } from './types';

// ---------- date helpers ----------

export const toISODate = (d: Date): ISODate => format(d, 'yyyy-MM-dd');
/** parseISO treats a date-only string as local midnight, which is what we want. */
export const fromISODate = (s: ISODate): Date => parseISO(s);
export const todayISO = (): ISODate => toISODate(new Date());
export const addDaysISO = (s: ISODate, n: number): ISODate => toISODate(addDays(fromISODate(s), n));
/** Inclusive count of days from a to b (a = b gives 1). */
export const daysInclusive = (a: ISODate, b: ISODate): number =>
  differenceInCalendarDays(fromISODate(b), fromISODate(a)) + 1;

const maxDate = (a: ISODate, b: ISODate) => (a > b ? a : b);
const minDate = (a: ISODate, b: ISODate) => (a < b ? a : b);

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISO(s);
  return !isNaN(d.getTime()) && toISODate(d) === s;
}

// ---------- periods ----------

/** Indian financial year (1 April – 31 March) containing `today`. */
export function financialYearRange(today: ISODate): DateRange {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const startYear = month >= 4 ? year : year - 1;
  return { start: `${startYear}-04-01`, end: `${startYear + 1}-03-31` };
}

export function periodToRange(period: Period, today: ISODate): DateRange {
  switch (period.kind) {
    case 'all':
      return { start: null, end: null };
    case 'year': {
      const y = today.slice(0, 4);
      return { start: `${y}-01-01`, end: `${y}-12-31` };
    }
    case 'fy':
      return financialYearRange(today);
    case 'custom':
      return { start: period.start ?? null, end: period.end ?? null };
  }
}

export const inRange = (d: ISODate, r: DateRange) =>
  (r.start === null || d >= r.start) && (r.end === null || d <= r.end);

// ---------- stays ----------

/** Effective last day of a stay: exit date, or today if ongoing. */
export const stayEnd = (s: Stay, today: ISODate): ISODate => s.exitDate ?? today;

/** Total days in a stay (both entry and exit day count). 0 if an ongoing stay starts in the future. */
export function stayDays(s: Stay, today: ISODate): number {
  return Math.max(0, daysInclusive(s.entryDate, stayEnd(s, today)));
}

/** The part of a stay that falls inside a range, or null if none. */
export function clipStay(s: Stay, range: DateRange, today: ISODate): { start: ISODate; end: ISODate } | null {
  let start = s.entryDate;
  let end = stayEnd(s, today);
  if (range.start) start = maxDate(start, range.start);
  if (range.end) end = minDate(end, range.end);
  return start <= end ? { start, end } : null;
}

export function stayDaysInRange(s: Stay, range: DateRange, today: ISODate): number {
  const c = clipStay(s, range, today);
  return c ? daysInclusive(c.start, c.end) : 0;
}

const abroad = (stays: Stay[], homeCountry: string) => stays.filter((s) => s.country !== homeCountry);

/**
 * Number of unique calendar dates covered by any stay abroad within the range.
 * Overlapping stays and same-day country switches count once.
 */
export function uniqueDaysAbroad(stays: Stay[], range: DateRange, today: ISODate, homeCountry: string): number {
  const intervals = abroad(stays, homeCountry)
    .map((s) => clipStay(s, range, today))
    .filter((x): x is { start: ISODate; end: ISODate } => x !== null)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));

  let total = 0;
  let cur: { start: ISODate; end: ISODate } | null = null;
  for (const iv of intervals) {
    if (cur && iv.start <= cur.end) {
      cur.end = maxDate(cur.end, iv.end);
    } else {
      if (cur) total += daysInclusive(cur.start, cur.end);
      cur = { ...iv };
    }
  }
  if (cur) total += daysInclusive(cur.start, cur.end);
  return total;
}

export interface CountryTotal {
  country: string;
  days: number;
  visits: number;
  /** Share of total unique days abroad, 0–1 (can sum above 1 because of travel days). */
  share: number;
}

/**
 * Days per country in the range, most days first.
 * A travel day where you leave one country and enter another counts for both.
 */
export function countryTotals(stays: Stay[], range: DateRange, today: ISODate, homeCountry: string): CountryTotal[] {
  const map = new Map<string, { days: number; visits: number }>();
  for (const s of abroad(stays, homeCountry)) {
    const d = stayDaysInRange(s, range, today);
    if (d <= 0) continue;
    const e = map.get(s.country) ?? { days: 0, visits: 0 };
    e.days += d;
    e.visits += 1;
    map.set(s.country, e);
  }
  const total = uniqueDaysAbroad(stays, range, today, homeCountry);
  return [...map.entries()]
    .map(([country, v]) => ({ country, ...v, share: total > 0 ? v.days / total : 0 }))
    .sort((a, b) => b.days - a.days || a.country.localeCompare(b.country));
}

/** The ongoing stay you are in today (latest entry wins if several). */
export function currentStay(stays: Stay[], today: ISODate, homeCountry: string): Stay | null {
  const ongoing = abroad(stays, homeCountry)
    .filter((s) => s.exitDate === null && s.entryDate <= today)
    .sort((a, b) => (a.entryDate < b.entryDate ? 1 : -1));
  return ongoing[0] ?? null;
}

/** "Day N" of a stay, counting the entry date as day 1. */
export const dayOfStay = (s: Stay, today: ISODate) => daysInclusive(s.entryDate, today);

/** The stay covering a date (latest entry wins on a travel day, i.e. where you arrived). */
export function stayOnDate(stays: Stay[], date: ISODate, today: ISODate, homeCountry: string): Stay | null {
  const hits = abroad(stays, homeCountry)
    .filter((s) => s.entryDate <= date && date <= stayEnd(s, today))
    .sort((a, b) => (a.entryDate < b.entryDate ? 1 : -1));
  return hits[0] ?? null;
}

/** Split a day count into 30-day months and leftover days. */
export function monthsAndDays(totalDays: number): { months: number; days: number } {
  return { months: Math.floor(totalDays / 30), days: totalDays % 30 };
}

// ---------- validation ----------

/** Number of calendar dates two stays share. */
export function overlapDays(a: Stay, b: Stay, today: ISODate): number {
  const start = maxDate(a.entryDate, b.entryDate);
  const end = minDate(stayEnd(a, today), stayEnd(b, today));
  return start <= end ? daysInclusive(start, end) : 0;
}

export interface StayValidation {
  error: string | null;
  /** Existing stays that overlap the candidate by more than one day. */
  overlaps: { stay: Stay; days: number }[];
}

export function validateStay(
  candidate: Omit<Stay, 'id'> & { id?: number },
  existing: Stay[],
  today: ISODate,
  homeCountry: string,
): StayValidation {
  if (!candidate.country) return { error: 'Pick a country.', overlaps: [] };
  if (candidate.country === homeCountry) return { error: 'Your home country cannot be a stay abroad.', overlaps: [] };
  if (!isValidISODate(candidate.entryDate)) return { error: 'Entry date is not valid.', overlaps: [] };
  if (candidate.exitDate !== null) {
    if (!isValidISODate(candidate.exitDate)) return { error: 'Exit date is not valid.', overlaps: [] };
    if (candidate.exitDate < candidate.entryDate) return { error: 'Exit date cannot be before entry date.', overlaps: [] };
  }
  const c = { ...candidate, id: candidate.id ?? -1 } as Stay;
  const overlaps = existing
    .filter((s) => s.id !== c.id && s.country !== homeCountry)
    .map((stay) => ({ stay, days: overlapDays(c, stay, today) }))
    .filter((o) => o.days > 1);
  return { error: null, overlaps };
}

// ---------- trips ----------

export interface Trip {
  stays: Stay[];
  start: ISODate;
  end: ISODate;
  /** Unique days abroad in the trip. */
  days: number;
  ongoing: boolean;
}

/**
 * Group stays (in date order) into trips. A new trip starts when there is
 * more than one day between the end of the previous stays and the next entry.
 */
export function groupTrips(stays: Stay[], today: ISODate, homeCountry: string): Trip[] {
  const sorted = [...abroad(stays, homeCountry)].sort(
    (a, b) => (a.entryDate < b.entryDate ? -1 : a.entryDate > b.entryDate ? 1 : a.id - b.id),
  );
  const groups: Stay[][] = [];
  let groupEnd: ISODate | null = null;
  for (const s of sorted) {
    // Gap = days strictly between groupEnd and the entry date.
    if (groupEnd !== null && differenceInCalendarDays(fromISODate(s.entryDate), fromISODate(groupEnd)) - 1 <= 1) {
      groups[groups.length - 1].push(s);
      groupEnd = maxDate(groupEnd, stayEnd(s, today));
    } else {
      groups.push([s]);
      groupEnd = stayEnd(s, today);
    }
  }
  return groups.map((g) => {
    const start = g[0].entryDate;
    const end = g.reduce((m, s) => maxDate(m, stayEnd(s, today)), start);
    return {
      stays: g,
      start,
      end,
      days: uniqueDaysAbroad(g, { start: null, end: null }, today, homeCountry),
      ongoing: g.some((s) => s.exitDate === null),
    };
  });
}

// ---------- expenses ----------
// Currencies are labels only. Amounts in different currencies are never added
// together: every total is a list with one entry per currency.

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** One amount per currency, e.g. [{EUR 420}, {INR 18500}, {ALL 3200}]. */
export interface CurrencyAmount {
  currency: string;
  amount: number;
}
export type Totals = CurrencyAmount[];

export const expensesInRange = (expenses: Expense[], range: DateRange) =>
  expenses.filter((e) => inRange(e.date, range));

/**
 * Sum per currency. Ordered by how many expenses use the currency (most first),
 * then by code, so the currency you use most is listed first.
 */
export function totalsByCurrency(expenses: Expense[]): Totals {
  const map = new Map<string, { amount: number; count: number }>();
  for (const e of expenses) {
    const t = map.get(e.currency) ?? { amount: 0, count: 0 };
    t.amount += e.amount;
    t.count += 1;
    map.set(e.currency, t);
  }
  return [...map.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .map(([currency, t]) => ({ currency, amount: round2(t.amount) }));
}

/** Divide each currency's total by a number of days. */
export const perDay = (totals: Totals, days: number): Totals =>
  days > 0 ? totals.map((t) => ({ currency: t.currency, amount: round2(t.amount / days) })) : [];

export interface CountrySpend {
  country: string;
  totals: Totals;
  count: number;
  days: number;
  /** null when no days were spent there in the period. */
  perDay: Totals | null;
}

export interface DaySpend {
  date: ISODate;
  totals: Totals;
  count: number;
}

export interface CategorySpend {
  category: Category;
  totals: Totals;
  count: number;
}

export interface ExpenseSummary {
  totals: Totals;
  today: Totals;
  count: number;
  daysAbroad: number;
  /** null when there are no days abroad in the period. */
  perDayAbroad: Totals | null;
  /** Most days in the country first. */
  byCountry: CountrySpend[];
  /** Most expenses first. */
  byCategory: CategorySpend[];
  /** Newest first. */
  byDay: DaySpend[];
  /** For each currency, the amount spent per category (for the category chart). */
  categoryShares: { currency: string; total: number; parts: { category: Category; amount: number }[] }[];
}

function groupBy<K>(list: Expense[], key: (e: Expense) => K): Map<K, Expense[]> {
  const m = new Map<K, Expense[]>();
  for (const e of list) {
    const k = key(e);
    const arr = m.get(k);
    if (arr) arr.push(e);
    else m.set(k, [e]);
  }
  return m;
}

export function summarizeExpenses(
  expenses: Expense[],
  stays: Stay[],
  range: DateRange,
  today: ISODate,
  homeCountry: string,
): ExpenseSummary {
  const list = expensesInRange(expenses, range);
  const totals = totalsByCurrency(list);
  const daysAbroad = uniqueDaysAbroad(stays, range, today, homeCountry);
  const countryDays = new Map(countryTotals(stays, range, today, homeCountry).map((c) => [c.country, c.days]));

  const byCountry = [...groupBy(list, (e) => e.country).entries()]
    .map(([country, es]) => {
      const days = countryDays.get(country) ?? 0;
      const t = totalsByCurrency(es);
      return { country, totals: t, count: es.length, days, perDay: days > 0 ? perDay(t, days) : null };
    })
    .sort((a, b) => b.days - a.days || b.count - a.count || a.country.localeCompare(b.country));

  const byCategory = [...groupBy(list, (e) => e.category).entries()]
    .map(([category, es]) => ({ category, totals: totalsByCurrency(es), count: es.length }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));

  const byDay = [...groupBy(list, (e) => e.date).entries()]
    .map(([date, es]) => ({ date, totals: totalsByCurrency(es), count: es.length }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const categoryShares = totals.map(({ currency, amount }) => {
    const inCur = list.filter((e) => e.currency === currency);
    const parts = [...groupBy(inCur, (e) => e.category).entries()]
      .map(([category, es]) => ({ category, amount: round2(es.reduce((t, e) => t + e.amount, 0)) }))
      .sort((a, b) => b.amount - a.amount);
    return { currency, total: amount, parts };
  });

  return {
    totals,
    today: totalsByCurrency(expenses.filter((e) => e.date === today)),
    count: list.length,
    daysAbroad,
    perDayAbroad: daysAbroad > 0 ? perDay(totals, daysAbroad) : null,
    byCountry,
    byCategory,
    byDay,
    categoryShares,
  };
}

/** Totals spent in a country across all time. */
export const countryTotalsAllTime = (expenses: Expense[], country: string): Totals =>
  totalsByCurrency(expenses.filter((e) => e.country === country));

/**
 * Default currency for a new expense in a country: the last one you used there,
 * otherwise the country's own currency.
 */
export function defaultCurrencyFor(
  country: string,
  remembered: Record<string, string>,
  countryCurrency: (code: string) => string,
): string {
  return remembered[country] ?? countryCurrency(country);
}
