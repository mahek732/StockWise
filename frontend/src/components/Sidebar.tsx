import React from 'react';
import {
  ArrowDownToLine,
  LayoutDashboard,
  Package,
  ReceiptIndianRupee,
  RotateCcw,
  X,
} from 'lucide-react';
import { NavigationView } from '../types/inventory';

interface SidebarProps {
  activeView: NavigationView;
  onNavigate: (view: NavigationView) => void;
  lowStockCount: number;
  outOfStockCount: number;
  totalSkus: number;
  onResetDemoData: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: NavigationView;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  alertCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onNavigate,
  lowStockCount,
  outOfStockCount,
  totalSkus,
  onResetDemoData,
  mobileOpen,
  onCloseMobile,
}) => {
  const alertTotal = lowStockCount + outOfStockCount;

  const navItems: NavItemConfig[] = [
    {
      id: 'overview',
      label: 'Overview',
      description: 'Valuation & alerts',
      icon: LayoutDashboard,
    },
    {
      id: 'products',
      label: 'Products & Inventory',
      description: `${totalSkus} active SKUs`,
      icon: Package,
      alertCount: alertTotal > 0 ? alertTotal : undefined,
    },
    {
      id: 'purchases',
      label: 'Purchases (Stock In)',
      description: 'Suppliers & POs',
      icon: ArrowDownToLine,
    },
    {
      id: 'sales',
      label: 'Sales & Billing POS',
      description: 'Checkout & receipts',
      icon: ReceiptIndianRupee,
    },
  ];

  const handleSelect = (view: NavigationView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#0B0D14] border-r border-[#1F2433] px-4 py-5 select-none">
      <div>
        {/* Brand Lockup */}
        <div className="flex items-center justify-between px-2 pb-6 border-b border-[#1F2433]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#10B981] p-[1px]">
              <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#12141D]">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 16.5L9.5 11L13.5 14.5L20 7.5"
                    stroke="url(#sw-logo-grad)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M15.5 7.5H20V12"
                    stroke="#10B981"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <defs>
                    <linearGradient id="sw-logo-grad" x1="4" y1="16.5" x2="20" y2="7.5" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#8B5CF6" />
                      <stop offset="1" stopColor="#10B981" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>
            <div className="min-w-0">
              <span className="block text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
                StockWise
              </span>
              <span className="block text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Inventory Analytics
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-[#1F2433] hover:text-white transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="mt-6 space-y-1.5" aria-label="Primary Sidebar Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] ${
                  isActive
                    ? 'bg-[#12141D] text-white border border-[#2B3147] shadow-[0_0_24px_-8px_rgba(124,58,237,0.45)]'
                    : 'border border-transparent text-slate-400 hover:bg-[#12141D]/70 hover:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[#7C3AED]/20 text-[#A78BFA]'
                        : 'bg-[#12141D] text-slate-400 group-hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block truncate text-[13.5px] font-semibold leading-tight whitespace-nowrap">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      {item.description}
                    </span>
                  </div>
                </div>

                {item.alertCount !== undefined && (
                  <span className="shrink-0 rounded-md bg-[#EF4444]/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#F87171] border border-[#EF4444]/25">
                    {item.alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Workspace Actions */}
      <div className="space-y-3 border-t border-[#1F2433] pt-4">
        <div className="rounded-xl bg-[#12141D] border border-[#1F2433] p-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Catalog Coverage</span>
            <span className="font-mono font-semibold text-slate-200 tabular-nums">{totalSkus} SKUs</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>Reorder Attention</span>
            <span className="font-mono font-semibold text-[#F87171] tabular-nums">
              {alertTotal} items
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetDemoData}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1F2433] bg-[#12141D] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-[#2E364D] hover:bg-[#181B27] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
          <span className="whitespace-nowrap">Reset Sample Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Rail */}
      <aside className="hidden lg:block w-[256px] shrink-0 no-print">{sidebarBody}</aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
};
