// SectionPictures: the pictures of a pictures section, in the section's edit dialog: a counter ("2 of 6 pictures"), the upload zone of the
// banners (drag and drop or a file button, several files at once, one line per file), and the pictures as cards in the staff's order
// (Edit, Delete, drag to reorder). Each action is saved at once, apart from the dialog's own Save button, which keeps the title.
// The panel reads the section as the list holds it now, so it shows each change as soon as the list is read again.
import { useState } from 'react';
import { useSectionPictureUploads } from '../../hooks/useSectionPictureUploads';
import { usePictureOrder } from '../../hooks/usePictureOrder';
import { PICTURE_UPLOAD_WORDS, picturesCounterWords, PICTURES_SAVED_WORDS } from '../../lib/homeSections';
import { MAX_SECTION_IMAGES, type HomeSection, type HomeSectionImage } from '../../types';
import { BannerUpload } from '../banners/BannerUpload';
import { BannerUploadList } from '../banners/BannerUploadList';
import { PictureDeleteDialog } from './pictures/PictureDeleteDialog';
import { PictureEditDialog } from './pictures/PictureEditDialog';
import { PictureList } from './pictures/PictureList';

/** The panel is in a dialog that opens only for a role that may change the section, so no control waits for a permission here. */
const NO_LOCK = { disabled: false } as const;

type Dialog = { kind: 'edit' | 'delete'; picture: HomeSectionImage };

export interface SectionPicturesProps {
  /** The pictures section whose pictures the panel shows, as the list holds it now. */
  section: HomeSection;
}

/** The panel. */
export function SectionPictures({ section }: SectionPicturesProps) {
  const uploads = useSectionPictureUploads(section.id);
  const { list, drop } = usePictureOrder(section);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  return (
    // A dialog opened from here sends its submit up through the portal to the section dialog's form, which would save the section too.
    <div className="space-y-3" onSubmit={(event) => event.stopPropagation()}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="label !mb-0">Pictures</p>
          <p className="text-xs tabular-nums text-ink3" aria-live="polite">
            {picturesCounterWords(list.length)}
          </p>
        </div>
        <p className="hint">{PICTURES_SAVED_WORDS}</p>
      </div>
      <BannerUpload
        count={list.length}
        max={MAX_SECTION_IMAGES}
        words={PICTURE_UPLOAD_WORDS}
        busy={uploads.busy}
        lock={NO_LOCK}
        onFiles={(files) => void uploads.start(files)}
      />
      <BannerUploadList items={uploads.items} busy={uploads.busy} onClear={uploads.clear} />
      {list.length > 0 && (
        <PictureList
          pictures={list}
          onDrop={drop}
          onEdit={(picture) => setDialog({ kind: 'edit', picture })}
          onDelete={(picture) => setDialog({ kind: 'delete', picture })}
        />
      )}
      {dialog?.kind === 'edit' && (
        <PictureEditDialog section={section} picture={dialog.picture} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'delete' && (
        <PictureDeleteDialog section={section} picture={dialog.picture} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}
