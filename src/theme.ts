import { useColorScheme } from 'react-native';

const light = {
  bg: '#F4F5F8',
  card: '#FFFFFF',
  text: '#0F172A',
  subtext: '#64748B',
  border: '#E2E8F0',
  accent: '#2563EB',
  accentSoft: '#DBEAFE',
  heroBg: '#1E3A8A',
  heroText: '#FFFFFF',
  heroSub: '#BFDBFE',
  danger: '#DC2626',
  warning: '#B45309',
  warningBg: '#FEF3C7',
  success: '#15803D',
  barTrack: '#E2E8F0',
  chip: '#EEF2F7',
};

export type Colors = typeof light;

const dark: Colors = {
  bg: '#0B1020',
  card: '#151B2E',
  text: '#F1F5F9',
  subtext: '#94A3B8',
  border: '#26304A',
  accent: '#60A5FA',
  accentSoft: '#1E3A5F',
  heroBg: '#1D3A8A',
  heroText: '#FFFFFF',
  heroSub: '#BFDBFE',
  danger: '#F87171',
  warning: '#FBBF24',
  warningBg: '#3B2F12',
  success: '#4ADE80',
  barTrack: '#26304A',
  chip: '#1E2740',
};

export const CATEGORY_STYLE: Record<string, { emoji: string; color: string }> = {
  Food: { emoji: '🍽️', color: '#F97316' },
  'Stay/Hotel': { emoji: '🏨', color: '#8B5CF6' },
  Transport: { emoji: '🚕', color: '#EAB308' },
  Flights: { emoji: '✈️', color: '#0EA5E9' },
  Shopping: { emoji: '🛍️', color: '#EC4899' },
  Activities: { emoji: '🎟️', color: '#22C55E' },
  Other: { emoji: '📦', color: '#64748B' },
};

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };
