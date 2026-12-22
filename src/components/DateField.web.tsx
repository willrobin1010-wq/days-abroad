import { createElement, useState } from 'react';
import { Text, View } from 'react-native';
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
 * Web: looks like the app's date field; an invisible native <input type="date">
 * on top opens the iPhone's own date wheel. Values are already YYYY-MM-DD.
 */
export function DateField({ value, onChange, placeholder = 'Pick a date', minimumDate, maximumDate }: Props) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: focused ? c.accent : c.border,
        paddingHorizontal: space.md, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: space.sm,
        position: 'relative',
      }}
    >
      <Icon name="calendar" size={18} color={c.subtext} />
      <Text style={{ fontSize: 16, color: value ? c.text : c.subtext }}>{value ? prettyDate(value) : placeholder}</Text>
      {createElement('input', {
        type: 'date',
        value: value ?? '',
        min: minimumDate,
        max: maximumDate,
        'aria-label': placeholder,
        onFocus: () => setFocused(true),
        onBlur: () => setFocused(false),
        onChange: (e: { target: { value: string } }) => {
          // iOS "Reset" gives an empty string: keep the previous date.
          if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) onChange(e.target.value);
        },
        style: {
          position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0,
          border: 0, padding: 0, margin: 0, fontSize: 16, cursor: 'pointer', boxSizing: 'border-box',
          WebkitAppearance: 'none', appearance: 'none', background: 'transparent',
        },
      })}
    </View>
  );
}
