import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal, X } from 'lucide-react';
import {
  formatNumber,
  getCurrentMonthKey,
  Product,
  SCHEMA_LIMITS,
  StockMovementInput,
  TransactionType,
} from '../types/inventory';

interface StockMovementModalProps {
  isOpen: boolean;
  products: Product[];
  initialProduct: Product | null;
  initialType: TransactionType;
  onClose: () => void;
  onSubmit: (input: StockMovementInput) => Promise<void>;
}

export function StockMovementModal({
  isOpen,
  products,
  initialProduct,
  initialType,
  onClose,
  onSubmit,
}: StockMovementModalProps) {
  const [selectedProductId, setSelectedProductId] = useState('');
  const [type, setType] = useState<TransactionType>('IN');
  const [quantity, setQuantity] = useState<number>(1);
  const [referenceNo, setReferenceNo] = useState('');
  const [note, setNote] = useState('');
  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setType(initialType);
    const target = initialProduct || products[0] || null;
    setSelectedProductId(target ? target.id : '');
    setQuantity(initialType === 'ADJUST' && target ? target.quantity : 1);
    setReferenceNo(
      `${initialType}-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`
    );
    setNote('');
    setMonthKey(getCurrentMonthKey());
  }, [isOpen, initialProduct, initialType, products]);

  if (!isOpen) return null;

  const selectedProduct = products.find((p) => p.id === selectedProductId) || null;

  const projectedQty = selectedProduct
    ? type === 'IN'
      ? selectedProduct.quantity + (Number(quantity) || 0)
      : type === 'OUT'
      ? selectedProduct.quantity - (Number(quantity) || 0)
      : Number(quantity) || 0
    : 0;

  const isInsufficient =
    type === 'OUT' && selectedProduct && quantity > selectedProduct.quantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedProduct) {
      setErrorMsg('กรุณาเลือกสินค้าที่ต้องการทำรายการ');
      return;
    }
    if (isInsufficient) {
      setErrorMsg('จำนวนเบิกจ่ายมากกว่ายอดคงเหลือในคลัง');
      return;
    }
    if (type !== 'ADJUST' && quantity <= 0) {
      setErrorMsg('กรุณาระบุจำนวนสินค้ามากกว่า 0');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        productId: selectedProduct.id,
        type,
        quantity,
        referenceNo,
        note,
        monthKey,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายการสต็อกได้'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            บันทึกความเคลื่อนไหวสต็อก (IN / OUT)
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

          {/* Segmented Movement Type */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ประเภทรายการ
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setType('IN');
                  setQuantity(1);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  type === 'IN'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                รับเข้า (IN)
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('OUT');
                  setQuantity(1);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  type === 'OUT'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                เบิกจ่าย (OUT)
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('ADJUST');
                  if (selectedProduct) setQuantity(selectedProduct.quantity);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  type === 'ADJUST'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                ปรับยอด
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              สินค้า *
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const nextProd = products.find((p) => p.id === e.target.value);
                if (type === 'ADJUST' && nextProd) {
                  setQuantity(nextProd.quantity);
                }
              }}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.sku}] {p.name} — คงเหลือ {p.quantity} {p.unit}
                </option>
              ))}
            </select>
          </div>

          {selectedProduct && (
            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
              <div>
                <p className="text-[11px] text-slate-500">ยอดเดิม</p>
                <p className="text-base font-semibold font-mono tabular-nums text-slate-900">
                  {formatNumber(selectedProduct.quantity)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">
                  {type === 'ADJUST' ? 'ยอดตรวจนับจริง' : 'เปลี่ยนแปลง'}
                </p>
                <p
                  className={`text-base font-semibold font-mono tabular-nums ${
                    type === 'IN'
                      ? 'text-emerald-600'
                      : type === 'OUT'
                      ? 'text-rose-600'
                      : 'text-slate-900'
                  }`}
                >
                  {type === 'IN' ? '+' : type === 'OUT' ? '-' : ''}
                  {formatNumber(quantity)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">ยอดคงเหลือใหม่</p>
                <p
                  className={`text-base font-bold font-mono tabular-nums ${
                    isInsufficient ? 'text-rose-600' : 'text-sky-700'
                  }`}
                >
                  {formatNumber(projectedQty)} {selectedProduct.unit}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {type === 'ADJUST' ? 'จำนวนคงเหลือใหม่ *' : 'จำนวน *'}
              </label>
              <input
                type="number"
                required
                min={type === 'ADJUST' ? 0 : 1}
                step="1"
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(0, Number(e.target.value)))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                งวดบัญชี (เดือน/ปี)
              </label>
              <input
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              เลขที่เอกสารอ้างอิง (PO / SO / ใบเบิก)
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.referenceNo}
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="เช่น PO-202612-001"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              หมายเหตุ / ผู้รับมอบ
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.note}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ระบุรายละเอียดเพิ่มเติม..."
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
              disabled={saving || Boolean(isInsufficient)}
              className={`px-5 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 cursor-pointer ${
                type === 'IN'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : type === 'OUT'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {saving ? 'กำลังอัปเดต Real-time...' : 'ยืนยันบันทึกรายการ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
