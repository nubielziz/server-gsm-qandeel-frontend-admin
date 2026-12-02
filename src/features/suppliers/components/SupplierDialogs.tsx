// SupplierDialogs: shows the dialog the page asked for (`SupplierDialogState`) and wires what happens after it: a deleted supplier leaves the
// address, so the page opens the first supplier. One dialog at a time.
import type { Supplier } from '../types';
import { DeleteDialog } from './DeleteDialog';
import { DisableDialog } from './DisableDialog';
import { LinksDialog } from './LinksDialog';
import { RerouteDialog } from './RerouteDialog';
import type { SupplierDialogState } from './supplierDialogState';

export interface SupplierDialogsProps {
  dialog: SupplierDialogState | null;
  onChange: (dialog: SupplierDialogState | null) => void;
  /** Called after a supplier was deleted: the page leaves its address. */
  onDeleted: (supplier: Supplier) => void;
}

/** Renders the open dialog. */
export function SupplierDialogs({ dialog, onChange, onDeleted }: SupplierDialogsProps) {
  if (!dialog) return null;
  const close = () => onChange(null);

  switch (dialog.kind) {
    case 'disable':
      return <DisableDialog supplier={dialog.supplier} links={dialog.links} onClose={close} />;
    case 'delete':
      return <DeleteDialog supplier={dialog.supplier} onClose={close} onDeleted={onDeleted} />;
    case 'links':
      return <LinksDialog link={dialog.link} onClose={close} />;
    case 'reroute':
      return <RerouteDialog supplier={dialog.supplier} onClose={close} />;
  }
}
