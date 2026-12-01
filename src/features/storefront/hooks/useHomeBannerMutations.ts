// The actions on home banners, each with the toast it shows and the list it makes stale. The add, edit, replace and delete hooks leave a
// refusal to the part that called them, which shows it under its field or in its own line; the Shown switch and the order use the
// server's own toast. New routes beyond the map (the home banners feature).
import { useCallback } from 'react';
import { useInvalidate } from '@refinedev/core';
import { toast } from '@/components/ui';
import { useApiMutation } from '@/lib/query';
import {
  createHomeBanner,
  deleteHomeBanner,
  replaceHomeBannerImage,
  saveHomeBannerOrder,
  updateHomeBanner,
} from '../api';
import { refusalWords } from '../lib/homeBanners';
import type { CreateHomeBannerInput, HomeBanner, UpdateHomeBannerBody } from '../types';
import { HOME_BANNERS_RESOURCE, staleResource } from './keys';

const NO_ERROR_TOAST = () => false as const;
const STALE = staleResource(HOME_BANNERS_RESOURCE);

/** Reads the list again (the order hook calls it once, after the last save of a run of drops). */
export function useHomeBannersRefresh() {
  const invalidate = useInvalidate();
  return useCallback(
    () => invalidate({ resource: HOME_BANNERS_RESOURCE, invalidates: ['list', 'many', 'detail'] }),
    [invalidate],
  );
}

/** Adds one banner. The upload list shows the refusal of each file, and one toast sums the run up, so this one says nothing. */
export function useCreateHomeBanner() {
  return useApiMutation({
    mutationFn: (input: CreateHomeBannerInput) => createHomeBanner(input),
    invalidates: STALE,
    errorNotification: NO_ERROR_TOAST,
  });
}

/** Saves the title and link of a banner. The dialog shows a refusal under the field it names. */
export function useUpdateHomeBanner() {
  return useApiMutation({
    mutationFn: ({ banner, body }: { banner: HomeBanner; body: UpdateHomeBannerBody }) =>
      updateHomeBanner(banner.id, body),
    invalidates: STALE,
    onSuccess: (updated) => {
      toast({ kind: 'success', title: 'Banner saved', body: updated.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/** The Shown switch of a banner. */
export function useSetBannerShown() {
  return useApiMutation({
    mutationFn: ({ banner, shown }: { banner: HomeBanner; shown: boolean }) =>
      updateHomeBanner(banner.id, { isActive: shown }),
    invalidates: STALE,
    onSuccess: (updated, { shown }) => {
      toast({
        kind: 'success',
        title: shown ? 'Banner shown on the home page' : 'Banner hidden from the home page',
        body: updated.title,
        ttl: 2400,
      });
    },
  });
}

/** Replaces the picture of a banner. The card shows the server's refusal under its buttons. */
export function useReplaceBannerImage() {
  return useApiMutation({
    mutationFn: ({ banner, file }: { banner: HomeBanner; file: File }) =>
      replaceHomeBannerImage(banner.id, file),
    invalidates: STALE,
    onSuccess: (updated) => {
      toast({ kind: 'success', title: 'Picture replaced', body: updated.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/** Deletes a banner. The confirm dialog shows a refusal. */
export function useDeleteHomeBanner() {
  return useApiMutation({
    mutationFn: (banner: HomeBanner) => deleteHomeBanner(banner.id),
    invalidates: STALE,
    onSuccess: (_result, banner) => {
      toast({ kind: 'success', title: 'Banner deleted', body: banner.title, ttl: 2600 });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/**
 * Saves the order of all banners in ONE call (`POST /admin/home-banners/order`). It reads nothing again by itself: `useBannerOrder` reads
 * the list once after the last save. A refusal is a toast with the server's own words ("The banners changed meanwhile…").
 */
export function useSaveBannerOrder() {
  return useApiMutation({
    mutationFn: (ids: readonly number[]) => saveHomeBannerOrder({ ids: [...ids] }),
    errorNotification: (error) => ({ message: 'The order was not saved', description: refusalWords(error) }),
  });
}
