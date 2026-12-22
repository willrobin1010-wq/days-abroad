/**
 * Web versions of share.ts. On iPhone, the share sheet lets you "Save to Files",
 * AirDrop or mail the file; other browsers download it.
 * Call shareText straight from a tap (no await before it): Safari only allows
 * the share sheet during a user gesture.
 */
export async function shareText(filename: string, content: string, mimeType: string, _uti?: string): Promise<void> {
  const file = new File([content], filename, { type: mimeType });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return;
    } catch (e: any) {
      if (e?.name === 'AbortError') throw new ShareCancelled();
      // NotAllowedError (gesture expired) or anything else: fall back to a download.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export class ShareCancelled extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'ShareCancelled';
  }
}

/** Let the user pick a file and return its text, or null if cancelled. */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    // No "accept" filter: iOS sometimes greys out .json files when one is set.
    input.style.display = 'none';
    let done = false;
    const finish = (v: string | null) => {
      if (done) return;
      done = true;
      input.remove();
      resolve(v);
    };
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (!f) return finish(null);
      f.text().then(finish, (e) => {
        done = true;
        input.remove();
        reject(e);
      });
    });
    input.addEventListener('cancel', () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}
