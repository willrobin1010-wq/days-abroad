import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, Text, View } from 'react-native';
import { fromISODate, toISODate } from '../lib/calculations';
import { prettyDate } from '../lib/format';
import { radius, space, useColors } from '../theme';
import { Icon } from './ui';

interface Props {
  value: string | null;
  onChange: (iso: string) => void;
  placeholder?: string;
  minimumDate?: string;
  maximumDate?: string;
}

/**
 * Date field storing YYYY-MM-DD. Android opens the native dialog;
 * iOS shows the compact inline picker.
 */
export function DateField({ value, onChange, placeholder = 'Pick a date', minimumDate, maximumDate }: Props) {
  const c = useColors();
  const date = value ? fromISODate(value) : new Date();
  const min = minimumDate ? fromISODate(minimumDate) : undefined;
  const max = maximumDate ? fromISODate(maximumDate) : undefined;

  if (Platform.OS === 'ios' && value) {
    return (
      <View style={{ alignItems: 'flex-start' }}>
        <DateTimePicker
          value={date}
          mode="date"
          display="compact"
          minimumDate={min}
          maximumDate={max}
          onValueChange={(_, d) => onChange(toISODate(d))}
        />
      </View>
    );
  }

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        minimumDate: min,
        maximumDate: max,
        onValueChange: (_, d) => onChange(toISODate(d)),
      });
    } else {
      // iOS with no value yet: start from today, then the compact picker takes over.
      onChange(toISODate(new Date()));
    }
  };

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => ({
        backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border,
        paddingHorizontal: space.md, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: space.sm,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name="calendar" size={18} color={c.subtext} />
      <Text style={{ fontSize: 16, color: value ? c.text : c.subtext }}>{value ? prettyDate(value) : placeholder}</Text>
    </Pressable>
  );
}
