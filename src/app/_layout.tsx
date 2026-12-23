import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Suspense } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { DialogHost } from '../components/dialog';
import { SafeAreaFix } from '../components/SafeAreaFix';
import { DataProvider } from '../data/DataContext';
import { StoreProvider } from '../data/StoreProvider';
import { useColors } from '../theme';

export const unstable_settings = { anchor: '(tabs)' };

function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator />
    </View>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useColors();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: c.accent, background: c.bg, card: c.card, text: c.text, border: c.border },
  };

  return (
    <SafeAreaFix>
    <ThemeProvider value={theme}>
      <StatusBar style="auto" />
      <AppErrorBoundary dark={scheme === 'dark'}>
      <Suspense fallback={<Loading />}>
        <StoreProvider>
          <DataProvider>
            <Stack screenOptions={{ headerTransparent: false, headerBackTitle: 'Back', contentStyle: { backgroundColor: c.bg } }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="stay/[id]" options={{ presentation: 'modal', title: 'Stay' }} />
              <Stack.Screen name="expense/[id]" options={{ presentation: 'modal', title: 'Expense' }} />
              <Stack.Screen name="country/[code]" options={{ title: '' }} />
              <Stack.Screen name="day/[date]" options={{ title: '' }} />
              <Stack.Screen name="timeline" options={{ title: 'Timeline' }} />
              <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            </Stack>
            <DialogHost />
          </DataProvider>
        </StoreProvider>
      </Suspense>
      </AppErrorBoundary>
    </ThemeProvider>
    </SafeAreaFix>
  );
}
