import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  IndianRupee,
  PackageX,
  PlusCircle,
} from 'lucide-react';
import {
  CategoryAllocation,
  InventoryOverviewMetrics,
  NavigationView,
  Product,
} from '../types/inventory';
import { formatINR, formatNumber } from '../utils/format';
import { CategoryDonutChart } from './charts/CategoryDonutChart';
import { SplineAreaChart } from './charts/SplineAreaChart';

interface OverviewDashboardProps {
  metrics: InventoryOverviewMetrics;
  categoryAllocations: CategoryAllocation[];
  lowStockProducts: Product[];
  outOfStockProducts: Product[];
  onNavigate: (view: NavigationView) => void;
  onQuickRestock: (productId: string) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  metrics,
  categoryAllocations,
  lowStockProducts,
  outOfStockProducts,
  onNavigate,
  onQuickRestock,
}) => {
  return (
    <div className="space-y-6">
      {/* Top Hero KPI Row */}
      <section aria-label="Key Inventory Metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Hero Valuation Card */}
        <div className="relative overflow-hidden rounded-2xl bg-[#12141D] border border-[#262B3D] p-5 shadow-[0_0_40px_-18px_rgba(124,58,237,0.45)]">
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#7C3AED]/15 blur-2xl"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">
              Total Inventory Valuation
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/15 px-2.5 py-0.5 text-xs font-semibold text-[#34D399] border border-[#10B981]/30 tabular-nums whitespace-nowrap">
              <ArrowUpRight className="h-3.5 w-3.5" />
              +{metrics.valuationGrowthPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-[28px] font-bold tracking-tight text-white tabular-nums">
              {formatINR(metrics.totalValuation)}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>{metrics.totalSkus} catalog SKUs</span>
            <span className="inline-flex items-center gap-1 text-[#A78BFA] font-medium">
              <IndianRupee className="h-3 w-3" />
              Retail value
            </span>
          </div>
        </div>

        {/* Total Units in Stock */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Total Units in Stock</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C3AED]/15 text-[#A78BFA]">
              <Boxes className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="font-mono text-2xl sm:text-[28px] font-bold tracking-tight text-white tabular-nums">
              {formatNumber(metrics.totalUnits)}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Healthy SKUs: {metrics.inStockCount}</span>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="font-medium text-slate-300 hover:text-white transition-colors"
            >
              View inventory
            </button>
          </div>
        </div>

        {/* Low-Stock Alerts */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Low-Stock Alerts</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F59E0B]/15 text-[#FBBF24]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl sm:text-[28px] font-bold tracking-tight text-white tabular-nums">
              {metrics.lowStockCount}
            </span>
            <span className="text-xs font-medium text-[#FBBF24]">At or below threshold</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Requires PO replenishment</span>
            <button
              type="button"
              onClick={() => onNavigate('purchases')}
              className="font-medium text-[#A78BFA] hover:text-[#C4B5FD] transition-colors"
            >
              Order stock
            </button>
          </div>
        </div>

        {/* Out-of-Stock Items */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Out-of-Stock Items</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#F87171]">
              <PackageX className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl sm:text-[28px] font-bold tracking-tight text-[#F87171] tabular-nums">
              {metrics.outOfStockCount}
            </span>
            <span className="text-xs font-medium text-[#F87171]">0 units remaining</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Blocked from POS billing</span>
            <button
              type="button"
              onClick={() => onNavigate('purchases')}
              className="font-medium text-[#F87171] hover:text-[#FCA5A5] transition-colors"
            >
              Restock now
            </button>
          </div>
        </div>
      </section>

      {/* Main Visuals Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8">
          <SplineAreaChart
            currentValuation={metrics.totalValuation}
            currentSalesRevenue={metrics.totalSalesRevenue}
          />
        </div>
        <div className="lg:col-span-4">
          <CategoryDonutChart
            allocations={categoryAllocations}
            totalValuation={metrics.totalValuation}
          />
        </div>
      </section>

      {/* Bottom Alert Widgets */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* Low-Stock Watchlist */}
        <div className="flex flex-col rounded-2xl bg-[#12141D] border border-[#1F2433] overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-[#1F2433] px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Low-Stock Watchlist</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Items currently at or below minimum stock threshold
              </p>
            </div>
            <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#FBBF24] border border-[#F59E0B]/30 tabular-nums whitespace-nowrap">
              {lowStockProducts.length} items
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            {lowStockProducts.length > 0 ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2433] bg-[#0E1018] text-[11px] font-semibold text-slate-400">
                    <th className="py-2.5 pl-5 pr-3">Product</th>
                    <th className="py-2.5 px-3 text-right">On Hand</th>
                    <th className="py-2.5 px-3 text-right">Min Level</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2433] text-xs">
                  {lowStockProducts.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#171A26] transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-medium text-slate-100 max-w-[240px] truncate">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                          {item.sku} · {formatINR(item.price)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-[#FBBF24] tabular-nums">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-400 tabular-nums">
                        {item.minStockLevel}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => onQuickRestock(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#7C3AED]/15 px-2.5 py-1 text-[11px] font-semibold text-[#C4B5FD] border border-[#7C3AED]/30 hover:bg-[#7C3AED] hover:text-white transition-colors whitespace-nowrap"
                        >
                          <PlusCircle className="h-3 w-3" />
                          Restock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="flex h-44 flex-col items-center justify-center px-6 text-center">
                <p className="text-sm font-medium text-slate-200">
                  All stocked items exceed minimum thresholds
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  No low-stock warnings require replenishment right now.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Out-of-Stock Alerts */}
        <div className="flex flex-col rounded-2xl bg-[#12141D] border border-[#1F2433] overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-[#1F2433] px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Out-of-Stock Alerts</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Depleted SKUs with 0 units remaining in warehouse
              </p>
            </div>
            <span className="rounded-full bg-[#EF4444]/15 px-2.5 py-0.5 text-xs font-semibold text-[#F87171] border border-[#EF4444]/30 tabular-nums whitespace-nowrap">
              {outOfStockProducts.length} critical
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            {outOfStockProducts.length > 0 ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2433] bg-[#0E1018] text-[11px] font-semibold text-slate-400">
                    <th className="py-2.5 pl-5 pr-3">Product</th>
                    <th className="py-2.5 px-3 text-right">Remaining</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2433] text-xs">
                  {outOfStockProducts.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#171A26] transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-medium text-slate-100 max-w-[240px] truncate">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                          {item.sku} · {item.category}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-[#F87171] tabular-nums">
                        0 {item.unit}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">
                        {formatINR(item.price)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => onQuickRestock(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#EF4444]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FCA5A5] border border-[#EF4444]/30 hover:bg-[#EF4444] hover:text-white transition-colors whitespace-nowrap"
                        >
                          <PlusCircle className="h-3 w-3" />
                          Restock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="flex h-44 flex-col items-center justify-center px-6 text-center">
                <p className="text-sm font-medium text-[#34D399]">Zero stockouts</p>
                <p className="mt-1 text-xs text-slate-500">
                  Every SKU in your catalog currently has positive inventory.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
