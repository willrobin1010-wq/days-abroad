/**
 * Schema migrations, in order. Entry i brings the schema to version i + 1, which is
 * stored in PRAGMA user_version. To change the schema, APPEND a new entry; never edit
 * or remove an old one, so existing data on the phone is kept.
 */
export const MIGRATIONS: string[] = [
  // v1: initial schema (with exchange rates).
  `
  CREATE TABLE stays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    country TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    exit_date TEXT,
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX idx_stays_entry ON stays(entry_date);
  CREATE TABLE expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    currency TEXT NOT NULL,
    rate REAL NOT NULL,
    amount_base REAL NOT NULL,
    base_currency TEXT NOT NULL,
    country TEXT NOT NULL,
    date TEXT NOT NULL,
    category TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX idx_expenses_date ON expenses(date);
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE last_rates (
    currency TEXT NOT NULL,
    base TEXT NOT NULL,
    rate REAL NOT NULL,
    PRIMARY KEY (currency, base)
  );
  `,

  // v2: no currency conversion. Keep each expense's original amount and currency;
  // drop the rate and converted columns, the rates table and the base-currency setting.
  // Remember the last currency used in each country.
  `
  CREATE TABLE expenses_v2 (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    currency TEXT NOT NULL,
    country TEXT NOT NULL,
    date TEXT NOT NULL,
    category TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT ''
  );
  INSERT INTO expenses_v2 (id, amount, currency, country, date, category, note)
    SELECT id, amount, currency, country, date, category, note FROM expenses;
  DROP TABLE expenses;
  ALTER TABLE expenses_v2 RENAME TO expenses;
  CREATE INDEX idx_expenses_date ON expenses(date);
  DROP TABLE last_rates;
  DELETE FROM settings WHERE key = 'baseCurrency';
  CREATE TABLE country_currency (
    country TEXT PRIMARY KEY NOT NULL,
    currency TEXT NOT NULL
  );
  INSERT INTO country_currency (country, currency)
    SELECT e.country, e.currency FROM expenses e
    WHERE e.id = (SELECT MAX(e2.id) FROM expenses e2 WHERE e2.country = e.country);
  `,
];
