// SectionCounter: how many of the 12 places on the home page are taken, as "3 of 12 sections" with a thin bar. Warns when the page is full.
import { cx } from '@/components/ui';
import { sectionCounterWords } from '../../lib/homeSections';
import { MAX_HOME_SECTIONS } from '../../types';

/** The counter for the tab's header. */
export function SectionCounter({ count }: { count: number }) {
  const full = count >= MAX_HOME_SECTIONS;
  return (
    <div className="flex items-center gap-2 text-xs text-ink3">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
        <span
          className={cx('block h-full rounded-full', full ? 'bg-warn-dot' : 'bg-accent')}
          style={{ width: `${Math.min(100, (count / MAX_HOME_SECTIONS) * 100)}%` }}
        />
      </span>
      <span className={cx('font-medium tabular-nums', full ? 'text-warn-fg' : 'text-ink')}>
        {sectionCounterWords(count)}
      </span>
    </div>
  );
}
