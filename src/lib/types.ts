/** A calendar date in local time, formatted YYYY-MM-DD. Never a timestamp. */
export type ISODate = string;

export interface Stay {
  id: number;
  /** ISO 3166-1 alpha-2 code, e.g. "AE". */
  country: string;
  entryDate: ISODate;
  /** null = ongoing; counts through today. */
  exitDate: ISODate | null;
  note: string;
}

export const CATEGORIES = [
  'Food',
  'Stay/Hotel',
  'Transport',
  'Flights',
  'Shopping',
  'Activities',
  'Other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Expense {
  id: number;
  amount: number;
  /** ISO 4217 code, e.g. "EUR". A label only: amounts are never converted. */
  currency: string;
  country: string;
  date: ISODate;
  category: Category;
  note: string;
}

export interface Settings {
  homeCountry: string;
}

export const DEFAULT_SETTINGS: Settings = { homeCountry: 'IN' };

export type PeriodKind = 'all' | 'year' | 'fy' | 'custom';
export interface Period {
  kind: PeriodKind;
  /** Only used for kind = 'custom'. */
  start?: ISODate;
  end?: ISODate;
}

/** Inclusive date range. A null bound means unbounded. */
export interface DateRange {
  start: ISODate | null;
  end: ISODate | null;
}
