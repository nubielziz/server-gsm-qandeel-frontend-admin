// PickedServices: the services picked on a hand-picked section, as rows that can be dragged into order (the banners' drag pattern, with a
// pointer or the keyboard) and removed. A row says "Not on sale" when the shop cannot sell the service now; that is only known for a service
// already saved on the section. The whole list is sent when the dialog is saved.
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Badge, Button, cx, Icon, TypeTag } from '@/components/ui';
import { DURATION_BASE, EASE_GLIDE, prefersReducedMotion } from '@/lib/motion';
import { TYPE_LABEL } from '@/lib/serviceTypes';
import { dropIndexes, moveWithin } from '../../lib/homeBanners';
import { removePick, type PickedService } from '../../lib/homeSections';
import { DragHandle } from '../banners/DragHandle';
import { SortableList } from '../banners/SortableList';

/** Dragging is always on in the dialog: the dialog opens only for a role that may change the section. */
const NO_LOCK = { disabled: false } as const;

function PickedRow({ pick, onRemove }: { pick: PickedService; onRemove: () => void }) {
  const reduced = prefersReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: pick.id,
      transition: reduced ? null : { duration: DURATION_BASE, easing: EASE_GLIDE },
    });
  return (
    <li
      ref={setNodeRef}
      aria-label={pick.name}
      className={cx(
        'flex items-center gap-2 rounded-md border border-line px-2 py-1.5 text-sm',
        isDragging && 'relative z-10 bg-surface shadow-pop',
      )}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <DragHandle
        name={pick.name}
        off={null}
        activatorRef={setActivatorNodeRef}
        attributes={attributes}
        listeners={listeners}
      />
      <span className="min-w-0 flex-1 truncate">{pick.name}</span>
      <TypeTag>{TYPE_LABEL[pick.type]}</TypeTag>
      {pick.categoryName && (
        <span className="hidden truncate text-xs text-ink3 sm:inline">{pick.categoryName}</span>
      )}
      {pick.onSale === false && (
        <Badge tone="warn" icon="alert">
          Not on sale
        </Badge>
      )}
      <Button size="sm" icon variant="ghost" aria-label={`Remove ${pick.name}`} onClick={onRemove}>
        <Icon name="x" className="ic-sm" />
      </Button>
    </li>
  );
}

export interface PickedServicesProps {
  picks: readonly PickedService[];
  onChange: (picks: PickedService[]) => void;
}

/** The picked list; empty, it says nothing is picked yet. */
export function PickedServices({ picks, onChange }: PickedServicesProps) {
  if (picks.length === 0) return <p className="text-sm text-ink3">No services picked yet.</p>;
  const drop = (activeId: number, overId: number) => {
    const at = dropIndexes(picks, activeId, overId);
    if (at) onChange(moveWithin(picks, at.from, at.to));
  };
  return (
    <SortableList
      items={picks.map((pick) => ({ id: pick.id, title: pick.name }))}
      noun="a service"
      label="Picked services"
      lock={NO_LOCK}
      onDrop={drop}
      className="space-y-1.5"
    >
      {picks.map((pick) => (
        <PickedRow key={pick.id} pick={pick} onRemove={() => onChange(removePick(picks, pick.id))} />
      ))}
    </SortableList>
  );
}
