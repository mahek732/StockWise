import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {
  CreateSalePayload,
  PaymentMethod,
  Product,
  SaleInvoice,
} from '../types/inventory';
import { formatDateTime, formatINR } from '../utils/format';

interface SalesBillingPOSProps {
  products: Product[];
  sales: SaleInvoice[];
  onCompleteSale: (payload: CreateSalePayload) => Promise<SaleInvoice>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

interface CartEntry {
  productId: string;
  quantity: number;
}

export const SalesBillingPOS: React.FC<SalesBillingPOSProps> = ({
  products,
  sales,
  onCompleteSale,
  onNotify,
}) => {
  const [productQuery, setProductQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>(
    products.find((p) => p.quantity > 0)?.id ?? products[0]?.id ?? ''
  );
  const [requestedAddQty, setRequestedAddQty] = useState<number>(1);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  const [stockAlertBanner, setStockAlertBanner] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<SaleInvoice | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter(
      (p) =>
        q === '' ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, productQuery]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  // Strict real-time validation across every item in the cart
  const cartValidation = useMemo(() => {
    const issues: string[] = [];
    const enrichedItems = cart
      .map((entry) => {
        const product = products.find((p) => p.id === entry.productId);
        if (!product) return null;
        const exceedsStock = entry.quantity > product.quantity;
        if (exceedsStock) {
          issues.push(
            `Insufficient stock for "${product.name}": requested ${entry.quantity} ${product.unit}, only ${product.quantity} available.`
          );
        }
        return {
          product,
          quantity: entry.quantity,
          exceedsStock,
          lineTotal: product.price * entry.quantity,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const subtotal = enrichedItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const gstAmount = Math.round(subtotal * 0.18);
    const safeDiscount = Math.min(Math.max(0, discountAmount || 0), subtotal + gstAmount);
    const grandTotal = subtotal + gstAmount - safeDiscount;

    return {
      enrichedItems,
      issues,
      hasInsufficientStock: issues.length > 0,
      subtotal,
      gstAmount,
      safeDiscount,
      grandTotal,
    };
  }, [cart, products, discountAmount]);

  const handleAddToCart = (productIdToAdd = selectedProductId, qtyToAdd = requestedAddQty) => {
    const product = products.find((p) => p.id === productIdToAdd);
    if (!product) return;

    const cleanQty = Math.max(1, Math.floor(qtyToAdd || 1));
    const existing = cart.find((c) => c.productId === product.id);
    const nextTotalQty = (existing?.quantity ?? 0) + cleanQty;

    if (product.quantity <= 0) {
      setStockAlertBanner(
        `Insufficient stock for "${product.name}": 0 ${product.unit} available in inventory. Restock via Purchases before billing.`
      );
      return;
    }

    if (nextTotalQty > product.quantity) {
      setStockAlertBanner(
        `Insufficient stock for "${product.name}": requested ${nextTotalQty} ${product.unit}, only ${product.quantity} available.`
      );
      return;
    }

    setStockAlertBanner(null);
    setActiveReceipt(null);
    setCart((prev) => {
      if (existing) {
        return prev.map((c) =>
          c.productId === product.id ? { ...c, quantity: nextTotalQty } : c
        );
      }
      return [...prev, { productId: product.id, quantity: cleanQty }];
    });
  };

  const handleUpdateCartQty = (productId: string, newQty: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    if (newQty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      setStockAlertBanner(null);
      return;
    }

    setCart((prev) =>
      prev.map((c) => (c.productId === productId ? { ...c, quantity: newQty } : c))
    );

    if (newQty > product.quantity) {
      setStockAlertBanner(
        `Insufficient stock for "${product.name}": requested ${newQty} ${product.unit}, only ${product.quantity} available. Checkout is blocked.`
      );
    } else {
      setStockAlertBanner(null);
    }
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
    setStockAlertBanner(null);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      setStockAlertBanner('Your POS cart is empty. Add at least one product to generate a bill.');
      return;
    }

    if (cartValidation.hasInsufficientStock) {
      setStockAlertBanner(cartValidation.issues[0]);
      return;
    }

    try {
      setIsCheckingOut(true);
      const invoice = await onCompleteSale({
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim() || undefined,
        paymentMethod,
        discountAmount: cartValidation.safeDiscount,
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
      });

      setActiveReceipt(invoice);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountAmount(0);
      setStockAlertBanner(null);
      onNotify(`Invoice ${invoice.invoiceNumber} billed (${formatINR(invoice.grandTotal)}).`);
    } catch (err) {
      setStockAlertBanner(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const bannerMessage = stockAlertBanner || (cartValidation.issues[0] ?? null);
  const isCheckoutBlocked =
    isCheckingOut || cart.length === 0 || cartValidation.hasInsufficientStock;

  // Determine what to display in the Live Customer Bill Card (Finalized Receipt vs Live Cart Preview)
  const previewReceipt = activeReceipt;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
      {/* Left 7 Columns: Product Selector & Cart */}
      <div className="xl:col-span-7 space-y-5 no-print">
        {/* Strict Insufficient-Stock Alert Banner */}
        {bannerMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/40 px-4 py-3.5 text-xs text-[#FECACA]"
          >
            <AlertOctagon className="h-4 w-4 shrink-0 text-[#F87171] mt-0.5" />
            <div>
              <span className="block font-semibold text-[#FCA5A5]">
                Stock Validation Blocked
              </span>
              <span className="mt-0.5 block leading-relaxed">{bannerMessage}</span>
            </div>
          </div>
        )}

        {/* Product Selector Panel */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Product Selector</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Select SKU with live warehouse availability
              </p>
            </div>
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Filter SKU or name..."
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
            <div className="sm:col-span-7">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Choose Product
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2.5 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
              >
                {filteredProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatINR(p.price)} ({p.quantity} left)
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Qty
              </label>
              <input
                type="number"
                min="1"
                value={requestedAddQty}
                onChange={(e) => setRequestedAddQty(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2.5 text-right font-mono text-xs text-white tabular-nums focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={() => handleAddToCart()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#6D28D9] transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add to Cart
              </button>
            </div>
          </div>

          {/* Live Available Stock Indicator */}
          {selectedProduct && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#090A0F] border border-[#1F2433] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[11px] text-slate-400">
                  {selectedProduct.sku}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono font-semibold text-slate-200 tabular-nums">
                  {formatINR(selectedProduct.price)} / {selectedProduct.unit}
                </span>
              </div>
              <div>
                {selectedProduct.quantity > selectedProduct.minStockLevel ? (
                  <span className="font-mono text-xs font-semibold text-[#34D399] tabular-nums">
                    Available: {selectedProduct.quantity} {selectedProduct.unit}
                  </span>
                ) : selectedProduct.quantity > 0 ? (
                  <span className="font-mono text-xs font-semibold text-[#FBBF24] tabular-nums">
                    Low Stock: {selectedProduct.quantity} {selectedProduct.unit} left
                  </span>
                ) : (
                  <span className="font-mono text-xs font-semibold text-[#F87171] tabular-nums">
                    Out of Stock (0 available)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Interactive POS Cart */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-5">
          <div className="flex items-center justify-between border-b border-[#1F2433] pb-3.5">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-[#A78BFA]" />
              <h2 className="text-sm font-semibold text-white">Active Billing Cart</h2>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {cartValidation.enrichedItems.length} line(s)
            </span>
          </div>

          {cartValidation.enrichedItems.length > 0 ? (
            <div className="divide-y divide-[#1F2433]">
              {cartValidation.enrichedItems.map(({ product, quantity, exceedsStock, lineTotal }) => (
                <div
                  key={product.id}
                  className={`flex flex-wrap items-center justify-between gap-3 py-3.5 ${
                    exceedsStock ? 'bg-[#EF4444]/8 -mx-3 px-3 rounded-xl' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {product.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                      <span>{formatINR(product.price)} each</span>
                      <span>·</span>
                      <span className={exceedsStock ? 'text-[#F87171] font-semibold' : ''}>
                        Max: {product.quantity} {product.unit}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center rounded-xl bg-[#090A0F] border border-[#1F2433] p-0.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateCartQty(product.id, quantity - 1)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-[#1F2433] hover:text-white"
                        aria-label={`Decrease quantity for ${product.name}`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={quantity}
                        onChange={(e) =>
                          handleUpdateCartQty(product.id, Math.max(1, Number(e.target.value)))
                        }
                        className="w-12 bg-transparent text-center font-mono text-xs font-semibold text-white tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleUpdateCartQty(product.id, quantity + 1)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-[#1F2433] hover:text-white"
                        aria-label={`Increase quantity for ${product.name}`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="w-24 text-right font-mono text-xs font-semibold text-white tabular-nums">
                      {formatINR(lineTotal)}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveCartItem(product.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EF4444]/15 hover:text-[#F87171]"
                      aria-label={`Remove ${product.name} from cart`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <p className="text-xs font-medium text-slate-300">Cart is currently empty</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Select an in-stock product above to begin billing a customer.
              </p>
            </div>
          )}

          {/* Customer & Payment Fields */}
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#1F2433] pt-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Customer Name
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Payment Mode
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
              >
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Cash">Cash</option>
                <option value="NetBanking">NetBanking</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Discount (₹)
              </label>
              <input
                type="number"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl bg-[#090A0F] border border-[#1F2433] px-3 py-2 text-right font-mono text-xs text-white tabular-nums focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2433] pt-4">
            <div className="text-xs text-slate-400">
              <span>Payable Total: </span>
              <span className="font-mono text-base font-bold text-[#34D399] tabular-nums">
                {formatINR(cartValidation.grandTotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={isCheckoutBlocked}
              className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:bg-[#1F2433] disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
            >
              <ReceiptIndianRupee className="h-4 w-4" />
              Complete Sale &amp; Issue Bill
            </button>
          </div>
        </div>
      </div>

      {/* Right 5 Columns: Live Customer Bill / Receipt Card */}
      <div className="xl:col-span-5 space-y-4">
        <div
          id="pos-printable-receipt"
          className="rounded-2xl bg-[#12141D] border border-[#262B3D] p-6 shadow-[0_0_32px_-16px_rgba(16,185,129,0.28)]"
        >
          {/* Receipt Header */}
          <div className="flex items-start justify-between border-b border-dashed border-[#2A3045] print-border pb-4">
            <div>
              <div className="text-base font-bold tracking-tight text-white print-text-dark">
                StockWise Retail
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 print-text-muted">
                Tax Invoice &amp; Customer Receipt
              </div>
            </div>

            <div className="text-right">
              {previewReceipt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#34D399] border border-[#10B981]/30">
                  <CheckCircle2 className="h-3 w-3" />
                  Paid · {previewReceipt.paymentMethod}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-[#7C3AED]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#C4B5FD] border border-[#7C3AED]/30">
                  Live Bill Preview
                </span>
              )}
            </div>
          </div>

          {/* Invoice Meta */}
          <div className="mt-4 grid grid-cols-2 gap-y-2 text-xs">
            <div>
              <span className="block text-[11px] text-slate-500 print-text-muted">Invoice No.</span>
              <span className="font-mono font-semibold text-slate-200 print-text-dark">
                {previewReceipt ? previewReceipt.invoiceNumber : 'DRAFT-PREVIEW'}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[11px] text-slate-500 print-text-muted">Date &amp; Time</span>
              <span className="font-mono text-slate-300 print-text-dark">
                {previewReceipt
                  ? formatDateTime(previewReceipt.createdAt)
                  : formatDateTime(new Date().toISOString())}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 print-text-muted">Customer</span>
              <span className="font-medium text-slate-200 print-text-dark">
                {previewReceipt
                  ? previewReceipt.customerName
                  : customerName.trim() || 'Walk-in Customer'}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[11px] text-slate-500 print-text-muted">Payment Mode</span>
              <span className="font-medium text-slate-200 print-text-dark">
                {previewReceipt ? previewReceipt.paymentMethod : paymentMethod}
              </span>
            </div>
          </div>

          {/* Line Items */}
          <div className="mt-5 border-t border-b border-dashed border-[#2A3045] print-border py-3">
            <div className="grid grid-cols-12 text-[11px] font-semibold text-slate-400 print-text-muted pb-2">
              <span className="col-span-6">Item</span>
              <span className="col-span-2 text-right">Qty</span>
              <span className="col-span-4 text-right">Amount</span>
            </div>

            {previewReceipt ? (
              <div className="space-y-2.5">
                {previewReceipt.items.map((item) => (
                  <div key={item.productId} className="grid grid-cols-12 items-start text-xs">
                    <div className="col-span-6 pr-2">
                      <span className="block font-medium text-slate-100 print-text-dark leading-snug">
                        {item.productName}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 print-text-muted">
                        @ {formatINR(item.unitPrice)}
                      </span>
                    </div>
                    <span className="col-span-2 text-right font-mono text-slate-300 print-text-dark tabular-nums">
                      {item.quantity}
                    </span>
                    <span className="col-span-4 text-right font-mono font-semibold text-white print-text-dark tabular-nums">
                      {formatINR(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            ) : cartValidation.enrichedItems.length > 0 ? (
              <div className="space-y-2.5">
                {cartValidation.enrichedItems.map(({ product, quantity, lineTotal }) => (
                  <div key={product.id} className="grid grid-cols-12 items-start text-xs">
                    <div className="col-span-6 pr-2">
                      <span className="block font-medium text-slate-100 print-text-dark leading-snug">
                        {product.name}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 print-text-muted">
                        @ {formatINR(product.price)}
                      </span>
                    </div>
                    <span className="col-span-2 text-right font-mono text-slate-300 print-text-dark tabular-nums">
                      {quantity}
                    </span>
                    <span className="col-span-4 text-right font-mono font-semibold text-white print-text-dark tabular-nums">
                      {formatINR(lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-500">
                Add products to the cart to preview the customer bill.
              </p>
            )}
          </div>

          {/* Totals Summary */}
          <div className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400 print-text-muted">
              <span>Subtotal</span>
              <span className="font-mono text-slate-200 print-text-dark tabular-nums">
                {formatINR(
                  previewReceipt ? previewReceipt.subtotal : cartValidation.subtotal
                )}
              </span>
            </div>
            <div className="flex justify-between text-slate-400 print-text-muted">
              <span>GST (18%)</span>
              <span className="font-mono text-slate-200 print-text-dark tabular-nums">
                {formatINR(
                  previewReceipt ? previewReceipt.gstAmount : cartValidation.gstAmount
                )}
              </span>
            </div>
            <div className="flex justify-between text-slate-400 print-text-muted">
              <span>Discount</span>
              <span className="font-mono text-[#34D399] tabular-nums">
                -
                {formatINR(
                  previewReceipt ? previewReceipt.discountAmount : cartValidation.safeDiscount
                )}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#1F2433] print-border pt-3 text-base font-bold text-white print-text-dark">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">
                {formatINR(
                  previewReceipt ? previewReceipt.grandTotal : cartValidation.grandTotal
                )}
              </span>
            </div>
          </div>

          {/* Receipt Footer & Print Action */}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#1F2433] pt-4 no-print">
            {previewReceipt ? (
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                className="rounded-xl border border-[#1F2433] bg-[#090A0F] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
              >
                New Draft Bill
              </button>
            ) : (
              <span className="text-[11px] text-slate-500">
                GSTIN: 27AABCS1429B1Z1
              </span>
            )}

            <button
              type="button"
              onClick={handlePrintReceipt}
              disabled={!previewReceipt && cartValidation.enrichedItems.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Recent Invoices Mini Ledger */}
        <div className="rounded-2xl bg-[#12141D] border border-[#1F2433] p-4 no-print">
          <h3 className="text-xs font-semibold text-slate-300 mb-2.5">
            Recent Issued Invoices (Click to Load Receipt)
          </h3>
          <div className="space-y-1.5">
            {sales.slice(0, 4).map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => setActiveReceipt(inv)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                  activeReceipt?.id === inv.id
                    ? 'bg-[#1C2030] border border-[#2B3147]'
                    : 'bg-[#090A0F] border border-[#1F2433] hover:border-[#2B3147]'
                }`}
              >
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-[#C4B5FD]">
                    {inv.invoiceNumber}
                  </span>
                  <span className="ml-2 text-slate-400 truncate">{inv.customerName}</span>
                </div>
                <span className="font-mono font-semibold text-[#34D399] tabular-nums shrink-0">
                  {formatINR(inv.grandTotal)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
