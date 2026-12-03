// ShopTypesPanel: the "Service types" panel of the Shop tab: one switch per type, on means on show. Turning one off sends the whole new
// `hiddenServiceTypes` list; the last type on show cannot be turned off. The server's sentence for the key shows under the list.
import { Panel, Switch } from '@/components/ui';
import { SERVICE_TYPES, TYPE_LABEL, type ServiceType } from '@/lib/serviceTypes';
import { hiddenAfter, isLastShown, LAST_TYPE_TEXT, TYPES_PANEL_TEXT } from '../lib/shop';

export interface ShopTypesPanelProps {
  /** The types that are hidden now. */
  hidden: readonly ServiceType[];
  lock: { disabled: boolean; title?: string };
  saving: boolean;
  /** The server's message for `hiddenServiceTypes`, or empty. */
  error: string;
  /** Saves the whole new list, and says which type was turned and to what. */
  onSave: (hidden: ServiceType[], turned: ServiceType, on: boolean) => void;
}

/** The type switches. */
export function ShopTypesPanel({ hidden, lock, saving, error, onSave }: ShopTypesPanelProps) {
  return (
    <Panel title="Service types" sub={TYPES_PANEL_TEXT} flush>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {SERVICE_TYPES.map((type) => {
          const on = !hidden.includes(type);
          const last = on && isLastShown(hidden, type);
          return (
            <li key={type} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-3">
              <div className="min-w-0 flex-1 basis-72">
                <p className="text-sm font-medium">{TYPE_LABEL[type]}</p>
                <p className="text-xs text-ink3">{last ? LAST_TYPE_TEXT : on ? 'On show.' : 'Hidden.'}</p>
              </div>
              <Switch
                checked={on}
                label={`${on ? 'Turn off' : 'Turn on'}: ${TYPE_LABEL[type]}`}
                disabled={lock.disabled || saving || last}
                title={last ? LAST_TYPE_TEXT : lock.title}
                onChange={(next) => onSave(hiddenAfter(hidden, type, next), type, next)}
              />
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="border-t border-line px-3.5 py-2.5 text-xs text-crit-fg" role="alert">
          {error}
        </p>
      )}
    </Panel>
  );
}
