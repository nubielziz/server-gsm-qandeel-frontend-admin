// BannerList: the banners in the order the shop shows them, as cards that can be dragged to a new place with a pointer or the keyboard
// (space or enter on the grip, the arrow keys, space or enter to drop, escape to cancel). The list reports a drop as "this banner was dropped on
// that one"; what the drop means is for the tab (`useBannerOrder`). Same sensors as the Product / Services views (decision 038).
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
import { useMemo } from 'react';
import type { HomeBanner } from '../../types';
import { BannerCard } from './BannerCard';
import {
  DRAG_INSTRUCTIONS,
  POINTER_DISTANCE,
  dragAnnouncements,
  restrictToVerticalAxis,
} from './dragSupport';

export interface BannerListProps {
  banners: readonly HomeBanner[];
  /** `disabled` and the reason for `storefront:update`; the same reason is the grips' title. */
  lock: { disabled: boolean; title?: string };
  onDrop: (activeId: number, overId: number) => void;
  onEdit: (banner: HomeBanner) => void;
  onDelete: (banner: HomeBanner) => void;
}

/** The list. */
export function BannerList({ banners, lock, onDrop, onEdit, onDelete }: BannerListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: POINTER_DISTANCE } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = banners.map((banner) => banner.id);
  const announcements = useMemo(
    () =>
      dragAnnouncements((id) => {
        const at = banners.findIndex((banner) => banner.id === id);
        return at < 0 ? undefined : { title: banners[at].title, place: at + 1 };
      }, banners.length),
    [banners],
  );
  const dragOff = lock.disabled ? (lock.title ?? 'You cannot change the order') : null;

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
      accessibility={{ announcements, screenReaderInstructions: DRAG_INSTRUCTIONS }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2.5" aria-label="Home banners">
          {banners.map((banner, index) => (
            <BannerCard
              key={banner.id}
              banner={banner}
              place={index + 1}
              lock={lock}
              dragOff={dragOff}
              onEdit={() => onEdit(banner)}
              onDelete={() => onDelete(banner)}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
