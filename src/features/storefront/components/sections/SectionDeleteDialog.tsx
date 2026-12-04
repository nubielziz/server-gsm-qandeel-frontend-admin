// SectionDeleteDialog: the confirm step of Delete (`DELETE /admin/home-sections/:id`). It says what happens before the button, as the
// destructive dialogs of the console do. The services are not changed and the picture files stay on the server.
import { ConfirmDialog } from '@/components/ui';
import { useDeleteHomeSection } from '../../hooks/useHomeSectionMutations';
import { deleteWords } from '../../lib/homeSections';
import type { HomeSection } from '../../types';

/** Asks before a section leaves the home page for good. */
export function SectionDeleteDialog({ section, onClose }: { section: HomeSection; onClose: () => void }) {
  const remove = useDeleteHomeSection();
  return (
    <ConfirmDialog
      open
      kind="danger"
      title="Delete this section?"
      confirm="Delete section"
      onClose={onClose}
      body={deleteWords(section.title)}
      onConfirm={async () => {
        await remove.mutateAsync(section);
      }}
    />
  );
}
