// PublishFailureRow: the failed publish of a service that has no shop page: the server's reason in words and when it was tried. The shop
// publishes by itself (decision 047), so there is no run to open and no link.
import { StatusSquare } from '@/components/ui';
import { fmtDate } from '@/lib/format';
import { publishFailureSentence } from '../shop/shopWords';
import type { ShopPublishFailure } from '../shop/types';

/** A plain square for the state (no badge), the date of the try, the reason in words and the server's detail when it sent one. */
export function PublishFailureRow({ failure }: { failure: ShopPublishFailure }) {
  return (
    <div role="group" aria-label="Failed publish" className="space-y-1 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <StatusSquare tone="crit" label="Not put on the shop" />
        <span className="font-medium">Not put on the shop</span>
        <span className="cell-sub">{fmtDate(failure.at)}</span>
      </p>
      <p className="text-ink2">{publishFailureSentence(failure.reason)}</p>
      {failure.detail && <p className="text-ink2">{failure.detail}</p>}
    </div>
  );
}
