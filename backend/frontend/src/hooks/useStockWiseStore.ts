import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_COLORS,
  INITIAL_PRODUCTS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SALES_INVOICES,
  INITIAL_SUPPLIERS,
  PRODUCT_CATEGORIES,
} from '../data/seedData';
import { API_CONFIG, stockwiseApi } from '../services/stockwiseApi';
import {
  CategoryAllocation,
  CreatePurchaseOrderPayload,
  CreateSalePayload,
  InventoryOverviewMetrics,
  Product,
  ProductInput,
  PurchaseOrder,
  PurchaseOrderItem,
  SaleCartItem,
  SaleInvoice,
  Supplier,
  SupplierInput,
} from '../types/inventory';
import { generateId, getStockStatus } from '../utils/format';

const STORAGE_KEY = 'stockwise_store_v1';

interface PersistedState {
  products: Product[];
  suppliers: Supplier[];
  purchases: PurchaseOrder[];
  sales: SaleInvoice[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.suppliers) &&
        Array.isArray(parsed.purchases) &&
        Array.isArray(parsed.sales)
      ) {
        return {
          products: parsed.products,
          suppliers: parsed.suppliers,
          purchases: parsed.purchases,
          sales: parsed.sales,
        };
      }
    }
  } catch {
    // Fallback to seed data if storage is unavailable or corrupted
  }

  return {
    products: INITIAL_PRODUCTS,
    suppliers: INITIAL_SUPPLIERS,
    purchases: INITIAL_PURCHASE_ORDERS,
    sales: INITIAL_SALES_INVOICES,
  };
}

