// BannerCard: one banner of the Home banners list: a grip to drag it to a new place, its place in the list, the picture at the shop's shape,
// the title and link, the Shown switch and the buttons. The grip is the only part that starts a drag, so the rest of the card stays
// clickable and its text selectable. Needs a SortableContext above it. Reduced motion: the card jumps, with no transition.
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Badge, cx, Switch } from '@/components/ui';
import { useSetBannerShown } from '../../hooks/useHomeBannerMutations';
import { CROPPED_WORDS, ratioIsOff } from '../../lib/homeBanners';
import { DURATION_BASE, EASE_GLIDE, prefersReducedMotion } from '@/lib/motion';
import type { HomeBanner } from '../../types';
import { BannerActions } from './BannerActions';
import { BannerThumb } from './BannerThumb';

/** Six dots, the usual grip. */
function Grip() {
  return (
    <svg viewBox="0 0 16 16" className="ic-sm" aria-hidden="true" fill="currentColor">
      {[4, 8, 12].flatMap((y) => [5.5, 10.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" />))}
    </svg>
  );
}

export interface BannerCardProps {
  banner: HomeBanner;
  /** The 1-based place in the list. */
  place: number;
  /** `disabled` and the reason for `storefront:update`: the switch, Edit, Replace image and Delete wait for it. */
  lock: { disabled: boolean; title?: string };
  /** Why dragging is off (the grip's title), or null when it is on. */
  dragOff: string | null;
  onEdit: () => void;
  onDelete: () => void;
}

/** The card. */
export function BannerCard({ banner, place, lock, dragOff, onEdit, onDelete }: BannerCardProps) {
  const off = dragOff !== null;
  const reduced = prefersReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: banner.id,
      disabled: off,
      // With null the library neither moves cards with a transition nor animates the drop into place.
      transition: reduced ? null : { duration: DURATION_BASE, easing: EASE_GLIDE },
    });
  const setShown = useSetBannerShown();

  return (
    <li
      ref={setNodeRef}
      aria-label={banner.title}
      className={cx(
        'panel flex flex-wrap items-center gap-x-3 gap-y-2 p-3',
        isDragging && 'relative z-10 bg-surface shadow-pop',
      )}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...(off ? { disabled: true } : { ...attributes, ...listeners })}
          aria-label={`Drag ${banner.title}`}
          title={off ? dragOff : 'Drag to a new place'}
          className={cx(
            'inline-flex h-8 w-6 touch-none items-center justify-center rounded text-ink3',
            off
              ? 'cursor-not-allowed opacity-40'
              : 'cursor-grab hover:bg-sunken hover:text-ink active:cursor-grabbing',
          )}
        >
          <Grip />
        </button>
        <span className="grid size-6 place-items-center rounded-full bg-sunken text-xs font-semibold tabular-nums text-ink2">
          <span className="sr-only">Position </span>
          {place}
        </span>
      </div>
      {/* The key: a new picture starts over, also after the old one failed to load. */}
      <BannerThumb key={banner.imageUrl} banner={banner} className="w-44 sm:w-56" />
      <div className="min-w-[10rem] flex-1">
        <h3 className="truncate text-sm font-semibold">{banner.title}</h3>
        <p className="mt-0.5 truncate text-xs text-ink3">
          {banner.linkUrl ? (
            <>
              Links to <span className="mono text-ink2">{banner.linkUrl}</span>
            </>
          ) : (
            'No link'
          )}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink3">
          <span className="tabular-nums">
            {banner.imageWidth} × {banner.imageHeight} px
          </span>
          {ratioIsOff(banner.imageWidth, banner.imageHeight) && (
            <span title={CROPPED_WORDS}>
              <Badge tone="warn" icon="alert">
                Will be cropped
              </Badge>
            </span>
          )}
        </p>
      </div>
      <div className="flex w-20 items-center gap-2">
        <Switch
          checked={banner.isActive}
          label={`Show ${banner.title} on the home page`}
          disabled={lock.disabled || setShown.isPending}
          title={lock.title}
          onChange={(shown) => setShown.mutate({ banner, shown })}
        />
        <span className={cx('text-xs font-medium', banner.isActive ? 'text-good-fg' : 'text-ink3')}>
          {banner.isActive ? 'Shown' : 'Hidden'}
        </span>
      </div>
      <BannerActions banner={banner} lock={lock} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}
