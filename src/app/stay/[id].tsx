import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Switch, View } from 'react-native';
import { DateField } from '../../components/DateField';
import { SearchPicker } from '../../components/SearchPicker';
import { Banner, Button, Input, Label, Screen, SelectField, Txt } from '../../components/ui';
import { useData } from '../../data/DataContext';
import { daysInclusive, validateStay } from '../../lib/calculations';
import { COUNTRIES, countryLabel } from '../../lib/countries';
import { alert } from '../../components/dialog';
import { plural, prettyDate } from '../../lib/format';
import { space, useColors } from '../../theme';

export default function StayForm() {
  const c = useColors();
  const params = useLocalSearchParams<{ id: string; entry?: string }>();
  const { stays, settings, today, store, reload } = useData();
  const existing = params.id !== 'new' ? stays.find((s) => String(s.id) === params.id) : undefined;
  const isNew = !existing;

  const [country, setCountry] = useState(existing?.country ?? '');
  const [entryDate, setEntryDate] = useState(existing?.entryDate ?? params.entry ?? today);
  const [ongoing, setOngoing] = useState(existing ? existing.exitDate === null : true);
  const [exitDate, setExitDate] = useState<string>(existing?.exitDate ?? today);
  const [note, setNote] = useState(existing?.note ?? '');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);

  const items = useMemo(
    () =>
      COUNTRIES.filter((x) => x.code !== settings.homeCountry).map((x) => ({
        key: x.code,
        label: countryLabel(x.code),
        sublabel: x.currency,
      })),
    [settings.homeCountry],
  );

  const candidate = { id: existing?.id, country, entryDate, exitDate: ongoing ? null : exitDate, note: note.trim() };
  const validation = validateStay(candidate, stays, today, settings.homeCountry);
  const end = candidate.exitDate ?? today;
  const days = end >= entryDate ? daysInclusive(entryDate, end) : 0;

  const save = async () => {
    if (validation.error) {
      alert('Check the stay', validation.error);
      return;
    }
    const write = async () => {
      setSaving(true);
      try {
        if (existing) await store.updateStay({ ...candidate, id: existing.id });
        else await store.insertStay(candidate);
        await reload();
        router.back();
      } catch (e) {
        alert('Could not save', String(e));
      } finally {
        setSaving(false);
      }
    };
    if (validation.overlaps.length > 0) {
      const lines = validation.overlaps
        .map((o) => `${countryLabel(o.stay.country)} (${prettyDate(o.stay.entryDate)}): ${plural(o.days, 'day')}`)
        .join('\n');
      alert('Overlapping stay', `This stay overlaps by more than one day with:\n\n${lines}\n\nSave anyway?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save anyway', onPress: write },
      ]);
    } else {
      await write();
    }
  };

  const remove = () => {
    if (!existing) return;
    alert('Delete stay?', `${countryLabel(existing.country)} from ${prettyDate(existing.entryDate)}. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await store.deleteStay(existing.id);
          await reload();
          router.back();
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: isNew ? 'New stay' : 'Edit stay' }} />
      <Screen>
        <View>
          <Label>Country</Label>
          <SelectField value={country ? countryLabel(country) : ''} placeholder="Choose a country" onPress={() => setPicking(true)} />
        </View>

        <View>
          <Label>Entry date (arrived)</Label>
          <DateField value={entryDate} onChange={setEntryDate} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Txt size={16} weight="600">Still there</Txt>
            <Txt size={13} color={c.subtext}>Ongoing stays count up to today</Txt>
          </View>
          <Switch
            value={ongoing}
            // Web only: match the app's blue instead of react-native-web's default teal. iOS keeps its system look.
            {...(Platform.OS === 'web' ? { trackColor: { false: c.border, true: c.accent }, thumbColor: '#fff', activeThumbColor: '#fff' } : {})}
            onValueChange={(v) => {
              setOngoing(v);
              if (!v && exitDate < entryDate) setExitDate(today >= entryDate ? today : entryDate);
            }}
          />
        </View>

        {!ongoing && (
          <View>
            <Label>Exit date (left)</Label>
            <DateField value={exitDate} onChange={setExitDate} minimumDate={entryDate} />
          </View>
        )}

        <View>
          <Label>Note (optional)</Label>
          <Input value={note} onChangeText={setNote} placeholder="City, reason for the trip…" />
        </View>

        {country !== '' && !validation.error && (
          <Txt size={15} color={c.subtext}>
            {plural(days, 'day')} {ongoing ? 'so far' : 'in total'} (entry and exit days both count)
          </Txt>
        )}
        {validation.error && country !== '' && <Banner kind="error" text={validation.error} />}
        {!validation.error && validation.overlaps.length > 0 && (
          <Banner text={`Overlaps with ${validation.overlaps.map((o) => countryLabel(o.stay.country)).join(', ')} by more than one day.`} />
        )}

        <View style={{ gap: space.md, marginTop: space.sm }}>
          <Button title={isNew ? 'Add stay' : 'Save changes'} onPress={save} loading={saving} disabled={!country} />
          {!isNew && <Button title="Delete stay" kind="danger" icon="trash" onPress={remove} />}
        </View>
      </Screen>

      <SearchPicker
        visible={picking}
        title="Country"
        items={items}
        selected={country}
        onSelect={setCountry}
        onClose={() => setPicking(false)}
      />
    </KeyboardAvoidingView>
  );
}
