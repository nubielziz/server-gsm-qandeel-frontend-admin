// PictureList: the pictures of a section in the order the shop shows them, as cards that can be dragged to a new place with a pointer or
// the keyboard (the drag itself is the banners' `SortableList`). The list reports a drop as "this picture was dropped on that one"; what
// the drop means is for the panel (`usePictureOrder`).
import type { HomeSectionImage } from '../../../types';
import { dragOffReason } from '../../banners/dragSupport';
import { SortableList } from '../../banners/SortableList';
import { PictureCard } from './PictureCard';

/** Dragging is always on in the panel: the dialog it sits in opens only for a role that may change the section. */
const NO_LOCK = { disabled: false } as const;

export interface PictureListProps {
  pictures: readonly HomeSectionImage[];
  onDrop: (activeId: number, overId: number) => void;
  onEdit: (picture: HomeSectionImage) => void;
  onDelete: (picture: HomeSectionImage) => void;
}

/** The list. */
export function PictureList({ pictures, onDrop, onEdit, onDelete }: PictureListProps) {
  const dragOff = dragOffReason(NO_LOCK);
  return (
    <SortableList
      items={pictures}
      noun="a picture"
      label="Section pictures"
      lock={NO_LOCK}
      onDrop={onDrop}
      className="space-y-2"
    >
      {pictures.map((picture, index) => (
        <PictureCard
          key={picture.id}
          picture={picture}
          place={index + 1}
          dragOff={dragOff}
          onEdit={() => onEdit(picture)}
          onDelete={() => onDelete(picture)}
        />
      ))}
    </SortableList>
  );
}
