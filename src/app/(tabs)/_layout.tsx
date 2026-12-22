import { router, Tabs } from 'expo-router';
import { Pressable } from 'react-native';
import { Icon } from '../../components/ui';
import { useColors } from '../../theme';

function SettingsButton() {
  const c = useColors();
  return (
    <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel="Settings" style={{ marginHorizontal: 16 }}>
      <Icon name="gear" size={24} color={c.text} />
    </Pressable>
  );
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerRight: () => <SettingsButton />,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: c.bg },
        headerTitleStyle: { fontSize: 20, fontWeight: '700' },
        tabBarActiveTintColor: c.accent,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Days', tabBarIcon: ({ color }) => <Icon name="calendar" color={color} /> }}
      />
      <Tabs.Screen
        name="expenses"
        options={{ title: 'Expenses', tabBarIcon: ({ color }) => <Icon name="wallet" color={color} /> }}
      />
    </Tabs>
  );
}
