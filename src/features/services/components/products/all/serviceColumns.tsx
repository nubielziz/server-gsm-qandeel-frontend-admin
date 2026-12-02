// The columns of the table of the All view, in the reference's order: [checkbox] Service Name | API | Group | Active | Actions.
// The checkbox column is the table's own (a `selection`). Active is the one switch: it is the service's status, and switching it on puts the
// service on the shop too (decision 047). Every figure and every word is the server's.
import { ButtonLink, Icon, type DataTableColumn } from '@/components/ui';
import type { Id } from '@/lib/api';
import type { ServiceType } from '@/lib/serviceTypes';
import type { ServiceGrants } from '../../../hooks/useServiceGrants';
import { productsPath } from '../../../lib/productsPath';
import type { Service } from '../../../types';
import { ApiCell } from './ApiCell';
import { ServiceNameCell } from './ServiceNameCell';
import { ActiveCell } from './ActiveCell';

/** What the columns need from the view: the kind (for the edit link), the grants and the runner of the Active square. */
export type ServiceColumnsArgs = {
  type: ServiceType;
  grants: ServiceGrants;
  status: { toggle: (service: Service) => void; isBusy: (id: Id) => boolean };
};

/** The columns, in the order the table draws them. */
export function serviceColumns({ type, grants, status }: ServiceColumnsArgs): DataTableColumn<Service>[] {
  const columns: DataTableColumn<Service>[] = [
    { key: 'name', label: 'Service Name', render: (service) => <ServiceNameCell service={service} /> },
    {
      key: 'api',
      label: 'API',
      hide: 'md',
      className: 'w-[18%]',
      render: (service) => <ApiCell service={service} />,
    },
    {
      key: 'group',
      label: 'Group',
      hide: 'sm',
      className: 'w-[22%]',
      render: (service) => service.category?.name ?? '',
    },
    {
      key: 'active',
      label: 'Active',
      className: 'w-16 text-center',
      render: (service) => (
        <ActiveCell
          service={service}
          grants={grants}
          busy={status.isBusy(service.id)}
          onToggle={status.toggle}
        />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'w-20 text-end',
      render: (service) => (
        <ButtonLink
          to={productsPath({ view: 'edit', type, id: service.id })}
          variant="ghost"
          size="sm"
          icon
          aria-label={`Edit ${service.name}`}
          title="Edit"
        >
          <Icon name="squarePen" className="ic-sm" />
        </ButtonLink>
      ),
    },
  ];
  return columns;
}
