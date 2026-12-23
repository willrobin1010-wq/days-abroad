import { useEffect, useState, type ReactNode } from 'react';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';

/**
 * Web: provide the iPhone's real safe-area insets (notch / Dynamic Island, home bar)
 * to the headers and tab bar.
 *
 * The library's web provider clamps the insets to its own box and can report 0 in an
 * iPhone Home Screen app, which put the header under the status bar. Here the values
 * come straight from CSS env(safe-area-inset-*), re-read on every resize/rotation.
 * (--sa-* variables exist only so tests can simulate a notch in a desktop browser.)
 */
function readInsets(el: HTMLElement): EdgeInsets {
  const s = getComputedStyle(el);
  const px = (v: string) => Math.max(0, Math.round(parseFloat(v) || 0));
  return { top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom), left: px(s.paddingLeft) };
}

const same = (a: EdgeInsets, b: EdgeInsets) => a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;

export function SafeAreaFix({ children }: { children: ReactNode }) {
  const [insets, setInsets] = useState<EdgeInsets | null>(null);

  useEffect(() => {
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText =
      'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding-top:var(--sa-top,env(safe-area-inset-top,0px));padding-right:var(--sa-right,env(safe-area-inset-right,0px));' +
      'padding-bottom:var(--sa-bottom,env(safe-area-inset-bottom,0px));padding-left:var(--sa-left,env(safe-area-inset-left,0px));';
    document.body.appendChild(el);
    const update = () => {
      const next = readInsets(el);
      setInsets((prev) => (prev && same(prev, next) ? prev : next));
    };
    update();
    // iOS can settle env() values a moment after launch or rotation.
    const timers = [50, 300, 1000].map((ms) => setTimeout(update, ms));
    const later = () => setTimeout(update, 300);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', later);
    document.addEventListener('visibilitychange', update);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', later);
      document.removeEventListener('visibilitychange', update);
      el.remove();
    };
  }, []);

  if (!insets) return <>{children}</>;
  return <SafeAreaInsetsContext.Provider value={insets}>{children}</SafeAreaInsetsContext.Provider>;
}
