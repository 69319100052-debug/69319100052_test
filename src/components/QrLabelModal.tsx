import { QRCodeSVG } from 'qrcode.react';
import { Printer, X } from 'lucide-react';
import { Product } from '../types/inventory';

interface QrLabelModalProps {
  product: Product | null;
  onClose: () => void;
}

export function QrLabelModal({ product, onClose }: QrLabelModalProps) {
  if (!product) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between no-print">
          <h3 className="text-sm font-semibold text-slate-900">
            ป้าย QR Code ประจำสินค้า
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center">
          <div className="border border-slate-300 rounded-lg p-5 w-full bg-white flex flex-col items-center">
            <p className="text-xs font-mono text-slate-500 mb-2">
              {product.sku} · ตำแหน่ง {product.locationBin || '-'}
            </p>
            <QRCodeSVG
              value={product.barcode || product.sku}
              size={168}
              level="H"
            />
            <p className="text-sm font-semibold text-slate-900 mt-3 leading-snug">
              {product.name}
            </p>
            <p className="text-xs font-mono text-slate-600 mt-1">
              {product.barcode}
            </p>
          </div>

          <p className="text-xs text-slate-500 mt-3 no-print">
            สามารถใช้กล้องในเมนูสแกนยิง QR Code นี้เพื่อทดสอบค้นหาและเบิกจ่ายสินค้าได้ทันที
          </p>

          <div className="flex items-center gap-2.5 w-full mt-5 no-print">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              ปิด
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              พิมพ์ป้าย
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
