// The pieces of dragging a banner that are plain data: the screen reader's words in English, the rule that a card moves up and down
// only, and how far a pointer must move before a press on the grip becomes a drag. The same words as the Product / Services views
// (decision 038); the features do not share code, so the few lines are kept here. The library draws nothing: the card is BannerCard.
// The home sections and their picked services drag the same way and read these pieces too.
import type { Announcements, Modifier, ScreenReaderInstructions, UniqueIdentifier } from '@dnd-kit/core';

/** What the grip's description tells a screen reader user before an item (`noun`: a banner, a section, a service) is picked up. */
export function dragInstructions(noun: string): ScreenReaderInstructions {
  return {
    draggable: `To pick up ${noun}, press space or enter on its grip. Use the up and down arrow keys to move it, then space or enter to drop it. Press escape to cancel.`,
  };
}

/** What a banner (or a section, or a service) is called and where it stands in the list (1-based). */
export type BannerInfo = { title: string; place: number };

/** The live-region sentences of a drag, naming the item and its place among `count` items. `info` finds an item by the id the library holds. */
export function dragAnnouncements(
  info: (id: UniqueIdentifier) => BannerInfo | undefined,
  count: number,
): Announcements {
  const where = (banner: BannerInfo) => `position ${banner.place} of ${count}`;
  return {
    onDragStart({ active }) {
      const banner = info(active.id);
      return banner ? `Picked up ${banner.title}, ${where(banner)}.` : undefined;
    },
    onDragOver({ active, over }) {
      const banner = info(active.id);
      const target = over ? info(over.id) : undefined;
      if (!banner || !target || over?.id === active.id) return undefined;
      return `${banner.title} is over ${target.title}, ${where(target)}.`;
    },
    onDragEnd({ active, over }) {
      const banner = info(active.id);
      const target = over ? info(over.id) : undefined;
      if (!banner) return undefined;
      return target && over?.id !== active.id
        ? `${banner.title} dropped at ${where(target)}.`
        : `${banner.title} dropped where it was, ${where(banner)}.`;
    },
    onDragCancel({ active }) {
      const banner = info(active.id);
      return banner ? `Dragging cancelled. ${banner.title} is back at ${where(banner)}.` : undefined;
    },
  };
}

/** A card moves up and down only, never sideways. */
export const restrictToVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** How far a pointer must move (px) before a press on the grip becomes a drag, so a plain click on it does nothing. */
export const POINTER_DISTANCE = 6;

/** Why dragging is off for a list whose changes need a permission (the grips' title), or null when it is on. */
export function dragOffReason(lock: { disabled: boolean; title?: string }): string | null {
  return lock.disabled ? (lock.title ?? 'You cannot change the order') : null;
}
