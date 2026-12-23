import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { todayISO } from '../lib/calculations';
import type { Store } from '../lib/store';
import { DEFAULT_SETTINGS, type Expense, type Period, type Settings, type Stay } from '../lib/types';
import { useStore } from './storeContext';

interface DataValue {
  loaded: boolean;
  stays: Stay[];
  expenses: Expense[];
  settings: Settings;
  /** Last currency used in each country, e.g. { AL: 'EUR' }. */
  countryCurrencies: Record<string, string>;
  /** Today's local date; refreshed when the app returns to the foreground. */
  today: string;
  period: Period;
  setPeriod: (p: Period) => void;
  /** When a JSON backup was last exported or imported on this device (ISO timestamp), or null. */
  lastBackupAt: string | null;
  reload: () => Promise<void>;
  store: Store;
}

interface Snapshot {
  stays: Stay[];
  expenses: Expense[];
  settings: Settings;
  countryCurrencies: Record<string, string>;
  lastBackupAt: string | null;
}

async function loadAll(store: Store): Promise<Snapshot> {
  const [stays, expenses, settings, countryCurrencies, lastBackupAt] = await Promise.all([
    store.getStays(),
    store.getExpenses(),
    store.getSettings(),
    store.getCountryCurrencies(),
    store.getMeta('lastBackupAt'),
  ]);
  return { stays, expenses, settings, countryCurrencies, lastBackupAt };
}

const Ctx = createContext<DataValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const [loaded, setLoaded] = useState(false);
  const [stays, setStays] = useState<Stay[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [countryCurrencies, setCountryCurrencies] = useState<Record<string, string>>({});
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [today, setToday] = useState(todayISO());
  const [period, setPeriod] = useState<Period>({ kind: 'all' });
  const [fatal, setFatal] = useState<unknown>(null);

  const apply = useCallback((d: Snapshot) => {
    setStays(d.stays);
    setExpenses(d.expenses);
    setSettings(d.settings);
    setCountryCurrencies(d.countryCurrencies);
    setLastBackupAt(d.lastBackupAt);
    setToday(todayISO());
    setLoaded(true);
  }, []);

  const reload = useCallback(async () => {
    apply(await loadAll(store));
  }, [store, apply]);

  useEffect(() => {
    let alive = true;
    loadAll(store).then(
      (d) => {
        if (!alive) return;
        apply(d);
        // Started fine: allow one automatic recovery reload again next time.
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('days-abroad:auto-reload');
      },
      (e) => {
        if (alive) setFatal(e);
      },
    );
    return () => {
      alive = false;
    };
  }, [store, apply]);

  // Ongoing stays count "through today", so recompute today when the app wakes up
  // (e.g. the next morning, or after crossing a time zone).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(todayISO());
    });
    return () => sub.remove();
  }, []);

  const value = useMemo(
    () => ({ loaded, stays, expenses, settings, countryCurrencies, today, period, setPeriod, lastBackupAt, reload, store }),
    [loaded, stays, expenses, settings, countryCurrencies, today, period, lastBackupAt, reload, store],
  );
  if (fatal) throw fatal; // shown by AppErrorBoundary
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}
