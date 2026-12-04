// useBannerUploads: the files of the Upload banners zone, sent one after another (`useUploadRun`). Each file becomes one banner, titled from
// its file name; a picture far from the recommended shape is flagged "Will be cropped" in its line. Everything the server refuses (too small,
// animated, the 12 banners) shows in the file's line.
import { useCallback } from 'react';
import { ratioIsOff } from '../lib/homeBanners';
import { useCreateHomeBanner } from './useHomeBannerMutations';
import { useUploadRun } from './useUploadRun';

/** The toast's title after a run: "Banner added" or "3 banners added". */
const bannersAdded = (added: number) => (added === 1 ? 'Banner added' : `${added} banners added`);

/** The lines of the last run, whether one is running, `start` for new files and `clear` to forget the lines of a finished run. */
export function useBannerUploads() {
  const { mutateAsync } = useCreateHomeBanner();
  const send = useCallback((file: File, title: string) => mutateAsync({ file, title }), [mutateAsync]);
  return useUploadRun({ send, fallbackTitle: 'Banner', addedWords: bannersAdded, isCropped: ratioIsOff });
}
