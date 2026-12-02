// Types of Quick add (feature 26): the supplier's service groups with their counts, the body that starts a run, and the run the
// console follows. The three routes are backend additions, not in the map (backend B214), so every shape is an assumed
// contract that follows the plan of feature 26.
import type { Id, IsoDateTime } from '@/lib/api';

/**
 * A group is the pair `(type, remoteGroup)` exactly as the server stores it (two types may share a group name). `remoteGroup`
 * can be an empty string: the import names that category "Imported". Every service is counted in exactly one bucket:
 * `imported`, else `unavailable`, else `unsupported`, else `addable`; `total` is the sum.
 */
export type ServiceGroup = {
  type: string;
  remoteGroup: string;
  total: number;
  addable: number;
  imported: number;
  /** No longer listed by the supplier. */
  unavailable: number;
  /** Of a type the console cannot sell. */
  unsupported: number;
};

/** The same five counts over the whole supplier. */
export type ServiceGroupTotals = Omit<ServiceGroup, 'type' | 'remoteGroup'>;

/** Where a run is. `failed` also covers a run that stopped without a word (no heartbeat for 5 minutes). */
export type QuickAddRunStatus = 'queued' | 'running' | 'succeeded' | 'failed';

/** Whether the services of a run are added on sale or switched off. */
export type QuickAddServiceStatus = 'active' | 'disabled';

/** A group as a run or a request names it: the stored text, never trimmed. */
export type QuickAddGroupRef = Pick<ServiceGroup, 'type' | 'remoteGroup'>;

/** A service the run could not add. The server keeps at most 20. */
export type QuickAddFailure = { supplierServiceId: Id; name: string; reason: string };

/** One quick add run. `processed` is `created + skipped + failed`; `groups` is empty when the scope is `all`. */
export type QuickAddRun = {
  id: Id;
  supplierId: Id;
  scope: 'all' | 'groups';
  groups: QuickAddGroupRef[];
  serviceStatus: QuickAddServiceStatus;
  status: QuickAddRunStatus;
  total: number;
  processed: number;
  created: number;
  skipped: number;
  failed: number;
  categoriesCreated: number;
  failures: QuickAddFailure[];
  error: string | null;
  requestedBy: Id | null;
  createdAt: IsoDateTime;
  startedAt: IsoDateTime | null;
  finishedAt: IsoDateTime | null;
};

/** Answer of `GET /admin/suppliers/:id/service-groups`: one row per group, the totals and the supplier's newest run (or null). */
export type ServiceGroups = {
  groups: ServiceGroup[];
  totals: ServiceGroupTotals;
  latestRun: QuickAddRun | null;
};

/**
 * Body of `POST /admin/suppliers/:id/quick-add`. The console sends a scope, never ids: `all` takes no groups, `groups` takes 1
 * to 500. `serviceStatus` is left out for the server's default, on sale. There is no `publish` key: the server puts the active services
 * a run made on the shop by itself (decision 047; it ignores the key if it is sent).
 */
export type QuickAddBody =
  | { scope: 'all'; serviceStatus?: QuickAddServiceStatus }
  | { scope: 'groups'; groups: QuickAddGroupRef[]; serviceStatus?: QuickAddServiceStatus };
