import { router } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { PeriodFilter } from '../../components/PeriodFilter';
import { Card, Divider, Empty, Fab, Row, Screen, SectionTitle, Txt } from '../../components/ui';
import { useData } from '../../data/DataContext';
import { periodToRange, summarizeExpenses } from '../../lib/calculations';
import { flag, getCountry } from '../../lib/countries';
import { currencyLabel, formatTotals, money, plural, weekdayDate } from '../../lib/format';
import { CATEGORY_STYLE, radius, space, useColors } from '../../theme';

export default function ExpensesScreen() {
  const c = useColors();
  const { stays, expenses, settings, today, period } = useData();
  const homeCur = getCountry(settings.homeCountry).currency;
  const range = useMemo(() => periodToRange(period, today), [period, today]);
  const s = useMemo(
    () => summarizeExpenses(expenses, stays, range, today, settings.homeCountry),
    [expenses, stays, range, today, settings.homeCountry],
  );
  const multi = s.totals.length > 1;

  return (
    <View style={{ flex: 1 }}>
      <Screen fab>
        {/* Hero: one line per currency, never added together */}
        <View style={{ backgroundColor: c.heroBg, borderRadius: radius.lg, padding: space.xl, gap: space.xs }}>
          <Text style={{ color: c.heroSub, fontSize: 15, fontWeight: '600' }}>Spent while travelling</Text>
          {(s.totals.length ? s.totals : [{ currency: homeCur, amount: 0 }]).map((t) => (
            <Text
              key={t.currency}
              style={{ color: c.heroText, fontSize: multi ? 32 : 44, fontWeight: '800', letterSpacing: -1 }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {money(t.amount, t.currency)}
            </Text>
          ))}
          <View style={{ marginTop: space.md, gap: space.sm }}>
            <View>
              <Text style={{ color: c.heroSub, fontSize: 13 }}>Today</Text>
              <Text style={{ color: c.heroText, fontSize: 18, fontWeight: '700' }}>{formatTotals(s.today, homeCur)}</Text>
            </View>
            <View>
              <Text style={{ color: c.heroSub, fontSize: 13 }}>Per day abroad ({plural(s.daysAbroad, 'day')})</Text>
              <Text style={{ color: c.heroText, fontSize: 18, fontWeight: '700' }}>
                {s.perDayAbroad && s.perDayAbroad.length ? formatTotals(s.perDayAbroad, homeCur) : '—'}
              </Text>
            </View>
          </View>
        </View>

        <PeriodFilter />

        {s.byDay.length === 0 ? (
          <Card>
            <Empty title="No expenses in this period" body="Tap + to add one. The amount field opens with the number pad." />
          </Card>
        ) : (
          <>
            <SectionTitle>By country</SectionTitle>
            <Card style={{ paddingVertical: space.xs }}>
              {s.byCountry.map((x, i) => (
                <View key={x.country}>
                  {i > 0 && <Divider />}
                  <Row onPress={() => router.push({ pathname: '/country/[code]', params: { code: x.country } })}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                      <Text style={{ fontSize: 28 }}>{flag(x.country)}</Text>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Txt size={16} weight="600" numberOfLines={1}>{getCountry(x.country).name}</Txt>
                        <Txt size={16} weight="700">{formatTotals(x.totals, homeCur)}</Txt>
                        <Txt size={13} color={c.subtext}>
                          {x.perDay ? `${formatTotals(x.perDay, homeCur)} per day · ${plural(x.days, 'day')}` : 'No days abroad here in this period'}
                        </Txt>
                      </View>
                    </View>
                  </Row>
                </View>
              ))}
            </Card>

            <SectionTitle>By category</SectionTitle>
            <Card style={{ gap: space.md }}>
              {/* One stacked bar per currency: shares are only compared within the same currency. */}
              {s.categoryShares.map((cs) => (
                <View key={cs.currency} style={{ gap: 6 }}>
                  {multi && <Txt size={13} weight="600" color={c.subtext}>{currencyLabel(cs.currency)}</Txt>}
                  <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: c.barTrack }}>
                    {cs.parts.map((p) => (
                      <View key={p.category} style={{ flex: cs.total > 0 ? p.amount / cs.total : 0, backgroundColor: CATEGORY_STYLE[p.category].color }} />
                    ))}
                  </View>
                </View>
              ))}
              <View style={{ gap: space.sm, marginTop: space.xs }}>
                {s.byCategory.map((x) => (
                  <View key={x.category} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: CATEGORY_STYLE[x.category].color }} />
                    <View style={{ flex: 1 }}>
                      <Txt size={15}>
                        {CATEGORY_STYLE[x.category].emoji} {x.category}
                      </Txt>
                      <Txt size={13} color={c.subtext}>{plural(x.count, 'expense')}</Txt>
                    </View>
                    <Txt size={15} weight="600" style={{ flexShrink: 1, textAlign: 'right' }}>
                      {formatTotals(x.totals, homeCur)}
                    </Txt>
                  </View>
                ))}
              </View>
            </Card>

            <SectionTitle>Daily</SectionTitle>
            <Card style={{ paddingVertical: space.xs }}>
              {s.byDay.map((d, i) => (
                <View key={d.date}>
                  {i > 0 && <Divider />}
                  <Row onPress={() => router.push({ pathname: '/day/[date]', params: { date: d.date } })}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                      <View style={{ flex: 1 }}>
                        <Txt size={16} weight="600">{d.date === today ? 'Today' : weekdayDate(d.date)}</Txt>
                        <Txt size={13} color={c.subtext}>{plural(d.count, 'expense')}</Txt>
                      </View>
                      <Txt size={16} weight="700" style={{ flexShrink: 1, textAlign: 'right' }}>{formatTotals(d.totals, homeCur)}</Txt>
                    </View>
                  </Row>
                </View>
              ))}
            </Card>
          </>
        )}
      </Screen>
      <Fab label="Add expense" onPress={() => router.push({ pathname: '/expense/[id]', params: { id: 'new' } })} />
    </View>
  );
}
