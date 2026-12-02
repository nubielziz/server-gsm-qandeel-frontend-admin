// AddFromSupplierForm: the form that adds services from a connected supplier, in place and with no dialog or steps: Supplier, Add (whole groups or
// single services), the picker, Service Listed In Group, Status and the pinned Add bar; a failed call leaves one error line above the bar. The
// progress and the result are toasts and the button's own words, and there is no shop choice: the server puts the active services on the shop
// by itself (decision 047). It is the ticked form of the Product / Services page's +Add Service view, and the form of the Suppliers page's
// +Add Services and +Add Group views with the supplier and the way fixed (decisions 046 and 047).
import type { ReactNode } from 'react';
import { Button, CheckboxField, FormRow, PinnedBar, UnsavedGuard } from '@/components/ui';
import { num } from '@/lib/format';
import type { Id } from '@/lib/api';
import type { ServiceType } from '@/lib/serviceTypes';
import { servicesText } from '../../lib/quickAdd';
import { runWords } from '../../lib/importPlan';
import { ListedRow, StatusRow } from './ChoiceRows';
import { FailureLine } from './FailureLine';
import { GroupsPicker } from './GroupsPicker';
import { useAddFromSupplier } from './hooks/useAddFromSupplier';
import type { AddInitial, AddWay } from './lib/addRules';
import { ServicesPicker } from './ServicesPicker';
import { SupplierRows } from './SupplierRows';

/** What the form takes. */
export interface AddFromSupplierFormProps {
  /** The kind of service on the page's strip: only the groups and services of this kind are offered. */
  type: ServiceType;
  /** Where the address says to start: a supplier already chosen, and the way in. A supplier that cannot be used says why. */
  initial?: AddInitial;
  /**
   * Called once for each answer that added services, with the ids of the services the server named (a whole-groups run names none: it works
   * in the background and the server does not list what it made). The host refreshes its lists and does not need to leave the view; a host
   * that has nothing to refresh leaves it out.
   */
  onDone?: (createdIds: Id[]) => void;
  /**
   * What sits above the rows, inside the view's frame (the heading and the "Add services from a supplier" checkbox), so the frame and its pinned
   * bar fit the window together. The form reports its own failure above the bar; the host draws none of its own. A function is given
   * `busy` (a start, a preview or an import is on its way), so the host can lock what would unmount the form meanwhile.
   */
  header?: ReactNode | ((busy: boolean) => ReactNode);
  /**
   * The supplier of `initial` is the only one: the Supplier row shows its name and offers no other (the Suppliers page's views, decision 046,
   * where the strip chooses the supplier).
   */
  fixedSupplier?: boolean;
  /**
   * The way in is fixed: whole groups (`groups`) or single services (`services`), and the "Add: Whole groups | Single services" row is not
   * drawn (the Suppliers page's +Add Group and +Add Services views, decision 047). Left out, the row is drawn and `initial.from` is where it starts.
   */
  way?: AddWay;
}

/** The form body. The wrapper mounts it again when the kind changes, so a pick never crosses kinds. */
function AddFromSupplierFormBody({
  type,
  initial,
  onDone,
  header,
  fixedSupplier = false,
  way: fixedWay,
}: AddFromSupplierFormProps) {
  const add = useAddFromSupplier({ type, initial, onDone, fixedSupplier, way: fixedWay });
  const { supplier, way, singles, groups, block } = add;
  const sending = way === 'services' ? singles.importer.progressFor(singles.ids) : null;
  const fixed = add.fixedSupplier;

  return (
    <form
      className="view-frame"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (block === undefined) void add.submit();
      }}
    >
      {/* An import goes 500 at a time from this page: leaving would hide how it ends and what failed (the Import dialog could not be closed). */}
      <UnsavedGuard
        active={way === 'services' && singles.importer.isPending}
        what="the services being added"
        title="Leave while services are being added?"
        body="The picked services are being added 500 at a time. If you leave, the calls already sent go on, but you will not see how the import ends or which services failed."
        confirm="Leave"
        cancel="Stay"
      />
      <div>
        {typeof header === 'function' ? header(add.adding) : header}
        <SupplierRows add={add} />
        {supplier ? (
          way === 'groups' ? (
            <GroupsPicker add={add} />
          ) : (
            <ServicesPicker add={add} />
          )
        ) : (
          <FormRow label={null}>
            <p className="text-sm text-ink3">
              {fixed
                ? 'Services cannot be added from this supplier now.'
                : `Pick a supplier to see the ${way === 'groups' ? 'groups' : 'services'} it offers.`}
            </p>
          </FormRow>
        )}
        <ListedRow add={add} />
        <StatusRow add={add} />
        {way === 'groups' && groups.needsConfirm && (
          <CheckboxField
            layout="row"
            label={`I checked the groups. Add ${servicesText(groups.picked.services)}.`}
            checked={groups.confirmed}
            onChange={(event) => groups.setConfirmed(event.target.checked)}
          />
        )}
        <FailureLine add={add} />
      </div>
      <PinnedBar>
        <Button
          type="submit"
          variant="primary"
          loading={add.adding}
          disabled={block !== undefined}
          title={block}
        >
          {runWords('Add', 'Add', sending)}
        </Button>
        {block !== undefined && <span className="text-xs text-ink3">{block}</span>}
        {way === 'services' && singles.selection.selected.size > 0 && (
          <span className="text-xs text-ink3">{num(singles.selection.selected.size)} picked</span>
        )}
      </PinnedBar>
    </form>
  );
}

/**
 * The form that adds services from a supplier (the ticked form of +Add Service). Everything the server must decide it decides: the
 * groups it creates, the prices it suggests, the work it does in the background, the shop listing of the active services it makes. Needs
 * `catalog:create` (each control keeps its own lock).
 * @see decision 022, the add view of the Product / Services page; decision 047, the Suppliers page's two add views
 */
export function AddFromSupplierForm(props: AddFromSupplierFormProps) {
  return <AddFromSupplierFormBody key={props.type} {...props} />;
}
