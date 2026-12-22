import { format } from 'date-fns';
import { useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { alert } from '../components/dialog';
import { SearchPicker } from '../components/SearchPicker';
import { Banner, Button, Card, Label, Screen, SectionTitle, SelectField, Txt } from '../components/ui';
import { useData } from '../data/DataContext';
import { backupStatus, buildBackup, expensesCsv, importSummary, parseBackup, staysCsv } from '../lib/backup';
import { COUNTRIES, countryLabel } from '../lib/countries';
import { DEMO_COUNTRY_CURRENCIES, DEMO_EXPENSES, DEMO_STAYS } from '../lib/demo';
import { plural } from '../lib/format';
import { persistState, requestPersistentStorage, type PersistState } from '../lib/persist';
import { pickTextFile, shareText } from '../lib/share';
import { space, useColors } from '../theme';

const isWeb = Platform.OS === 'web';
const isCancel = (e: any) => e?.name === 'ShareCancelled';

export default function SettingsScreen() {
  const c = useColors();
  const { settings, stays, expenses, countryCurrencies, today, lastBackupAt, store, reload } = useData();
  const [picker, setPicker] = useState<null | 'home'>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [persist, setPersist] = useState<PersistState>('native');

  useEffect(() => {
    if (isWeb) persistState().then(setPersist);
  }, []);

  const countryItems = useMemo(() => COUNTRIES.map((x) => ({ key: x.code, label: countryLabel(x.code) })), []);
  const backup = backupStatus(lastBackupAt, new Date(), stays.length + expenses.length > 0);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e: any) {
      if (!isCancel(e)) alert('Something went wrong', e?.message ?? String(e));
    } finally {
      setBusy(null);
    }
  };

  const changeHome = (code: string) => {
    if (code === settings.homeCountry) return;
    const n = stays.filter((s) => s.country === code).length;
    alert(
      `Set home to ${countryLabel(code)}?`,
      n > 0 ? `${plural(n, 'stay')} in that country will no longer count as days abroad.` : 'Days there will not count as abroad.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Change', onPress: () => run('home', async () => { await store.setSetting('homeCountry', code); await reload(); }) },
      ],
    );
  };

  // No await before shareText: Safari only opens the share sheet straight from a tap.
  const exportJson = () =>
    run('json', async () => {
      const b = buildBackup(settings, stays, expenses, countryCurrencies);
      await shareText(`days-abroad-backup-${today}.json`, JSON.stringify(b, null, 2), 'application/json', 'public.json');
      await store.setMeta('lastBackupAt', b.exportedAt);
      await reload();
    });

  const exportCsv = (which: 'stays' | 'expenses') =>
    run(which, async () => {
      const content = which === 'stays' ? staysCsv(stays, today) : expensesCsv(expenses);
      await shareText(`days-abroad-${which}-${today}.csv`, content, 'text/csv', 'public.comma-separated-values-text');
    });

  const restore = async (b: ReturnType<typeof parseBackup>) => {
    await store.restoreBackup(b);
    // The data now matches that backup file, so it counts as the last backup.
    await store.setMeta('lastBackupAt', b.exportedAt && !Number.isNaN(Date.parse(b.exportedAt)) ? b.exportedAt : new Date().toISOString());
    const [s, e] = await Promise.all([store.getStays(), store.getExpenses()]);
    await reload();
    const cur = Object.keys(b.countryCurrencies).length;
    alert(
      importSummary(s.length, e.length),
      `Home country: ${countryLabel(b.settings.homeCountry)}.` + (cur ? ` Remembered currencies for ${plural(cur, 'country', 'countries')}.` : ''),
    );
  };

  const importJson = () =>
    run('import', async () => {
      const text = await pickTextFile();
      if (text === null) return;
      const b = parseBackup(text);
      if (stays.length + expenses.length === 0) return restore(b);
      await new Promise<void>((resolve) =>
        alert(
          'Replace all data?',
          `The backup has ${plural(b.stays.length, 'stay')} and ${plural(b.expenses.length, 'expense')}. ` +
            'Everything currently in the app will be replaced.',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => resolve() },
            {
              text: 'Replace',
              style: 'destructive',
              onPress: () => restore(b).catch((e: any) => alert('Import failed', e?.message ?? String(e))).finally(resolve),
            },
          ],
        ),
      );
    });

  const loadDemo = () => {
    const go = () =>
      run('demo', async () => {
        await store.addMany(DEMO_STAYS, DEMO_EXPENSES, DEMO_COUNTRY_CURRENCIES);
        await reload();
        alert('Demo data loaded', 'A sample trip UAE → Albania → Italy (Oct 2026) was added. Delete it with "Delete all data".');
      });
    if (stays.length + expenses.length > 0) {
      alert('Add demo data?', 'It will be added next to your existing data.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add', onPress: go },
      ]);
    } else go();
  };

  const deleteAll = () => {
    alert('Delete all data?', `This deletes ${plural(stays.length, 'stay')}, ${plural(expenses.length, 'expense')} and your settings.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Continue',
        style: 'destructive',
        onPress: () =>
          alert('Are you absolutely sure?', 'This cannot be undone. Consider exporting a JSON backup first.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete everything',
              style: 'destructive',
              onPress: () => run('delete', async () => { await store.deleteAllData(); await reload(); }),
            },
          ]),
      },
    ]);
  };

  const askPersist = () => run('persist', async () => setPersist(await requestPersistentStorage()));

  const lastBackupText =
    backup.daysAgo === null
      ? 'No backup exported yet.'
      : `Last backup: ${format(new Date(lastBackupAt!), 'd MMM yyyy')} (${
          backup.daysAgo === 0 ? 'today' : backup.daysAgo === 1 ? 'yesterday' : `${backup.daysAgo} days ago`
        }).`;

  return (
    <Screen>
      <SectionTitle>Preferences</SectionTitle>
      <Card style={{ gap: space.lg }}>
        <View>
          <Label>Home country (never counted as abroad)</Label>
          <SelectField value={countryLabel(settings.homeCountry)} placeholder="Home country" onPress={() => setPicker('home')} />
        </View>
      </Card>

      <SectionTitle>Backup</SectionTitle>
      <Card style={{ gap: space.md }}>
        <Txt size={15} color={backup.overdue ? c.warning : c.subtext}>{lastBackupText}</Txt>
        {backup.overdue && (
          <Banner text={backup.daysAgo === null ? 'Export a backup and keep it in Files or iCloud Drive, so your trips are safe if this phone is lost.' : `It's been more than ${plural(14, 'day')}. Export a fresh backup to keep your data safe.`} />
        )}
        <Button title="Export backup (JSON)" kind={backup.overdue ? 'primary' : 'secondary'} onPress={exportJson} loading={busy === 'json'} />
        <Button title="Export stays (CSV)" kind="secondary" onPress={() => exportCsv('stays')} loading={busy === 'stays'} />
        <Button title="Export expenses (CSV)" kind="secondary" onPress={() => exportCsv('expenses')} loading={busy === 'expenses'} />
        <Button title="Import backup (JSON)" kind="secondary" onPress={importJson} loading={busy === 'import'} />
      </Card>

      {isWeb && (
        <>
          <SectionTitle>Storage</SectionTitle>
          <Card style={{ gap: space.md }}>
            <Txt size={15} color={persist === 'granted' ? c.success : c.subtext}>
              {persist === 'granted'
                ? '✓ Persistent storage is on: the browser will not clear your data to free up space.'
                : persist === 'unsupported'
                  ? 'This browser cannot promise to keep data. Export backups regularly.'
                  : 'Persistent storage is not granted yet, so the browser could clear your data when space is low. Adding the app to your Home Screen usually fixes this.'}
            </Txt>
            {persist === 'denied' && <Button title="Ask for persistent storage" kind="secondary" onPress={askPersist} loading={busy === 'persist'} />}
          </Card>
        </>
      )}

      <SectionTitle>Data</SectionTitle>
      <Card style={{ gap: space.md }}>
        <Button title="Load demo data" kind="secondary" onPress={loadDemo} loading={busy === 'demo'} />
        <Button title="Delete all data" kind="danger" icon="trash" onPress={deleteAll} loading={busy === 'delete'} />
      </Card>

      <Txt size={13} color={c.subtext} style={{ textAlign: 'center', marginTop: space.md }}>
        {isWeb
          ? 'Days Abroad keeps everything in this app on this phone and works offline. No accounts, ads, analytics or tracking. ' +
            'Removing the app from your Home Screen deletes its data, so export a backup first. '
          : 'Days Abroad keeps everything on this phone. No accounts, ads, analytics or network requests. '}
        Currencies are labels only: amounts in different currencies are never converted or added together.
      </Txt>

      <SearchPicker visible={picker === 'home'} title="Home country" items={countryItems} selected={settings.homeCountry} onSelect={changeHome} onClose={() => setPicker(null)} />
    </Screen>
  );
}
