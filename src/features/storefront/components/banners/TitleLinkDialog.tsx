// TitleLinkDialog: the form of "Edit banner" and "Edit picture": the title (it is also the picture's alternative text on the shop) and the
// link. Only what changed is sent; an emptied link is sent as null. The link check here is a hint that never blocks: the server's refusal
// shows under the field it names. The caller says what the dialog is called and what saving does (`onSave`).
import { useForm } from 'react-hook-form';
import { dialogSubmit, FormDialog, TextField, toast } from '@/components/ui';
import { LINK_MAX, linkProblem, TITLE_MAX } from '../../lib/homeBanners';
import type { UpdateHomeBannerBody } from '../../types';

type FormValues = { title: string; linkUrl: string };

const LINK_EXAMPLE = '/services or https://…';

/** What the link field says under itself: the example, or a warning while the text looks wrong. */
function LinkHint({ text }: { text: string }) {
  const problem = linkProblem(text);
  return problem ? <span className="text-warn-fg">{problem}</span> : <>{LINK_EXAMPLE}</>;
}

export interface TitleLinkDialogProps {
  /** The dialog's title: "Edit banner", "Edit picture". */
  heading: string;
  /** The picture's title and link as they are now. */
  current: { title: string; linkUrl: string | null };
  /** Saves the changed keys (never empty). A refusal it throws shows under its field. */
  onSave: (body: UpdateHomeBannerBody) => Promise<unknown>;
  onClose: () => void;
}

/** The dialog for one picture's title and link. */
export function TitleLinkDialog({ heading, current, onSave, onClose }: TitleLinkDialogProps) {
  const form = useForm<FormValues>({
    defaultValues: { title: current.title, linkUrl: current.linkUrl ?? '' },
  });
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
      if (title !== current.title) body.title = title;
      if (link !== (current.linkUrl ?? '')) body.linkUrl = link === '' ? null : link;
      if (Object.keys(body).length === 0) {
        toast({ kind: 'info', title: 'Nothing changed' });
        return;
      }
      await onSave(body);
    },
    { fields: ['title', 'linkUrl'] },
  );

  return (
    <FormDialog
      open
      title={heading}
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
