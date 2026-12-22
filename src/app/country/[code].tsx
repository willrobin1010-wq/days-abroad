import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Card, Divider, Empty, Row, Screen, SectionTitle, Txt } from '../../components/ui';
import { useData } from '../../data/DataContext';
import { countryTotalsAllTime, perDay, stayDays } from '../../lib/calculations';
import { flag, getCountry } from '../../lib/countries';
import { formatTotals, plural, prettyDate } from '../../lib/format';
import { space, useColors } from '../../theme';

export default function CountryDetail() {
  const c = useColors();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { stays, expenses, settings, today } = useData();
  const country = getCountry(code);

  const list = useMemo(
    () => stays.filter((s) => s.country === code).sort((a, b) => (a.entryDate < b.entryDate ? 1 : -1)),
    [stays, code],
  );
  const totalDays = list.reduce((t, s) => t + stayDays(s, today), 0);
  const spent = countryTotalsAllTime(expenses, code);
  const homeCur = getCountry(settings.homeCountry).currency;

  return (
    <>
      <Stack.Screen options={{ title: country.name }} />
      <Screen>
        <View style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.md }}>
          <Text style={{ fontSize: 64 }}>{flag(code)}</Text>
          <Txt size={26} weight="700">{country.name}</Txt>
          <Txt size={15} color={c.subtext}>All time</Txt>
        </View>

        <Card style={{ gap: space.md }}>
          <View>
            <Txt size={13} color={c.subtext}>Days</Txt>
            <Txt size={30} weight="800">{totalDays}</Txt>
            <Txt size={13} color={c.subtext}>{plural(list.length, 'visit')}</Txt>
          </View>
          <View>
            <Txt size={13} color={c.subtext}>Spent</Txt>
            <Txt size={20} weight="800">{spent.length ? formatTotals(spent, homeCur) : '—'}</Txt>
            {spent.length > 0 && totalDays > 0 && (
              <Txt size={13} color={c.subtext}>{formatTotals(perDay(spent, totalDays), homeCur)} per day</Txt>
            )}
          </View>
        </Card>

        <SectionTitle>Stays</SectionTitle>
        <Card style={{ paddingVertical: space.xs }}>
          {list.length === 0 ? (
            <Empty title="No stays here" />
          ) : (
            list.map((s, i) => (
              <View key={s.id}>
                {i > 0 && <Divider />}
                <Row onPress={() => router.push({ pathname: '/stay/[id]', params: { id: String(s.id) } })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt size={16} weight="600">
                        {prettyDate(s.entryDate)} → {s.exitDate ? prettyDate(s.exitDate) : 'now'}
                      </Txt>
                      {s.note ? <Txt size={14} color={c.subtext}>{s.note}</Txt> : null}
                    </View>
                    <Txt size={18} weight="700">{stayDays(s, today)}</Txt>
                    <Txt size={13} color={c.subtext}> d</Txt>
                  </View>
                </Row>
              </View>
            ))
          )}
        </Card>
      </Screen>
    </>
  );
}
