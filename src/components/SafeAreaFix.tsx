import type { ReactNode } from 'react';

/** Native: safe areas already work. See SafeAreaFix.web.tsx. */
export function SafeAreaFix({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
