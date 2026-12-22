import type { ExpenseInput, StayInput } from './db';
import type { Category } from './types';

/** Sample trip: India → UAE → Albania → Italy → India. */
export const DEMO_STAYS: StayInput[] = [
  { country: 'AE', entryDate: '2026-10-03', exitDate: '2026-10-06', note: 'Dubai stopover (demo)' },
  { country: 'AL', entryDate: '2026-10-06', exitDate: '2026-10-14', note: 'Tirana & Riviera (demo)' },
  { country: 'IT', entryDate: '2026-10-14', exitDate: '2026-10-24', note: 'Rome, Florence (demo)' },
];

const e = (date: string, country: string, currency: string, amount: number, category: Category, note: string): ExpenseInput => ({
  amount,
  currency,
  country,
  date,
  category,
  note: `${note} (demo)`,
});

export const DEMO_EXPENSES: ExpenseInput[] = [
  e('2026-10-03', 'AE', 'INR', 18500, 'Flights', 'DEL → DXB'),
  e('2026-10-03', 'AE', 'AED', 45, 'Transport', 'Metro + taxi'),
  e('2026-10-03', 'AE', 'AED', 620, 'Stay/Hotel', 'Hotel, 3 nights'),
  e('2026-10-04', 'AE', 'AED', 160, 'Food', 'Dinner at the marina'),
  e('2026-10-05', 'AE', 'AED', 189, 'Activities', 'Burj Khalifa'),
  e('2026-10-05', 'AE', 'AED', 240, 'Shopping', 'Souk'),
  e('2026-10-06', 'AL', 'AED', 1150, 'Flights', 'DXB → TIA'),
  e('2026-10-06', 'AL', 'ALL', 2500, 'Transport', 'Airport bus + taxi'),
  e('2026-10-07', 'AL', 'ALL', 1800, 'Food', 'Byrek & coffee'),
  e('2026-10-08', 'AL', 'EUR', 320, 'Stay/Hotel', 'Guesthouse, Ksamil'),
  e('2026-10-09', 'AL', 'ALL', 4200, 'Food', 'Seafood lunch'),
  e('2026-10-11', 'AL', 'ALL', 3000, 'Activities', 'Butrint'),
  e('2026-10-14', 'IT', 'EUR', 89, 'Flights', 'TIA → FCO'),
  e('2026-10-14', 'IT', 'EUR', 540, 'Stay/Hotel', 'Rome apartment'),
  e('2026-10-15', 'IT', 'EUR', 35, 'Food', 'Pizza & gelato'),
  e('2026-10-16', 'IT', 'EUR', 24, 'Activities', 'Colosseum'),
  e('2026-10-18', 'IT', 'EUR', 49, 'Transport', 'Train to Florence'),
  e('2026-10-19', 'IT', 'EUR', 120, 'Shopping', 'Leather goods'),
  e('2026-10-21', 'IT', 'EUR', 58, 'Food', 'Bistecca dinner'),
  e('2026-10-24', 'IT', 'INR', 36500, 'Flights', 'FCO → DEL'),
];

/** Last currency used per country, matching the demo expenses. */
export const DEMO_COUNTRY_CURRENCIES: Record<string, string> = { AE: 'AED', AL: 'ALL', IT: 'EUR' };
