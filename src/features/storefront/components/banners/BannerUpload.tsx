// BannerUpload: the "Upload banners" zone: drop pictures on it, or choose them with the button (several at once). Each picture becomes one
// banner. With no banners yet it is the tab's empty state, with the same drop target and button. It only hands the files on
// (`onFiles`); the run, its lines and the server's refusals are `useBannerUploads`. Off for a role without storefront:create, while a run
// goes and when the home page is full.
import { useRef, useState, type DragEvent } from 'react';
import { Button, cx, EmptyState, Icon } from '@/components/ui';
import { FULL_WORDS, MAX_BANNERS } from '../../lib/homeBanners';
import { IMAGE_TYPES } from '../../lib/listingForm';

export interface BannerUploadProps {
  /** How many banners the home page has now. */
  count: number;
  /** True while a run of files goes. */
  busy: boolean;
  /** `disabled` and the reason for `storefront:create`. */
  lock: { disabled: boolean; title?: string };
  onFiles: (files: File[]) => void;
}

/** The zone, or the empty state when `count` is 0. */
export function BannerUpload({ count, busy, lock, onFiles }: BannerUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const full = count >= MAX_BANNERS;
  const off = lock.disabled || full || busy;
  const reason = lock.disabled ? lock.title : full ? FULL_WORDS : undefined;

  // A file dropped anywhere else would be opened by the browser, so every drag of files over the zone is taken, and ignored when it is off.
  const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files');
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = off ? 'none' : 'copy';
    setOver(!off);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    setOver(false);
    if (!off) onFiles(Array.from(event.dataTransfer.files));
  };

  const button = (
    <Button
      variant="primary"
      size="sm"
      loading={busy}
      disabled={lock.disabled || full}
      title={reason}
      onClick={() => input.current?.click()}
    >
      <Icon name="upload" className="ic-sm" />
      Upload banners…
    </Button>
  );

  return (
    <div
      role="group"
      aria-label="Upload banners"
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={onDrop}
      className={cx(
        'rounded-lg border border-dashed border-line2 transition-colors',
        over ? 'border-accent bg-accent-soft' : 'bg-sunken/40',
      )}
    >
      <input
        ref={input}
        type="file"
        multiple
        className="sr-only"
        accept={IMAGE_TYPES.join(',')}
        aria-label="Banner pictures"
        tabIndex={-1}
        disabled={off}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      {count === 0 ? (
        <EmptyState icon="upload" title="No banners yet" cta={button}>
          Drop pictures here, or choose them. Each picture becomes one banner, and the first one starts the
          slider on the home page.
        </EmptyState>
      ) : (
        <div className="flex flex-wrap items-center gap-3 px-3.5 py-3">
          <span className="grid size-9 place-items-center rounded-full bg-surface text-ink3">
            <Icon name="upload" />
          </span>
          <div className="min-w-[14rem] flex-1">
            <p className="text-sm font-medium">{full ? FULL_WORDS : 'Drop pictures here to add banners'}</p>
            <p className="text-xs text-ink3">
              Each picture becomes one banner, titled from its file name. You can change the title afterwards.
            </p>
          </div>
          {button}
        </div>
      )}
    </div>
  );
}
