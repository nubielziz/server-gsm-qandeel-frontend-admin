// HealthView: the "Health & API Log" view of the Suppliers page (decision 046): the supplier's figures (success, latency, open orders,
// balance), the 7-day report line, the 24-hour charts and the live API log. What the right-hand detail used to show above and below the
// services and the connection.
import { ErrorState, errorText } from '@/components/ui';
import { useOrderDrawer } from '@/features/orders';
import type { SupplierGrants } from '../../hooks/useSupplierGrants';
import { useSupplierDetail } from '../../hooks/useSupplierDetail';
import { useSupplierReport } from '../../hooks/useSupplierReport';
import type { Supplier } from '../../types';
import { ApiLogPanel } from '../ApiLogPanel';
import { SupplierCharts } from '../SupplierCharts';
import { SupplierChartsSkeleton } from '../SupplierChartsSkeleton';
import { SupplierReportStrip } from '../SupplierReportStrip';
import { SupplierStats } from '../SupplierStats';

export interface HealthViewProps {
  supplier: Supplier;
  grants: SupplierGrants;
}

/** The figures draw from the list row at once; the charts wait for the detail read, the report line for `reports:read`. */
export function HealthView({ supplier, grants }: HealthViewProps) {
  const { detail, query } = useSupplierDetail(supplier.id);
  const canReport = grants.can('reports:read');
  const report = useSupplierReport(canReport);
  const orderDrawer = useOrderDrawer();
  return (
    <section className="panel" aria-label={`Health and API log of ${supplier.name}`}>
      <SupplierStats supplier={supplier} canOpenOrders={grants.can('orders:read')} />
      {canReport && (
        <SupplierReportStrip
          row={report.data?.find((candidate) => candidate.supplierId === supplier.id)}
          loading={report.isLoading}
          error={report.isError ? errorText(report.error) : null}
        />
      )}
      {detail ? (
        <SupplierCharts name={supplier.name} history={detail.history} />
      ) : query.isError ? (
        <ErrorState
          title="Could not load the history"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <SupplierChartsSkeleton />
      )}
      <ApiLogPanel
        supplier={supplier}
        onOpenOrder={grants.can('orders:read') ? orderDrawer.open : undefined}
      />
    </section>
  );
}
