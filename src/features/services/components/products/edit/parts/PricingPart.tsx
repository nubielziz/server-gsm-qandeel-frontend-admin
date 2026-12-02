// PricingPart: the "Set Pricing" part of the edit view (decision 022): the credit (the base price) and "Your cost" with the server's
// cost used and margin as read-only rows, the clearance switch ("Allow selling below the cost", an Owner's alone), then the fixed price of
// each merchant rank. The price is the existing merchant price form (useEditPriceForm), the ranks the existing group prices form
// (useGroupPricesForm); the shop price has its own part (Retail Purchase). One Save pinned to the foot of the view saves what changed: the
// clearance switch first, then the price, then the rank prices, each route with its own permission.
import { useRef, useState, type FormEvent } from 'react';
import { PartForm, SectionHeading, useReportDirty, type FormDialogResult } from '@/components/ui';
import { useClearanceSwitch } from '../../../../hooks/useClearanceSwitch';
import { useEditPriceForm } from '../../../../hooks/useEditPriceForm';
import { savedInOrder } from '../../../../lib/saveOutcome';
import type { ServicePartProps } from '../../types';
import { PriceRows } from './pricing/PriceRows';
import type { RankSave } from './pricing/RankPrices';
import { RankSection } from './pricing/RankSection';

/** Why the clearance switch is off for everyone but an Owner (the server answers 403 to anyone else). */
const OWNER_ONLY = 'Only an Owner can change this';

/**
 * Why a Save that turns clearance off sends nothing else: the server raises every price under the cost in that call, so a price or rank box
 * the form still holds would be sent back with the old figure (a refusal, or a typed price silently replaced).
 */
const OFF_ALONE =
  'Turning clearance off raises every price under the cost. Save the switch on its own first, then change the prices.';

/** The record's rank prices as text: when they change (a save, or clearance switched off raising them) the rank boxes start again from them. */
const rankPricesKey = (service: ServicePartProps['service']) =>
  JSON.stringify(service.groupPrices.map((row) => [row.groupId, row.price]));

/**
 * The part. Saving a price needs `catalog:update` and `pricing:update` (the route and the server's second permission); saving rank prices
 * needs `pricing:update`; the clearance switch needs an Owner (`isOwnerRole`). A role that lacks one sees that block's boxes off with the
 * missing permission named, and Save off when it may change none. A refused credit shows under its box and nothing after it is sent, so the
 * rank prices wait until the credit is fixed.
 * Side effects: `PATCH /admin/services/:id` (the clearance switch, then the price) and `PUT /admin/services/:id/group-prices`, their toasts
 * and the refresh of the services reads.
 */
export function PricingPart({ service, grants, onDirtyChange }: ServicePartProps) {
  const priceLock = grants.needsAll('catalog:update', 'pricing:update');
  const rankLock = grants.needs('pricing:update');
  const { form, submit: submitPrice, saved, adopt } = useEditPriceForm(service, { stay: true });
  const clearance = useClearanceSwitch(saved, adopt);
  const clearanceLock = grants.isOwner
    ? grants.needsAll('catalog:update', 'pricing:update')
    : { disabled: true, title: OWNER_ONLY };
  const [rankDirty, setRankDirty] = useState(false);
  const rankSave = useRef<RankSave | null>(null);

  const priceDirty = form.formState.isDirty;
  useReportDirty(priceDirty || rankDirty || clearance.dirty, onDirtyChange);

  const clearanceToSave = clearance.dirty && !clearanceLock.disabled;
  const priceToSave = priceDirty && !priceLock.disabled;
  const ranksToSave = rankDirty && !rankLock.disabled;
  const mayChange = !priceLock.disabled || !rankLock.disabled || !clearanceLock.disabled;

  function save(event: FormEvent<HTMLFormElement>) {
    if (clearanceToSave && !clearance.on && (priceToSave || ranksToSave)) return Promise.resolve(OFF_ALONE);
    const ranks = rankSave.current;
    const steps: (() => Promise<FormDialogResult>)[] = [];
    if (clearanceToSave) steps.push(() => clearance.save());
    if (priceToSave) steps.push(() => submitPrice(event));
    if (ranksToSave && ranks) steps.push(() => ranks(event));
    return savedInOrder(steps);
  }

  return (
    <PartForm
      label="Set Pricing"
      onSubmit={save}
      dirty={clearanceToSave || priceToSave || ranksToSave}
      lock={mayChange ? undefined : rankLock}
    >
      <SectionHeading as="h3">Price</SectionHeading>
      <PriceRows
        saved={saved}
        form={form}
        lock={priceLock}
        clearance={{ on: clearance.on, setOn: clearance.setOn, lock: clearanceLock }}
      />
      <SectionHeading as="h3">Rank prices</SectionHeading>
      <RankSection
        // The rank form fills its boxes once: a new set of saved prices (clearance switched off raised them) starts it again.
        key={rankPricesKey(service)}
        service={service}
        grants={grants}
        lock={rankLock}
        clearance={clearance.on}
        cost={saved.cost}
        saveRef={rankSave}
        onDirtyChange={setRankDirty}
      />
    </PartForm>
  );
}
