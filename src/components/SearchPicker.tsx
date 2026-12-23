import { useMemo, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useColors } from '../theme';
import { Icon, webFocus } from './ui';

export interface PickerItem {
  key: string;
  label: string;
  sublabel?: string;
  /** Extra text matched by the search box. */
  search?: string;
}

interface Props {
  visible: boolean;
  title: string;
  items: PickerItem[];
  selected?: string;
  onSelect: (key: string) => void;
  onClose: () => void;
}

/** Full-screen searchable list in a modal sheet. */
export function SearchPicker({ visible, title, items, selected, onSelect, onClose }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [focused, setFocused] = useState(false);
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((i) => `${i.key} ${i.label} ${i.sublabel ?? ''} ${i.search ?? ''}`.toLowerCase().includes(s));
  }, [q, items]);

  const close = () => {
    setQ('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      {/* On web the sheet is full screen, so keep clear of the status bar / notch. */}
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: space.lg + (Platform.OS === 'web' ? insets.top : 0) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, marginBottom: space.md }}>
          <Text style={{ flex: 1, fontSize: 20, fontWeight: '700', color: c.text }}>{title}</Text>
          <Pressable onPress={close} hitSlop={12} accessibilityLabel="Close">
            <Icon name="close" color={c.subtext} />
          </Pressable>
        </View>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search"
          placeholderTextColor={c.subtext}
          autoCorrect={false}
          autoFocus
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            {
              marginHorizontal: space.lg, marginBottom: space.sm, backgroundColor: c.card, color: c.text,
              borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16,
              borderWidth: 1, borderColor: c.border, minWidth: 0,
            },
            webFocus(focused, c.accent),
          ]}
        />
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.key}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + space.lg }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onSelect(item.key);
                close();
              }}
              style={({ pressed }) => ({
                paddingHorizontal: space.lg, paddingVertical: 14, flexDirection: 'row', alignItems: 'center',
                backgroundColor: item.key === selected ? c.accentSoft : pressed ? c.chip : 'transparent',
              })}
            >
              <Text style={{ flex: 1, fontSize: 17, color: c.text }}>{item.label}</Text>
              {item.sublabel ? <Text style={{ fontSize: 14, color: c.subtext }}>{item.sublabel}</Text> : null}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}
