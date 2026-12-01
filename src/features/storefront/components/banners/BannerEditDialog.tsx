// BannerEditDialog: "Edit banner" (`PATCH /admin/home-banners/:id`): the title (it is also the picture's alternative text on the shop) and
// the link. Only what changed is sent; an emptied link is sent as null. The link check here is a hint that never blocks: the server's
// refusal shows under the field it names.
import { useForm } from 'react-hook-form';
import { dialogSubmit, FormDialog, TextField, toast } from '@/components/ui';
import { useUpdateHomeBanner } from '../../hooks/useHomeBannerMutations';
import { LINK_MAX, linkProblem, TITLE_MAX } from '../../lib/homeBanners';
import type { HomeBanner, UpdateHomeBannerBody } from '../../types';

type FormValues = { title: string; linkUrl: string };

const LINK_EXAMPLE = '/services or https://…';

/** What the link field says under itself: the example, or a warning while the text looks wrong. */
function LinkHint({ text }: { text: string }) {
  const problem = linkProblem(text);
  return problem ? <span className="text-warn-fg">{problem}</span> : <>{LINK_EXAMPLE}</>;
}

/** The dialog for one banner. */
export function BannerEditDialog({ banner, onClose }: { banner: HomeBanner; onClose: () => void }) {
  const update = useUpdateHomeBanner();
  const form = useForm<FormValues>({ defaultValues: { title: banner.title, linkUrl: banner.linkUrl ?? '' } });
  const {
    register,
    watch,
    formState: { errors },
  } = form;

  const submit = dialogSubmit(
    form,
    async (values) => {
      const title = values.title.trim();
      const link = values.linkUrl.trim();
      const body: UpdateHomeBannerBody = {};
      if (title !== banner.title) body.title = title;
      if (link !== (banner.linkUrl ?? '')) body.linkUrl = link === '' ? null : link;
      if (Object.keys(body).length === 0) {
        toast({ kind: 'info', title: 'Nothing changed' });
        return;
      }
      await update.mutateAsync({ banner, body });
    },
    { fields: ['title', 'linkUrl'] },
  );

  return (
    <FormDialog
      open
      title="Edit banner"
      sub="The title is also the picture's text for screen readers on the shop."
      confirm="Save changes"
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="space-y-3">
        <TextField
          label="Title"
          autoComplete="off"
          maxLength={TITLE_MAX}
          autoFocus
          error={errors.title}
          {...register('title', { validate: (value) => value.trim() !== '' || 'Enter a title.' })}
        />
        <TextField
          label="Link"
          autoComplete="off"
          spellCheck={false}
          className="mono"
          maxLength={LINK_MAX}
          placeholder="Leave empty for no link"
          hint={errors.linkUrl ? LINK_EXAMPLE : <LinkHint text={watch('linkUrl')} />}
          error={errors.linkUrl}
          {...register('linkUrl')}
        />
      </div>
    </FormDialog>
  );
}
