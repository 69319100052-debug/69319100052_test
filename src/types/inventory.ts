import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'staff';
export type UserStatus = 'active' | 'suspended';
export type TransactionType = 'IN' | 'OUT' | 'ADJUST';
export type StockHealth = 'in_stock' | 'low_stock' | 'out_of_stock';

export const BOOTSTRAPPED_ADMIN_EMAIL = '69319100052@intrachai.ac.th';
export const DEFAULT_WAREHOUSE_ID = 'main';

export const SCHEMA_LIMITS = {
  id: 128,
  warehouseId: 64,
  sku: 64,
  barcode: 128,
  name: 160,
  category: 80,
  unit: 40,
  locationBin: 80,
  description: 500,
  displayName: 100,
  referenceNo: 80,
  note: 300,
} as const;

export const SCHEMA_PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  sku: /^[A-Za-z0-9_-]+$/,
  monthKey: /^[0-9]{4}-[0-9]{2}$/,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  location: string;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Product {
  id: string;
  warehouseId: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  sellPrice: number;
  locationBin: string;
  description: string;
  createdByUid: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StockTransaction {
  id: string;
  warehouseId: string;
  productId: string;
  productSku: string;
  productName: string;
  barcode: string;
  category: string;
  type: TransactionType;
  quantity: number;
  previousQty: number;
  newQty: number;
  unitPrice: number;
  totalValue: number;
  referenceNo: string;
  note: string;
  monthKey: string;
  performedByUid: string;
  performedByName: string;
  createdAt: Timestamp | null;
}

export interface ProductFormInput {
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  sellPrice: number;
  locationBin: string;
  description: string;
}

export interface StockMovementInput {
  productId: string;
  type: TransactionType;
  quantity: number;
  referenceNo: string;
  note: string;
  monthKey?: string;
}

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizeSku(value: string): string {
  const cleaned = value.trim().replace(/[^A-Za-z0-9_-]/g, '-').slice(0, SCHEMA_LIMITS.sku);
  return cleaned || `SKU-${Date.now().toString().slice(-6)}`;
}

export function generateValidId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const thaiMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
  ];
  if (!year || !month || month < 1 || month > 12) return monthKey;
  return `${thaiMonths[month - 1]} ${year + 543}`;
}

export function getStockHealth(product: Pick<Product, 'quantity' | 'minStock'>): StockHealth {
  if (product.quantity <= 0) return 'out_of_stock';
  if (product.quantity <= product.minStock) return 'low_stock';
  return 'in_stock';
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat('th-TH').format(val);
}

export function formatDateTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'กำลังบันทึก...';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(ts.toDate());
  } catch {
    return '-';
  }
}
