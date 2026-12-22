import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { PeriodFilter } from '../../components/PeriodFilter';
import { Banner, Bar, Button, Card, Divider, Empty, Fab, Icon, Row, Screen, SectionTitle, Txt } from '../../components/ui';
import { useData } from '../../data/DataContext';
import { countryTotals, currentStay, dayOfStay, monthsAndDays, periodToRange, uniqueDaysAbroad } from '../../lib/calculations';
import { backupStatus } from '../../lib/backup';
import { countryLabel, flag, getCountry } from '../../lib/countries';
import { alert } from '../../components/dialog';
import { plural } from '../../lib/format';
import { radius, space, useColors } from '../../theme';

export default function DaysScreen() {
  const c = useColors();
  const { stays, expenses, settings, today, period, lastBackupAt, store, reload } = useData();
  const backup = backupStatus(lastBackupAt, new Date(), stays.length + expenses.length > 0);
  const home = settings.homeCountry;

  const range = useMemo(() => periodToRange(period, today), [period, today]);
  const total = useMemo(() => uniqueDaysAbroad(stays, range, today, home), [stays, range, today, home]);
  const countries = useMemo(() => countryTotals(stays, range, today, home), [stays, range, today, home]);
  const current = useMemo(() => currentStay(stays, today, home), [stays, today, home]);
  const md = monthsAndDays(total);
  const homeName = getCountry(home).name;

  const leave = () => {
    if (!current) return;
    const name = getCountry(current.country).name;
    alert(`Left ${name}?`, `This sets today as your exit date from ${name}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Yes, I left',
        onPress: async () => {
          await store.updateStay({ ...current, exitDate: today });
          await reload();
          alert('Where are you now?', undefined, [
            { text: `Back in ${homeName} ${flag(home)}`, style: 'cancel' },
            { text: 'Another country', onPress: () => router.push({ pathname: '/stay/[id]', params: { id: 'new', entry: today } }) },
          ]);
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen fab>
        {/* Hero */}
        <View style={{ backgroundColor: c.heroBg, borderRadius: radius.lg, padding: space.xl, gap: space.xs }}>
          <Text style={{ color: c.heroSub, fontSize: 15, fontWeight: '600' }}>Days outside {homeName}</Text>
          <Text style={{ color: c.heroText, fontSize: 72, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'] }}>{total}</Text>
          <Text style={{ color: c.heroSub, fontSize: 17 }}>
            {plural(md.months, 'month')} {plural(md.days, 'day')}
          </Text>
          {current && (
            <Text style={{ color: c.heroText, fontSize: 17, fontWeight: '600', marginTop: space.md }}>
              Currently in {countryLabel(current.country)} — day {dayOfStay(current, today)}
            </Text>
          )}
          <Text style={{ color: c.heroSub, fontSize: 14, marginTop: current ? 2 : space.md }}>
            {plural(countries.length, 'country', 'countries')} visited
          </Text>
        </View>

        {current && (
          <Button title={`I've left ${getCountry(current.country).name}`} icon="plane" kind="secondary" onPress={leave} />
        )}

        {backup.overdue && (
          <Pressable onPress={() => router.push('/settings')} accessibilityRole="button">
            <Banner
              text={
                backup.daysAgo === null
                  ? 'You have no backup yet. Tap to export one in Settings.'
                  : `Last backup was ${backup.daysAgo} days ago. Tap to export a fresh one.`
              }
            />
          </Pressable>
        )}

        <PeriodFilter />

        <SectionTitle
          right={
            <Pressable onPress={() => router.push('/timeline')} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="timeline" size={18} color={c.accent} />
              <Text style={{ color: c.accent, fontWeight: '600', fontSize: 15 }}>Timeline</Text>
            </Pressable>
          }
        >
          Countries
        </SectionTitle>

        <Card style={{ paddingVertical: space.xs }}>
          {countries.length === 0 ? (
            <Empty
              title={stays.length === 0 ? 'No stays yet' : 'No days abroad in this period'}
              body={stays.length === 0 ? 'Tap + to add your first stay, or load demo data in Settings.' : undefined}
            />
          ) : (
            countries.map((ct, i) => (
              <View key={ct.country}>
                {i > 0 && <Divider />}
                <Row onPress={() => router.push({ pathname: '/country/[code]', params: { code: ct.country } })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <Text style={{ fontSize: 30 }}>{flag(ct.country)}</Text>
                    <View style={{ flex: 1, gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                        <Txt size={17} weight="600" style={{ flex: 1 }} numberOfLines={1}>
                          {getCountry(ct.country).name}
                        </Txt>
                        <Txt size={20} weight="700" style={{ fontVariant: ['tabular-nums'] }}>{ct.days}</Txt>
                        <Txt size={13} color={c.subtext}> {ct.days === 1 ? 'day' : 'days'}</Txt>
                      </View>
                      <Bar value={ct.share} />
                      <Txt size={13} color={c.subtext}>
                        {plural(ct.visits, 'visit')} · {Math.round(ct.share * 100)}%
                      </Txt>
                    </View>
                  </View>
                </Row>
              </View>
            ))
          )}
        </Card>
      </Screen>
      <Fab label="Add stay" onPress={() => router.push({ pathname: '/stay/[id]', params: { id: 'new' } })} />
    </View>
  );
}
