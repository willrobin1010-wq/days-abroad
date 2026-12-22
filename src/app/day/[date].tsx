import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Divider, Empty, Row, Screen, Txt } from '../../components/ui';
import { useData } from '../../data/DataContext';
import { totalsByCurrency } from '../../lib/calculations';
import { flag, getCountry } from '../../lib/countries';
import { formatTotals, money, weekdayDate } from '../../lib/format';
import { CATEGORY_STYLE, space, useColors } from '../../theme';

export default function DayDetail() {
  const c = useColors();
  const { date } = useLocalSearchParams<{ date: string }>();
  const { expenses, settings } = useData();
  const list = useMemo(() => expenses.filter((e) => e.date === date), [expenses, date]);
  const totals = totalsByCurrency(list);

  return (
    <>
      <Stack.Screen options={{ title: weekdayDate(date) }} />
      <Screen>
        <Card>
          <Txt size={14} color={c.subtext}>Total</Txt>
          <Txt size={totals.length > 1 ? 24 : 36} weight="800">{formatTotals(totals, getCountry(settings.homeCountry).currency)}</Txt>
        </Card>
        <Card style={{ paddingVertical: space.xs }}>
          {list.length === 0 ? (
            <Empty title="No expenses on this day" />
          ) : (
            list.map((e, i) => (
              <View key={e.id}>
                {i > 0 && <Divider />}
                <Row onPress={() => router.push({ pathname: '/expense/[id]', params: { id: String(e.id) } })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <Text style={{ fontSize: 26 }}>{CATEGORY_STYLE[e.category].emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Txt size={16} weight="600" numberOfLines={1}>{e.note || e.category}</Txt>
                      <Txt size={13} color={c.subtext}>
                        {flag(e.country)} {e.category}
                      </Txt>
                    </View>
                    <Txt size={16} weight="700">{money(e.amount, e.currency)}</Txt>
                  </View>
                </Row>
              </View>
            ))
          )}
        </Card>
        <Button
          title="Add expense on this day"
          kind="secondary"
          icon="plus"
          onPress={() => router.push({ pathname: '/expense/[id]', params: { id: 'new', date } })}
        />
      </Screen>
    </>
  );
}
