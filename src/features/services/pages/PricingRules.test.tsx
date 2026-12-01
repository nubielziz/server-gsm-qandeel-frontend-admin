// Tests for the Merchant price rules tab of the Price Rules view (the old Rules and groups tab), run through the whole app against the
// dev mock API: the ranks (read-only, with a link to the Ranks view of the Accounts page), the pricing rules table with New rule, Edit, Turn
// off and Delete, the server's refusals, and the notes.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fmtDay } from '@/lib/format';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi, signInAs } from '@/test/renderApp';
import { createPricingRule, getPricingRule, listPricingRules } from '../api';
import { groupHandlers } from '../mocks/testGroups';
import { dialogOf, openProducts } from '../test/productsPage';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
// The accounts feature serves the rank list; these tests bring their own copy of it.
beforeEach(() => mockServer.use(...groupHandlers));

const RULES = '/products?view=rules&tab=merchant';
const START = new Date(2026, 2, 5);
const END = new Date(2026, 2, 20);

/** The row of the pricing rules table that holds some text. */
async function ruleRow(text: string) {
  const table = within(await screen.findByRole('table', { name: 'Pricing rules' }));
  return within((await table.findByText(text)).closest('tr') as HTMLElement);
}

describe('ranks', () => {
  it('lists the ranks with their discount and accounts, read-only, and links to where they are managed', async () => {
    await openProducts(RULES);
    const table = within(await screen.findByRole('table', { name: 'Ranks' }));
    expect(table.getByRole('columnheader', { name: 'Rank' })).toBeInTheDocument();
    expect(table.getByRole('columnheader', { name: 'Accounts' })).toBeInTheDocument();
    expect(
      within(table.getByText('Standard').closest('tr') as HTMLElement).getByText('None'),
    ).toBeInTheDocument();
    const wholesale = within(table.getByText('Wholesale').closest('tr') as HTMLElement);
    expect(wholesale.getByText('-4%')).toBeInTheDocument();
    expect(wholesale.getByText('6')).toBeInTheDocument();
    expect(within(table.getByText('VIP').closest('tr') as HTMLElement).getByText('-8%')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Manage ranks' })).toHaveAttribute(
      'href',
      '/accounts?view=ranks',
    );
  });

  it('points to the Accounts page, not the old merchants page, for a merchant’s own price', async () => {
    await openProducts(RULES);
    await screen.findByRole('table', { name: 'Ranks' });
    const note = within(
      screen.getByText(/Prices part of that merchant’s account/).closest('p') as HTMLElement,
    );
    expect(note.getByRole('link', { name: 'Accounts' })).toHaveAttribute('href', '/accounts?chip=merchants');
    expect(document.querySelector('a[href^="/merchants"]')).toBeNull();
  });

  it('needs groups:read to show the groups', async () => {
    await openProducts(RULES, { permissions: ['pricing:read'] });
    expect(
      await screen.findByText('You need the groups:read permission to see the ranks.'),
    ).toBeInTheDocument();
  });
});

describe('the rules table', () => {
  it('draws the status as a square and its word and the type as plain words, with no badge or tag', async () => {
    await openProducts(RULES);
    const row = await ruleRow('Carrier unlock (category)');
    expect(row.getByText('On').firstElementChild).toHaveClass('status-sq', 'status-sq-ok');
    expect(row.getByText('Discount').closest('.tag')).toBeNull();
    const table = screen.getByRole('table', { name: 'Pricing rules' });
    expect(table.querySelector('.badge, .tag')).toBeNull();
    expect(screen.getByRole('region', { name: 'Merchant price rules' }).querySelector('.panel')).toBeNull();
  });

  it('keeps New rule, the view’s one primary button, in the pinned bar', async () => {
    await openProducts(RULES);
    const button = await screen.findByRole('button', { name: 'New rule' });
    expect(button.className).toContain('btn-primary');
    expect(button.closest('.pinned-bar')).not.toBeNull();
  });

  it('shows the demo’s Carrier unlock promo as a discount rule', async () => {
    await openProducts(RULES);
    const row = await ruleRow('Carrier unlock (category)');
    expect(row.getByText('Discount')).toBeInTheDocument();
    expect(row.getByText('−2%')).toBeInTheDocument();
    expect(row.getByText('priority 100')).toBeInTheDocument();
    expect(row.getByText('On')).toBeInTheDocument();
    expect(screen.getByText('Price limit')).toBeInTheDocument();
    expect(
      screen.getByText(/A price can be any amount from the cost up; selling under the cost is refused\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/minimum profit/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Set a group price from the row menu of a service/)).toBeInTheDocument();
  });

  it('turns a rule off and back on without losing it', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const row = await ruleRow('Carrier unlock (category)');
    await user.click(row.getByRole('button', { name: 'Turn off rule 1' }));
    expect(await screen.findByText('Rule turned off')).toBeInTheDocument();
    expect(screen.getByText('New orders use the base price.')).toBeInTheDocument();
    expect((await getPricingRule(1)).isActive).toBe(false);
    const off = await ruleRow('Carrier unlock (category)');
    await waitFor(() => expect(off.getByText('Off')).toBeInTheDocument());
    await user.click(off.getByRole('button', { name: 'Turn on rule 1' }));
    expect(await screen.findByText('Rule turned on')).toBeInTheDocument();
    expect((await getPricingRule(1)).isActive).toBe(true);
  });

  it('deletes a rule after a review step', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const row = await ruleRow('Carrier unlock (category)');
    await user.click(row.getByRole('button', { name: 'Delete rule 1' }));
    const dialog = dialogOf('Delete this rule?');
    expect(
      dialog.getByText(/The discount rule for Carrier unlock \(category\) is removed\./),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Delete rule' }));
    expect(await screen.findByText('Rule removed')).toBeInTheDocument();
    expect(await screen.findByText('No pricing rules')).toBeInTheDocument();
    expect((await listPricingRules()).total).toBe(0);
  });
});

