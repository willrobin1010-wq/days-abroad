import { ScrollView, View } from 'react-native';
import { useData } from '../data/DataContext';
import { addDaysISO, financialYearRange } from '../lib/calculations';
import type { PeriodKind } from '../lib/types';
import { space } from '../theme';
import { DateField } from './DateField';
import { Chip, Label, Txt } from './ui';

/** Shared period selector; both tabs read the same period from context. */
export function PeriodFilter() {
  const { period, setPeriod, today } = useData();
  const fy = financialYearRange(today);
  const fyLabel = `FY ${fy.start!.slice(2, 4)}–${fy.end!.slice(2, 4)}`;
  const options: { kind: PeriodKind; label: string }[] = [
    { kind: 'all', label: 'All time' },
    { kind: 'year', label: today.slice(0, 4) },
    { kind: 'fy', label: fyLabel },
    { kind: 'custom', label: 'Custom' },
  ];

  const choose = (kind: PeriodKind) => {
    if (kind === 'custom') {
      setPeriod({ kind, start: period.start ?? addDaysISO(today, -30), end: period.end ?? today });
    } else {
      setPeriod({ ...period, kind });
    }
  };

  return (
    <View style={{ gap: space.md }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {options.map((o) => (
          <Chip key={o.kind} label={o.label} selected={period.kind === o.kind} onPress={() => choose(o.kind)} />
        ))}
      </ScrollView>
      {period.kind === 'custom' && (
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Label>From</Label>
            <DateField
              value={period.start ?? null}
              maximumDate={period.end}
              onChange={(start) => setPeriod({ ...period, start })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Label>To</Label>
            <DateField
              value={period.end ?? null}
              minimumDate={period.start}
              onChange={(end) => setPeriod({ ...period, end })}
            />
          </View>
        </View>
      )}
      {period.kind === 'fy' && <Txt size={13} style={{ opacity: 0.6 }}>Indian financial year: 1 Apr {fy.start!.slice(0, 4)} – 31 Mar {fy.end!.slice(0, 4)}</Txt>}
    </View>
  );
}
