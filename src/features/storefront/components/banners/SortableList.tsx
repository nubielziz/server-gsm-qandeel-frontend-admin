// SortableList: a list of cards or rows dragged to a new place with a pointer or the keyboard (same sensors as the Product / Services views).
// It owns the drag context; it reports a drop as "this item was dropped on that one" and the screen decides what that means.
// Each child is an `<li>` that calls `useSortable` with the item's id and draws a `DragHandle`.
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useMemo, type ReactNode } from 'react';
import { cx } from '@/components/ui';
import { dragAnnouncements, dragInstructions, POINTER_DISTANCE, restrictToVerticalAxis } from './dragSupport';

export interface SortableListProps {
  /** The items in their current order; `title` is what the screen reader says for each. */
  items: readonly { id: number; title: string }[];
  /** What an item is called in the screen reader's instructions, with its article: "a banner", "a section". */
  noun: string;
  /** The accessible name of the list. */
  label: string;
  /** `disabled` and the reason for the permission that changes the order; dragging is off while it is disabled. */
  lock: { disabled: boolean; title?: string };
  onDrop: (activeId: number, overId: number) => void;
  /** Classes of the `<ul>`; the default spaces the cards. */
  className?: string;
  children: ReactNode;
}

/** The list. */
export function SortableList({ items, noun, label, lock, onDrop, className, children }: SortableListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: POINTER_DISTANCE } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map((item) => item.id);
  const announcements = useMemo(
    () =>
      dragAnnouncements((id) => {
        const at = items.findIndex((item) => item.id === id);
        return at < 0 ? undefined : { title: items[at].title, place: at + 1 };
      }, items.length),
    [items],
  );
  const instructions = useMemo(() => dragInstructions(noun), [noun]);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    // The grips are off without the permission, so no drag starts; this keeps a stray drop from sending a request anyway.
    if (!lock.disabled && over && over.id !== active.id) onDrop(Number(active.id), Number(over.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions: instructions }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className={cx('space-y-2.5', className)} aria-label={label}>
          {children}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
