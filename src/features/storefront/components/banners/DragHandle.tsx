// DragHandle: the grip of a card or a row that can be dragged to a new place: six dots in a button that starts the drag, with the
// pointer or the keyboard (`@dnd-kit`). The grip is the only part that starts a drag, so the rest of the card stays clickable and its
// text selectable. It is what the Home banner cards, the Home section cards and the picked services of a section all use.
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core';
import { cx } from '@/components/ui';

/** Six dots, the usual grip. */
function Grip() {
  return (
    <svg viewBox="0 0 16 16" className="ic-sm" aria-hidden="true" fill="currentColor">
      {[4, 8, 12].flatMap((y) => [5.5, 10.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" />))}
    </svg>
  );
}

export interface DragHandleProps {
  /** What the grip drags: the button is named "Drag <name>". */
  name: string;
  /** Why dragging is off (the grip's title), or null when it is on. */
  off: string | null;
  /** From `useSortable`: `setActivatorNodeRef`, `attributes` and `listeners`. */
  activatorRef: (element: HTMLElement | null) => void;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
}

/** The grip button. Off, it is disabled and dimmed, and its title says why. */
export function DragHandle({ name, off, activatorRef, attributes, listeners }: DragHandleProps) {
  const disabled = off !== null;
  return (
    <button
      type="button"
      ref={activatorRef}
      {...(disabled ? { disabled: true } : { ...attributes, ...listeners })}
      aria-label={`Drag ${name}`}
      title={disabled ? off : 'Drag to a new place'}
      className={cx(
        'inline-flex h-8 w-6 touch-none items-center justify-center rounded text-ink3',
        disabled
          ? 'cursor-not-allowed opacity-40'
          : 'cursor-grab hover:bg-sunken hover:text-ink active:cursor-grabbing',
      )}
    >
      <Grip />
    </button>
  );
}