describe('New rule and Edit rule: fewer inputs (decision 035)', () => {
  const FOLDED = ['Priority', 'Rounding', 'Starts', 'Ends'];

  async function openNew(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'New rule' }));
    const dialog = dialogOf('New rule');
    await dialog.findByRole('option', { name: 'Credits' });
    return dialog;
  }

  it('shows Applies to, the target, Type, Rank, Percentage and Fixed amount, and folds the other four away, closed', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const dialog = await openNew(user);
    for (const name of ['Applies to', 'Category', 'Type', 'Rank']) {
      expect(dialog.getByRole('combobox', { name })).toBeVisible();
    }
    for (const name of ['Percentage', 'Fixed amount (USD)']) {
      expect(dialog.getByRole('textbox', { name })).toBeVisible();
    }
    const fold = dialog.getByRole('button', { name: 'More options' });
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    for (const label of FOLDED) expect(dialog.getByLabelText(label)).not.toBeVisible();
    await user.click(fold);
    for (const label of FOLDED) expect(dialog.getByLabelText(label)).toBeVisible();
    expect(dialog.queryByLabelText(/Minimum profit/)).not.toBeInTheDocument();
    expect(dialog.getByLabelText('Priority')).toHaveValue('100');
    expect(dialog.getByRole('combobox', { name: 'Rounding' })).toHaveDisplayValue('No rounding');
  });

  it('sends what it sent before for a form left at its defaults', async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    mockServer.use(
      http.post('*/admin/pricing-rules', async ({ request }) => {
        bodies.push(await request.clone().json());
        return undefined;
      }),
    );
    await openProducts(RULES);
    const dialog = await openNew(user);
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Category' }), 'Credits');
    await user.type(dialog.getByRole('textbox', { name: 'Percentage' }), '5');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await screen.findByText('Rule added')).toBeInTheDocument();
    expect(bodies).toEqual([
      {
        scope: 'category',
        targetId: expect.any(Number),
        groupId: null,
        kind: 'discount',
        percent: '5.0000',
        fixed: '0.0000',
        rounding: 'none',
        minProfit: '0.0000',
        priority: 100,
        startsAt: null,
        endsAt: null,
      },
    ]);
  });

  it('opens the fold when the rule being edited holds a value that is not a default, and keeps it closed otherwise', async () => {
    const user = userEvent.setup();
    await signInAs();
    await createPricingRule({
      scope: 'global',
      targetId: null,
      groupId: null,
      kind: 'margin',
      percent: '1.0000',
      fixed: '0.0000',
      rounding: 'ends_99',
      minProfit: '0.0000',
      priority: 100,
      startsAt: null,
      endsAt: null,
    });
    await openProducts(RULES);
    // The seeded rule is on the defaults: closed.
    const plain = await ruleRow('Carrier unlock (category)');
    await user.click(plain.getByRole('button', { name: 'Edit rule 1' }));
    const closed = dialogOf('Edit rule');
    expect(closed.getByRole('button', { name: 'More options' })).toHaveAttribute('aria-expanded', 'false');
    await user.click(closed.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit rule' })).not.toBeInTheDocument());
    // The made rule rounds to .99: open, with the value in view.
    const custom = await ruleRow('Every service');
    await user.click(custom.getByRole('button', { name: /^Edit rule/ }));
    const open = dialogOf('Edit rule');
    expect(open.getByRole('button', { name: 'Hide more options' })).toHaveAttribute('aria-expanded', 'true');
    expect(open.getByRole('combobox', { name: 'Rounding' })).toBeVisible();
    expect(open.getByRole('combobox', { name: 'Rounding' })).toHaveDisplayValue('Ends in .99');
  });
});

