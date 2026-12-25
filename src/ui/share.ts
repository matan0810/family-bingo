import { save } from './download';

/** By the phone's own sharing; saved as a file on a computer, or where files cannot be shared. */
export async function sharePicture(picture: Blob, name: string): Promise<'shared' | 'saved'> {
  const files = [new File([picture], name, { type: picture.type })];
  const phone = window.matchMedia('(pointer: coarse)').matches;
  if (phone && 'canShare' in navigator && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      return 'shared';
    } catch (e) {
      // Closed without choosing whom to send it to.
      if (e instanceof DOMException && e.name === 'AbortError') return 'shared';
    }
  }
  save(name, picture);
  return 'saved';
}
