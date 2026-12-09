import { useCallback, useState } from 'react';
import {
  ArrowDownToLine,
  CheckCircle2,
  Menu,
  PackagePlus,
  ReceiptIndianRupee,
} from 'lucide-react';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ProductsInventory } from './components/ProductsInventory';
import { PurchasesStockIn } from './components/PurchasesStockIn';
import { SalesBillingPOS } from './components/SalesBillingPOS';
import { Sidebar } from './components/Sidebar';
import { useStockWiseStore } from './hooks/useStockWiseStore';
import { NavigationView } from './types/inventory';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

const VIEW_META: Record<NavigationView, { title: string; subtitle: string }> = {
  overview: {
    title: 'Inventory Overview',
    subtitle: 'Real-time valuation, stock velocity, and replenishment alerts',
  },
  products: {
    title: 'Products & Inventory',
    subtitle: 'Manage SKUs, pricing, category allocation, and threshold levels',
  },
  purchases: {
    title: 'Purchases (Stock In)',
    subtitle: 'Receive vendor shipments and update warehouse quantities',
  },
  sales: {
    title: 'Sales & Billing POS',
    subtitle: 'Point-of-sale checkout with strict stock validation and PDF receipts',
  },
};

export default function App() {
  const [activeView, setActiveView] = useState<NavigationView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [restockProductId, setRestockProductId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const {
    products,
    suppliers,
    purchases,
    sales,
    overviewMetrics,
    categoryAllocations,
    lowStockProducts,
    outOfStockProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    addSupplier,
    confirmPurchaseOrder,
    completeSale,
    resetSampleData,
  } = useStockWiseStore();

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3600);
  }, []);

  const handleQuickRestock = useCallback((productId: string) => {
    setRestockProductId(productId);
    setActiveView('purchases');
  }, []);

  const handleResetDemoData = useCallback(() => {
    resetSampleData();
    notify('Sample inventory data restored.');
  }, [resetSampleData, notify]);

  const meta = VIEW_META[activeView];

  return (
    <div className="flex min-h-screen bg-[#090A0F] text-[#F1F5F9]">
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        lowStockCount={overviewMetrics.lowStockCount}
        outOfStockCount={overviewMetrics.outOfStockCount}
        totalSkus={overviewMetrics.totalSkus}
        onResetDemoData={handleResetDemoData}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0">
        {/* Clean 3-Zone Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-6 border-b border-[#1F2433] bg-[#090A0F]/90 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-xl border border-[#1F2433] bg-[#12141D] p-2 text-slate-300 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-bold tracking-tight text-white">
                {meta.title}
              </h1>
              <p className="hidden sm:block truncate text-xs text-slate-400">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeView !== 'purchases' && (
              <button
                type="button"
                onClick={() => setActiveView('purchases')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#1F2433] bg-[#12141D] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-[#2B3147] hover:text-white transition-colors whitespace-nowrap"
              >
                <ArrowDownToLine className="h-3.5 w-3.5 text-[#10B981]" />
                Stock In
              </button>
            )}

            {activeView !== 'sales' ? (
              <button
                type="button"
                onClick={() => setActiveView('sales')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] transition-colors whitespace-nowrap"
              >
                <ReceiptIndianRupee className="h-3.5 w-3.5" />
                Open POS Billing
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('products')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F2433] bg-[#12141D] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-[#2B3147] hover:text-white transition-colors whitespace-nowrap"
              >
                <PackagePlus className="h-3.5 w-3.5 text-[#A78BFA]" />
                View Catalog
              </button>
            )}
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          {activeView === 'overview' && (
            <OverviewDashboard
              metrics={overviewMetrics}
              categoryAllocations={categoryAllocations}
              lowStockProducts={lowStockProducts}
              outOfStockProducts={outOfStockProducts}
              onNavigate={setActiveView}
              onQuickRestock={handleQuickRestock}
            />
          )}

          {activeView === 'products' && (
            <ProductsInventory
              products={products}
              onAddProduct={addProduct}
              onUpdateProduct={updateProduct}
              onDeleteProduct={deleteProduct}
              onNotify={notify}
            />
          )}

          {activeView === 'purchases' && (
            <PurchasesStockIn
              products={products}
              suppliers={suppliers}
              purchases={purchases}
              preselectedProductId={restockProductId}
              onClearPreselectedProduct={() => setRestockProductId(null)}
              onAddSupplier={addSupplier}
              onConfirmPurchase={confirmPurchaseOrder}
              onNotify={notify}
            />
          )}

          {activeView === 'sales' && (
            <SalesBillingPOS
              products={products}
              sales={sales}
              onCompleteSale={completeSale}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Subtle Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl transition-all no-print ${
            toast.tone === 'error'
              ? 'bg-[#1C1216] border-[#EF4444]/40 text-[#FCA5A5]'
              : 'bg-[#12141D] border-[#10B981]/40 text-[#34D399]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
