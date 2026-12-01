// BannerActions: the Edit, Replace image and Delete buttons of a banner card. Replace image opens the file picker and saves at once; a
// refused picture (a wrong type, over 2 MiB, or the server's words) shows in a line under the buttons.
import { useRef, useState } from 'react';
import { Button, Icon } from '@/components/ui';
import { useReplaceBannerImage } from '../../hooks/useHomeBannerMutations';
import { refusalWords } from '../../lib/homeBanners';
import { IMAGE_TYPES, imageProblem } from '../../lib/listingForm';
import type { HomeBanner } from '../../types';

export interface BannerActionsProps {
  banner: HomeBanner;
  /** `disabled` and the reason, as the grants give them for `storefront:update`. */
  lock: { disabled: boolean; title?: string };
  onEdit: () => void;
  onDelete: () => void;
}

/** The buttons, and under them the refusal of the last picture. */
export function BannerActions({ banner, lock, onEdit, onDelete }: BannerActionsProps) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { mutateAsync, isPending } = useReplaceBannerImage();

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const stop = imageProblem(file);
    setProblem(stop);
    if (stop) return;
    try {
      await mutateAsync({ banner, file });
    } catch (error) {
      setProblem(refusalWords(error));
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" aria-label={`Edit ${banner.title}`} {...lock} onClick={onEdit}>
          <Icon name="edit" className="ic-xs" />
          Edit
        </Button>
        <input
          ref={input}
          type="file"
          className="sr-only"
          accept={IMAGE_TYPES.join(',')}
          aria-label={`New picture for ${banner.title}`}
          tabIndex={-1}
          disabled={lock.disabled || isPending}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Button
          size="sm"
          aria-label={`Replace image of ${banner.title}`}
          loading={isPending}
          disabled={lock.disabled}
          title={lock.title}
          onClick={() => input.current?.click()}
        >
          <Icon name="upload" className="ic-xs" />
          Replace image
        </Button>
        <Button size="sm" variant="danger" aria-label={`Delete ${banner.title}`} {...lock} onClick={onDelete}>
          Delete
        </Button>
      </div>
      {problem && (
        <p className="basis-full text-xs text-crit-fg" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
