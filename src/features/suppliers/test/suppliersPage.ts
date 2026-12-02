// Helpers shared by the suppliers page tests: open the page signed in (as the Owner, or with fewer permissions)
// and find the toasts. Tests install the feature's mocks themselves (`mockServer.use(...mocks.handlers)`): lint keeps MSW out of
// helper files. Import them from tests only.
import { screen, within } from '@testing-library/react';
import { mockMe, renderApp, signInAs } from '@/test/renderApp';

/** Signs in as Rami (the Owner) and opens a route of the suppliers page; `permissions` changes what `me` says before it loads. */
export async function openSuppliers(route = '/suppliers', options: { permissions?: string[] } = {}) {
  await signInAs();
  if (options.permissions) mockMe({ id: 1, name: 'Rami K.', permissions: options.permissions });
  const app = renderApp(route);
  await screen.findByRole('heading', { level: 1, name: 'Suppliers' }, { timeout: 10_000 });
  return app;
}

/** The toasts on screen, so a message is not confused with the same words in a table or a dialog. */
export function toasts() {
  return within(document.getElementById('toasts') as HTMLElement);
}
