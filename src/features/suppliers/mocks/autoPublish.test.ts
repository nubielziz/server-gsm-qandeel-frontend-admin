// Tests for the part of the suppliers mock that plays decision 047's automatic publish: a Quick add run and an import put the active services they
// create on the shop (listings in the storefront mock store), services made Inactive stay off it, a service that was only updated gets no page, and a
// `publish` key in the Quick add body is ignored. They run through the API functions against the whole mock server, as the screens do.
import { beforeEach, describe, expect, it } from 'vitest';
import { shopFactsReader } from '@/features/storefront/mocks';
import { mockServer } from '@/mocks/node';
import { setupMockApi, signInAs } from '@/test/mockApi';
import { getQuickAddRun, importServices, startQuickAdd } from '../api';
import type { QuickAddBody } from '../types';
import { mocks, suppliersState } from './index';

setupMockApi();
beforeEach(async () => {
  mockServer.use(...mocks.handlers);
  await signInAs();
});

/** Nordic GSM's USA group holds one service not in the console yet (Sprint USA Premium Unlock). */
const USA: QuickAddBody = { scope: 'groups', groups: [{ type: 'imei', remoteGroup: 'USA' }] };

/** The id of the console service a supplier service became, or null while it is not imported. */
async function serviceOf(name: string): Promise<number | null> {
  const state = await suppliersState();
  return state.catalogue.list().find((item) => item.name === name)?.linkedServiceId ?? null;
}

/** The id of a supplier service of Nordic GSM that is not in the console yet. */
async function newItem(name: string): Promise<number> {
  const state = await suppliersState();
  const item = state.catalogue.list().find((row) => row.supplierId === 1 && row.name === name);
  if (!item || item.imported) throw new Error(`${name} is not a new service of Nordic GSM.`);
  return item.id;
}

describe('a Quick add run', () => {
  it('puts the active services it made on the shop, switched on', async () => {
    const run = await startQuickAdd(1, USA);
    expect(run.total).toBe(1);
    const id = await serviceOf('Sprint USA Premium Unlock');
    expect(id).not.toBeNull();
    expect((await shopFactsReader())(id as number)).toMatchObject({ isListed: true, locked: false });
    // The run's own answer carries no publish member: the server does it by itself.
    expect(run).not.toHaveProperty('publish');
    expect((await getQuickAddRun(1, run.id)).id).toBe(run.id);
  });

  it('puts nothing on the shop for services added Inactive', async () => {
    await startQuickAdd(1, { ...USA, serviceStatus: 'disabled' });
    const id = await serviceOf('Sprint USA Premium Unlock');
    expect(id).not.toBeNull();
    expect((await shopFactsReader())(id as number)).toMatchObject({ listingId: null, isListed: false });
  });

  it('ignores a publish key, as the server does: the active services go on the shop, the Inactive ones do not', async () => {
    await startQuickAdd(1, { ...USA, publish: { listed: false } } as QuickAddBody);
    const id = await serviceOf('Sprint USA Premium Unlock');
    expect((await shopFactsReader())(id as number).isListed).toBe(true);
  });
});

describe('an import', () => {
  it('puts the active services it created on the shop, and names them', async () => {
    const item = await newItem('Telstra Australia Unlock');
    const result = await importServices(1, { supplierServiceIds: [item] });
    expect(result.created).toBe(1);
    expect(result.createdServiceIds).toHaveLength(1);
    expect((await shopFactsReader())(result.createdServiceIds![0])).toMatchObject({ isListed: true });
  });

  it('puts nothing on the shop for services imported Inactive', async () => {
    const item = await newItem('Telstra Australia Unlock');
    const result = await importServices(1, { supplierServiceIds: [item], status: 'disabled' });
    const facts = (await shopFactsReader())(result.createdServiceIds![0]);
    expect(facts).toMatchObject({ listingId: null, isListed: false });
  });

  it('makes no shop page for a service it only found unchanged', async () => {
    const item = await newItem('Telstra Australia Unlock');
    const first = await importServices(1, { supplierServiceIds: [item], status: 'disabled' });
    const again = await importServices(1, { supplierServiceIds: [item] });
    expect(again).toMatchObject({ created: 0, unchanged: 1, createdServiceIds: [] });
    expect((await shopFactsReader())(first.createdServiceIds![0]).listingId).toBeNull();
  });
});
