import { format } from 'date-fns';
import type { Totals } from './calculations';
import { fromISODate } from './calculations';

/**
 * Symbols for currencies where the symbol is unambiguous. Others are shown
 * with their code after the number, e.g. "3,200 ALL".
 */
export const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹', EUR: '€', USD: '$', GBP: '£', JPY: '¥', THB: '฿', KRW: '₩', VND: '₫', PHP: '₱',
  ILS: '₪', TRY: '₺', UAH: '₴', NGN: '₦', KZT: '₸', RUB: '₽', GEL: '₾', AZN: '₼', MNT: '₮',
  CRC: '₡', PYG: '₲', LAK: '₭', KHR: '៛', BDT: '৳',
};

export const currencySymbol = (code: string): string | undefined => CURRENCY_SYMBOLS[code];

/** "EUR €" or just "AED" when there is no distinct symbol. */
export const currencyLabel = (code: string) => (CURRENCY_SYMBOLS[code] ? `${code} ${CURRENCY_SYMBOLS[code]}` : code);

/** Format an amount in its own currency: "€420", "₹18,500", "3,200 ALL". Up to 2 decimals. */
export function money(amount: number, currency: string): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  let num: string;
  try {
    num = amount.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  } catch {
    num = String(Math.round(amount * 100) / 100);
  }
  const sym = CURRENCY_SYMBOLS[currency];
  return sym ? `${sym}${num}` : `${num} ${currency}`;
}

/**
 * One entry per currency joined with " · ", e.g. "€420 · ₹18,500 · 3,200 ALL".
 * Amounts in different currencies are never added together.
 * With no amounts, shows zero in `fallbackCurrency`.
 */
export function formatTotals(totals: Totals, fallbackCurrency: string): string {
  if (totals.length === 0) return money(0, fallbackCurrency);
  return totals.map((t) => money(t.amount, t.currency)).join(' · ');
}

export const prettyDate = (iso: string) => format(fromISODate(iso), 'd MMM yyyy');
export const shortDate = (iso: string) => format(fromISODate(iso), 'd MMM');
export const weekdayDate = (iso: string) => format(fromISODate(iso), 'EEE, d MMM yyyy');

export const plural = (n: number, word: string, pluralWord = `${word}s`) => `${n} ${n === 1 ? word : pluralWord}`;
