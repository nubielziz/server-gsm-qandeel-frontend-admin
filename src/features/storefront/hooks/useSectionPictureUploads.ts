// useSectionPictureUploads: the files of a pictures section's upload zone, sent one after another (`useUploadRun`). Each file becomes one
// picture of the section (its title is made from the file name, and it has no link), and goes last. The server answers the whole section;
// the new picture is its last one. Everything the server refuses (too small, animated, the 6 pictures) shows in the file's line.
import { useCallback } from 'react';
import type { Id } from '@/lib/api';
import { picturesAddedWords } from '../lib/homeSections';
import { useAddSectionPicture } from './useSectionPictureMutations';
import { useUploadRun } from './useUploadRun';

/** The lines of the last run, whether one is running, `start` for new files and `clear` to forget the lines of a finished run. */
export function useSectionPictureUploads(sectionId: Id) {
  const { mutateAsync } = useAddSectionPicture();
  const send = useCallback(
    async (file: File, title: string) => {
      const section = await mutateAsync({ sectionId, file, title });
      const added = section.images.at(-1);
      return {
        title: added?.title ?? title,
        imageWidth: added?.imageWidth ?? 0,
        imageHeight: added?.imageHeight ?? 0,
      };
    },
    [mutateAsync, sectionId],
  );
  return useUploadRun({ send, fallbackTitle: 'Picture', addedWords: picturesAddedWords });
}