describe('New rule and Edit rule', () => {
  async function openNewRule(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'New rule' }));
    const dialog = dialogOf('New rule');
    await dialog.findByRole('option', { name: 'Credits' });
    return dialog;
  }

  it('adds a promo for a category with dates', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const dialog = await openNewRule(user);
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Category' }), 'Credits');
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Type' }), 'Promo (a discount for a time)');
    await user.type(dialog.getByRole('textbox', { name: 'Percentage' }), '5');
    await user.click(dialog.getByRole('button', { name: 'More options' }));
    await user.type(dialog.getByLabelText('Starts'), '2026-03-05');
    await user.type(dialog.getByLabelText('Ends'), '2026-03-20');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await screen.findByText('Rule added')).toBeInTheDocument();
    const row = await ruleRow('Credits (category)');
    expect(row.getByText('Promo')).toBeInTheDocument();
    expect(row.getByText('−5%')).toBeInTheDocument();
    expect(row.getByText(`From ${fmtDay(START)} to ${fmtDay(END)}`)).toBeInTheDocument();
    const rules = (await listPricingRules()).data;
    expect(rules.at(-1)).toMatchObject({
      scope: 'category',
      kind: 'promo',
      percent: '5.0000',
      fixed: '0.0000',
      // Whole calendar days of the browser's time zone.
      startsAt: new Date(2026, 2, 5, 0, 0, 0, 0).toISOString(),
      endsAt: new Date(2026, 2, 20, 23, 59, 59, 999).toISOString(),
    });
  });

  it('adds a margin rule for one rank with a fixed amount and rounding', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const dialog = await openNewRule(user);
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Applies to' }), 'Every service');
    expect(dialog.queryByRole('combobox', { name: 'Category' })).not.toBeInTheDocument();
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Type' }), 'Margin (adds to the price)');
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Rank' }), 'Wholesale');
    await user.type(dialog.getByRole('textbox', { name: 'Fixed amount (USD)' }), '0.50');
    await user.click(dialog.getByRole('button', { name: 'More options' }));
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Rounding' }), 'Nearest $0.05');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await screen.findByText('Rule added')).toBeInTheDocument();
    const row = await ruleRow('Every service');
    expect(row.getByText('+$0.50')).toBeInTheDocument();
    expect(row.getByText('Wholesale group only')).toBeInTheDocument();
    expect(row.getByText(/Nearest \$0\.05/)).toBeInTheDocument();
  });

  it('asks for an adjustment and a target before it calls the server', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const dialog = await openNewRule(user);
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await dialog.findByText('Choose the category.')).toBeInTheDocument();
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Category' }), 'Credits');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await dialog.findByText('Enter a percent or a fixed amount.')).toBeInTheDocument();
    await user.type(dialog.getByRole('textbox', { name: 'Percentage' }), '5');
    await user.click(dialog.getByRole('button', { name: 'More options' }));
    await user.type(dialog.getByLabelText('Starts'), '2026-03-20');
    await user.type(dialog.getByLabelText('Ends'), '2026-03-05');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await dialog.findByText('The end date is before the start date.')).toBeInTheDocument();
    expect((await listPricingRules()).total).toBe(1);
  });

  it('shows the server’s words under the field it names', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    mockServer.use(
      http.post('*/admin/pricing-rules', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'percent', message: 'A promo cannot be more than 30%.' },
        ]),
      ),
    );
    const dialog = await openNewRule(user);
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Category' }), 'Credits');
    await user.type(dialog.getByRole('textbox', { name: 'Percentage' }), '90');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await dialog.findByText('A promo cannot be more than 30%.')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Percentage' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows the server’s messages under the type, the rank and the rounding', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.post('*/admin/pricing-rules', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'kind', message: 'Promos need dates.' },
          { field: 'groupId', message: 'That group has no rules.' },
          { field: 'rounding', message: 'That rounding is not offered.' },
        ]),
      ),
    );
    await openProducts(RULES);
    const dialog = await openNewRule(user);
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Category' }), 'Credits');
    await user.type(dialog.getByRole('textbox', { name: 'Percentage' }), '5');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await dialog.findByText('Promos need dates.')).toBeInTheDocument();
    expect(dialog.getByRole('combobox', { name: 'Type' })).toHaveAttribute('aria-invalid', 'true');
    expect(dialog.getByText('That group has no rules.')).toBeInTheDocument();
    expect(dialog.getByRole('combobox', { name: 'Rank' })).toHaveAttribute('aria-invalid', 'true');
    expect(dialog.getByText('That rounding is not offered.')).toBeInTheDocument();
    // The rounding is in the fold, which was closed: the message opened it.
    expect(dialog.getByRole('combobox', { name: 'Rounding' })).toBeVisible();
    expect(dialog.getByRole('combobox', { name: 'Rounding' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('puts a message about the target of a rule on every service in the error slot, as it has no menu', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.post('*/admin/pricing-rules', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'targetId', message: 'A global rule has no target.' },
        ]),
      ),
    );
    await openProducts(RULES);
    const dialog = await openNewRule(user);
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Applies to' }), 'Every service');
    await user.type(dialog.getByRole('textbox', { name: 'Percentage' }), '5');
    await user.click(dialog.getByRole('button', { name: 'Add rule' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('targetId: A global rule has no target.');
  });

  it('says so, with a Retry, when the groups or the categories could not be loaded', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.get('*/admin/client-groups', () => problem(403, 'FORBIDDEN', 'No access', 'Groups are closed.')),
      http.get('*/admin/service-categories', () => problem(403, 'FORBIDDEN', 'No access', 'Closed.'), {
        once: true,
      }),
    );
    await openProducts(RULES);
    await user.click(await screen.findByRole('button', { name: 'New rule' }));
    const dialog = dialogOf('New rule');
    expect(await dialog.findByText(/Could not load ranks\./)).toBeInTheDocument();
    expect(await dialog.findByText(/Could not load the categories\./)).toBeInTheDocument();
    // Retry on the categories works (the first answer was the only refusal); the groups stay refused.
    await user.click(
      within(dialog.getByText(/Could not load the categories\./)).getByRole('button', { name: 'Retry' }),
    );
    expect(await dialog.findByRole('option', { name: 'Credits' })).toBeInTheDocument();
    expect(dialog.queryByText(/Could not load the categories/)).not.toBeInTheDocument();
    expect(dialog.getByText(/Could not load ranks\./)).toBeInTheDocument();
  });

  it('edits a rule, sending only the field that changed and never a minimum profit', async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    mockServer.use(
      http.patch('*/admin/pricing-rules/:id', async ({ request }) => {
        bodies.push(await request.clone().json());
        return undefined;
      }),
    );
    await openProducts(RULES);
    const row = await ruleRow('Carrier unlock (category)');
    await user.click(row.getByRole('button', { name: 'Edit rule 1' }));
    const dialog = dialogOf('Edit rule');
    expect(await dialog.findByRole('textbox', { name: 'Percentage' })).toHaveValue('2');
    await user.clear(dialog.getByRole('textbox', { name: 'Percentage' }));
    await user.type(dialog.getByRole('textbox', { name: 'Percentage' }), '3');
    await user.click(dialog.getByRole('button', { name: 'Save rule' }));
    expect(await screen.findByText('Rule saved')).toBeInTheDocument();
    expect(bodies).toEqual([{ percent: '3.0000' }]);
    expect(await getPricingRule(1)).toMatchObject({ percent: '3.0000', kind: 'discount', priority: 100 });
    expect(await (await ruleRow('Carrier unlock (category)')).findByText('−3%')).toBeInTheDocument();
  });

  it('keeps the rule’s category chosen, and clears it when the rule is made to cover a service', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const row = await ruleRow('Carrier unlock (category)');
    await user.click(row.getByRole('button', { name: 'Edit rule 1' }));
    const dialog = dialogOf('Edit rule');
    await dialog.findByRole('option', { name: 'Credits' });
    expect(dialog.getByRole('combobox', { name: 'Category' })).toHaveDisplayValue('Carrier unlock');
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Applies to' }), 'One service');
    expect(dialog.getByRole('combobox', { name: 'Service' })).toHaveDisplayValue('Choose a service');
    await user.click(dialog.getByRole('button', { name: 'Save rule' }));
    expect(await dialog.findByText('Choose the service.')).toBeInTheDocument();
    expect((await getPricingRule(1)).scope).toBe('category');
  });

  it('says so when nothing changed', async () => {
    const user = userEvent.setup();
    await openProducts(RULES);
    const row = await ruleRow('Carrier unlock (category)');
    await user.click(row.getByRole('button', { name: 'Edit rule 1' }));
    await user.click(dialogOf('Edit rule').getByRole('button', { name: 'Save rule' }));
    expect(await screen.findByText('Nothing changed')).toBeInTheDocument();
  });
});

describe('permissions', () => {
  it('lets a reader see the rules but not change them', async () => {
    await openProducts(RULES, { permissions: ['pricing:read', 'groups:read'] });
    const row = await ruleRow('Carrier unlock (category)');
    expect(row.getByRole('button', { name: 'Edit rule 1' })).toBeDisabled();
    expect(row.getByRole('button', { name: 'Turn off rule 1' })).toBeDisabled();
    expect(row.getByRole('button', { name: 'Delete rule 1' })).toBeDisabled();
    const create = screen.getByRole('button', { name: 'New rule' });
    expect(create).toBeDisabled();
    expect(create).toHaveAttribute('title', 'You need the pricing:create permission');
  });
});
