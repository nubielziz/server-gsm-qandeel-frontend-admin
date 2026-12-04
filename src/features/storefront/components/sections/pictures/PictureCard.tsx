// PictureCard: one picture of a pictures section, in the staff's order: a grip to drag it, its place, the thumbnail (the banners' own), the
// title, the link or "No link", its size and the Edit and Delete buttons. Needs a SortableContext above it. Reduced motion: it jumps.
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, cx, Icon } from '@/components/ui';
import { DURATION_BASE, EASE_GLIDE, prefersReducedMotion } from '@/lib/motion';
import type { HomeSectionImage } from '../../../types';
import { BannerThumb } from '../../banners/BannerThumb';
import { DragHandle } from '../../banners/DragHandle';

export interface PictureCardProps {
  picture: HomeSectionImage;
  /** The 1-based place in the row. */
  place: number;
  /** Why dragging is off (the grip's title), or null when it is on. */
  dragOff: string | null;
  onEdit: () => void;
  onDelete: () => void;
}

/** The card. */
export function PictureCard({ picture, place, dragOff, onEdit, onDelete }: PictureCardProps) {
  const reduced = prefersReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: picture.id,
      disabled: dragOff !== null,
      // With null the library neither moves cards with a transition nor animates the drop into place.
      transition: reduced ? null : { duration: DURATION_BASE, easing: EASE_GLIDE },
    });

  return (
    <li
      ref={setNodeRef}
      aria-label={picture.title}
      className={cx(
        'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-line p-2',
        isDragging && 'relative z-10 bg-surface shadow-pop',
      )}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className="flex items-center gap-1.5">
        <DragHandle
          name={picture.title}
          off={dragOff}
          activatorRef={setActivatorNodeRef}
          attributes={attributes}
          listeners={listeners}
        />
        <span className="grid size-6 place-items-center rounded-full bg-sunken text-xs font-semibold tabular-nums text-ink2">
          <span className="sr-only">Position </span>
          {place}
        </span>
      </div>
      {/* The key: a picture that changed address starts over, also after the old one failed to load. */}
      <BannerThumb key={picture.imageUrl} banner={picture} className="w-28 sm:w-36" />
      <div className="min-w-[8rem] flex-1">
        <h4 className="truncate text-sm font-semibold">{picture.title}</h4>
        <p className="mt-0.5 truncate text-xs text-ink3">
          {picture.linkUrl ? (
            <>
              Links to <span className="mono text-ink2">{picture.linkUrl}</span>
            </>
          ) : (
            'No link'
          )}
        </p>
        <p className="mt-0.5 text-xs tabular-nums text-ink3">
          {picture.imageWidth} × {picture.imageHeight} px
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" aria-label={`Edit ${picture.title}`} onClick={onEdit}>
          <Icon name="edit" className="ic-xs" />
          Edit
        </Button>
        <Button size="sm" variant="danger" aria-label={`Delete ${picture.title}`} onClick={onDelete}>
          Delete
        </Button>
      </div>
    </li>
  );
}
