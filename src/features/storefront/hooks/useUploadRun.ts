// useUploadRun: the files of an upload zone, sent one after another. Each file becomes one picture (its title is made from the file name),
// and each has its own line: waiting, uploading, added or refused with the words that say why. A wrong type or a file over 2 MiB is refused
// here without a request; everything else (too small, animated, a full list) is the server's call. The Home banners zone and the pictures of
// a home section run the same way and bring only what differs (`UploadRunOptions`).
import { useCallback, useRef, useState } from 'react';
import { toast } from '@/components/ui';
import { imageProblem } from '../lib/listingForm';
import { refusalWords, titleFromFileName } from '../lib/homeBanners';

/** One file of a run: where it is and, once it ended, what happened. */
export type UploadItem = {
  key: number;
  name: string;
  state: 'waiting' | 'uploading' | 'done' | 'refused';
  /** The title of the new picture (done), or the reason (refused). */
  text?: string;
  /** Done, and the picture's shape is far from the recommended one. */
  cropped?: boolean;
};

/** What a zone's run needs that differs between the banners and the pictures of a section. */
export type UploadRunOptions = {
  /** Sends one file with the title made from its name. It answers the picture it became. Keep it stable (`useCallback`). */
  send: (file: File, title: string) => Promise<{ title: string; imageWidth: number; imageHeight: number }>;
  /** The title when the file name leaves nothing to make one from ("Banner", "Picture"). */
  fallbackTitle: string;
  /** The title of the toast that sums a run up, for the number of files added (at least 1). Keep it stable. */
  addedWords: (added: number) => string;
  /** Whether the shop will crop a picture of this shape a lot, so its line says so. Left out: never. Keep it stable. */
  isCropped?: (width: number, height: number) => boolean;
};

/** The lines of the last run, whether one is running, `start` for new files and `clear` to forget the lines of a finished run. */
export function useUploadRun({ send, fallbackTitle, addedWords, isCropped }: UploadRunOptions) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const counter = useRef(0);

  const change = useCallback((key: number, patch: Partial<UploadItem>) => {
    setItems((all) => all.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const start = useCallback(
    async (files: readonly File[]) => {
      if (files.length === 0) return;
      const lines = files.map((file): UploadItem => {
        counter.current += 1;
        const stop = imageProblem(file);
        return stop
          ? { key: counter.current, name: file.name, state: 'refused', text: stop }
          : { key: counter.current, name: file.name, state: 'waiting' };
      });
      setItems(lines);
      setBusy(true);
      let added = 0;
      for (const [index, line] of lines.entries()) {
        if (line.state === 'refused') continue;
        change(line.key, { state: 'uploading' });
        try {
          const file = files[index];
          const picture = await send(file, titleFromFileName(file.name, fallbackTitle));
          added += 1;
          change(line.key, {
            state: 'done',
            text: picture.title,
            cropped: isCropped?.(picture.imageWidth, picture.imageHeight) ?? false,
          });
        } catch (error) {
          change(line.key, { state: 'refused', text: refusalWords(error) });
        }
      }
      setBusy(false);
      if (added > 0) toast({ kind: 'success', title: addedWords(added), ttl: 2600 });
    },
    [send, fallbackTitle, addedWords, isCropped, change],
  );

  const clear = useCallback(() => setItems([]), []);
  return { items, busy, start, clear };
}
