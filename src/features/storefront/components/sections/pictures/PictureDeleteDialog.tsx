// PictureDeleteDialog: the confirm step of Delete (`DELETE /admin/home-sections/:id/images/:imageId`). It says what happens before the
// button. The picture file itself stays on the server.
import { ConfirmDialog } from '@/components/ui';
import { useDeleteSectionPicture } from '../../../hooks/useSectionPictureMutations';
import type { HomeSection, HomeSectionImage } from '../../../types';

export interface PictureDeleteDialogProps {
  section: HomeSection;
  picture: HomeSectionImage;
  onClose: () => void;
}

/** Asks before a picture leaves its section for good. */
export function PictureDeleteDialog({ section, picture, onClose }: PictureDeleteDialogProps) {
  const remove = useDeleteSectionPicture();
  return (
    <ConfirmDialog
      open
      kind="danger"
      title="Delete this picture?"
      confirm="Delete picture"
      onClose={onClose}
      body={
        <>
          “{picture.title}” leaves the section and the shop's home page. You cannot undo this; you can upload
          the picture again.
        </>
      }
      onConfirm={async () => {
        await remove.mutateAsync({ section, picture });
      }}
    />
  );
}
