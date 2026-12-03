// ContactRow: one contact detail of the Shop tab (Telegram, Facebook, Email or Phone): a labelled text box with its placeholder and Save. An
// empty box clears the detail. The server checks the value and its sentence shows under the box; what was typed stays until it is saved.
import { useState } from 'react';
import { Button } from '@/components/ui';
import type { ContactSpec } from '../lib/shop';

export interface ContactRowProps {
  spec: ContactSpec;
  /** The saved text; empty when the server has none. */
  saved: string;
  lock: { disabled: boolean; title?: string };
  saving: boolean;
  /** The server's message for this key, or empty. */
  error: string;
  /** Saves the trimmed text (an empty text clears the detail). */
  onSave: (text: string) => void;
}

/** A contact box with Save; Enter saves too. */
export function ContactRow({ spec, saved, lock, saving, error, onSave }: ContactRowProps) {
  const [text, setText] = useState(saved);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-medium">{spec.label}</p>
        <p className="mono text-2xs text-ink3">{spec.key}</p>
      </div>
      <form
        className="flex flex-1 basis-96 items-center gap-2 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(text.trim());
        }}
      >
        <label className="flex-1">
          <span className="sr-only">{spec.label}</span>
          <input
            className="input w-full"
            type="text"
            autoComplete="off"
            maxLength={200}
            value={text}
            placeholder={spec.placeholder}
            disabled={lock.disabled}
            title={lock.title}
            aria-invalid={error ? true : undefined}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <Button
          type="submit"
          size="sm"
          loading={saving}
          disabled={lock.disabled || text.trim() === saved}
          title={lock.title}
        >
          Save
        </Button>
      </form>
      {error && (
        <p className="basis-full text-end text-xs text-crit-fg" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
