export type NavigationView = 'overview' | 'products' | 'purchases' | 'sales';

export type ProductCategory =
  | 'Computing'
  | 'Audio & Peripherals'
  | 'Networking'
  | 'Display & Monitors'
  | 'Smart Home'
  | 'Accessories';

export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  costPrice: number;
  quantity: number;
  minStockLevel: number;
  unit: string;
  updatedAt: string;
}

export type ProductInput = Omit<Product, 'id' | 'updatedAt'>;

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  gstin?: string;
}

export type SupplierInput = Omit<Supplier, 'id'>;

export interface PurchaseOrderLineInput {
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface PurchaseOrderItem extends PurchaseOrderLineInput {
  productName: string;
  sku: string;
  lineTotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseOrderItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  createdAt: string;
  notes?: string;
}

export interface CreatePurchaseOrderPayload {
  supplierId: string;
  items: PurchaseOrderLineInput[];
  notes?: string;
}

export type PaymentMethod = 'UPI' | 'Card' | 'Cash' | 'NetBanking';

export interface SaleCartItem {
  productId: string;
  productName: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface SaleInvoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod: PaymentMethod;
  items: SaleCartItem[];
  subtotal: number;
  gstAmount: number;
  discountAmount: number;
  grandTotal: number;
  createdAt: string;
}

export interface CreateSalePayload {
  customerName: string;
  customerPhone?: string;
  paymentMethod: PaymentMethod;
  discountAmount: number;
  items: Array<{
    productId: string;
    quantity: number;
  }>;
}

export type TimeframeKey = '7D' | '30D' | '90D' | '1Y';

export interface TrendPoint {
  label: string;
  stockValue: number;
  salesRevenue: number;
  unitsMoved: number;
}

export interface CategoryAllocation {
  category: ProductCategory;
  valuation: number;
  units: number;
  percentage: number;
  color: string;
}

export interface InventoryOverviewMetrics {
  totalValuation: number;
  valuationGrowthPct: number;
  totalUnits: number;
  totalSkus: number;
  lowStockCount: number;
  outOfStockCount: number;
  inStockCount: number;
  totalSalesRevenue: number;
}
