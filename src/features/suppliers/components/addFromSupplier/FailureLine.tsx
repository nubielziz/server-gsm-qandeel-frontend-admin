// FailureLine: the one line the Add-from-supplier form keeps under its rows when a call fails: a refused start of a whole-groups run, or an import
// of single services that stopped part-way (the Add button then says Continue). The progress and the result are toasts and the button's own
// words now (decision 047), so nothing else is drawn here.
import type { AddState } from './hooks/useAddFromSupplier';

/** The server's words for the failure of the way that is on screen, in the critical colour and announced when they appear; nothing when none. */
export function FailureLine({ add }: { add: AddState }) {
  const failure = add.way === 'groups' ? add.groups.failure : add.singles.failure;
  if (!failure) return null;
  return (
    <p className="text-sm text-crit-fg" role="alert">
      {failure.text}
    </p>
  );
}
