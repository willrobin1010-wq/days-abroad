import { Component, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { canReload, isStaleFileError, reloadApp, resetAppFiles } from '../lib/recovery';

interface State {
  error: unknown;
}

const RELOAD_KEY = 'days-abroad:auto-reload';

/**
 * Shows what went wrong instead of a blank screen, with ways to recover.
 * Web: if an app file from an older version is missing, reload once automatically.
 */
export class AppErrorBoundary extends Component<{ children: ReactNode; dark: boolean }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error };
  }

  componentDidCatch(error: unknown) {
    if (canReload && isStaleFileError(error) && typeof sessionStorage !== 'undefined' && !sessionStorage.getItem(RELOAD_KEY)) {
      sessionStorage.setItem(RELOAD_KEY, '1');
      reloadApp();
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const dark = this.props.dark;
    const fg = dark ? '#F1F5F9' : '#0F172A';
    const sub = dark ? '#94A3B8' : '#64748B';
    const btn = (title: string, onPress: () => void, primary = false) => (
      <Pressable
        onPress={onPress}
        style={{ backgroundColor: primary ? '#2563EB' : dark ? '#1E2740' : '#EEF2F7', borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}
      >
        <Text style={{ color: primary ? '#fff' : fg, fontSize: 16, fontWeight: '600' }}>{title}</Text>
      </Pressable>
    );
    return (
      <ScrollView style={{ flex: 1, backgroundColor: dark ? '#0B1020' : '#F4F5F8' }} contentContainerStyle={{ padding: 24, paddingTop: 96, gap: 16 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: fg }}>{"Days Abroad couldn't start"}</Text>
        <Text style={{ fontSize: 16, color: sub, lineHeight: 22 }}>
          Your trips and expenses are safe: they are stored separately and are not affected by these buttons.
        </Text>
        <View style={{ gap: 12 }}>
          {btn('Try again', () => (canReload ? reloadApp() : this.setState({ error: null })), true)}
          {canReload && btn('Download the app again', () => void resetAppFiles())}
        </View>
        <Text selectable style={{ fontSize: 13, color: sub, marginTop: 16 }}>
          Details: {String((error as any)?.message ?? error)}
        </Text>
      </ScrollView>
    );
  }
}
