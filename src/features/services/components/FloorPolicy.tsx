// FloorPolicy: the "Price limit" note at the foot of the Merchant price rules view. It says the one rule (decision 081): a price is
// refused only when it is under the cost, unless an Owner switched clearance on for that service (decision 083). The server enforces it; the 6% is only what a newly imported supplier service starts with.
import { SectionHeading } from '@/components/ui';

/** A heading and one plain paragraph. */
export function FloorPolicy() {
  return (
    <section aria-label="Price limit">
      <SectionHeading>Price limit</SectionHeading>
      <p className="text-sm text-ink2">
        <strong className="font-medium">
          A price can be any amount from the cost up; selling under the cost is refused.
        </strong>{' '}
        A service imported from a supplier starts at the supplier&rsquo;s cost plus 6% (you can change it).
        When a supplier raises a cost, orders are charged the new cost until you update the price. Only an
        Owner can allow one service to be sold under its cost (clearance), with the switch in its Set Pricing
        part.
      </p>
    </section>
  );
}
