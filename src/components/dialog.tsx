import { Alert, type AlertButton } from 'react-native';

/** Native: the system alert. Web uses dialog.web.tsx (React Native's Alert does nothing on web). */
export function alert(title: string, message?: string, buttons?: AlertButton[]): void {
  Alert.alert(title, message, buttons);
}

export function DialogHost() {
  return null;
}
