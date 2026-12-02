// PriceRows: the label-left rows of the Set Pricing part: the credit (the base price) and "Your cost" as boxes, then the
// cost used and the margin the server worked out as read-only rows, and the clearance switch ("Allow selling below the cost"). The figures are
// the server's, as the service or the last save gave them; the only sum is the red "Loss of $X per order" a price under the cost shows while
// clearance is on (a hint about what was typed), and a refused price shows under its box.
import { useId, type ReactNode } from 'react';
import type { UseFormRegisterReturn, UseFormReturn } from 'react-hook-form';
import { FormRow, Icon, ReadValue, YesNo } from '@/components/ui';
import { lossWords } from '@/features/storefront';
import { money, pct } from '@/lib/format';
import { isMoneyText } from '../../../../../lib/money';
import type { PriceValues } from '../../../../../lib/priceForms';
import type { Service } from '../../../../../types';
import type { PermissionLock } from '@/components/ui';

interface MoneyRowProps {
  label: string;
  hint: string;
  error?: string;
  /** The red "Loss of $X per order" under the box, while clearance is on and the typed price is under the cost. */
  loss?: string | null;
  lock: PermissionLock;
  field: UseFormRegisterReturn;
}

// One row with a money box and its unit after it, as the reference draws the credit ("0  USD").
function MoneyRow({ label, hint, error, loss, lock, field }: MoneyRowProps) {
  const id = useId();
  const described = [`${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <FormRow label={label} htmlFor={id} hint={hint} error={error}>
      <span className="flex items-center gap-2">
        <input
          id={id}
          className="input w-40 aria-[invalid=true]:border-crit-dot"
          inputMode="decimal"
          autoComplete="off"
          disabled={lock.disabled}
          title={lock.title}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          {...field}
        />
        <span className="text-sm italic text-ink3">USD</span>
      </span>
      {loss && <p className="mt-1 text-xs text-crit-fg">{loss}</p>}
    </FormRow>
  );
}

// One read-only figure of a row.
function Figure({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <ReadValue className={strong ? 'font-medium tabular-nums' : 'tabular-nums'}>{children}</ReadValue>;
}

/** The clearance switch as the part holds it: its value, how to change it, and why it may be off (only an Owner can change it). */
export type ClearanceControl = { on: boolean; setOn: (on: boolean) => void; lock: PermissionLock };

export interface PriceRowsProps {
  /** The service as the server last sent it: the cost and the margin shown, and what the boxes compare with. */
  saved: Service;
  form: UseFormReturn<PriceValues>;
  /** Off, with the missing permissions in its title, for a role that may not change prices. */
  lock: PermissionLock;
  clearance: ClearanceControl;
}

/** The credit and your cost, then the cost used and the margin, then the clearance switch. The form (its defaults and its save) belongs to the part. */
export function PriceRows({ saved, form, lock, clearance }: PriceRowsProps) {
  const {
    register,
    watch,
    formState: { errors },
  } = form;
  const clearanceId = useId();
  const loss = clearance.on ? lossWords(watch('basePrice'), saved.cost) : null;
  return (
    <>
      <MoneyRow
        label="Credit"
        hint={`The base price of one unit, any amount from ${money(saved.floorPrice, Number(saved.floorPrice) < 0.01 ? 4 : 2)} up (${saved.allowBelowCost ? 'clearance is on' : 'the cost used'}). A rank with no fixed price pays this less its discount.`}
        error={errors.basePrice?.message}
        loss={loss}
        lock={lock}
        field={register('basePrice', {
          validate: (value) =>
            (isMoneyText(value) && Number(value) > 0) || 'Enter a price greater than zero.',
        })}
      />
      <MoneyRow
        label="Your cost"
        hint="What one unit costs you. The cost used is the larger of this and the supplier's."
        error={errors.ownCost?.message}
        lock={lock}
        field={register('ownCost', {
          validate: (value) => value.trim() === '' || isMoneyText(value) || 'Enter an amount, 0 or more.',
        })}
      />
      <FormRow
        label="Cost used"
        hint="The larger of your cost and the supplier's cost. The shop sells at it unless you type a shop price, and no price can go under it unless clearance is on."
      >
        <Figure>
          {money(saved.cost)}
          {saved.costChangedFrom && (
            <span className="ms-1 text-warn-fg">(was {money(saved.costChangedFrom)})</span>
          )}
        </Figure>
      </FormRow>
      <FormRow label="Margin">
        <Figure>{pct(saved.marginPct, 1)}</Figure>
      </FormRow>
      <FormRow
        label="Allow selling below the cost (clearance)"
        htmlFor={clearanceId}
        hint="Only an Owner can change this. While it is on, any price above zero can be saved, even under the cost, and orders at such a price lose money. Turning it off raises every price under the cost to the cost."
      >
        <YesNo
          id={clearanceId}
          value={clearance.on}
          onChange={clearance.setOn}
          disabled={clearance.lock.disabled}
          title={clearance.lock.title}
        />
      </FormRow>
      {saved.belowFloor && (
        <FormRow label={null}>
          <p className="flex items-center gap-1.5 text-xs text-crit-fg">
            <Icon name="alert" className="ic-xs" />
            Under the cost: orders are charged the cost.
          </p>
        </FormRow>
      )}
    </>
  );
}
