// PickerSearch: a search box and the list of what the server found, for the two pickers of the section dialog (services and groups).
// The text and the answer belong to the caller; this part draws the rows and the states around them (idle, searching, none, more, failed).
// The arrows move the marked row; Enter chooses it and never sends the form.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Button, cx, errorText, Icon, SearchInput } from '@/components/ui';

export interface PickerSearchProps<T extends { id: number }> {
  /** A base for the ids of the list and its rows. */
  id: string;
  /** The box's placeholder and accessible name, such as "Search services". */
  label: string;
  /** The text in the box, and what to do when it changes. */
  text: string;
  onText: (text: string) => void;
  /** The answer: the rows shown, how many match in all, and whether the box's text has been sent and answered yet. */
  rows: readonly T[];
  total: number;
  busy: boolean;
  error: unknown;
  onRetry: () => void;
  /** What to say while the box holds too little to ask the server (`null` when it is asking). */
  idle: string | null;
  /** What to say when the server found nothing. */
  none: string;
  /** Draws what a row holds. */
  renderRow: (row: T) => ReactNode;
  /** Whether a row cannot be chosen (already picked, or the list is full), and the words of the title that say why. */
  isOff?: (row: T) => string | null;
  onPick: (row: T) => void;
  /** Takes the focus when it appears (a panel that opens on it). */
  autoFocus?: boolean;
  /** Classes for the list, such as its largest height. */
  listClassName?: string;
}

/** The search box and the list under it. */
export function PickerSearch<T extends { id: number }>({
  id,
  label,
  text,
  onText,
  rows,
  total,
  busy,
  error,
  onRetry,
  idle,
  none,
  renderRow,
  isOff,
  onPick,
  autoFocus = false,
  listClassName,
}: PickerSearchProps<T>) {
  const [marked, setMarked] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = `${id}-list`;
  const rowId = (row: T) => `${id}-row-${row.id}`;
  // No row is marked while an answer is on its way: Enter must never choose a row of the text before.
  const at = busy || rows.length === 0 ? -1 : Math.min(marked, rows.length - 1);
  const activeId = at >= 0 ? rowId(rows[at]) : undefined;

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  // The marked row stays in sight. jsdom has no scrollIntoView.
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  function choose(row: T) {
    if (isOff?.(row)) return;
    onPick(row);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // An input method's Enter confirms its text; it does not choose a row.
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (rows.length > 0 && !busy) {
        const to = at < 0 ? 0 : at + (event.key === 'ArrowDown' ? 1 : -1);
        setMarked((to + rows.length) % rows.length);
      }
    } else if (event.key === 'Enter') {
      // Never a form's submit, with or without a row to choose.
      event.preventDefault();
      if (at >= 0) choose(rows[at]);
    }
  }

  const failed = error !== null && error !== undefined && error !== false;
  const more = total - rows.length;

  return (
    <div>
      <SearchInput
        ref={input}
        value={text}
        placeholder={label}
        className="sm:max-w-none"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        dir="auto"
        onChange={(value) => {
          onText(value);
          setMarked(0);
        }}
        onKeyDown={onKeyDown}
      />
      {failed ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-crit-fg" role="alert">
          <span>{errorText(error)}</span>
          <Button size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink3" role="status">
          {idle !== null
            ? idle
            : busy
              ? 'Searching…'
              : rows.length === 0
                ? none
                : more > 0
                  ? `${more} more ${more === 1 ? 'match' : 'matches'}. Type more to narrow the list.`
                  : ''}
        </p>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        className={cx(
          'mt-1 overflow-y-auto overscroll-contain',
          listClassName ?? 'max-h-56',
          rows.length === 0 && 'hidden',
        )}
      >
        {rows.map((row, index) => {
          const off = isOff?.(row) ?? null;
          return (
            <li
              key={row.id}
              id={rowId(row)}
              role="option"
              aria-disabled={off !== null || undefined}
              data-marked={index === at}
              title={off ?? undefined}
              className={cx(
                'menu-item data-[marked=true]:bg-hover',
                off !== null ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
              )}
              onPointerMove={() => {
                if (index !== at && !busy) setMarked(index);
              }}
              onClick={() => choose(row)}
            >
              {renderRow(row)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The mark at the end of a row that cannot be chosen again: a check and a word. */
export function PickedMark({ children }: { children: ReactNode }) {
  return (
    <span className="flex flex-none items-center gap-1 text-2xs text-ink3">
      <Icon name="check" className="ic-xs" />
      {children}
    </span>
  );
}
