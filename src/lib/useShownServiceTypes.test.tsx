// Tests for useShownServiceTypes, run through the app's providers against the dev mock API: every type while the settings load or when they
// cannot be read, the hidden types left out, and a role without settings:read that never asks for them.
import { useGetIdentity } from '@refinedev/core';
import { renderHook, waitFor } from '@testing-library/react';
import { useQueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/App';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { mockMe, setupMockApi, signInAs } from '@/test/renderApp';
import { SETTINGS_KEY } from './query';
import { SERVICE_TYPES } from './serviceTypes';
import { useShownServiceTypes } from './useShownServiceTypes';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
beforeEach(async () => {
  await signInAs();
});
afterEach(() => vi.restoreAllMocks());

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <AppProviders>{children}</AppProviders>
    </MemoryRouter>
  );
}

/** The address a `fetch` call was made to, whether it was given a text, a URL or a request. */
const urlOf = (input: Parameters<typeof fetch>[0]): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

const answerSettings = (settings: Record<string, unknown>) =>
  mockServer.use(http.get('*/admin/settings', () => HttpResponse.json(settings)));

describe('useShownServiceTypes', () => {
  it('returns every type while the settings load, and when nothing is hidden', async () => {
    const { result } = renderHook(() => useShownServiceTypes(), { wrapper: Wrapper });
    expect(result.current).toEqual(SERVICE_TYPES);
    // The settings arrive and hide nothing: the same list.
    await waitFor(() => expect(result.current).toEqual(SERVICE_TYPES));
  });

  it('leaves out the types the settings hide', async () => {
    answerSettings({ hiddenServiceTypes: ['rent', 'remote'] });
    const { result } = renderHook(() => useShownServiceTypes(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current).toEqual(['imei', 'server', 'file']));
  });

  it('returns every type when the settings could not be read', async () => {
    mockServer.use(
      http.get('*/admin/settings', () => problem(500, 'INTERNAL', 'Server error', 'Settings are down.')),
    );
    const { result } = renderHook(
      () => ({ shown: useShownServiceTypes(), read: useQueryClient().getQueryState(SETTINGS_KEY) }),
      { wrapper: Wrapper },
    );
    // The query client tries a 5xx once more, then gives up: the answer is still the whole list.
    await waitFor(() => expect(result.current.read?.status).toBe('error'));
    expect(result.current.shown).toEqual(SERVICE_TYPES);
  });

  it('returns every type when a list hides them all', async () => {
    answerSettings({ hiddenServiceTypes: [...SERVICE_TYPES] });
    const { result } = renderHook(() => useShownServiceTypes(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current).toEqual(SERVICE_TYPES));
  });

  it('does not ask for the settings when the role cannot read them', async () => {
    mockMe({ permissions: ['catalog:read'] });
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    answerSettings({ hiddenServiceTypes: ['rent'] });
    const { result } = renderHook(() => ({ shown: useShownServiceTypes(), identity: useGetIdentity() }), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.identity.data).toBeDefined());
    expect(result.current.shown).toEqual(SERVICE_TYPES);
    expect(fetchSpy.mock.calls.filter(([input]) => urlOf(input).includes('/admin/settings'))).toEqual([]);
  });
});
