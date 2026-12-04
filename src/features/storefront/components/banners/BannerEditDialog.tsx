// BannerEditDialog: "Edit banner" (`PATCH /admin/home-banners/:id`): the title and the link, in the form the pictures of a home section
// share (`TitleLinkDialog`). Only what changed is sent. The server's refusal shows under the field it names.
import { useUpdateHomeBanner } from '../../hooks/useHomeBannerMutations';
import type { HomeBanner } from '../../types';
import { TitleLinkDialog } from './TitleLinkDialog';

/** The dialog for one banner. */
export function BannerEditDialog({ banner, onClose }: { banner: HomeBanner; onClose: () => void }) {
  const update = useUpdateHomeBanner();
  return (
    <TitleLinkDialog
      heading="Edit banner"
      current={banner}
      onSave={(body) => update.mutateAsync({ banner, body })}
      onClose={onClose}
    />
  );
}
