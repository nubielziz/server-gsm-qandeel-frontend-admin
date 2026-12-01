// BannerDeleteDialog: the confirm step of Delete (`DELETE /admin/home-banners/:id`). It says what happens before the button, as the
// destructive dialogs of the console do. The picture file itself stays on the server.
import { ConfirmDialog } from '@/components/ui';
import { useDeleteHomeBanner } from '../../hooks/useHomeBannerMutations';
import type { HomeBanner } from '../../types';

/** Asks before a banner leaves the home page for good. */
export function BannerDeleteDialog({ banner, onClose }: { banner: HomeBanner; onClose: () => void }) {
  const remove = useDeleteHomeBanner();
  return (
    <ConfirmDialog
      open
      kind="danger"
      title="Delete this banner?"
      confirm="Delete banner"
      onClose={onClose}
      body={
        <>
          “{banner.title}” leaves the shop's home page and its place in the list. You cannot undo this; you
          can upload the picture again.
        </>
      }
      onConfirm={async () => {
        await remove.mutateAsync(banner);
      }}
    />
  );
}
