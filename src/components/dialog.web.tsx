import { useSyncExternalStore } from 'react';
import { Modal, Pressable, Text, View, type AlertButton } from 'react-native';
import { radius, space, useColors } from '../theme';

interface Dialog {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
}

let queue: Dialog[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Web stand-in for Alert.alert: an in-app dialog styled like the rest of the app. */
export function alert(title: string, message?: string, buttons?: AlertButton[]): void {
  queue = [...queue, { id: nextId++, title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] }];
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
const current = () => queue[0];

function press(b?: AlertButton) {
  queue = queue.slice(1);
  emit();
  b?.onPress?.();
}

export function DialogHost() {
  const c = useColors();
  const d = useSyncExternalStore(subscribe, current, current);
  if (!d) return null;

  const cancel = d.buttons.find((b) => b.style === 'cancel');
  const stacked = d.buttons.length > 2 || d.buttons.some((b) => (b.text ?? '').length > 14);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => press(cancel)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <View
          role="alertdialog"
          aria-label={d.title}
          style={{ width: '100%', maxWidth: 320, backgroundColor: c.card, borderRadius: radius.lg, overflow: 'hidden' }}
        >
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: c.text, textAlign: 'center' }}>{d.title}</Text>
            {!!d.message && <Text style={{ fontSize: 14, color: c.subtext, textAlign: 'center', lineHeight: 20 }}>{d.message}</Text>}
          </View>
          <View style={{ flexDirection: stacked ? 'column' : 'row', borderTopWidth: 1, borderColor: c.border }}>
            {d.buttons.map((b, i) => (
              <Pressable
                key={i}
                onPress={() => press(b)}
                style={({ pressed }) => ({
                  flex: stacked ? undefined : 1,
                  paddingVertical: 13,
                  alignItems: 'center',
                  backgroundColor: pressed ? c.chip : 'transparent',
                  borderColor: c.border,
                  borderLeftWidth: !stacked && i > 0 ? 1 : 0,
                  borderTopWidth: stacked && i > 0 ? 1 : 0,
                })}
              >
                <Text
                  style={{
                    fontSize: 17,
                    color: b.style === 'destructive' ? c.danger : c.accent,
                    fontWeight: b.style === 'cancel' ? '400' : '600',
                  }}
                >
                  {b.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
