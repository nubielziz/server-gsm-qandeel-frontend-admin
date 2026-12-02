// Everything the Add-from-supplier form shows and does: the supplier and the way in, the choices (group, status) and the two paths. It
// reads the connected suppliers, the chosen supplier's groups and the groups of ours with the page's kind, and works out why Add waits.
// The components only draw what this returns. The shop is not a choice here: the server puts the active services on it (decision 047).
import { useState } from 'react';
import type { Id } from '@/lib/api';
import type { ServiceType } from '@/lib/serviceTypes';
import { useServiceGroups } from '../../../hooks/useQuickAdd';
import { useSupplierGrants } from '../../../hooks/useSupplierGrants';
import { useSuppliers } from '../../../hooks/useSuppliers';
import type { ImportServiceStatus } from '../../../types';
import {
  addBlock,
  CATALOG_CREATE,
  CATALOG_READ,
  kindGroups,
  kindTypeText,
  startNotice,
  supplierBlock,
  SUPPLIERS_READ,
  type AddInitial,
  type AddWay,
  type ImportChoice,
} from '../lib/addRules';
import { useGroupsAdd } from './useGroupsAdd';
import { useKindCategories } from './useKindCategories';
import { useSinglesAdd } from './useSinglesAdd';

/** What the form takes: the page's kind, where the address says to start, and who to tell when services were added. */
export type AddFromSupplierArgs = {
  type: ServiceType;
  initial?: AddInitial;
  /** Told once for each answer that added services; the form works without being told. */
  onDone?: (createdIds: Id[]) => void;
  /** The supplier of `initial` cannot be changed (the Suppliers page chooses it). */
  fixedSupplier?: boolean;
  /** The way in is fixed and the form draws no Add switch (the Suppliers page's +Add Services and +Add Group views, decision 047). */
  way?: AddWay;
};

const ignoreDone: (createdIds: Id[]) => void = () => undefined;

/** What the form components receive. */
export type AddState = ReturnType<typeof useAddFromSupplier>;

/**
 * The state of the form for one kind of service (the form is mounted again when the kind changes, so a pick never crosses kinds).
 * Choosing another supplier forgets the picks and the result of the first. `locked` is true while an import that stopped part-way waits to be
 * continued: its status and group stay as they were.
 */
export function useAddFromSupplier({
  type,
  initial,
  onDone = ignoreDone,
  fixedSupplier = false,
  way: fixedWay,
}: AddFromSupplierArgs) {
  const grants = useSupplierGrants();
  const suppliersLock = grants.needs(SUPPLIERS_READ);
  const suppliers = useSuppliers({ enabled: grants.ready && !suppliersLock.disabled });
  const [supplierId, setSupplierId] = useState<Id | null>(initial?.supplierId ?? null);
  const [chosenWay, setWay] = useState<AddWay>(initial?.from ?? 'groups');
  const way = fixedWay ?? chosenWay;
  const [status, setStatus] = useState<ImportServiceStatus>('active');
  const [categoryId, setCategoryId] = useState<Id | null>(null);

  const named = suppliers.suppliers.find((candidate) => candidate.id === supplierId);
  const supplier = named && supplierBlock(named) === undefined ? named : undefined;
  // Only once the list has been read: before that every supplier would be "not among the connected ones" for a moment.
  const notice =
    suppliers.query.isSuccess && supplierId !== null && !supplier
      ? startNotice(supplierId, suppliers.suppliers)
      : undefined;

  const groupsQuery = useServiceGroups(supplier?.id);
  const everyGroup = groupsQuery.data?.groups ?? [];
  const kindList = kindGroups(everyGroup, type);
  const categoriesLock = grants.needs(CATALOG_READ);
  const categories = useKindCategories(type, grants.ready && way === 'services' && !categoriesLock.disabled);

  const choice: ImportChoice = { status, categoryId };

  const groups = useGroupsAdd({ supplier, groups: groupsQuery, type, status, onDone });
  const singles = useSinglesAdd({
    supplier: way === 'services' && kindList.length > 0 ? supplier : undefined,
    kindType: kindTypeText(everyGroup, type),
    kind: type,
    choice,
    onDone,
  });
  const locked = way === 'services' && singles.resuming;

  const block = addBlock({
    permission: grants.needs(CATALOG_CREATE),
    supplierChosen: supplier !== undefined,
    way,
    picked: way === 'groups' ? groups.picked.groups : singles.selection.selected.size,
    tooMany: way === 'groups' && groups.picked.tooMany,
    live: groups.live,
    nothingToAdd: way === 'services' && singles.nothingToAdd,
    needsConfirm: way === 'groups' && groups.needsConfirm,
    confirmed: groups.confirmed,
  });

  return {
    type,
    grants,
    fixedSupplier,
    /** The supplier the address named, also when it cannot be used (its name is still shown when the supplier is fixed). */
    named,
    suppliers,
    suppliersLock,
    supplier,
    notice,
    way,
    /** The way in cannot be changed: the form draws no Add switch. */
    wayFixed: fixedWay !== undefined,
    setWay,
    status,
    setStatus,
    categoryId,
    setCategoryId,
    categories,
    categoriesLock,
    groupsQuery,
    kindList,
    groups,
    singles,
    locked,
    block,
    adding: way === 'groups' ? groups.adding : singles.adding,
    /** Chooses a supplier (or none); what was picked for the one before is forgotten. */
    chooseSupplier(id: Id | null) {
      setSupplierId(id);
      groups.reset();
      singles.reset();
    },
    submit: () => (way === 'groups' ? groups.begin() : singles.begin()),
  };
}
