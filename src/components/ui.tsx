import { SymbolView } from 'expo-symbols';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ColorValue,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useColors } from '../theme';

const ICONS = {
  gear: { ios: 'gearshape', android: 'settings' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  wallet: { ios: 'creditcard', android: 'payments' },
  plus: { ios: 'plus', android: 'add' },
  timeline: { ios: 'list.bullet.below.rectangle', android: 'timeline' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  close: { ios: 'xmark', android: 'close' },
  trash: { ios: 'trash', android: 'delete' },
  edit: { ios: 'pencil', android: 'edit' },
  plane: { ios: 'airplane.departure', android: 'flight_takeoff' },
  home: { ios: 'house', android: 'home' },
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: ColorValue }) {
  const n = ICONS[name];
  return (
    <SymbolView
      name={{ ios: n.ios, android: n.android, web: n.android } as any}
      size={size}
      tintColor={color}
      style={{ width: size, height: size }}
    />
  );
}

/** Scrollable screen with the themed background and room for a floating button. */
export function Screen({ children, fab = false }: { children: ReactNode; fab?: boolean }) {
  const c = useColors();
  // Web: keep the end of the list clear of the iPhone home bar (iOS does this natively).
  const insets = useSafeAreaInsets();
  const homeBar = Platform.OS === 'web' ? insets.bottom : 0;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: space.lg, paddingBottom: (fab ? 120 : space.xxl) + homeBar, gap: space.lg }}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[{ backgroundColor: c.card, borderRadius: radius.lg, padding: space.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm }}>
      <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.8, color: c.subtext, textTransform: 'uppercase' }}>{children}</Text>
      {right}
    </View>
  );
}

export function Txt({ children, size = 16, weight = '400', color, style, numberOfLines }: {
  children: ReactNode;
  size?: number;
  weight?: '400' | '500' | '600' | '700' | '800';
  color?: string;
  style?: any;
  numberOfLines?: number;
}) {
  const c = useColors();
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontSize: size, fontWeight: weight, color: color ?? c.text }, style]}>
      {children}
    </Text>
  );
}

export function Button({ title, onPress, kind = 'primary', icon, disabled, loading }: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.accent : kind === 'danger' ? 'transparent' : c.chip;
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        backgroundColor: bg,
        borderRadius: radius.md,
        paddingVertical: 14,
        paddingHorizontal: space.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.sm,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        borderWidth: kind === 'danger' ? 1 : 0,
        borderColor: c.danger,
      })}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function Fab({ onPress, label }: { onPress: () => void; label: string }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        position: 'absolute',
        right: space.xl,
        bottom: space.xl,
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: c.accent,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      })}
    >
      <Icon name="plus" size={28} color="#fff" />
    </Pressable>
  );
}

/** Horizontal share bar, value 0–1. */
export function Bar({ value, color, height = 8 }: { value: number; color?: string; height?: number }) {
  const c = useColors();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: c.barTrack, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, borderRadius: height / 2, backgroundColor: color ?? c.accent }} />
    </View>
  );
}

/** A tappable list row with optional chevron. */
export function Row({ children, onPress, chevron = !!onPress }: { children: ReactNode; onPress?: () => void; chevron?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flex: 1 }}>{children}</View>
      {chevron && <Icon name="chevron" size={14} color={c.subtext} />}
    </Pressable>
  );
}

export function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />;
}

export function Empty({ title, body }: { title: string; body?: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxl, gap: space.sm }}>
      <Text style={{ fontSize: 17, fontWeight: '600', color: c.text, textAlign: 'center' }}>{title}</Text>
      {body ? <Text style={{ fontSize: 15, color: c.subtext, textAlign: 'center' }}>{body}</Text> : null}
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ fontSize: 13, fontWeight: '600', color: c.subtext, marginBottom: 6 }}>{children}</Text>;
}

export function Input({ ref, ...props }: TextInputProps & { ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={c.subtext}
      {...props}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[
        { backgroundColor: c.card, color: c.text, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16, minWidth: 0 },
        webFocus(focused, c.accent),
        props.style,
      ]}
    />
  );
}

/** Web: replace the browser's focus ring with the app's accent border (native has no ring). */
export function webFocus(focused: boolean, accent: string) {
  if (Platform.OS !== 'web') return null;
  return { outlineStyle: 'none', ...(focused ? { borderColor: accent } : null) } as object;
}

/** A button-looking field that shows a value and opens something on press. */
export function SelectField({ value, placeholder, onPress }: { value?: string; placeholder: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border,
        paddingHorizontal: space.md, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ flex: 1, fontSize: 16, color: value ? c.text : c.subtext }}>{value || placeholder}</Text>
      <Icon name="chevron" size={14} color={c.subtext} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill,
        backgroundColor: selected ? c.accent : c.chip,
      }}
    >
      <Text style={{ color: selected ? '#fff' : c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Banner({ text, kind = 'warning' }: { text: string; kind?: 'warning' | 'error' }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: kind === 'error' ? 'transparent' : c.warningBg, borderColor: kind === 'error' ? c.danger : c.warning, borderWidth: 1, borderRadius: radius.md, padding: space.md }}>
      <Text style={{ color: kind === 'error' ? c.danger : c.warning, fontSize: 14 }}>{text}</Text>
    </View>
  );
}
