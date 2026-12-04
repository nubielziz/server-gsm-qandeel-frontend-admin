// BannerList: the banners in the order the shop shows them, as cards that can be dragged to a new place with a pointer or the keyboard
// (the drag itself is `SortableList`). The list reports a drop as "this banner was dropped on that one"; what the drop means is for the
// tab (`useBannerOrder`).
import type { HomeBanner } from '../../types';
import { BannerCard } from './BannerCard';
import { dragOffReason } from './dragSupport';
import { SortableList } from './SortableList';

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
  const dragOff = dragOffReason(lock);
  return (
    <SortableList items={banners} noun="a banner" label="Home banners" lock={lock} onDrop={onDrop}>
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
    </SortableList>
  );
}
