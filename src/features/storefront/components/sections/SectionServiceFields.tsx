// SectionServiceFields: what a services section asks for: where the services come from, the group (for one group), how many services to
// show, and the picker (for hand-picked). The checks of the limit and the group are hints only; the server decides and its sentence shows
// under the field it names.
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { SelectField, TextField } from '@/components/ui';
import {
  limitProblem,
  SECTION_LIMIT_MAX,
  SECTION_LIMIT_MIN,
  SOURCE_CHOICES,
  type PickedService,
  type SectionFormValues,
} from '../../lib/homeSections';
import type { HomeSectionSource } from '../../types';
import { SectionGroupField, type SectionGroupFieldProps } from './SectionGroupField';
import { ServicePicker } from './ServicePicker';

export interface SectionServiceFieldsProps {
  register: UseFormRegister<SectionFormValues>;
  errors: FieldErrors<SectionFormValues>;
  /** The source and the text of the limit box now (the form's own values). */
  source: HomeSectionSource;
  limitText: string;
  /** The server's refusal of the picks (`serviceIds`). It is no field of the form. */
  picksError?: string;
  group: SectionGroupFieldProps['value'];
  onGroup: SectionGroupFieldProps['onPick'];
  picks: readonly PickedService[];
  onPicks: (picks: PickedService[]) => void;
}

/** The fields of a services section. */
export function SectionServiceFields({
  register,
  errors,
  source,
  limitText,
  picksError,
  group,
  onGroup,
  picks,
  onPicks,
}: SectionServiceFieldsProps) {
  const problem = limitProblem(limitText);
  return (
    <div className="space-y-3">
      <SelectField
        label="Where the services come from"
        options={SOURCE_CHOICES}
        selectWrapClassName="w-full"
        error={errors.source}
        {...register('source')}
      />
      {source === 'category' && (
        <SectionGroupField value={group} onPick={onGroup} error={errors.categoryId} />
      )}
      <TextField
        label="How many services to show"
        inputMode="numeric"
        autoComplete="off"
        wrapperClassName="w-48"
        hint={
          problem && !errors.serviceLimit ? (
            <span className="text-warn-fg">{problem}</span>
          ) : (
            `The shop shows this many at most, from ${SECTION_LIMIT_MIN} to ${SECTION_LIMIT_MAX}.`
          )
        }
        error={errors.serviceLimit}
        {...register('serviceLimit')}
      />
      {source === 'manual' && <ServicePicker picks={picks} onChange={onPicks} error={picksError} />}
    </div>
  );
}
