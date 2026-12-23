export const canReload = true;

export function reloadApp(): void {
  location.reload();
}

/**
 * Remove the offline copy of the app's files (service worker + caches) and reload,
 * so the latest version downloads fresh. Your trips and expenses (IndexedDB) are not touched.
 */
export async function resetAppFiles(): Promise<void> {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
    const keys = (await caches?.keys()) ?? [];
    await Promise.all(keys.filter((k) => k.startsWith('days-abroad-')).map((k) => caches.delete(k)));
  } finally {
    location.reload();
  }
}

export function isStaleFileError(e: unknown): boolean {
  const msg = String((e as any)?.message ?? e);
  return /loading (css )?chunk|dynamically imported module|importing a module script failed|failed to fetch/i.test(msg);
}
