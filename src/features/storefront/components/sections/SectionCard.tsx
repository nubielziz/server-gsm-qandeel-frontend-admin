// SectionCard: one section of the Home sections list: a grip to drag it, its place, the title with its kind, the source line, the limit, the
// hint when the shop will leave it out, the Shown switch and Edit and Delete. Needs a SortableContext above it. Reduced motion: it jumps.
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Badge, Button, cx, Icon, Switch } from '@/components/ui';
import { useSetSectionShown } from '../../hooks/useHomeSectionMutations';
import { kindLabel, LEFT_OUT_WORDS, limitLine, shopLeavesOut, sourceLine } from '../../lib/homeSections';
import { DURATION_BASE, EASE_GLIDE, prefersReducedMotion } from '@/lib/motion';
import type { HomeSection } from '../../types';
import { DragHandle } from '../banners/DragHandle';

export interface SectionCardProps {
  section: HomeSection;
  /** The 1-based place in the list. */
  place: number;
  /** `disabled` and the reason for `storefront:update`: the switch, Edit and Delete wait for it. */
  lock: { disabled: boolean; title?: string };
  /** Why dragging is off (the grip's title), or null when it is on. */
  dragOff: string | null;
  onEdit: () => void;
  onDelete: () => void;
}

/** The card. */
export function SectionCard({ section, place, lock, dragOff, onEdit, onDelete }: SectionCardProps) {
  const reduced = prefersReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: section.id,
      disabled: dragOff !== null,
      // With null the library neither moves cards with a transition nor animates the drop into place.
      transition: reduced ? null : { duration: DURATION_BASE, easing: EASE_GLIDE },
    });
  const setShown = useSetSectionShown();
  const limit = limitLine(section);

  return (
    <li
      ref={setNodeRef}
      aria-label={section.title}
      className={cx(
        'panel flex flex-wrap items-center gap-x-3 gap-y-2 p-3',
        isDragging && 'relative z-10 bg-surface shadow-pop',
      )}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className="flex items-center gap-1.5">
        <DragHandle
          name={section.title}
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
      <div className="min-w-[12rem] flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-sm font-semibold">{section.title}</h3>
          <Badge tone="neutral">{kindLabel(section.kind)}</Badge>
        </div>
        <p className="mt-0.5 text-xs text-ink3">{sourceLine(section)}</p>
        {limit && <p className="text-xs text-ink3">{limit}</p>}
        {shopLeavesOut(section) && (
          <p className="mt-1 flex items-center gap-1 text-xs text-warn-fg">
            <Icon name="alert" className="ic-xs flex-none" />
            {LEFT_OUT_WORDS}
          </p>
        )}
      </div>
      <div className="flex w-20 items-center gap-2">
        <Switch
          checked={section.isActive}
          label={`Show ${section.title} on the home page`}
          disabled={lock.disabled || setShown.isPending}
          title={lock.title}
          onChange={(shown) => setShown.mutate({ section, shown })}
        />
        <span className={cx('text-xs font-medium', section.isActive ? 'text-good-fg' : 'text-ink3')}>
          {section.isActive ? 'Shown' : 'Hidden'}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" aria-label={`Edit ${section.title}`} {...lock} onClick={onEdit}>
          <Icon name="edit" className="ic-xs" />
          Edit
        </Button>
        <Button
          size="sm"
          variant="danger"
          aria-label={`Delete ${section.title}`}
          {...lock}
          onClick={onDelete}
        >
          Delete
        </Button>
      </div>
    </li>
  );
}
