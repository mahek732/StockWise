import { Product, StockStatus } from '../types/inventory';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN');

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return showDecimals ? inrPreciseFormatter.format(safe) : inrFormatter.format(safe);
}

export function formatCompactINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (safe >= 10_000_000) {
    return `₹${(safe / 10_000_000).toFixed(2)} Cr`;
  }
  if (safe >= 100_000) {
    return `₹${(safe / 100_000).toFixed(2)} L`;
  }
  if (safe >= 1_000) {
    return `₹${(safe / 1_000).toFixed(1)}K`;
  }
  return formatINR(safe);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function getStockStatus(product: Pick<Product, 'quantity' | 'minStockLevel'>): StockStatus {
  if (product.quantity <= 0) {
    return 'OUT_OF_STOCK';
  }
  if (product.quantity <= product.minStockLevel) {
    return 'LOW_STOCK';
  }
  return 'IN_STOCK';
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${random}`;
}