export function useStockWiseStore() {
  const initial = useMemo(() => loadInitialState(), []);
  const [products, setProducts] = useState<Product[]>(initial.products);
  const [suppliers, setSuppliers] = useState<Supplier[]>(initial.suppliers);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>(initial.purchases);
  const [sales, setSales] = useState<SaleInvoice[]>(initial.sales);

  useEffect(() => {
    try {
      const payload: PersistedState = { products, suppliers, purchases, sales };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [products, suppliers, purchases, sales]);

  useEffect(() => {
    if (!API_CONFIG.isRemoteEnabled()) return;
    let active = true;
    Promise.all([
      stockwiseApi.products.list(),
      stockwiseApi.suppliers.list(),
      stockwiseApi.purchases.list(),
      stockwiseApi.sales.list(),
    ])
      .then(([remoteProducts, remoteSuppliers, remotePurchases, remoteSales]) => {
        if (!active) return;
        setProducts(remoteProducts);
        setSuppliers(remoteSuppliers);
        setPurchases(remotePurchases);
        setSales(remoteSales);
      })
      .catch(() => {
        // Keep local snapshot if remote backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const addProduct = useCallback(async (input: ProductInput): Promise<Product> => {
    if (API_CONFIG.isRemoteEnabled()) {
      const created = await stockwiseApi.products.create(input);
      setProducts((prev) => [created, ...prev]);
      return created;
    }

    const created: Product = {
      ...input,
      id: generateId('PRD'),
      updatedAt: new Date().toISOString(),
    };
    setProducts((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateProduct = useCallback(async (id: string, input: ProductInput): Promise<Product> => {
    if (API_CONFIG.isRemoteEnabled()) {
      const updated = await stockwiseApi.products.update(id, input);
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      return updated;
    }

    const updated: Product = {
      ...input,
      id,
      updatedAt: new Date().toISOString(),
    };
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    return updated;
  }, []);

  const deleteProduct = useCallback(async (id: string): Promise<void> => {
    if (API_CONFIG.isRemoteEnabled()) {
      await stockwiseApi.products.remove(id);
    }
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addSupplier = useCallback(async (input: SupplierInput): Promise<Supplier> => {
    if (API_CONFIG.isRemoteEnabled()) {
      const created = await stockwiseApi.suppliers.create(input);
      setSuppliers((prev) => [...prev, created]);
      return created;
    }

    const created: Supplier = {
      ...input,
      id: generateId('SUP'),
    };
    setSuppliers((prev) => [...prev, created]);
    return created;
  }, []);

  const confirmPurchaseOrder = useCallback(
    async (payload: CreatePurchaseOrderPayload): Promise<PurchaseOrder> => {
      if (payload.items.length === 0) {
        throw new Error('Add at least one product line before confirming the purchase order.');
      }

      const supplier = suppliers.find((s) => s.id === payload.supplierId);
      if (!supplier) {
        throw new Error('Selected supplier could not be found.');
      }

      if (API_CONFIG.isRemoteEnabled()) {
        const createdPO = await stockwiseApi.purchases.confirm(payload);
        setPurchases((prev) => [createdPO, ...prev]);
        const freshProducts = await stockwiseApi.products.list();
        setProducts(freshProducts);
        return createdPO;
      }

      const poItems: PurchaseOrderItem[] = payload.items.map((line) => {
        const product = products.find((p) => p.id === line.productId);
        if (!product) {
          throw new Error(`Product ${line.productId} no longer exists.`);
        }
        if (line.quantity <= 0) {
          throw new Error(`Quantity for ${product.name} must be greater than zero.`);
        }
        if (line.unitCost < 0) {
          throw new Error(`Unit cost for ${product.name} cannot be negative.`);
        }
        return {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          quantity: line.quantity,
          unitCost: line.unitCost,
          lineTotal: line.quantity * line.unitCost,
        };
      });

      const subtotal = poItems.reduce((sum, item) => sum + item.lineTotal, 0);
      const taxAmount = Math.round(subtotal * 0.18);
      const totalAmount = subtotal + taxAmount;
      const now = new Date().toISOString();

      const po: PurchaseOrder = {
        id: generateId('PO'),
        poNumber: `PO-${new Date().getFullYear()}-${String(1000 + purchases.length + 1).slice(-4)}`,
        supplierId: supplier.id,
        supplierName: supplier.name,
        items: poItems,
        subtotal,
        taxAmount,
        totalAmount,
        createdAt: now,
        notes: payload.notes?.trim() || undefined,
      };

      // Atomically increase stock and update latest unit cost
      setProducts((prev) =>
        prev.map((product) => {
          const matchingLines = poItems.filter((line) => line.productId === product.id);
          if (matchingLines.length === 0) return product;
          const addedQty = matchingLines.reduce((acc, l) => acc + l.quantity, 0);
          const latestCost = matchingLines[matchingLines.length - 1].unitCost;
          return {
            ...product,
            quantity: product.quantity + addedQty,
            costPrice: latestCost > 0 ? latestCost : product.costPrice,
            updatedAt: now,
          };
        })
      );

      setPurchases((prev) => [po, ...prev]);
      return po;
    },
    [products, purchases.length, suppliers]
  );

  const completeSale = useCallback(
    async (payload: CreateSalePayload): Promise<SaleInvoice> => {
      if (payload.items.length === 0) {
        throw new Error('Your POS cart is empty. Add at least one product to bill.');
      }

      // Strict insufficient-stock validation before touching state
      for (const line of payload.items) {
        const product = products.find((p) => p.id === line.productId);
        if (!product) {
          throw new Error('One of the selected products is no longer in inventory.');
        }
        if (line.quantity <= 0) {
          throw new Error(`Requested quantity for ${product.name} must be at least 1.`);
        }
        if (line.quantity > product.quantity) {
          throw new Error(
            `Insufficient stock for ${product.name}: requested ${line.quantity} ${product.unit}, only ${product.quantity} available.`
          );
        }
      }

      if (API_CONFIG.isRemoteEnabled()) {
        const invoice = await stockwiseApi.sales.checkout(payload);
        setSales((prev) => [invoice, ...prev]);
        const freshProducts = await stockwiseApi.products.list();
        setProducts(freshProducts);
        return invoice;
      }

      const saleItems: SaleCartItem[] = payload.items.map((line) => {
        const product = products.find((p) => p.id === line.productId)!;
        return {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          unitPrice: product.price,
          quantity: line.quantity,
          lineTotal: product.price * line.quantity,
        };
      });

      const subtotal = saleItems.reduce((sum, item) => sum + item.lineTotal, 0);
      const gstAmount = Math.round(subtotal * 0.18);
      const safeDiscount = Math.min(Math.max(0, payload.discountAmount), subtotal + gstAmount);
      const grandTotal = subtotal + gstAmount - safeDiscount;
      const now = new Date().toISOString();

      const invoice: SaleInvoice = {
        id: generateId('INV'),
        invoiceNumber: `INV-${new Date().getFullYear()}-${String(1085 + sales.length).slice(-4)}`,
        customerName: payload.customerName.trim() || 'Walk-in Customer',
        customerPhone: payload.customerPhone?.trim() || undefined,
        paymentMethod: payload.paymentMethod,
        items: saleItems,
        subtotal,
        gstAmount,
        discountAmount: safeDiscount,
        grandTotal,
        createdAt: now,
      };

      setProducts((prev) =>
        prev.map((product) => {
          const soldLine = saleItems.find((line) => line.productId === product.id);
          if (!soldLine) return product;
          return {
            ...product,
            quantity: Math.max(0, product.quantity - soldLine.quantity),
            updatedAt: now,
          };
        })
      );

      setSales((prev) => [invoice, ...prev]);
      return invoice;
    },
    [products, sales.length]
  );

  const resetSampleData = useCallback(() => {
    setProducts(INITIAL_PRODUCTS);
    setSuppliers(INITIAL_SUPPLIERS);
    setPurchases(INITIAL_PURCHASE_ORDERS);
    setSales(INITIAL_SALES_INVOICES);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const overviewMetrics = useMemo<InventoryOverviewMetrics>(() => {
    let totalValuation = 0;
    let totalUnits = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let inStockCount = 0;

    for (const product of products) {
      totalValuation += product.price * product.quantity;
      totalUnits += product.quantity;
      const status = getStockStatus(product);
      if (status === 'OUT_OF_STOCK') outOfStockCount += 1;
      else if (status === 'LOW_STOCK') lowStockCount += 1;
      else inStockCount += 1;
    }

    const totalSalesRevenue = sales.reduce((sum, inv) => sum + inv.grandTotal, 0);

    return {
      totalValuation,
      valuationGrowthPct: 14.2,
      totalUnits,
      totalSkus: products.length,
      lowStockCount,
      outOfStockCount,
      inStockCount,
      totalSalesRevenue,
    };
  }, [products, sales]);

  const categoryAllocations = useMemo<CategoryAllocation[]>(() => {
    const map = new Map<string, { valuation: number; units: number }>();
    for (const cat of PRODUCT_CATEGORIES) {
      map.set(cat, { valuation: 0, units: 0 });
    }

    let grandValuation = 0;
    for (const product of products) {
      const value = product.price * product.quantity;
      grandValuation += value;
      const current = map.get(product.category) ?? { valuation: 0, units: 0 };
      map.set(product.category, {
        valuation: current.valuation + value,
        units: current.units + product.quantity,
      });
    }

    return PRODUCT_CATEGORIES.map((category) => {
      const entry = map.get(category) ?? { valuation: 0, units: 0 };
      return {
        category,
        valuation: entry.valuation,
        units: entry.units,
        percentage: grandValuation > 0 ? (entry.valuation / grandValuation) * 100 : 0,
        color: CATEGORY_COLORS[category],
      };
    })
      .filter((item) => item.valuation > 0 || item.units > 0)
      .sort((a, b) => b.valuation - a.valuation);
  }, [products]);

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => getStockStatus(p) === 'LOW_STOCK')
        .sort((a, b) => a.quantity / Math.max(1, a.minStockLevel) - b.quantity / Math.max(1, b.minStockLevel)),
    [products]
  );

  const outOfStockProducts = useMemo(
    () => products.filter((p) => getStockStatus(p) === 'OUT_OF_STOCK'),
    [products]
  );

  return {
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
  };
}
