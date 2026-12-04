// SectionList: the sections in the order the shop shows them, as cards that can be dragged to a new place with a pointer or the keyboard
// (the drag itself is the banners' `SortableList`). The list reports a drop as "this section was dropped on that one"; what the drop means
// is for the tab (`useSectionOrder`).
import type { HomeSection } from '../../types';
import { dragOffReason } from '../banners/dragSupport';
import { SortableList } from '../banners/SortableList';
import { SectionCard } from './SectionCard';

export interface SectionListProps {
  sections: readonly HomeSection[];
  /** `disabled` and the reason for `storefront:update`; the same reason is the grips' title. */
  lock: { disabled: boolean; title?: string };
  onDrop: (activeId: number, overId: number) => void;
  onEdit: (section: HomeSection) => void;
  onDelete: (section: HomeSection) => void;
}

/** The list. */
export function SectionList({ sections, lock, onDrop, onEdit, onDelete }: SectionListProps) {
  const dragOff = dragOffReason(lock);
  return (
    <SortableList items={sections} noun="a section" label="Home sections" lock={lock} onDrop={onDrop}>
      {sections.map((section, index) => (
        <SectionCard
          key={section.id}
          section={section}
          place={index + 1}
          lock={lock}
          dragOff={dragOff}
          onEdit={() => onEdit(section)}
          onDelete={() => onDelete(section)}
        />
      ))}
    </SortableList>
  );
}
