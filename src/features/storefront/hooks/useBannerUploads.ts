// useBannerUploads: the files of the Upload banners zone, sent one after another. Each file becomes one banner (its title is made from the
// file name), and each has its own line: waiting, uploading, added or refused with the words that say why. A wrong type or a file over
// 2 MiB is refused here without a request; everything else (too small, animated, the 12 banners) is the server's call.
import { useCallback, useRef, useState } from 'react';
import { toast } from '@/components/ui';
import { imageProblem } from '../lib/listingForm';
import { ratioIsOff, refusalWords, titleFromFileName } from '../lib/homeBanners';
import { useCreateHomeBanner } from './useHomeBannerMutations';

/** One file of a run: where it is and, once it ended, what happened. */
export type UploadItem = {
  key: number;
  name: string;
  state: 'waiting' | 'uploading' | 'done' | 'refused';
  /** The title of the new banner (done), or the reason (refused). */
  text?: string;
  /** Done, and the picture's shape is far from the recommended one. */
  cropped?: boolean;
};

/** The lines of the last run, whether one is running, `start` for new files and `clear` to forget the lines of a finished run. */
export function useBannerUploads() {
  const { mutateAsync } = useCreateHomeBanner();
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
          const banner = await mutateAsync({ file, title: titleFromFileName(file.name) });
          added += 1;
          change(line.key, {
            state: 'done',
            text: banner.title,
            cropped: ratioIsOff(banner.imageWidth, banner.imageHeight),
          });
        } catch (error) {
          change(line.key, { state: 'refused', text: refusalWords(error) });
        }
      }
      setBusy(false);
      if (added > 0) {
        toast({ kind: 'success', title: added === 1 ? 'Banner added' : `${added} banners added`, ttl: 2600 });
      }
    },
    [mutateAsync, change],
  );

  const clear = useCallback(() => setItems([]), []);
  return { items, busy, start, clear };
}
