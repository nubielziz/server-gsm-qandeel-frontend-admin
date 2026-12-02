// Quick add's keys, counts and words: how a group is told apart, what the picks add up to, the body that starts a run, and the
// lines that tell what a run did. Pure, so the form only shows what these return. The server decides what is added (and puts the active
// services it made on the shop by itself, decision 047); the counts here are for the picks.
import { num } from '@/lib/format';
import type {
  QuickAddBody,
  QuickAddGroupRef,
  QuickAddRun,
  QuickAddServiceStatus,
  ServiceGroup,
} from '../types';

/** The most groups one request can name; more than that is `all`. */
export const MAX_QUICK_ADD_GROUPS = 500;

/** Above this many services the form asks for a tick box before it adds them. */
export const CONFIRM_ABOVE = 500;

/** How often the form asks for the run while it is `queued` or `running`. */
export const RUN_POLL_MS = 1500;

/** "1 service", "12 services" (with a thousands separator). */
export function servicesText(count: number): string {
  return `${num(count)} ${count === 1 ? 'service' : 'services'}`;
}

/** "1 group", "3 groups". */
export function groupsText(count: number): string {
  return `${num(count)} ${count === 1 ? 'group' : 'groups'}`;
}

/** "all groups of Nordic GSM" or "3 groups of Nordic GSM": where a run takes its services from, in the sentence that tells what it adds. */
export function sourceText(scope: 'all' | 'groups', groups: number, supplierName: string): string {
  return scope === 'all' ? `all groups of ${supplierName}` : `${groupsText(groups)} of ${supplierName}`;
}

/** The key of a group in the set of picks: its type and its name, joined by a character no name holds. */
export function groupKey(group: QuickAddGroupRef): string {
  return `${group.type}\u0000${group.remoteGroup}`;
}

/** What the group is called on screen: its name, or "No group" for the empty name (the import files those under "Imported"). */
export function groupName(group: QuickAddGroupRef): string {
  return group.remoteGroup === '' ? 'No group' : group.remoteGroup;
}

/** "Apple iPhone (IMEI)": the group in a list that has no room for a tag. */
export function groupOption(group: QuickAddGroupRef): string {
  return `${group.remoteGroup} (${group.type.toUpperCase()})`;
}

/** The value of a group in a `<select>`: the pair as JSON, so any text a group name holds survives the round trip. */
export function groupValue(group: QuickAddGroupRef): string {
  return JSON.stringify([group.type, group.remoteGroup]);
}

/** Whether a group shows for the text typed in the search box (name or type, any case). */
export function matchesSearch(group: QuickAddGroupRef, text: string): boolean {
  const needle = text.trim().toLowerCase();
  if (needle === '') return true;
  return `${groupName(group)} ${group.type}`.toLowerCase().includes(needle);
}

/** The groups that have something to add; a group with nothing to add cannot be picked. */
export function pickable(groups: readonly ServiceGroup[]): ServiceGroup[] {
  return groups.filter((group) => group.addable > 0);
}

/** What "Select all groups" stands for: the keys of every group that has something to add, how many they are, and what they add. */
export function allPickable(groups: readonly ServiceGroup[]): {
  keys: string[];
  groups: number;
  services: number;
} {
  const chosen = pickable(groups);
  return {
    keys: chosen.map(groupKey),
    groups: chosen.length,
    services: chosen.reduce((total, group) => total + group.addable, 0),
  };
}

/** The picked groups that still have something to add, in the order of the list. A pick of a group that has vanished or emptied is ignored. */
export function pickedGroups(groups: readonly ServiceGroup[], picked: ReadonlySet<string>): ServiceGroup[] {
  return pickable(groups).filter((group) => picked.has(groupKey(group)));
}

/** How many groups are picked and how many services they would add. */
export function pickedTotals(
  groups: readonly ServiceGroup[],
  picked: ReadonlySet<string>,
): { groups: number; services: number } {
  const chosen = pickedGroups(groups, picked);
  return { groups: chosen.length, services: chosen.reduce((total, group) => total + group.addable, 0) };
}

/**
 * The body of the start request. When every group that has something to add is picked, the scope is `all` (no group list, no
 * limit of 500); otherwise it names the picked groups. `serviceStatus` is sent only for "Inactive": active is the server's
 * default. No `publish` key is ever sent: the server puts the active services a run made on the shop by itself (decision 047).
 */
export function quickAddBody(
  groups: readonly ServiceGroup[],
  picked: ReadonlySet<string>,
  serviceStatus: QuickAddServiceStatus,
): QuickAddBody {
  const chosen = pickedGroups(groups, picked);
  const extras = serviceStatus === 'disabled' ? ({ serviceStatus } as const) : {};
  if (chosen.length > 0 && chosen.length === pickable(groups).length) return { scope: 'all', ...extras };
  return {
    scope: 'groups',
    groups: chosen.map(({ type, remoteGroup }) => ({ type, remoteGroup })),
    ...extras,
  };
}

/** True when the body names more groups than a request can carry. */
export function tooManyGroups(body: QuickAddBody): boolean {
  return body.scope === 'groups' && body.groups.length > MAX_QUICK_ADD_GROUPS;
}

/** A run that is still going: waiting for the worker or working. */
export function isLive(run: Pick<QuickAddRun, 'status'>): boolean {
  return run.status === 'queued' || run.status === 'running';
}

/** The lines of a finished run: what was added, and each count that is not zero. */
export function resultLines(
  run: Pick<QuickAddRun, 'created' | 'skipped' | 'categoriesCreated' | 'failed'>,
): string[] {
  const lines = [`${servicesText(run.created)} added`];
  if (run.skipped > 0)
    lines.push(`${num(run.skipped)} skipped (already in the console or no longer available)`);
  if (run.categoriesCreated > 0) {
    lines.push(
      `${num(run.categoriesCreated)} ${run.categoriesCreated === 1 ? 'category' : 'categories'} created`,
    );
  }
  if (run.failed > 0) lines.push(`${num(run.failed)} could not be added`);
  return lines;
}

/**
 * A group with nothing left to add because every service of it the console can sell is in the console already (decision 048): the picker
 * shows a lock and "Already added" instead of a tick box. A group with nothing the console can sell is not "added".
 */
export function isAlreadyAdded(group: Pick<ServiceGroup, 'addable' | 'imported'>): boolean {
  return group.addable === 0 && group.imported > 0;
}
