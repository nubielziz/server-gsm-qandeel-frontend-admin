// ServicePicker: the picker of a hand-picked section: a search box (asks the server after a pause, from 2 letters), the matches with name,
// type and group (a click adds; one already picked is marked), and the picked list with its counter ("6 of 24"). At 24 adding is off.
// The server decides every refusal of the list; its sentence shows under the list (`serviceIds`).
import { useId, useState } from 'react';
import { SEARCH_PAUSE_MS, TypeTag, useDebouncedCommit } from '@/components/ui';
import { TYPE_LABEL } from '@/lib/serviceTypes';
import { useSectionServiceSearch } from '../../hooks/useSectionPickers';
import {
  addPick,
  isPicked,
  MIN_SEARCH_LETTERS,
  pickCounterWords,
  pickedFromHit,
  pickListFull,
  searchText,
  type PickedService,
} from '../../lib/homeSections';
import { MAX_SECTION_SERVICES, type SectionServiceHit } from '../../types';
import { PickedServices } from './PickedServices';
import { PickedMark, PickerSearch } from './PickerSearch';

export interface ServicePickerProps {
  picks: readonly PickedService[];
  onChange: (picks: PickedService[]) => void;
  /** The server's refusal of the list (`serviceIds`), shown under it. */
  error?: string;
}

/** The picker. */
export function ServicePicker({ picks, onChange, error }: ServicePickerProps) {
  const id = useId();
  const [asked, setAsked] = useState('');
  const { text, setText } = useDebouncedCommit(asked, setAsked, SEARCH_PAUSE_MS);
  const query = useSectionServiceSearch(asked);
  const asking = searchText(asked) !== null;
  const full = pickListFull(picks);

  return (
    <div className="space-y-3">
      <div>
        <p className="label">Add services</p>
        <PickerSearch<SectionServiceHit>
          id={`${id}-search`}
          label="Search services"
          text={text}
          onText={setText}
          rows={asking ? (query.data?.data ?? []) : []}
          total={asking ? (query.data?.total ?? 0) : 0}
          busy={text !== asked || (asking && query.isFetching)}
          error={asking && query.isError ? query.error : null}
          onRetry={() => void query.refetch()}
          idle={asking ? null : `Type at least ${MIN_SEARCH_LETTERS} letters of a name or a code.`}
          none="No service found."
          isOff={(hit) =>
            isPicked(picks, hit.id)
              ? 'Already picked'
              : full
                ? `A section holds at most ${MAX_SECTION_SERVICES} services.`
                : null
          }
          onPick={(hit) => onChange(addPick(picks, pickedFromHit(hit)))}
          renderRow={(hit) => (
            <>
              <span className="min-w-0 flex-1 truncate">{hit.name}</span>
              <TypeTag>{TYPE_LABEL[hit.type]}</TypeTag>
              {hit.category && (
                <span className="hidden max-w-[10rem] truncate text-xs text-ink3 sm:inline">
                  {hit.category.name}
                </span>
              )}
              {isPicked(picks, hit.id) && <PickedMark>Picked</PickedMark>}
            </>
          )}
        />
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="label !mb-0">Picked services</p>
          <p className="text-xs tabular-nums text-ink3" aria-live="polite">
            {pickCounterWords(picks.length)}
          </p>
        </div>
        <PickedServices picks={picks} onChange={onChange} />
        {error && (
          <p className="mt-1 text-xs text-crit-fg" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
