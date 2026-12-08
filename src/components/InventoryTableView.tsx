import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Database,
  Edit3,
  PackagePlus,
  QrCode,
  Search,
  Trash2,
} from 'lucide-react';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getStockHealth,
  Product,
  StockHealth,
  TransactionType,
  UserProfile,
} from '../types/inventory';

interface InventoryTableViewProps {
  products: Product[];
  loading: boolean;
  currentUser: UserProfile;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => Promise<void>;
  onOpenMovement: (product: Product, type: TransactionType) => void;
  onOpenScanner: () => void;
  onShowQrLabel: (product: Product) => void;
  onSeedSampleData: () => Promise<void>;
}

export function InventoryTableView({
  products,
  loading,
  currentUser,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onOpenMovement,
  onOpenScanner,
  onShowQrLabel,
  onSeedSampleData,
}: InventoryTableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [healthFilter, setHealthFilter] = useState<'ALL' | StockHealth>('ALL');
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (healthFilter !== 'ALL' && getStockHealth(p) !== healthFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.locationBin.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, healthFilter]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSampleData();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า, SKU, Barcode หรือตำแหน่งจัดเก็บ..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            <option value="ALL">ทุกหมวดหมู่ ({products.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 overflow-x-auto">
            {(
              [
                { key: 'ALL', label: 'ทั้งหมด' },
                { key: 'in_stock', label: 'ปกติ' },
                { key: 'low_stock', label: 'ใกล้หมด' },
                { key: 'out_of_stock', label: 'หมดสต็อก' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setHealthFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  healthFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-sky-700" />
            สแกน Barcode/QR
          </button>
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            เพิ่มสินค้าใหม่
          </button>
        </div>
      </div>

      {/* Empty State */}
      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Database className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            ยังไม่มีรายการสินค้าในคลัง
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
            เริ่มต้นด้วยการเพิ่มสินค้าชิ้นแรกของคุณ หรือสร้างชุดข้อมูลตัวอย่าง (6 สินค้าพร้อมประวัติรับเข้า-เบิกจ่าย 4 เดือน) เพื่อทดลองใช้งานทันที
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddProduct}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              เพิ่มสินค้าแรก
            </button>
            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4 text-sky-700" />
              {seeding ? 'กำลังสร้างข้อมูลตัวอย่าง...' : 'โหลดข้อมูลสินค้าตัวอย่าง'}
            </button>
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            ไม่พบสินค้าที่ตรงกับเงื่อนไขการค้นหา
          </p>
          <p className="text-xs text-slate-500 mb-4">
            ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือตัวกรองสถานะสต็อก
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCategoryFilter('ALL');
              setHealthFilter('ALL');
            }}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">สินค้า / SKU · Barcode · ตำแหน่ง</th>
                  <th className="py-3 px-4">หมวดหมู่</th>
                  <th className="py-3 px-4 text-right">คงเหลือ</th>
                  <th className="py-3 px-4 text-right">ราคาทุน / ขาย</th>
                  <th className="py-3 px-4">สถานะสต็อก</th>
                  <th className="py-3 px-4">อัปเดตล่าสุด</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const health = getStockHealth(product);
                  const canDelete =
                    currentUser.role === 'admin' ||
                    product.createdByUid === currentUser.uid;
                  const isConfirmingDelete = confirmDeleteId === product.id;

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-medium text-slate-900 truncate">
                          {product.name}
                        </div>
                        <div className="text-xs font-mono text-slate-500 mt-0.5 truncate">
                          {product.sku} · {product.barcode}
                          {product.locationBin ? ` · ${product.locationBin}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatNumber(product.quantity)}{' '}
                          <span className="font-sans font-normal text-xs text-slate-500">
                            {product.unit}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400">
                          ขั้นต่ำ {formatNumber(product.minStock)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs">
                        <div className="text-slate-900 font-medium">
                          {formatCurrency(product.sellPrice)}
                        </div>
                        <div className="text-slate-400">
                          ทุน {formatCurrency(product.costPrice)}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                        {health === 'out_of_stock' ? (
                          <span className="text-rose-600">หมดสต็อก (0)</span>
                        ) : health === 'low_stock' ? (
                          <span className="text-amber-600">ใกล้หมด (ต่ำกว่าเกณฑ์)</span>
                        ) : (
                          <span className="text-emerald-600">ปกติ (พร้อมเบิก)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                        <div className="font-mono tabular-nums">
                          {formatDateTime(product.updatedAt)}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[140px]">
                          โดย {product.updatedByName}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenMovement(product, 'IN')}
                            title="รับเข้าสินค้า"
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 border border-emerald-200 rounded-md transition-colors cursor-pointer"
                          >
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            รับเข้า
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenMovement(product, 'OUT')}
                            disabled={product.quantity <= 0}
                            title="เบิกจ่ายสินค้า"
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 border border-rose-200 disabled:opacity-40 rounded-md transition-colors cursor-pointer"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            เบิกออก
                          </button>
                          <button
                            type="button"
                            onClick={() => onShowQrLabel(product)}
                            title="ดู/พิมพ์ QR Code"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            title="แก้ไขข้อมูลสินค้า"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            isConfirmingDelete ? (
                              <button
                                type="button"
                                onClick={() => {
                                  void onDeleteProduct(product);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer"
                              >
                                ยืนยันลบ
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                title="ลบสินค้า"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
