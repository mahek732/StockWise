import {
  CreatePurchaseOrderPayload,
  CreateSalePayload,
  Product,
  ProductInput,
  PurchaseOrder,
  SaleInvoice,
  Supplier,
  SupplierInput,
} from '../types/inventory';

/**
 * StockWise REST API Client Contract
 * ----------------------------------------------------------------------------
 * Structured for seamless integration with a Java (Spring Boot) + MySQL backend.
 * Set VITE_API_BASE_URL (e.g. "http://localhost:8080/api/v1") in .env to route
 * requests to your live Spring Boot controllers instead of local demo state.
 */

export const API_CONFIG = {
  baseUrl: (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '',
  isRemoteEnabled(): boolean {
    return Boolean(this.baseUrl);
  },
};

async function requestJson<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    throw new Error(errorText || `API request failed (${response.status})`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const stockwiseApi = {
  products: {
    list: () => requestJson<Product[]>('/products'),
    create: (payload: ProductInput) =>
      requestJson<Product>('/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: ProductInput) =>
      requestJson<Product>(`/products/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      requestJson<void>(`/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  suppliers: {
    list: () => requestJson<Supplier[]>('/suppliers'),
    create: (payload: SupplierInput) =>
      requestJson<Supplier>('/suppliers', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  purchases: {
    list: () => requestJson<PurchaseOrder[]>('/purchases'),
    confirm: (payload: CreatePurchaseOrderPayload) =>
      requestJson<PurchaseOrder>('/purchases', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  sales: {
    list: () => requestJson<SaleInvoice[]>('/sales'),
    checkout: (payload: CreateSalePayload) =>
      requestJson<SaleInvoice>('/sales', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },
};
