// ShopTab: the "Shop" tab (decision 050): three panels for what the shop shows: the Help Center switch, the service types on show and the four
// contact details. Values come from `GET /admin/settings`; each change goes to `PATCH /admin/storefront/settings` with only the changed
// key, and the server's sentence for a key shows under its field (the Policies tab's pattern).
import { useState } from 'react';
import { Panel, QueryState, SkeletonTable, toast } from '@/components/ui';
import { TYPE_LABEL } from '@/lib/serviceTypes';
import { useSavePolicies } from '../hooks/useStorefrontSettings';
import { useSettings } from '../hooks/useSettings';
import { useSettingsGrants } from '../hooks/useSettingsGrants';
import { policyMessage } from '../lib/policies';
import {
  CONTACT_FIELDS,
  contactText,
  helpCenterOn,
  HELP_CENTER,
  hiddenTypesOf,
  shopToast,
} from '../lib/shop';
import type { ShopKey, ShopSettings } from '../types';
import { ContactRow } from './ContactRow';
import { SettingSwitch } from './SettingSwitch';
import { ShopTypesPanel } from './ShopTypesPanel';

/** The three panels. */
export function ShopTab() {
  const grants = useSettingsGrants();
  const settings = useSettings({ enabled: grants.ready && grants.can('settings:read') });
  const save = useSavePolicies();
  const [errors, setErrors] = useState<Partial<Record<ShopKey, string>>>({});
  const lock = grants.needs('settings:storefront');
  const hidden = hiddenTypesOf(settings.data);
  // The key being saved now: one request at a time, so the controls of that key wait and the others stay as they are.
  const savingKey = save.isPending && save.variables ? Object.keys(save.variables)[0] : undefined;

  // Saves one key alone; a refusal is kept under that key until the next try.
  const saveOne = (key: ShopKey, body: ShopSettings, done: string) => {
    setErrors((current) => ({ ...current, [key]: '' }));
    save.mutate(body, {
      onSuccess: () => toast({ kind: 'success', title: done, ttl: 2400 }),
      onError: (error) => setErrors((current) => ({ ...current, [key]: policyMessage(error, key) })),
    });
  };

  return (
    <QueryState
      isLoading={settings.isLoading}
      isError={settings.isError}
      error={settings.error}
      errorTitle="Could not load the shop settings"
      onRetry={() => void settings.refetch()}
      skeleton={
        <Panel flush>
          <SkeletonTable cols={2} rows={6} />
        </Panel>
      }
    >
      <div className="grid gap-4">
        <Panel title="Help Center" flush>
          <ul className="m-0 list-none divide-y divide-line p-0">
            <SettingSwitch
              spec={HELP_CENTER}
              on={helpCenterOn(settings.data)}
              lock={lock}
              saving={savingKey === HELP_CENTER.key}
              error={errors.helpCenter ?? ''}
              onSave={(value) =>
                saveOne('helpCenter', { helpCenter: value }, shopToast(HELP_CENTER.label, value))
              }
            />
          </ul>
        </Panel>
        <ShopTypesPanel
          hidden={hidden}
          lock={lock}
          saving={savingKey === 'hiddenServiceTypes'}
          error={errors.hiddenServiceTypes ?? ''}
          onSave={(next, turned, on) =>
            saveOne(
              'hiddenServiceTypes',
              { hiddenServiceTypes: next },
              shopToast(TYPE_LABEL[turned], on, ['on show', 'hidden']),
            )
          }
        />
        <Panel
          title="Contact details"
          sub="Shown at the bottom of every shop page. A field left empty is not shown."
          flush
        >
          <ul className="m-0 list-none divide-y divide-line p-0">
            {CONTACT_FIELDS.map((spec) => (
              <ContactRow
                // Starts again from the saved text after a save.
                key={`${spec.key}:${contactText(settings.data, spec.key)}`}
                spec={spec}
                saved={contactText(settings.data, spec.key)}
                lock={lock}
                saving={savingKey === spec.key}
                error={errors[spec.key] ?? ''}
                onSave={(text) =>
                  saveOne(
                    spec.key,
                    { [spec.key]: text },
                    text === '' ? `${spec.label} removed` : `${spec.label} saved`,
                  )
                }
              />
            ))}
          </ul>
        </Panel>
      </div>
    </QueryState>
  );
}
