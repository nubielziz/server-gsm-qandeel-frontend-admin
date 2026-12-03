// Tests for the Shop tab, run through the whole app against the dev mock API: the Help Center switch, one switch per service type (the whole
// new list goes to the server, the last type on show cannot be turned off), the four contact boxes (saved on their own, an empty box clears
// one), the server's sentence under its field, the read that fails, and permissions.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { getSettings } from '../api';
import { openSettings } from '../test/settingsPage';
import { recordRequests } from '../test/requests';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
afterEach(() => vi.restoreAllMocks());

const SHOP = '/settings?tab=shop';
const PATCH_PATH = '/admin/storefront/settings';
const box = (name: string) => screen.getByRole('textbox', { name });
/** The Save button that sits in the same row as a contact box. */
const saveOf = (name: string) =>
  within(box(name).closest('form') as HTMLElement).getByRole('button', { name: 'Save' });
const answerSettings = (settings: Record<string, unknown>) =>
  mockServer.use(http.get('*/admin/settings', () => HttpResponse.json(settings)));

describe('the panels', () => {
  it('shows the Help Center, the five service types and the four contact details with nothing set', async () => {
    await openSettings(SHOP);
    expect(await screen.findByRole('switch', { name: 'Turn off: Help Center' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Service types' })).toBeInTheDocument();
    for (const name of ['IMEI', 'Server', 'Remote', 'File', 'Rent']) {
      expect(screen.getByRole('switch', { name: `Turn off: ${name}` })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    }
    expect(screen.getByRole('heading', { name: 'Contact details' })).toBeInTheDocument();
    expect(box('Telegram')).toHaveAttribute('placeholder', 'https://t.me/yourname');
    expect(box('Facebook')).toHaveAttribute('placeholder', 'https://www.facebook.com/yourpage');
    expect(box('Email')).toHaveAttribute('placeholder', 'support@example.com');
    expect(box('Phone')).toHaveAttribute('placeholder', '+962 7 0000 0000');
    expect(box('Phone')).toHaveValue('');
    expect(
      screen.getByText('Shown at the bottom of every shop page. A field left empty is not shown.'),
    ).toBeInTheDocument();
  });

  it('shows what the settings hold: Help Center off, a hidden type and the saved contacts', async () => {
    answerSettings({
      helpCenter: false,
      hiddenServiceTypes: ['rent'],
      contactTelegram: 'https://t.me/shop',
      contactPhone: '+962 7 0000 0000',
    });
    await openSettings(SHOP);
    expect(await screen.findByRole('switch', { name: 'Turn on: Help Center' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('switch', { name: 'Turn on: Rent' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('switch', { name: 'Turn off: IMEI' })).toHaveAttribute('aria-checked', 'true');
    expect(box('Telegram')).toHaveValue('https://t.me/shop');
    expect(box('Phone')).toHaveValue('+962 7 0000 0000');
    expect(box('Email')).toHaveValue('');
  });

  it('does not list its keys as other settings on the System tab', async () => {
    answerSettings({ helpCenter: false, hiddenServiceTypes: ['rent'], contactEmail: 'support@example.com' });
    await openSettings('/settings?tab=system');
    expect(await screen.findByText('There are no other settings.')).toBeInTheDocument();
  });
});

describe('the Help Center switch', () => {
  it('turns the Help Center off through the storefront settings route and says so', async () => {
    const user = userEvent.setup();
    const recorder = recordRequests();
    await openSettings(SHOP);
    await user.click(await screen.findByRole('switch', { name: 'Turn off: Help Center' }));
    expect(await screen.findByText('Help Center is off')).toBeInTheDocument();
    expect(recorder.to('PATCH', PATCH_PATH)[0].body).toEqual({ helpCenter: false });
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Turn on: Help Center' })).toHaveAttribute(
        'aria-checked',
        'false',
      ),
    );
    expect((await getSettings()).helpCenter).toBe(false);
  });

  it('shows the server’s refusal under the switch and keeps it as it was', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.patch('*/admin/storefront/settings', () =>
        problem(403, 'FORBIDDEN', 'No permission', 'Only an owner may close the Help Center.'),
      ),
    );
    await openSettings(SHOP);
    await user.click(await screen.findByRole('switch', { name: 'Turn off: Help Center' }));
    expect(await screen.findByText('Only an owner may close the Help Center.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Turn off: Help Center' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

describe('the service types', () => {
  it('sends the whole new list each time a type is turned off, and the shorter list when one comes back', async () => {
    const user = userEvent.setup();
    const recorder = recordRequests();
    await openSettings(SHOP);
    await user.click(await screen.findByRole('switch', { name: 'Turn off: Rent' }));
    expect(await screen.findByText('Rent is hidden')).toBeInTheDocument();
    await screen.findByRole('switch', { name: 'Turn on: Rent' });
    // The switches wait while a save runs: click the next one only once it answers again.
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Turn off: Remote' })).toBeEnabled());
    await user.click(screen.getByRole('switch', { name: 'Turn off: Remote' }));
    expect(await screen.findByText('Remote is hidden')).toBeInTheDocument();
    await screen.findByRole('switch', { name: 'Turn on: Remote' });
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Turn on: Rent' })).toBeEnabled());
    await user.click(screen.getByRole('switch', { name: 'Turn on: Rent' }));
    expect(await screen.findByText('Rent is on show')).toBeInTheDocument();
    await screen.findByRole('switch', { name: 'Turn off: Rent' });
    expect(recorder.to('PATCH', PATCH_PATH).map((request) => request.body)).toEqual([
      { hiddenServiceTypes: ['rent'] },
      { hiddenServiceTypes: ['remote', 'rent'] },
      { hiddenServiceTypes: ['remote'] },
    ]);
    expect((await getSettings()).hiddenServiceTypes).toEqual(['remote']);
  });

  it('turns the switch of the last type on show off, with the reason', async () => {
    answerSettings({ hiddenServiceTypes: ['imei', 'server', 'remote', 'file'] });
    await openSettings(SHOP);
    const last = await screen.findByRole('switch', { name: 'Turn off: Rent' });
    expect(last).toBeDisabled();
    expect(last).toHaveAttribute('title', 'Keep at least one service type on show.');
    expect(screen.getByText('Keep at least one service type on show.')).toBeInTheDocument();
    // The hidden ones can all come back.
    expect(screen.getByRole('switch', { name: 'Turn on: IMEI' })).toBeEnabled();
  });

  it('shows the server’s sentence for the list under the switches', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.patch('*/admin/storefront/settings', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'hiddenServiceTypes', message: 'Choose service types from the list.' },
        ]),
      ),
    );
    await openSettings(SHOP);
    await user.click(await screen.findByRole('switch', { name: 'Turn off: File' }));
    expect(await screen.findByText('Choose service types from the list.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Turn off: File' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('the contact details', () => {
  it('saves one detail on its own, trimmed, and says so', async () => {
    const user = userEvent.setup();
    const recorder = recordRequests();
    await openSettings(SHOP);
    await screen.findByRole('switch', { name: 'Turn off: Help Center' });
    expect(saveOf('Telegram')).toBeDisabled();
    await user.type(box('Telegram'), '  https://t.me/imeihub ');
    await user.click(saveOf('Telegram'));
    expect(await screen.findByText('Telegram saved')).toBeInTheDocument();
    expect(recorder.to('PATCH', PATCH_PATH)[0].body).toEqual({ contactTelegram: 'https://t.me/imeihub' });
    expect((await getSettings()).contactTelegram).toBe('https://t.me/imeihub');
    // The other boxes were not sent.
    expect(box('Email')).toHaveValue('');
    expect(recorder.to('PATCH', PATCH_PATH)).toHaveLength(1);
  });

  it('saves with Enter, and an empty box clears a saved detail', async () => {
    const user = userEvent.setup();
    const recorder = recordRequests();
    answerSettings({ contactEmail: 'old@example.com' });
    await openSettings(SHOP);
    await screen.findByRole('switch', { name: 'Turn off: Help Center' });
    expect(box('Email')).toHaveValue('old@example.com');
    await user.clear(box('Email'));
    await user.type(box('Email'), '{Enter}');
    expect(await screen.findByText('Email removed')).toBeInTheDocument();
    expect(recorder.to('PATCH', PATCH_PATH)[0].body).toEqual({ contactEmail: '' });
  });

  it('shows the server’s sentence under the box and keeps what was typed', async () => {
    const user = userEvent.setup();
    await openSettings(SHOP);
    await screen.findByRole('switch', { name: 'Turn off: Help Center' });
    await user.type(box('Telegram'), 'https://example.com/shop');
    await user.click(saveOf('Telegram'));
    expect(
      await screen.findByText('Enter an https link on t.me or telegram.me, or leave it empty.'),
    ).toBeInTheDocument();
    expect(box('Telegram')).toHaveAttribute('aria-invalid', 'true');
    expect(box('Telegram')).toHaveValue('https://example.com/shop');
    expect((await getSettings()).contactTelegram).toBeUndefined();
    // A good value clears the sentence.
    await user.clear(box('Telegram'));
    await user.type(box('Telegram'), 'https://t.me/imeihub{Enter}');
    await waitFor(() =>
      expect(
        screen.queryByText('Enter an https link on t.me or telegram.me, or leave it empty.'),
      ).not.toBeInTheDocument(),
    );
    expect((await getSettings()).contactTelegram).toBe('https://t.me/imeihub');
  });
});

describe('the read', () => {
  it('says so, with a Retry, when the settings could not be loaded', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.get('*/admin/settings', () => problem(500, 'INTERNAL', 'Server error', 'Settings are down.')),
    );
    await openSettings(SHOP);
    expect(await screen.findByText('Could not load the shop settings')).toBeInTheDocument();
    mockServer.resetHandlers();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('switch', { name: 'Turn off: Help Center' })).toBeInTheDocument();
  });
});

describe('permissions', () => {
  it('lets a reader see the Shop tab but not change it, and names the missing permission', async () => {
    await openSettings(SHOP, { permissions: ['settings:read'] });
    const help = await screen.findByRole('switch', { name: 'Turn off: Help Center' });
    expect(help).toBeDisabled();
    expect(help).toHaveAttribute('title', 'You need the settings:storefront permission');
    expect(screen.getByRole('switch', { name: 'Turn off: Rent' })).toBeDisabled();
    expect(box('Telegram')).toBeDisabled();
    expect(saveOf('Telegram')).toBeDisabled();
  });

  it('lets a role with settings:storefront change it', async () => {
    await openSettings(SHOP, { permissions: ['settings:read', 'settings:storefront'] });
    expect(await screen.findByRole('switch', { name: 'Turn off: Help Center' })).toBeEnabled();
    expect(screen.getByRole('switch', { name: 'Turn off: Rent' })).toBeEnabled();
    expect(box('Telegram')).toBeEnabled();
  });
});
