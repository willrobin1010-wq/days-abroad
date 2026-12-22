import { router } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Card, Divider, Empty, Row, Screen, Txt } from '../components/ui';
import { useData } from '../data/DataContext';
import { groupTrips, stayDays } from '../lib/calculations';
import { flag, getCountry } from '../lib/countries';
import { plural, prettyDate, shortDate } from '../lib/format';
import { space, useColors } from '../theme';

export default function Timeline() {
  const c = useColors();
  const { stays, settings, today } = useData();
  // Newest trip first; stays inside a trip in date order.
  const trips = useMemo(() => groupTrips(stays, today, settings.homeCountry).reverse(), [stays, today, settings.homeCountry]);

  if (trips.length === 0) {
    return (
      <Screen>
        <Empty title="No stays yet" body="Add stays from the Days tab and they will appear here grouped into trips." />
      </Screen>
    );
  }

  return (
    <Screen>
      {trips.map((t) => (
        <Card key={`${t.start}-${t.stays[0].id}`} style={{ gap: space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <View style={{ flex: 1 }}>
              <Txt size={18} weight="700">{t.stays.map((s) => flag(s.country)).join(' → ')}</Txt>
              <Txt size={14} color={c.subtext}>
                {prettyDate(t.start)} – {t.ongoing ? 'now' : prettyDate(t.end)}
              </Txt>
            </View>
            <Txt size={24} weight="800">{t.days}</Txt>
            <Txt size={13} color={c.subtext}> {t.days === 1 ? 'day' : 'days'}</Txt>
          </View>
          <View style={{ marginTop: space.sm }}>
            {t.stays.map((s, i) => (
              <View key={s.id}>
                {i > 0 && <Divider />}
                <Row onPress={() => router.push({ pathname: '/stay/[id]', params: { id: String(s.id) } })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <Text style={{ fontSize: 24 }}>{flag(s.country)}</Text>
                    <View style={{ flex: 1 }}>
                      <Txt size={16} weight="600">{getCountry(s.country).name}</Txt>
                      <Txt size={13} color={c.subtext}>
                        {shortDate(s.entryDate)} – {s.exitDate ? shortDate(s.exitDate) : 'now'}
                        {s.note ? ` · ${s.note}` : ''}
                      </Txt>
                    </View>
                    <Txt size={15} color={c.subtext}>{plural(stayDays(s, today), 'day')}</Txt>
                  </View>
                </Row>
              </View>
            ))}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
