/** Native: nothing to clear; re-rendering is the retry. See recovery.web.ts. */
export const canReload = false;
export function reloadApp(): void {}
export async function resetAppFiles(): Promise<void> {}
/** True when the error means an app file could not be downloaded (stale version). */
export function isStaleFileError(_e: unknown): boolean {
  return false;
}
