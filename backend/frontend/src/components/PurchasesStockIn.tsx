import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  CreatePurchaseOrderPayload,
  Product,
  PurchaseOrder,
  Supplier,
  SupplierInput,
} from '../types/inventory';
import { formatDateTime, formatINR } from '../utils/format';

interface PurchasesStockInProps {
  products: Product[];
  suppliers: Supplier[];
  purchases: PurchaseOrder[];
  preselectedProductId: string | null;
  onClearPreselectedProduct: () => void;
  onAddSupplier: (input: SupplierInput) => Promise<Supplier>;
  onConfirmPurchase: (payload: CreatePurchaseOrderPayload) => Promise<PurchaseOrder>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

interface DraftPOLine {
  rowKey: string;
  productId: string;
  quantity: number;
  unitCost: number;
}

export const PurchasesStockIn: React.FC<PurchasesStockInProps> = ({
  products,
  suppliers,
  purchases,
  preselectedProductId,
  onClearPreselectedProduct,
  onAddSupplier,
  onConfirmPurchase,
  onNotify,
}) => {
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(
    suppliers[0]?.id ?? ''
  );
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftPOLine[]>(() => {
    const defaultProduct = products[0];
    return defaultProduct
      ? [
          {
            rowKey: 'line-init-1',
            productId: defaultProduct.id,
            quantity: 5,
            unitCost: defaultProduct.costPrice,
          },
        ]
      : [];
  });

  const [showNewSupplierForm, setShowNewSupplierForm] = useState(false);
  const [supplierForm, setSupplierForm] = useState<SupplierInput>({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    city: '',
    gstin: '',
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If user clicked "Restock" on a product in Overview, pre-load it into PO builder
  useEffect(() => {
    if (!preselectedProductId) return;
    const product = products.find((p) => p.id === preselectedProductId);
    if (!product) {
      onClearPreselectedProduct();
      return;
    }

    const recommendedQty = Math.max(5, product.minStockLevel * 2 - product.quantity);
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev;
      }
      return [
        {
          rowKey: `line-${Date.now()}`,
          productId: product.id,
          quantity: recommendedQty,
          unitCost: product.costPrice,
        },
        ...prev,
      ];
    });
    onClearPreselectedProduct();
  }, [preselectedProductId, products, onClearPreselectedProduct]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === selectedSupplierId) ?? null,
    [suppliers, selectedSupplierId]
  );

  const totals = useMemo(() => {
    const subtotal = lines.reduce(
      (sum, line) => sum + Math.max(0, line.quantity) * Math.max(0, line.unitCost),
      0
    );
    const gst = Math.round(subtotal * 0.18);
    return {
      subtotal,
      gst,
      grandTotal: subtotal + gst,
    };
  }, [lines]);

  const addLineRow = () => {
    const unusedProduct =
      products.find((p) => !lines.some((l) => l.productId === p.id)) ?? products[0];
    if (!unusedProduct) return;

    setLines((prev) => [
      ...prev,
      {
        rowKey: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: unusedProduct.id,
        quantity: 5,
        unitCost: unusedProduct.costPrice,
      },
    ]);
  };

  const updateLineProduct = (rowKey: string, productId: string) => {
    const product = products.find((p) => p.id === productId);
    setLines((prev) =>
      prev.map((l) =>
        l.rowKey === rowKey
          ? {
              ...l,
              productId,
              unitCost: product ? product.costPrice : l.unitCost,
            }
          : l
      )
    );
  };

  const updateLineField = (
    rowKey: string,
    field: 'quantity' | 'unitCost',
    value: number
  ) => {
    setLines((prev) =>
      prev.map((l) => (l.rowKey === rowKey ? { ...l, [field]: value } : l))
    );
  };

  const removeLineRow = (rowKey: string) => {
    setLines((prev) => prev.filter((l) => l.rowKey !== rowKey));
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierForm.name.trim() || !supplierForm.contactPerson.trim()) {
      setErrorMsg('Supplier company name and contact person are required.');
      return;
    }

    const created = await onAddSupplier({
      name: supplierForm.name.trim(),
      contactPerson: supplierForm.contactPerson.trim(),
      phone: supplierForm.phone.trim() || '+91 98000 00000',
      email: supplierForm.email.trim() || 'orders@supplier.example.com',
      city: supplierForm.city.trim() || 'India',
      gstin: supplierForm.gstin?.trim() || undefined,
    });

    setSelectedSupplierId(created.id);
    setSupplierForm({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      city: '',
      gstin: '',
    });
    setShowNewSupplierForm(false);
    setErrorMsg(null);
    onNotify(`Added supplier "${created.name}".`);
  };

  const handleConfirmPurchase = async () => {
    setErrorMsg(null);
    if (!selectedSupplierId) {
      setErrorMsg('Please select or create a supplier before confirming.');
      return;
    }
    if (lines.length === 0) {
      setErrorMsg('Add at least one product line item to this purchase order.');
      return;
    }

    try {
      setIsSubmitting(true);
      const po = await onConfirmPurchase({
        supplierId: selectedSupplierId,
        notes,
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: Math.floor(l.quantity),
          unitCost: Math.round(l.unitCost),
        })),
      });

      onNotify(`Purchase Order ${po.poNumber} confirmed — stock quantities updated.`);
      setNotes('');
      const fallbackProduct = products[0];
      setLines(
        fallbackProduct
          ? [
              {
                rowKey: `line-${Date.now()}`,
                productId: fallbackProduct.id,
                quantity: 5,
                unitCost: fallbackProduct.costPrice,
              },
            ]
          : []
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not confirm purchase order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
      {/* Purchase Order Builder */}
      <div className="xl:col-span-8 space-y-5">
        {/* Supplier Selector Card */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">1. Supplier Details</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Choose an approved vendor or quickly onboard a new supplier
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewSupplierForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2B3147] bg-[#181B27] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#8B5CF6] hover:text-white transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#A78BFA]" />
              {showNewSupplierForm ? 'Close Form' : 'Quick Add Supplier'}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Select Supplier
              </label>
              <select
                value={selectedSupplierId}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
              >
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name} ({sup.city})
                  </option>
                ))}
              </select>
            </div>

            {selectedSupplier && (
              <div className="rounded-xl bg-[#090A0F] border border-[#1F2433] px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <Building2 className="h-3.5 w-3.5 text-[#10B981]" />
                  <span className="truncate">{selectedSupplier.contactPerson}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400 truncate">
                  {selectedSupplier.phone} · {selectedSupplier.city}
                  {selectedSupplier.gstin ? ` · GSTIN ${selectedSupplier.gstin}` : ''}
                </div>
              </div>
            )}
          </div>

          {/* Inline Quick-Add Supplier Form */}
          {showNewSupplierForm && (
            <form
              onSubmit={handleCreateSupplier}
              className="mt-4 rounded-xl bg-[#090A0F] border border-[#2B3147] p-4 space-y-3"
            >
              <h3 className="text-xs font-semibold text-[#C4B5FD]">New Supplier Registration</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                  placeholder="Supplier Company Name *"
                  className="rounded-xl bg-[#12141D] border border-[#1F2433] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={supplierForm.contactPerson}
                  onChange={(e) =>
                    setSupplierForm({ ...supplierForm, contactPerson: e.target.value })
                  }
                  placeholder="Contact Person *"
                  className="rounded-xl bg-[#12141D] border border-[#1F2433] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                />
                <input
                  type="text"
                  value={supplierForm.phone}
                  onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                  placeholder="Phone (+91 ...)"
                  className="rounded-xl bg-[#12141D] border border-[#1F2433] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                />
                <input
                  type="text"
                  value={supplierForm.city}
                  onChange={(e) => setSupplierForm({ ...supplierForm, city: e.target.value })}
                  placeholder="City (e.g. Bengaluru, KA)"
                  className="rounded-xl bg-[#12141D] border border-[#1F2433] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewSupplierForm(false)}
                  className="rounded-lg border border-[#1F2433] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Purchase Order Line Items Card */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">2. Purchase Order Items</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Confirming this order automatically adds received quantities to inventory
              </p>
            </div>
            <button
              type="button"
              onClick={addLineRow}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 px-3 py-1.5 text-xs font-semibold text-[#C4B5FD] hover:bg-[#7C3AED] hover:text-white transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Line Item
            </button>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/30 px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F2433] text-[11px] font-semibold text-slate-400">
                  <th className="py-2.5 pr-3">Product</th>
                  <th className="py-2.5 px-2 text-right w-28">Qty</th>
                  <th className="py-2.5 px-2 text-right w-36">Unit Cost (₹)</th>
                  <th className="py-2.5 px-2 text-right w-36">Line Total</th>
                  <th className="py-2.5 pl-2 text-right w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2433] text-xs">
                {lines.map((line) => {
                  const selectedProduct = products.find((p) => p.id === line.productId);
                  const lineTotal = Math.max(0, line.quantity) * Math.max(0, line.unitCost);
                  return (
                    <tr key={line.rowKey}>
                      <td className="py-3 pr-3">
                        <select
                          value={line.productId}
                          onChange={(e) => updateLineProduct(line.rowKey, e.target.value)}
                          className="w-full min-w-[210px] rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (Stock: {p.quantity})
                            </option>
                          ))}
                        </select>
                        {selectedProduct && (
                          <span className="mt-1 block font-mono text-[11px] text-slate-500">
                            {selectedProduct.sku} · Current stock: {selectedProduct.quantity}{' '}
                            {selectedProduct.unit}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2 align-top">
                        <input
                          type="number"
                          min="1"
                          value={line.quantity}
                          onChange={(e) =>
                            updateLineField(line.rowKey, 'quantity', Number(e.target.value))
                          }
                          className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2 text-right font-mono text-xs text-white tabular-nums focus:border-[#8B5CF6] focus:outline-none"
                        />
                      </td>
                      <td className="py-3 px-2 align-top">
                        <input
                          type="number"
                          min="0"
                          value={line.unitCost}
                          onChange={(e) =>
                            updateLineField(line.rowKey, 'unitCost', Number(e.target.value))
                          }
                          className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2 text-right font-mono text-xs text-white tabular-nums focus:border-[#8B5CF6] focus:outline-none"
                        />
                      </td>
                      <td className="py-3 px-2 align-top text-right font-mono font-semibold text-slate-100 tabular-nums pt-4">
                        {formatINR(lineTotal)}
                      </td>
                      <td className="py-3 pl-2 align-top text-right pt-3">
                        <button
                          type="button"
                          onClick={() => removeLineRow(line.rowKey)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EF4444]/15 hover:text-[#F87171] transition-colors"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {lines.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">
                No line items added. Click &ldquo;Add Line Item&rdquo; to begin building this purchase order.
              </div>
            )}
          </div>

          {/* Notes & Confirmation Footer */}
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#1F2433] pt-5 md:grid-cols-2 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Dispatch / Warehouse Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Rack B2 inbound batch"
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>

            <div className="space-y-2 rounded-xl bg-[#090A0F] border border-[#1F2433] p-4">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Subtotal</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {formatINR(totals.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Input GST (18%)</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {formatINR(totals.gst)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#1F2433] pt-2 text-sm font-semibold text-white">
                <span>Total Purchase Value</span>
                <span className="font-mono text-[#34D399] tabular-nums">
                  {formatINR(totals.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={handleConfirmPurchase}
              disabled={isSubmitting || lines.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm Purchase &amp; Increase Stock
            </button>
          </div>
        </div>
      </div>

      {/* Recent Purchase Orders History */}
      <div className="xl:col-span-4 rounded-2xl bg-[#12141D] border border-[#1F2433] overflow-hidden">
        <div className="border-b border-[#1F2433] px-5 py-4">
          <h2 className="text-sm font-semibold text-white">Recent Stock-In Ledger</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Confirmed supplier purchase orders
          </p>
        </div>

        <div className="divide-y divide-[#1F2433] max-h-[640px] overflow-y-auto">
          {purchases.map((po) => (
            <div key={po.id} className="p-4 hover:bg-[#171A26]/70 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#C4B5FD]">
                    {po.poNumber}
                  </span>
                  <h3 className="mt-0.5 text-xs font-semibold text-slate-100">
                    {po.supplierName}
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-[#34D399] tabular-nums whitespace-nowrap">
                  {formatINR(po.totalAmount)}
                </span>
              </div>

              <div className="mt-2 space-y-1">
                {po.items.map((item) => (
                  <div
                    key={`${po.id}-${item.productId}`}
                    className="flex items-center justify-between text-[11px] text-slate-400"
                  >
                    <span className="truncate pr-2">{item.productName}</span>
                    <span className="font-mono text-slate-300 tabular-nums shrink-0">
                      +{item.quantity} @ {formatINR(item.unitCost)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2.5 text-[11px] text-slate-500">
                {formatDateTime(po.createdAt)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
