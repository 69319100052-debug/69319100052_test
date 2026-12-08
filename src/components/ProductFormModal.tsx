import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { RefreshCw, X } from 'lucide-react';
import { Product, ProductFormInput, SCHEMA_LIMITS } from '../types/inventory';

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  prefilledBarcode?: string;
  onClose: () => void;
  onSubmit: (data: ProductFormInput) => Promise<void>;
}

const DEFAULT_CATEGORIES = [
  'อุปกรณ์คลังสินค้า',
  'บรรจุภัณฑ์',
  'วัสดุสิ้นเปลือง',
  'อุปกรณ์ความปลอดภัย',
  'อิเล็กทรอนิกส์',
  'อะไหล่และเครื่องมือ',
  'ทั่วไป',
];

export function ProductFormModal({
  isOpen,
  editingProduct,
  prefilledBarcode,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  const [form, setForm] = useState<ProductFormInput>({
    sku: '',
    barcode: '',
    name: '',
    category: DEFAULT_CATEGORIES[0],
    unit: 'ชิ้น',
    quantity: 0,
    minStock: 5,
    costPrice: 0,
    sellPrice: 0,
    locationBin: 'A-01',
    description: '',
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingProduct) {
      setForm({
        sku: editingProduct.sku,
        barcode: editingProduct.barcode,
        name: editingProduct.name,
        category: editingProduct.category,
        unit: editingProduct.unit,
        quantity: editingProduct.quantity,
        minStock: editingProduct.minStock,
        costPrice: editingProduct.costPrice,
        sellPrice: editingProduct.sellPrice,
        locationBin: editingProduct.locationBin,
        description: editingProduct.description,
      });
    } else {
      const codeSuffix = Date.now().toString().slice(-6);
      setForm({
        sku: `SKU-${codeSuffix}`,
        barcode: prefilledBarcode || `885${Date.now().toString().slice(-10)}`,
        name: '',
        category: DEFAULT_CATEGORIES[0],
        unit: 'ชิ้น',
        quantity: 0,
        minStock: 10,
        costPrice: 0,
        sellPrice: 0,
        locationBin: 'A-01',
        description: '',
      });
    }
  }, [isOpen, editingProduct, prefilledBarcode]);

  if (!isOpen) return null;

  const regenerateBarcode = () => {
    const randDigits = Math.floor(1000000000 + Math.random() * 9000000000);
    setForm((prev) => ({ ...prev, barcode: `885${randDigits}` }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!form.name.trim()) {
      setErrorMsg('กรุณาระบุชื่อสินค้า');
      return;
    }
    if (!form.sku.trim()) {
      setErrorMsg('กรุณาระบุรหัส SKU');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสินค้าได้'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editingProduct ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่เข้าคลัง'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-8 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ชื่อสินค้า *
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.name}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="เช่น เครื่องสแกนบาร์โค้ดไร้สาย 2D"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    รหัส SKU *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.sku}
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="ELC-1001"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    หมวดหมู่
                  </label>
                  <input
                    type="text"
                    list="product-categories"
                    maxLength={SCHEMA_LIMITS.category}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <datalist id="product-categories">
                    {DEFAULT_CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  รหัส Barcode / QR Code *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.barcode}
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    className="flex-1 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <button
                    type="button"
                    onClick={regenerateBarcode}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    สุ่มรหัส
                  </button>
                </div>
              </div>
            </div>

            {/* Live QR Preview */}
            <div className="md:col-span-4 border border-slate-200 rounded-lg p-4 bg-slate-50 flex flex-col items-center justify-center text-center">
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <QRCodeSVG
                  value={form.barcode || form.sku || 'EMPTY'}
                  size={104}
                  level="M"
                />
              </div>
              <p className="text-[11px] font-mono text-slate-600 mt-2 break-all">
                {form.barcode || '-'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                ตัวอย่าง QR Code สินค้า
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {editingProduct ? 'จำนวนคงเหลือ' : 'ยอดสต็อกเริ่มต้น'}
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                จุดแจ้งเตือนขั้นต่ำ
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.minStock}
                onChange={(e) =>
                  setForm({ ...form, minStock: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                หน่วยนับ
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.unit}
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="ชิ้น / กล่อง"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ตำแหน่งจัดเก็บ (Bin)
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.locationBin}
                value={form.locationBin}
                onChange={(e) => setForm({ ...form, locationBin: e.target.value })}
                placeholder="A-01-L1"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ราคาทุนต่อหน่วย (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.costPrice}
                onChange={(e) =>
                  setForm({ ...form, costPrice: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ราคาขายต่อหน่วย (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.sellPrice}
                onChange={(e) =>
                  setForm({ ...form, sellPrice: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.description}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="สเปกสินค้า หมายเหตุการเก็บรักษา..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving
                ? 'กำลังบันทึก...'
                : editingProduct
                ? 'บันทึกการแก้ไข'
                : 'เพิ่มสินค้าเข้าคลัง'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
