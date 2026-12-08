import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  CameraOff,
  PackagePlus,
  QrCode,
  Search,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  formatNumber,
  getStockHealth,
  Product,
  TransactionType,
} from '../types/inventory';

interface ScannerModalProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onQuickMovement: (product: Product, type: TransactionType) => void;
  onCreateWithBarcode: (barcode: string) => void;
}

const SCANNER_REGION_ID = 'stockpulse-qr-reader';

export function ScannerModal({
  isOpen,
  products,
  onClose,
  onQuickMovement,
  onCreateWithBarcode,
}: ScannerModalProps) {
  const [manualCode, setManualCode] = useState('');
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup error if scanner already stopped
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      void stopCamera();
      setScannedCode(null);
      setManualCode('');
      setCameraError(null);
      return;
    }
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
    return () => {
      clearTimeout(timer);
      void stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const instance = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 240, height: 160 },
        },
        (decodedText) => {
          const clean = decodedText.trim();
          setScannedCode(clean);
          setManualCode(clean);
          void stopCamera();
        },
        () => {
          // Ignore frame decode misses
        }
      );
      setCameraActive(true);
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `ไม่สามารถเปิดกล้องได้ (${err.message}) กรุณาอนุญาตสิทธิ์กล้อง หรือใช้การพิมพ์/เครื่องสแกน USB ด้านล่าง`
          : 'ไม่สามารถเข้าถึงกล้องได้ กรุณาพิมพ์รหัส Barcode/QR ด้านล่าง'
      );
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    setScannedCode(cleaned);
  };

  if (!isOpen) return null;

  const normalizedQuery = (scannedCode || manualCode).trim().toLowerCase();
  const matchedProduct = normalizedQuery
    ? products.find(
        (p) =>
          p.barcode.toLowerCase() === normalizedQuery ||
          p.sku.toLowerCase() === normalizedQuery ||
          p.id.toLowerCase() === normalizedQuery
      )
    : undefined;

  const partialMatches =
    normalizedQuery && !matchedProduct
      ? products
          .filter(
            (p) =>
              p.barcode.toLowerCase().includes(normalizedQuery) ||
              p.sku.toLowerCase().includes(normalizedQuery) ||
              p.name.toLowerCase().includes(normalizedQuery)
          )
          .slice(0, 5)
      : [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-sky-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                สแกน Barcode / QR Code ค้นหาสินค้า
              </h2>
              <p className="text-xs text-slate-500">
                รองรับกล้องเว็บแคม กล้องมือถือ และเครื่องยิงบาร์โค้ด USB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              onClose();
            }}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่างสแกน"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Manual / USB Scanner Input */}
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value);
                  if (!e.target.value.trim()) setScannedCode(null);
                }}
                placeholder="ยิงบาร์โค้ดด้วยเครื่องสแกน หรือพิมพ์ Barcode / SKU..."
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ค้นหา
            </button>
          </form>

          {/* Camera Region */}
          <div className="border border-slate-200 rounded-lg bg-slate-50 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-700">
                สแกนผ่านกล้องอุปกรณ์
              </span>
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  เปิดกล้องสแกน
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  หยุดกล้อง
                </button>
              )}
            </div>

            <div
              id={SCANNER_REGION_ID}
              className={`w-full overflow-hidden rounded-lg bg-slate-900/5 ${
                cameraActive ? 'min-h-[240px]' : 'h-0'
              }`}
            />

            {!cameraActive && !cameraError && (
              <p className="text-xs text-slate-500">
                กดปุ่ม &quot;เปิดกล้องสแกน&quot; เพื่อส่อง Barcode หรือ QR Code จากฉลากสินค้า
              </p>
            )}

            {cameraError && (
              <div className="mt-2 p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-800">
                {cameraError}
              </div>
            )}
          </div>

          {/* Scan Result */}
          {scannedCode && matchedProduct && (
            <div className="border border-slate-200 rounded-lg p-5 bg-white">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {matchedProduct.sku} · Barcode: {matchedProduct.barcode} · ตำแหน่ง {matchedProduct.locationBin || '-'}
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 mt-1">
                    {matchedProduct.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    หมวดหมู่: {matchedProduct.category}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-slate-500">คงเหลือล่าสุด</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {formatNumber(matchedProduct.quantity)}{' '}
                    <span className="text-sm font-normal text-slate-600">
                      {matchedProduct.unit}
                    </span>
                  </p>
                  <p
                    className={`text-xs font-medium mt-0.5 ${
                      getStockHealth(matchedProduct) === 'out_of_stock'
                        ? 'text-rose-600'
                        : getStockHealth(matchedProduct) === 'low_stock'
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    {getStockHealth(matchedProduct) === 'out_of_stock'
                      ? 'หมดสต็อก'
                      : getStockHealth(matchedProduct) === 'low_stock'
                      ? `ใกล้หมด (ขั้นต่ำ ${matchedProduct.minStock})`
                      : 'พร้อมจำหน่าย'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 border-t border-slate-100 pt-3 mb-4">
                <span>ราคาทุน: <strong className="font-mono tabular-nums text-slate-900">{formatCurrency(matchedProduct.costPrice)}</strong></span>
                <span>ราคาขาย: <strong className="font-mono tabular-nums text-slate-900">{formatCurrency(matchedProduct.sellPrice)}</strong></span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onQuickMovement(matchedProduct, 'IN')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  รับเข้าสินค้า (+IN)
                </button>
                <button
                  type="button"
                  onClick={() => onQuickMovement(matchedProduct, 'OUT')}
                  disabled={matchedProduct.quantity <= 0}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  เบิกจ่ายสินค้า (-OUT)
                </button>
              </div>
            </div>
          )}

          {scannedCode && !matchedProduct && (
            <div className="border border-slate-200 rounded-lg p-5 bg-slate-50">
              <p className="text-sm font-medium text-slate-900 mb-1">
                ไม่พบสินค้าที่ตรงกับรหัส <span className="font-mono text-sky-700">{scannedCode}</span>
              </p>
              <p className="text-xs text-slate-600 mb-4">
                คุณสามารถเพิ่มรายการสินค้าใหม่ด้วยรหัสบาร์โค้ดนี้ได้ทันที
              </p>

              {partialMatches.length > 0 && (
                <div className="mb-4 space-y-1.5">
                  <p className="text-xs font-medium text-slate-500">รายการที่ใกล้เคียง:</p>
                  {partialMatches.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setManualCode(item.barcode);
                        setScannedCode(item.barcode);
                      }}
                      className="w-full text-left px-3 py-2 bg-white border border-slate-200 rounded-md hover:border-sky-500 flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-medium text-slate-900 truncate">
                        {item.name} ({item.sku})
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 shrink-0 ml-2">
                        {item.quantity} {item.unit}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onCreateWithBarcode(scannedCode)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <PackagePlus className="w-4 h-4" />
                สร้างสินค้าใหม่ด้วยรหัสนี้
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
