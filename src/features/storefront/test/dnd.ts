// Test helper for drag and drop (decision 038): jsdom has no layout, so a test does not drag with a pointer. It lets the real DndContext run, keeps
// the props of the latest one and calls its `onDragEnd` the way the library would at a drop. Use it from tests only, with
//   vi.mock('@dnd-kit/core', async (original) => (await import('../test/dnd')).spyOnDndContext(await original()));
// (The features do not share test code, so this is the same small helper as the services feature's.)
// A screen can hold several lists at once (the sections behind their dialog, the picked services or the pictures inside it): each list is
// also kept by what it drags (the noun of its screen reader instructions, such as "a service"), so a test can pick the one it means.
import type { DndContextProps } from '@dnd-kit/core';
import { act } from '@testing-library/react';
import { createElement, useEffect, type ComponentType } from 'react';

let latest: DndContextProps | null = null;
const byNoun = new Map<string, DndContextProps>();

/** What a list drags, read from its instructions: "To pick up a service, press space..." gives "a service". */
function nounOf(props: DndContextProps): string | null {
  return (
    /^To pick up (.+?), press/.exec(props.accessibility?.screenReaderInstructions?.draggable ?? '')?.[1] ??
    null
  );
}

/** The module of `@dnd-kit/core` with a DndContext that records its props. */
export function spyOnDndContext(module: unknown): Record<string, unknown> {
  const actual = module as { DndContext: ComponentType<DndContextProps> };
  const Real = actual.DndContext;
  const Spy = (props: DndContextProps) => {
    latest = props;
    const noun = nounOf(props);
    if (noun) byNoun.set(noun, props);
    // A list that left the screen is forgotten (unless a later render of the same noun replaced it).
    useEffect(
      () => () => {
        if (noun && byNoun.get(noun) === props) byNoun.delete(noun);
      },
      [noun, props],
    );
    return createElement(Real, props);
  };
  return { ...actual, DndContext: Spy };
}

/** The props of the DndContext on screen now, or of the list that drags `noun` ("a service", "a picture") (to read its sensors, modifiers or accessibility words). */
export function dndProps(noun?: string): DndContextProps {
  const found = noun === undefined ? latest : byNoun.get(noun);
  if (!found)
    throw new Error(
      noun === undefined ? 'No DndContext has been drawn.' : `No list of ${noun} is on screen.`,
    );
  return found;
}

/** Drops the card with id `activeId` on the card with id `overId`, as the library reports a drop. `noun` picks the list when several are on screen. */
export async function dropCard(activeId: number, overId: number | null, noun?: string) {
  await act(async () => {
    await dndProps(noun).onDragEnd?.({
      active: { id: activeId },
      over: overId === null ? null : { id: overId },
    } as Parameters<NonNullable<DndContextProps['onDragEnd']>>[0]);
  });
}
