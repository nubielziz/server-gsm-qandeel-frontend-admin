// SectionDialog: "Add section" (`POST /admin/home-sections`) and "Edit section" (`PATCH /admin/home-sections/:id`): the title, the kind (on
// create only) and, for a services section, where the services come from, the group, the limit and the picks. A pictures section asks for
// its title; its pictures come after it is saved, in the panel of its edit dialog (`SectionPictures`, which saves each change at once).
// On an edit only what changed is sent. Server refusals show under the field they name.
import { useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { dialogSubmit, FormDialog, TextField, toast } from '@/components/ui';
import { useCreateHomeSection, useUpdateHomeSection } from '../../hooks/useHomeSectionMutations';
import {
  createBodyOf,
  defaultValues,
  pickedOf,
  SAVE_FIRST_WORDS,
  titleProblem,
  updateBodyOf,
  type PickedService,
  type SectionFormValues,
} from '../../lib/homeSections';
import { SECTION_TITLE_MAX, type HomeSection } from '../../types';
import { SectionKindField } from './SectionKindField';
import { SectionPictures } from './SectionPictures';
import { SectionServiceFields } from './SectionServiceFields';

/** The form fields, and `serviceIds`, which has no input: the picked list stands for it and the server's refusal of it shows under that list. */
const FIELDS = ['title', 'kind', 'source', 'serviceLimit', 'categoryId', 'serviceIds'] as const;

/** The dialog: `section` is the one to edit, or null to add one. */
export function SectionDialog({ section, onClose }: { section: HomeSection | null; onClose: () => void }) {
  const create = useCreateHomeSection();
  const update = useUpdateHomeSection();
  const form = useForm<SectionFormValues>({ defaultValues: defaultValues(section) });
  // The chosen group is kept beside the form: its name shows in the field, its id goes in the body.
  const [group, setGroup] = useState<{ id: number; name: string } | null>(() =>
    section !== null && section.categoryId !== null && section.categoryName !== null
      ? { id: section.categoryId, name: section.categoryName }
      : null,
  );
  const [picks, setPicks] = useState<PickedService[]>(() => section?.services.map(pickedOf) ?? []);
  const {
    register,
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = form;
  const kind = watch('kind');

  const save = dialogSubmit(
    form,
    async (values) => {
      const withGroup = { ...values, categoryId: group?.id ?? null };
      const ids = picks.map((pick) => pick.id);
      if (section === null) {
        await create.mutateAsync(createBodyOf(withGroup, ids));
        return;
      }
      const body = updateBodyOf(section, withGroup, ids);
      if (Object.keys(body).length === 0) {
        toast({ kind: 'info', title: 'Nothing changed' });
        return;
      }
      await update.mutateAsync({ section, body });
    },
    { fields: FIELDS },
  );
  // The group and the picks have no input the form checks, so a refusal of them would stay in the form's errors and keep the form from
  // sending again. They are cleared first: the server judges the next send itself.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    clearErrors(['kind', 'categoryId', 'serviceIds']);
    return save(event);
  };

  return (
    <FormDialog
      open
      size="lg"
      title={section === null ? 'Add section' : 'Edit section'}
      sub="A section is a row on the shop's home page, below the hero and the brand tiles."
      confirm={section === null ? 'Add section' : 'Save changes'}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="space-y-4">
        <TextField
          label="Title"
          autoComplete="off"
          maxLength={SECTION_TITLE_MAX}
          autoFocus
          hint={`The heading of the row, up to ${SECTION_TITLE_MAX} characters.`}
          error={errors.title}
          {...register('title', { validate: (value) => titleProblem(value) ?? true })}
        />
        <SectionKindField
          value={kind}
          onChange={
            section === null
              ? (next) => {
                  setValue('kind', next);
                  clearErrors();
                }
              : undefined
          }
          error={errors.kind}
        />
        {kind === 'services' ? (
          <SectionServiceFields
            register={register}
            errors={errors}
            source={watch('source')}
            limitText={watch('serviceLimit')}
            picksError={errors.serviceIds?.message}
            group={group}
            onGroup={(next) => {
              setGroup(next);
              clearErrors('categoryId');
            }}
            picks={picks}
            onPicks={(next) => {
              setPicks(next);
              clearErrors('serviceIds');
            }}
          />
        ) : section === null ? (
          <p className="text-sm text-ink2">{SAVE_FIRST_WORDS}</p>
        ) : (
          <SectionPictures section={section} />
        )}
      </div>
    </FormDialog>
  );
}
