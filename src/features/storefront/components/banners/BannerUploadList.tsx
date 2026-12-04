// BannerUploadList: the lines of the last upload run, one per file: waiting, uploading, added (with a note when the picture will be cropped)
// or refused with the words that say why. A line stays until the staff member clears the list, so a refusal is never lost. The pictures of a
// home section use it too.
import { Badge, Button, cx, Icon, type IconName } from '@/components/ui';
import type { UploadItem } from '../../hooks/useUploadRun';
import { CROPPED_WORDS } from '../../lib/homeBanners';

const LOOK: Record<UploadItem['state'], { icon: IconName; tone: string; word: string }> = {
  waiting: { icon: 'clock', tone: 'text-ink3', word: 'Waiting' },
  uploading: { icon: 'loader', tone: 'text-accent-ink', word: 'Uploading…' },
  done: { icon: 'check', tone: 'text-good-fg', word: 'Added' },
  refused: { icon: 'alert', tone: 'text-crit-fg', word: 'Not added' },
};

/** One line. */
function UploadLine({ item }: { item: UploadItem }) {
  const look = LOOK[item.state];
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-0.5 py-1.5 text-sm">
      <Icon
        name={look.icon}
        className={cx('ic-sm', look.tone, item.state === 'uploading' && 'animate-spin')}
      />
      <span className="min-w-0 max-w-[16rem] truncate font-medium" title={item.name}>
        {item.name}
      </span>
      <span className={cx('text-xs', look.tone)}>
        {item.state === 'done' ? `Added as “${item.text}”` : item.state === 'refused' ? item.text : look.word}
      </span>
      {item.cropped && (
        <span title={CROPPED_WORDS}>
          <Badge tone="warn" icon="alert">
            Will be cropped
          </Badge>
        </span>
      )}
    </li>
  );
}

export interface BannerUploadListProps {
  items: readonly UploadItem[];
  busy: boolean;
  onClear: () => void;
}

/** The run's summary line and its files. */
export function BannerUploadList({ items, busy, onClear }: BannerUploadListProps) {
  if (items.length === 0) return null;
  const ended = items.filter((item) => item.state === 'done' || item.state === 'refused').length;
  const added = items.filter((item) => item.state === 'done').length;
  const refused = items.filter((item) => item.state === 'refused').length;
  const summary = busy
    ? `Uploading ${Math.min(ended + 1, items.length)} of ${items.length}…`
    : `${added} added${refused > 0 ? `, ${refused} not added` : ''}`;
  return (
    <section aria-label="Upload progress" className="mt-3 rounded-lg border border-line px-3.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink2" role="status">
          {summary}
        </p>
        {!busy && (
          <Button size="sm" variant="ghost" onClick={onClear}>
            Clear list
          </Button>
        )}
      </div>
      <ul className="divide-line">
        {items.map((item) => (
          <UploadLine key={item.key} item={item} />
        ))}
      </ul>
    </section>
  );
}
