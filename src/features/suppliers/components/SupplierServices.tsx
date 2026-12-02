// SupplierServices: the "Services" table at the top of the Add Services view (decision 046): the services of the console that use this
// supplier, as primary or as fallback, with the supplier's cost and the SLA. Ports `svcTbl` of supDetail in 44-p-suppliers.js, and adds
// what the API allows: "Edit links…" for one service's chain and "Publish to the shop…". The form under it adds more services.
import { Badge, Button, Count, EmptyState, ErrorState, Icon, SkeletonTable } from '@/components/ui';
import { money } from '@/lib/format';
import type { SupplierGrants } from '../hooks/useSupplierGrants';
import { minutesText } from '../lib/metrics';
import { roleLabel } from '../lib/links';
import type { Supplier, SupplierLink } from '../types';

export interface SupplierServicesProps {
  supplier: Supplier;
  /** Undefined while the detail loads. */
  links: readonly SupplierLink[] | undefined;
  failed: boolean;
  error?: unknown;
  onRetry: () => void;
  grants: SupplierGrants;
  /** Starts a publish preview of this supplier's services in the Shop Publish view. */
  onPublish: () => void;
  /** True while the request that starts the preview is on its way. */
  publishing: boolean;
  onEditLinks: (link: SupplierLink) => void;
}

/** The services table with Edit links and Publish, and its loading, failed and empty states. */
export function SupplierServices({
  supplier,
  links,
  failed,
  error,
  onRetry,
  grants,
  onPublish,
  publishing,
  onEditLinks,
}: SupplierServicesProps) {
  const linksLock = grants.needs('catalog:update');
  const publishLock = grants.needs('storefront:create');
  const rows = [...(links ?? [])].sort(
    (a, b) => a.priority - b.priority || a.serviceName.localeCompare(b.serviceName),
  );

  let body;
  if (failed) body = <ErrorState title="Could not load the services" error={error} onRetry={onRetry} />;
  else if (links === undefined) body = <SkeletonTable cols={4} rows={4} />;
  else if (rows.length === 0) {
    body = (
      <EmptyState icon="tag" title="No services use this supplier">
        Add its services with the form below to start selling them.
      </EmptyState>
    );
  } else {
    body = (
      <div className="tbl-wrap max-h-[300px] overflow-auto">
        <table className="tbl" aria-label={`Services using ${supplier.name}`}>
          <thead>
            <tr>
              <th scope="col">Service</th>
              <th scope="col">Role</th>
              <th scope="col" className="num">
                Cost
              </th>
              <th scope="col" className="num hidden sm:table-cell">
                SLA
              </th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((link) => (
              <tr key={`${link.serviceId}-${link.priority}`}>
                <td>
                  <span
                    className={link.serviceStatus === 'disabled' ? 'font-medium text-ink3' : 'font-medium'}
                  >
                    {link.serviceName}
                  </span>{' '}
                  {link.serviceCode && <span className="mono text-xs text-ink3">{link.serviceCode}</span>}
                </td>
                <td>
                  {link.priority === 1 ? (
                    <Badge tone="neutral">Primary</Badge>
                  ) : (
                    <span className="badge border border-line2 text-ink2">{roleLabel(link.priority)}</span>
                  )}
                </td>
                <td className="num">{money(link.cost)}</td>
                <td className="num hidden sm:table-cell">
                  {link.slaMinutes === null ? '–' : minutesText(link.slaMinutes)}
                </td>
                <td className="num">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={linksLock.disabled}
                    title={linksLock.title}
                    aria-label={`Edit links of ${link.serviceName}`}
                    onClick={() => onEditLinks(link)}
                  >
                    <Icon name="link" className="ic-sm" />
                    Edit links…
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div>
      <div className="panel-h !border-b-0">
        <h3 className="panel-t flex-1">Services {links !== undefined && <Count>{rows.length}</Count>}</h3>
        {/* Nothing to publish while no service uses the supplier. */}
        {!(links !== undefined && rows.length === 0) && (
          <Button
            size="sm"
            loading={publishing}
            disabled={publishLock.disabled}
            title={publishLock.title}
            onClick={onPublish}
          >
            <Icon name="upload" className="ic-sm" />
            Publish to the shop…
          </Button>
        )}
      </div>
      {body}
    </div>
  );
}
