import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { DateField } from '../../components/DateField';
import { SearchPicker } from '../../components/SearchPicker';
import { Button, Input, Label, SelectField, Txt } from '../../components/ui';
import { useData } from '../../data/DataContext';
import { currentStay, defaultCurrencyFor, round2, stayOnDate } from '../../lib/calculations';
import { COUNTRIES, countryLabel, CURRENCIES, getCountry } from '../../lib/countries';
import { alert } from '../../components/dialog';
import { currencyLabel, money, prettyDate } from '../../lib/format';
import { CATEGORIES, type Category } from '../../lib/types';
import { CATEGORY_STYLE, radius, space, useColors } from '../../theme';

const parseNum = (s: string) => {
  const n = parseFloat(s.replace(/,/g, '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : NaN;
};

const countryCurrency = (code: string) => getCountry(code).currency;

export default function ExpenseForm() {
  const c = useColors();
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const { stays, expenses, settings, countryCurrencies, today, store, reload } = useData();
  const home = settings.homeCountry;
  const existing = params.id !== 'new' ? expenses.find((e) => String(e.id) === params.id) : undefined;

  const [initial] = useState(() => {
    if (existing) return existing;
    const date = params.date ?? today;
    const here = currentStay(stays, today, home);
    const country = stayOnDate(stays, date, today, home)?.country ?? here?.country ?? home;
    // Currency of the country you are in now (or the one you last used there).
    const currency = defaultCurrencyFor(here?.country ?? country, countryCurrencies, countryCurrency);
    return { amount: NaN, currency, country, date, category: 'Food' as Category, note: '' };
  });

  const [amountText, setAmountText] = useState(existing ? String(existing.amount) : '');
  const [currency, setCurrency] = useState(initial.currency);
  const [currencyTouched, setCurrencyTouched] = useState(!!existing);
  const [date, setDate] = useState(initial.date);
  const [country, setCountry] = useState(initial.country);
  const [countryTouched, setCountryTouched] = useState(!!existing);
  const [category, setCategory] = useState<Category>(initial.category);
  const [note, setNote] = useState(initial.note);
  const [picker, setPicker] = useState<null | 'currency' | 'country'>(null);
  const [saving, setSaving] = useState(false);

  /** Changing country also switches to that country's currency, unless you picked one yourself. */
  const applyCountry = (code: string) => {
    setCountry(code);
    if (!currencyTouched) setCurrency(defaultCurrencyFor(code, countryCurrencies, countryCurrency));
  };

  const changeDate = (d: string) => {
    setDate(d);
    if (!countryTouched) {
      const s = stayOnDate(stays, d, today, home);
      if (s) applyCountry(s.country);
    }
  };

  const amount = parseNum(amountText);

  const save = async () => {
    if (!(amount > 0)) return alert('Enter an amount', 'The amount must be more than zero.');
    setSaving(true);
    try {
      const data = { amount: round2(amount), currency, country, date, category, note: note.trim() };
      if (existing) await store.updateExpense({ ...data, id: existing.id });
      else await store.insertExpense(data);
      await store.setCountryCurrency(country, currency);
      await reload();
      router.back();
    } catch (e) {
      alert('Could not save', String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!existing) return;
    alert('Delete expense?', `${money(existing.amount, existing.currency)} on ${prettyDate(existing.date)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await store.deleteExpense(existing.id);
          await reload();
          router.back();
        },
      },
    ]);
  };

  const countryItems = useMemo(
    () => COUNTRIES.map((x) => ({ key: x.code, label: countryLabel(x.code), sublabel: x.currency })),
    [],
  );
  const currencyItems = useMemo(
    () =>
      CURRENCIES.map((code) => ({
        key: code,
        label: currencyLabel(code),
        search: COUNTRIES.filter((x) => x.currency === code).map((x) => x.name).join(' '),
        sublabel: COUNTRIES.find((x) => x.currency === code)?.name,
      })),
    [],
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: existing ? 'Edit expense' : 'New expense' }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 48 }}>
        {/* Amount + currency */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            placeholder="0"
            placeholderTextColor={c.subtext}
            keyboardType="decimal-pad"
            autoFocus={!existing}
            // minWidth/flexBasis 0: on web an <input> is ~20 characters wide by default and would push the currency button off screen.
            style={[
              { flex: 1, flexBasis: 0, minWidth: 0, fontSize: 48, fontWeight: '800', color: c.text, paddingVertical: space.sm },
              Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
            ]}
          />
          <Pressable
            onPress={() => setPicker('currency')}
            accessibilityLabel="Currency"
            style={{ flexShrink: 0, backgroundColor: c.chip, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12 }}
          >
            <Text style={{ fontSize: 20, fontWeight: '700', color: c.text }}>{currencyLabel(currency)} ▾</Text>
          </Pressable>
        </View>
        {amount > 0 && <Txt size={15} color={c.subtext}>{money(amount, currency)}</Txt>}

        {/* Category */}
        <View>
          <Label>Category</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {CATEGORIES.map((cat) => {
              const sel = cat === category;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={{
                    paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill,
                    backgroundColor: sel ? CATEGORY_STYLE[cat].color : c.chip,
                  }}
                >
                  <Text style={{ color: sel ? '#fff' : c.text, fontWeight: '600', fontSize: 14 }}>
                    {CATEGORY_STYLE[cat].emoji} {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Label>Date</Label>
          <DateField value={date} onChange={changeDate} />
        </View>

        <View>
          <Label>Country</Label>
          <SelectField value={countryLabel(country)} placeholder="Country" onPress={() => setPicker('country')} />
        </View>

        <View>
          <Label>Note (optional)</Label>
          <Input value={note} onChangeText={setNote} placeholder="What was it?" />
        </View>

        <View style={{ gap: space.md }}>
          <Button title={existing ? 'Save changes' : 'Add expense'} onPress={save} loading={saving} />
          {existing && <Button title="Delete expense" kind="danger" icon="trash" onPress={remove} />}
        </View>
      </ScrollView>

      <SearchPicker
        visible={picker === 'currency'}
        title="Currency"
        items={currencyItems}
        selected={currency}
        onSelect={(k) => {
          setCurrency(k);
          setCurrencyTouched(true);
        }}
        onClose={() => setPicker(null)}
      />
      <SearchPicker
        visible={picker === 'country'}
        title="Country"
        items={countryItems}
        selected={country}
        onSelect={(k) => {
          applyCountry(k);
          setCountryTouched(true);
        }}
        onClose={() => setPicker(null)}
      />
    </KeyboardAvoidingView>
  );
}
