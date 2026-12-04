// The actions on home sections, each with the toast it shows and the list it makes stale. The add, edit and delete hooks leave a refusal
// to the dialog that called them, which shows it under its field; the Shown switch and the order use the server's own toast. New routes
// beyond the map (the home sections feature, backend decision 089).
import { useCallback } from 'react';
import { useInvalidate } from '@refinedev/core';
import { toast } from '@/components/ui';
import { useApiMutation } from '@/lib/query';
import { createHomeSection, deleteHomeSection, saveHomeSectionOrder, updateHomeSection } from '../api';
import { refusalWords } from '../lib/homeBanners';
import type { CreateHomeSectionBody, HomeSection, UpdateHomeSectionBody } from '../types';
import { HOME_SECTIONS_RESOURCE, staleResource } from './keys';

const NO_ERROR_TOAST = () => false as const;
const STALE = staleResource(HOME_SECTIONS_RESOURCE);

/** Reads the list again (the order hook calls it once, after the last save of a run of drops). */
export function useHomeSectionsRefresh() {
  const invalidate = useInvalidate();
  return useCallback(
    () => invalidate({ resource: HOME_SECTIONS_RESOURCE, invalidates: ['list', 'many', 'detail'] }),
    [invalidate],
  );
}

/** Adds a section. The dialog shows the refusal under its field. */
export function useCreateHomeSection() {
  return useApiMutation({
    mutationFn: (body: CreateHomeSectionBody) => createHomeSection(body),
    invalidates: STALE,
    onSuccess: (created) => {
      toast({ kind: 'success', title: 'Section added', body: created.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/** Saves a section from its dialog. The dialog shows a refusal under the field it names. */
export function useUpdateHomeSection() {
  return useApiMutation({
    mutationFn: ({ section, body }: { section: HomeSection; body: UpdateHomeSectionBody }) =>
      updateHomeSection(section.id, body),
    invalidates: STALE,
    onSuccess: (updated) => {
      toast({ kind: 'success', title: 'Section saved', body: updated.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/** The Shown switch of a section. */
export function useSetSectionShown() {
  return useApiMutation({
    mutationFn: ({ section, shown }: { section: HomeSection; shown: boolean }) =>
      updateHomeSection(section.id, { isActive: shown }),
    invalidates: STALE,
    onSuccess: (updated, { shown }) => {
      toast({
        kind: 'success',
        title: shown ? 'Section shown on the home page' : 'Section hidden from the home page',
        body: updated.title,
        ttl: 2400,
      });
    },
  });
}

/** Deletes a section. The confirm dialog shows a refusal. */
export function useDeleteHomeSection() {
  return useApiMutation({
    mutationFn: (section: HomeSection) => deleteHomeSection(section.id),
    invalidates: STALE,
    onSuccess: (_result, section) => {
      toast({ kind: 'success', title: 'Section deleted', body: section.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/**
 * Saves the order of all sections in ONE call (`POST /admin/home-sections/order`). It reads nothing again by itself: `useSectionOrder`
 * reads the list once after the last save. A refusal is a toast with the server's own words ("The sections changed meanwhile…").
 */
export function useSaveSectionOrder() {
  return useApiMutation({
    mutationFn: (ids: readonly number[]) => saveHomeSectionOrder({ ids: [...ids] }),
    errorNotification: (error) => ({ message: 'The order was not saved', description: refusalWords(error) }),
  });
}
