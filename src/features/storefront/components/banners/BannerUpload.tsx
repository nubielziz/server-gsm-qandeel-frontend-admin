// BannerUpload: the "Upload banners" zone: drop pictures on it, or choose them with the button (several at once). Each picture becomes one
// banner. With none yet it is the empty state, with the same drop target and button. It only hands the files on (`onFiles`); the run, its
// lines and the server's refusals are `useUploadRun`. Off for a role without the permission, while a run goes and when the list is full.
// The pictures of a home section use the same zone with their own limit and words.
import { useRef, useState, type DragEvent } from 'react';
import { Button, cx, EmptyState, Icon } from '@/components/ui';
import { BANNER_UPLOAD_WORDS, MAX_BANNERS, type UploadWords } from '../../lib/homeBanners';
import { IMAGE_TYPES } from '../../lib/listingForm';

export interface BannerUploadProps {
  /** How many the list has now. */
  count: number;
  /** How many it holds at most (the home page's 12 banners by default). */
  max?: number;
  /** What the zone says, by default the banners' words. */
  words?: UploadWords;
  /** True while a run of files goes. */
  busy: boolean;
  /** `disabled` and the reason for the permission that adds (`storefront:create` for a banner). */
  lock: { disabled: boolean; title?: string };
  onFiles: (files: File[]) => void;
}

/** The zone, or the empty state when `count` is 0. */
export function BannerUpload({
  count,
  max = MAX_BANNERS,
  words = BANNER_UPLOAD_WORDS,
  busy,
  lock,
  onFiles,
}: BannerUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const full = count >= max;
  const off = lock.disabled || full || busy;
  const reason = lock.disabled ? lock.title : full ? words.full : undefined;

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
      {words.button}
    </Button>
  );

  return (
    <div
      role="group"
      aria-label={words.zone}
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
        aria-label={words.files}
        tabIndex={-1}
        disabled={off}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      {count === 0 ? (
        <EmptyState icon="upload" title={words.emptyTitle} cta={button}>
          {words.empty}
        </EmptyState>
      ) : (
        <div className="flex flex-wrap items-center gap-3 px-3.5 py-3">
          <span className="grid size-9 place-items-center rounded-full bg-surface text-ink3">
            <Icon name="upload" />
          </span>
          <div className="min-w-[14rem] flex-1">
            <p className="text-sm font-medium">{full ? words.full : words.drop}</p>
            <p className="text-xs text-ink3">{words.hint}</p>
          </div>
          {button}
        </div>
      )}
    </div>
  );
}
