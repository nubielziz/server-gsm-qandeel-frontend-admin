// SectionKindField: the kind of a section, "Services" (a row of service cards) or "Pictures" (a row of promotion pictures). It is chosen
// when the section is created and never changes, so on an edit it is only shown.
import { ReadField, SegmentedControl, type FieldErrorLike } from '@/components/ui';
import { errorMessage } from '@/components/ui/fieldA11y';
import { kindLabel } from '../../lib/homeSections';
import type { HomeSectionKind } from '../../types';

const KINDS: readonly { value: HomeSectionKind; label: string }[] = [
  { value: 'services', label: kindLabel('services') },
  { value: 'images', label: kindLabel('images') },
];

const KIND_HINTS: Record<HomeSectionKind, string> = {
  services: 'A row of service cards.',
  images: 'A row of pictures, such as discounts. Each can link to a page.',
};

export interface SectionKindFieldProps {
  value: HomeSectionKind;
  /** Absent on an edit: the kind is then read only. */
  onChange?: (kind: HomeSectionKind) => void;
  /** The server's refusal of the kind. */
  error?: FieldErrorLike;
}

/** The field. */
export function SectionKindField({ value, onChange, error }: SectionKindFieldProps) {
  const message = errorMessage(error);
  if (!onChange) {
    return (
      <ReadField label="Kind" hint="The kind of a section cannot change." error={message}>
        {kindLabel(value)}
      </ReadField>
    );
  }
  return (
    <div>
      <p className="label">Kind</p>
      <SegmentedControl items={KINDS} value={value} onChange={onChange} label="Kind" />
      <p className="hint">{KIND_HINTS[value]}</p>
      {message && <p className="mt-1 text-xs text-crit-fg">{message}</p>}
    </div>
  );
}
