import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  PackagePlus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import { Product, ProductCategory, ProductInput, StockStatus } from '../types/inventory';
import { formatINR, formatNumber, getStockStatus } from '../utils/format';

interface ProductsInventoryProps {
  products: Product[];
  onAddProduct: (input: ProductInput) => Promise<Product>;
  onUpdateProduct: (id: string, input: ProductInput) => Promise<Product>;
  onDeleteProduct: (id: string) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

type StatusFilter = 'ALL' | StockStatus;

interface ProductFormState {
  name: string;
  sku: string;
  category: ProductCategory;
  price: string;
  costPrice: string;
  quantity: string;
  minStockLevel: string;
  unit: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  sku: '',
  category: 'Computing',
  price: '',
  costPrice: '',
  quantity: '0',
  minStockLevel: '5',
  unit: 'units',
};

export const ProductsInventory: React.FC<ProductsInventoryProps> = ({
  products,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesQuery =
        q === '' ||
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q);

      const matchesCategory =
        categoryFilter === 'ALL' || product.category === categoryFilter;

      const status = getStockStatus(product);
      const matchesStatus = statusFilter === 'ALL' || status === statusFilter;

      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const statusCounts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const p of products) {
      const s = getStockStatus(p);
      if (s === 'IN_STOCK') inStock += 1;
      else if (s === 'LOW_STOCK') lowStock += 1;
      else outOfStock += 1;
    }
    return { all: products.length, inStock, lowStock, outOfStock };
  }, [products]);

  const openAddDrawer = () => {
    const nextSkuNum = String(100 + products.length + 1).padStart(3, '0');
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      sku: `SW-PRD-${nextSkuNum}`,
    });
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: String(product.price),
      costPrice: String(product.costPrice),
      quantity: String(product.quantity),
      minStockLevel: String(product.minStockLevel),
      unit: product.unit,
    });
    setFormError(null);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingProduct(null);
    setFormError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const name = form.name.trim();
    const sku = form.sku.trim().toUpperCase();
    const price = Number(form.price);
    const costPrice = form.costPrice.trim() === '' ? Math.round(price * 0.82) : Number(form.costPrice);
    const quantity = Number(form.quantity);
    const minStockLevel = Number(form.minStockLevel);
    const unit = form.unit.trim() || 'units';

    if (!name) {
      setFormError('Product name is required.');
      return;
    }
    if (!sku) {
      setFormError('SKU code is required.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError('Selling price (₹) must be greater than 0.');
      return;
    }
    if (!Number.isFinite(costPrice) || costPrice < 0) {
      setFormError('Cost price (₹) cannot be negative.');
      return;
    }
    if (!Number.isFinite(quantity) || quantity < 0) {
      setFormError('Quantity cannot be negative.');
      return;
    }
    if (!Number.isFinite(minStockLevel) || minStockLevel < 0) {
      setFormError('Minimum stock level cannot be negative.');
      return;
    }

    const payload: ProductInput = {
      name,
      sku,
      category: form.category,
      price: Math.round(price),
      costPrice: Math.round(costPrice),
      quantity: Math.floor(quantity),
      minStockLevel: Math.floor(minStockLevel),
      unit,
    };

    try {
      setIsSubmitting(true);
      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, payload);
        onNotify(`Updated "${name}" in inventory.`);
      } else {
        await onAddProduct(payload);
        onNotify(`Added "${name}" to catalog.`);
      }
      closeDrawer();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async (id: string, name: string) => {
    await onDeleteProduct(id);
    setPendingDeleteId(null);
    if (editingProduct?.id === id) {
      closeDrawer();
    }
    onNotify(`Removed "${name}" from catalog.`);
  };

  const renderStatusPill = (product: Product) => {
    const status = getStockStatus(product);
    if (status === 'IN_STOCK') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#34D399] border border-[#10B981]/25 whitespace-nowrap">
          <CheckCircle2 className="h-3 w-3" />
          In Stock
        </span>
      );
    }
    if (status === 'LOW_STOCK') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#FBBF24] border border-[#F59E0B]/25 whitespace-nowrap">
          <AlertTriangle className="h-3 w-3" />
          Low Stock
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EF4444]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F87171] border border-[#EF4444]/30 whitespace-nowrap">
        <XCircle className="h-3 w-3" />
        Out of Stock
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Filter & Action Bar */}
      <div className="flex flex-col gap-3 rounded-2xl bg-[#12141D] border border-[#1F2433] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product name or SKU..."
              className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2 text-xs font-medium text-slate-200 focus:border-[#8B5CF6] focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Status Segmented Tabs */}
          <div className="inline-flex items-center rounded-xl bg-[#090A0F] border border-[#1F2433] p-1">
            {(
              [
                { id: 'ALL', label: `All (${statusCounts.all})` },
                { id: 'IN_STOCK', label: `In Stock (${statusCounts.inStock})` },
                { id: 'LOW_STOCK', label: `Low (${statusCounts.lowStock})` },
                { id: 'OUT_OF_STOCK', label: `Out (${statusCounts.outOfStock})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-[#1F2433] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openAddDrawer}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] transition-colors whitespace-nowrap shrink-0"
        >
          <PackagePlus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Products Data Table */}
      <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F2433] bg-[#0E1018] text-[11px] font-semibold text-slate-400">
                <th className="py-3 pl-5 pr-3">Product &amp; SKU</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3 text-right">Price (₹)</th>
                <th className="py-3 px-3 text-right">Quantity</th>
                <th className="py-3 px-3 text-right">Min Level</th>
                <th className="py-3 px-3 text-right">Valuation</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2433] text-xs">
              {filteredProducts.map((product) => {
                const isConfirmingDelete = pendingDeleteId === product.id;
                return (
                  <tr
                    key={product.id}
                    className="hover:bg-[#171A26] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="font-semibold text-slate-100 max-w-[280px] truncate">
                        {product.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {product.sku}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-300 whitespace-nowrap">
                      {product.category}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-medium text-slate-200 tabular-nums whitespace-nowrap">
                      {formatINR(product.price)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                      {formatNumber(product.quantity)} {product.unit}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-400 tabular-nums">
                      {product.minStockLevel}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {formatINR(product.price * product.quantity)}
                    </td>
                    <td className="py-3.5 px-3">{renderStatusPill(product)}</td>
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(product.id, product.name)}
                            className="rounded-lg bg-[#EF4444] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#DC2626] transition-colors"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="rounded-lg bg-[#1F2433] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(product)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#1F2433] hover:text-white transition-colors"
                            aria-label={`Edit ${product.name}`}
                            title="Edit product"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(product.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EF4444]/15 hover:text-[#F87171] transition-colors"
                            aria-label={`Delete ${product.name}`}
                            title="Delete product"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <p className="text-sm font-medium text-slate-300">
                      No matching products found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Adjust your search query or filters, or add a new SKU to inventory.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Drawer Modal */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-drawer-title"
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#12141D] border-l border-[#1F2433] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1F2433] px-6 py-4">
              <div>
                <h2 id="product-drawer-title" className="text-base font-semibold text-white">
                  {editingProduct ? 'Edit Product Details' : 'Add New Product'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {editingProduct
                    ? `Updating SKU ${editingProduct.sku}`
                    : 'Register a new SKU in your StockWise catalog'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#1F2433] hover:text-white transition-colors"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
              <div className="space-y-4">
                {formError && (
                  <div className="rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/30 px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5]">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Sony WH-1000XM5 Wireless Headphones"
                    className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      SKU Code
                    </label>
                    <input
                      type="text"
                      required
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      placeholder="SW-AUD-004"
                      className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value as ProductCategory })
                      }
                      className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2.5 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                    >
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Selling Price (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      placeholder="29990"
                      className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Purchase Cost (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.costPrice}
                      onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                      placeholder="Auto if blank"
                      className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={form.quantity}
                      onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                      className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 font-mono text-xs text-white tabular-nums focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Min Threshold
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={form.minStockLevel}
                      onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
                      className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 font-mono text-xs text-white tabular-nums focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Unit
                    </label>
                    <input
                      type="text"
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                      placeholder="units"
                      className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#1F2433] pt-4">
                {editingProduct ? (
                  <button
                    type="button"
                    onClick={() => handleConfirmDelete(editingProduct.id, editingProduct.name)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-3.5 py-2 text-xs font-semibold text-[#F87171] hover:bg-[#EF4444] hover:text-white transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="rounded-xl border border-[#1F2433] bg-[#090A0F] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="rounded-xl bg-[#7C3AED] px-5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-50 transition-colors"
                  >
                    {editingProduct ? 'Save Changes' : 'Create Product'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
