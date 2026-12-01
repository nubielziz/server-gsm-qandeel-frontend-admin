// BannerCounter: how many of the 12 places on the home page are taken, as "5/12 banners" with a thin bar. Warns when the page is full.
import { cx } from '@/components/ui';
import { MAX_BANNERS } from '../../lib/homeBanners';

/** The counter for the tab's header. */
export function BannerCounter({ count }: { count: number }) {
  const full = count >= MAX_BANNERS;
  return (
    <div className="flex items-center gap-2 text-xs text-ink3">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
        <span
          className={cx('block h-full rounded-full', full ? 'bg-warn-dot' : 'bg-accent')}
          style={{ width: `${Math.min(100, (count / MAX_BANNERS) * 100)}%` }}
        />
      </span>
      <span>
        <span className={cx('font-semibold tabular-nums', full ? 'text-warn-fg' : 'text-ink')}>
          {`${count}/${MAX_BANNERS}`}
        </span>{' '}
        banners
      </span>
    </div>
  );
}
