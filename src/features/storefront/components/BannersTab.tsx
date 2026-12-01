// BannersTab: the "Home banners" tab (a backend addition, no demo page): the pictures that slide in the middle of the shop's home page. An
// intro and the counter, the Upload banners zone (drag and drop or a file button, several files at once), the lines of the last upload
// run, and the banners as cards that can be dragged to a new order, switched Shown or Hidden, edited, given a new picture or
// deleted. Needs storefront:read; adding needs storefront:create and every other change storefront:update. The server decides every
// refusal; the page only composes.
import { useState } from 'react';
import { Panel, QueryState, Skeleton } from '@/components/ui';
import { useBannerOrder } from '../hooks/useBannerOrder';
import { useBannerUploads } from '../hooks/useBannerUploads';
import { useHomeBanners } from '../hooks/useHomeBanners';
import type { StorefrontGrants } from '../hooks/useStorefrontGrants';
import { BANNERS_INTRO } from '../lib/homeBanners';
import type { HomeBanner } from '../types';
import { BannerCounter } from './banners/BannerCounter';
import { BannerDeleteDialog } from './banners/BannerDeleteDialog';
import { BannerEditDialog } from './banners/BannerEditDialog';
import { BannerList } from './banners/BannerList';
import { BannerUpload } from './banners/BannerUpload';
import { BannerUploadList } from './banners/BannerUploadList';

type Dialog = { kind: 'edit' | 'delete'; banner: HomeBanner };

/** Placeholder cards in the shape of the list. */
function BannerSkeleton() {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} height={96} className="rounded-lg" />
      ))}
    </div>
  );
}

/** Intro, counter, upload zone and the list; owns the dialogs. */
export function BannersTab({ grants }: { grants: StorefrontGrants }) {
  const { banners, query } = useHomeBanners(grants.ready);
  const { list, drop } = useBannerOrder(banners);
  const uploads = useBannerUploads();
  const [dialog, setDialog] = useState<Dialog | null>(null);

  return (
    <>
      <Panel
        title="Home banners"
        sub={BANNERS_INTRO}
        right={query.isSuccess ? <BannerCounter count={list.length} /> : undefined}
      >
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError}
          error={query.error}
          errorTitle="Could not load the banners"
          onRetry={() => void query.refetch()}
          skeleton={<BannerSkeleton />}
        >
          <BannerUpload
            count={list.length}
            busy={uploads.busy}
            lock={grants.needs('storefront:create')}
            onFiles={(files) => void uploads.start(files)}
          />
          <BannerUploadList items={uploads.items} busy={uploads.busy} onClear={uploads.clear} />
          {list.length > 0 && (
            <div className="mt-4">
              <BannerList
                banners={list}
                lock={grants.needs('storefront:update')}
                onDrop={drop}
                onEdit={(banner) => setDialog({ kind: 'edit', banner })}
                onDelete={(banner) => setDialog({ kind: 'delete', banner })}
              />
            </div>
          )}
        </QueryState>
      </Panel>
      {dialog?.kind === 'edit' && <BannerEditDialog banner={dialog.banner} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'delete' && (
        <BannerDeleteDialog banner={dialog.banner} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
