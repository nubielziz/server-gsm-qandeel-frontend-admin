// The actions on the pictures of a home section, each with the toast it shows. A picture is part of its section, so every change makes the
// list of sections stale (the section's row carries its pictures). The upload, edit and delete hooks leave a refusal to the part that
// called them; the order uses the server's own words in a toast. The same pattern as `useHomeBannerMutations`.
import { toast } from '@/components/ui';
import { useApiMutation } from '@/lib/query';
import type { Id } from '@/lib/api';
import {
  addHomeSectionImage,
  deleteHomeSectionImage,
  saveHomeSectionImageOrder,
  updateHomeSectionImage,
} from '../api';
import { refusalWords } from '../lib/homeBanners';
import type { HomeSection, HomeSectionImage, UpdateHomeSectionImageBody } from '../types';
import { HOME_SECTIONS_RESOURCE, staleResource } from './keys';

const NO_ERROR_TOAST = () => false as const;
const STALE = staleResource(HOME_SECTIONS_RESOURCE);

/** Adds one picture to a pictures section. The upload list shows the refusal of each file, and one toast sums the run up, so this one says nothing. */
export function useAddSectionPicture() {
  return useApiMutation({
    mutationFn: ({ sectionId, file, title }: { sectionId: Id; file: File; title: string }) =>
      addHomeSectionImage(sectionId, { file, title }),
    invalidates: STALE,
    errorNotification: NO_ERROR_TOAST,
  });
}

/** Saves the title and link of a picture. The dialog shows a refusal under the field it names. */
export function useUpdateSectionPicture() {
  return useApiMutation({
    mutationFn: ({
      section,
      picture,
      body,
    }: {
      section: HomeSection;
      picture: HomeSectionImage;
      body: UpdateHomeSectionImageBody;
    }) => updateHomeSectionImage(section.id, picture.id, body),
    invalidates: STALE,
    onSuccess: (updated, { picture }) => {
      const saved = updated.images.find((image) => image.id === picture.id) ?? picture;
      toast({ kind: 'success', title: 'Picture saved', body: saved.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/** Deletes a picture. The confirm dialog shows a refusal. */
export function useDeleteSectionPicture() {
  return useApiMutation({
    mutationFn: ({ section, picture }: { section: HomeSection; picture: HomeSectionImage }) =>
      deleteHomeSectionImage(section.id, picture.id),
    invalidates: STALE,
    onSuccess: (_result, { picture }) => {
      toast({ kind: 'success', title: 'Picture deleted', body: picture.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/**
 * Saves the order of a section's pictures in ONE call (`POST /admin/home-sections/:id/images/order`). It reads nothing again by itself:
 * `usePictureOrder` reads the list once after the last save. A refusal is a toast with the server's own words ("The pictures changed
 * meanwhile…").
 */
export function useSavePictureOrder() {
  return useApiMutation({
    mutationFn: ({ sectionId, ids }: { sectionId: Id; ids: readonly number[] }) =>
      saveHomeSectionImageOrder(sectionId, { ids: [...ids] }),
    errorNotification: (error) => ({ message: 'The order was not saved', description: refusalWords(error) }),
  });
}
