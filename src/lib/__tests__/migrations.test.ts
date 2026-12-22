/**
 * @jest-environment node
 *
 * Runs the real migration SQL against SQLite (Node's built-in node:sqlite),
 * to check that upgrading an existing v1 database keeps the user's data.
 */
import { MIGRATIONS } from '../migrations';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');

function openAt(version: number) {
  const db = new DatabaseSync(':memory:');
  for (let v = 0; v < version; v++) db.exec(MIGRATIONS[v]);
  return db;
}

describe('migrations', () => {
  it('v1 → v2 keeps expenses with their original amount and currency, and drops rates', () => {
    const db = openAt(1);
    db.exec(`
      INSERT INTO stays (country, entry_date, exit_date, note) VALUES ('AL', '2026-10-06', '2026-10-14', 'Tirana');
      INSERT INTO expenses (amount, currency, rate, amount_base, base_currency, country, date, category, note) VALUES
        (2500, 'ALL', 1.06, 2650, 'INR', 'AL', '2026-10-06', 'Transport', 'bus'),
        (320, 'EUR', 98.5, 31520, 'INR', 'AL', '2026-10-08', 'Stay/Hotel', ''),
        (89, 'EUR', 98.5, 8766.5, 'INR', 'IT', '2026-10-14', 'Flights', 'TIA → FCO');
      INSERT INTO settings (key, value) VALUES ('homeCountry', 'IN'), ('baseCurrency', 'INR');
      INSERT INTO last_rates (currency, base, rate) VALUES ('EUR', 'INR', 98.5);
    `);

    db.exec(MIGRATIONS[1]);

    const cols = db.prepare('PRAGMA table_info(expenses)').all().map((c: any) => c.name);
    expect(cols).toEqual(['id', 'amount', 'currency', 'country', 'date', 'category', 'note']);
    expect(db.prepare('SELECT id, amount, currency, country, date, category, note FROM expenses ORDER BY id').all().map((r: any) => ({ ...r }))).toEqual([
      { id: 1, amount: 2500, currency: 'ALL', country: 'AL', date: '2026-10-06', category: 'Transport', note: 'bus' },
      { id: 2, amount: 320, currency: 'EUR', country: 'AL', date: '2026-10-08', category: 'Stay/Hotel', note: '' },
      { id: 3, amount: 89, currency: 'EUR', country: 'IT', date: '2026-10-14', category: 'Flights', note: 'TIA → FCO' },
    ]);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'last_rates'").all()).toHaveLength(0);
    expect(db.prepare('SELECT key FROM settings').all().map((r: any) => r.key)).toEqual(['homeCountry']);
    expect(db.prepare('SELECT COUNT(*) AS n FROM stays').get().n).toBe(1);
    // Last currency used per country = the currency of the newest expense there.
    expect(db.prepare('SELECT country, currency FROM country_currency ORDER BY country').all().map((r: any) => ({ ...r }))).toEqual([
      { country: 'AL', currency: 'EUR' },
      { country: 'IT', currency: 'EUR' },
    ]);
    // New rows still get fresh ids after the table rebuild.
    db.exec("INSERT INTO expenses (amount, currency, country, date, category) VALUES (5, 'EUR', 'IT', '2026-10-15', 'Food')");
    expect(db.prepare('SELECT MAX(id) AS m FROM expenses').get().m).toBe(4);
  });

  it('a fresh install runs every migration', () => {
    const db = openAt(MIGRATIONS.length);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r: any) => r.name);
    expect(tables).toEqual(['country_currency', 'expenses', 'settings', 'stays']);
  });
});
