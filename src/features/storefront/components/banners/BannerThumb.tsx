// BannerThumb: a banner's picture at the shape the shop draws it (1400 : 832), cropped to fit like the shop does, so staff see what is cut. A
// hidden banner is dimmed; a picture that cannot be loaded shows a plain frame. The pictures of a home section use it too (they have no
// Shown switch, so they are never dimmed).
import { useState } from 'react';
import { cx, Icon } from '@/components/ui';
import { imageSrc } from '../../lib/listingForm';
import { RECOMMENDED_HEIGHT, RECOMMENDED_WIDTH } from '../../lib/homeBanners';
import type { HomeBanner } from '../../types';

/** What the thumbnail reads of a picture: a banner, or a picture of a section (which has no `isActive`). */
export type ThumbPicture = Pick<HomeBanner, 'imageUrl' | 'title'> & { isActive?: boolean };

/** The thumbnail. `className` sets its width. */
export function BannerThumb({ banner, className }: { banner: ThumbPicture; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={cx(
        'relative grid shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-sunken text-ink3',
        className,
      )}
      style={{ aspectRatio: `${RECOMMENDED_WIDTH} / ${RECOMMENDED_HEIGHT}` }}
    >
      {failed ? (
        <Icon name="file" />
      ) : (
        <img
          src={imageSrc(banner.imageUrl)}
          alt={`Picture of ${banner.title}`}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          className={cx(
            'size-full object-cover transition-opacity',
            banner.isActive === false && 'opacity-40 grayscale',
          )}
        />
      )}
    </div>
  );
}
