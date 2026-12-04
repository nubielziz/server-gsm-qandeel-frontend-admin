// SectionGroupField: the "Group" field of a section whose services come from one group. Groups can number hundreds, so it is not a select:
// a button shows the chosen group and opens a panel (floating panel, search box, list, as the kit's country field) that asks the server.
// It takes the group as a plain value, so the dialog keeps it beside the picked services. Enter, Space or an arrow opens it; Escape closes.
import { useId, useState, type KeyboardEvent } from 'react';
import {
  cx,
  FloatingPanel,
  Icon,
  SEARCH_PAUSE_MS,
  TypeTag,
  useDebouncedCommit,
  usePopover,
  type FieldErrorLike,
} from '@/components/ui';
import { FieldFrame } from '@/components/ui/FieldFrame';
import { describedBy, errorMessage, INVALID_BORDER } from '@/components/ui/fieldA11y';
import { TYPE_LABEL } from '@/lib/serviceTypes';
import { useSectionGroupSearch } from '../../hooks/useSectionPickers';
import type { SectionGroup } from '../../types';
import { PickerSearch } from './PickerSearch';

/** The groups matching what is typed, in the panel. It mounts when the panel opens, so the search starts empty each time. */
function GroupSearch({ id, onPick }: { id: string; onPick: (group: SectionGroup) => void }) {
  const [asked, setAsked] = useState('');
  const { text, setText } = useDebouncedCommit(asked, setAsked, SEARCH_PAUSE_MS);
  const query = useSectionGroupSearch(asked, true);
  return (
    <div className="p-2">
      <PickerSearch<SectionGroup>
        id={id}
        label="Search groups"
        text={text}
        onText={setText}
        rows={query.data?.data ?? []}
        total={query.data?.total ?? 0}
        busy={text !== asked || query.isFetching}
        error={query.isError ? query.error : null}
        onRetry={() => void query.refetch()}
        idle={null}
        none="No group found."
        autoFocus
        onPick={onPick}
        renderRow={(group) => (
          <>
            <span className="min-w-0 flex-1 truncate">{group.name}</span>
            <TypeTag>{TYPE_LABEL[group.type]}</TypeTag>
          </>
        )}
      />
    </div>
  );
}

export interface SectionGroupFieldProps {
  /** The chosen group, or null while none is (a group that was deleted leaves none). */
  value: { id: number; name: string } | null;
  onPick: (group: SectionGroup) => void;
  /** A message or a react-hook-form FieldError (the server's refusal of the group). */
  error?: FieldErrorLike;
}

/** The field. A button, so the first invalid field can take the focus after a refusal. */
export function SectionGroupField({ value, onPick, error }: SectionGroupFieldProps) {
  const fieldId = useId();
  const pop = usePopover();
  const anchor = pop.panelProps.anchor;
  const message = errorMessage(error);
  const hint = value ? undefined : 'Choose the group whose services the shop shows.';

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!pop.open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      pop.toggle();
    }
  }

  return (
    <FieldFrame id={fieldId} label="Group" hint={hint} error={message}>
      <span className="relative inline-flex w-full">
        <button
          ref={pop.anchorRef}
          type="button"
          id={fieldId}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={pop.open}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy(fieldId, Boolean(hint), Boolean(message))}
          className={cx('input flex cursor-pointer items-center gap-2 text-start', INVALID_BORDER)}
          onClick={pop.toggle}
          onKeyDown={onKeyDown}
        >
          <span className={cx('min-w-0 flex-1 truncate', !value && 'text-ink3')}>
            {value ? value.name : 'Choose a group'}
          </span>
          <Icon name="chevD" className="ic-sm flex-none text-ink3" />
        </button>
        <FloatingPanel
          {...pop.panelProps}
          align="start"
          className="menu overflow-hidden !p-0"
          style={{ width: Math.max(anchor?.offsetWidth ?? 0, 288) }}
        >
          <GroupSearch
            id={`${fieldId}-groups`}
            onPick={(group) => {
              pop.close();
              anchor?.focus();
              onPick(group);
            }}
          />
        </FloatingPanel>
      </span>
    </FieldFrame>
  );
}
