// PictureEditDialog: "Edit picture" (`PATCH /admin/home-sections/:id/images/:imageId`): the title and the link, in the banners' form
// (`TitleLinkDialog`). Only what changed is sent; an emptied link is sent as null. The server's refusal shows under the field it names.
import { useUpdateSectionPicture } from '../../../hooks/useSectionPictureMutations';
import type { HomeSection, HomeSectionImage } from '../../../types';
import { TitleLinkDialog } from '../../banners/TitleLinkDialog';

export interface PictureEditDialogProps {
  section: HomeSection;
  picture: HomeSectionImage;
  onClose: () => void;
}

/** The dialog for one picture. */
export function PictureEditDialog({ section, picture, onClose }: PictureEditDialogProps) {
  const update = useUpdateSectionPicture();
  return (
    <TitleLinkDialog
      heading="Edit picture"
      current={picture}
      onSave={(body) => update.mutateAsync({ section, picture, body })}
      onClose={onClose}
    />
  );
}
