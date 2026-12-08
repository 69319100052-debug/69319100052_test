import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';

export function LoginView() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('ยกเลิกการเข้าสู่ระบบ กรุณาลองใหม่อีกครั้ง');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปสำหรับเว็บไซต์นี้');
      } else {
        setErrorMsg(
          err instanceof Error
            ? `ไม่สามารถเข้าสู่ระบบได้: ${err.message}`
            : 'เกิดข้อผิดพลาดในการเข้าสู่ระบบด้วย Google'
        );
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Boxes className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              StockPulse WMS
            </span>
          </div>
          <span className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
            Firebase Project · db-703c8
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-sky-700 mb-3">
              Real-time Warehouse & Inventory Control
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mb-4 leading-tight">
              ระบบจัดการสต็อกและคลังสินค้าอัจฉริยะแบบ Real-time
            </h1>
            <p className="text-base text-slate-600 mb-8 leading-relaxed max-w-xl">
              บริหารจัดการรายการสินค้า ตรวจสอบยอดคงเหลือล่าสุดพร้อมกันทุกเครื่อง
              บันทึกการรับเข้า-เบิกจ่าย สแกน Barcode/QR Code และดูกราฟวิเคราะห์รายเดือนได้ในที่เดียว
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-6">
              <div className="flex items-start gap-3">
                <RefreshCw className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    ซิงค์ข้อมูลพร้อมกัน Real-time
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    พนักงานทุกคนเห็นยอดสินค้าล่าสุดทันทีที่มีการรับเข้าหรือเบิกออก
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <QrCode className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    สแกน Barcode & QR Code
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    ใช้กล้องเว็บแคม มือถือ หรือเครื่องยิงบาร์โค้ดค้นหาและตัดสต็อกทันที
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BarChart3 className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    สรุปรายเดือนและกราฟวิเคราะห์
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    เปรียบเทียบยอดรับเข้า-เบิกจ่ายรายเดือน มูลค่าสต็อก และส่งออก CSV
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    ยืนยันตัวตนผ่าน Google / Gmail
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    บันทึกชื่อผู้ทำรายการทุกครั้งในประวัติความเคลื่อนไหวสินค้า
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="bg-white border border-slate-200 rounded-xl p-8">
              <h2 className="text-xl font-semibold text-slate-900 mb-2">
                เข้าสู่ระบบคลังสินค้า
              </h2>
              <p className="text-sm text-slate-600 mb-6">
                ลงชื่อเข้าใช้งานด้วยบัญชี Gmail ของพนักงานหรือผู้ดูแลคลังสินค้า
              </p>

              {errorMsg && (
                <div className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.49 14.97 1 12 1 7.39 1 3.41 3.65 1.48 7.5l3.68 2.86C6.03 7.12 8.77 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.52-1.14 2.81-2.43 3.67l3.73 2.9c2.18-2.01 3.72-4.97 3.72-8.81z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.16 14.64c-.24-.71-.38-1.47-.38-2.26s.14-1.55.38-2.26L1.48 7.26C.54 9.13 0 11.22 0 13.38s.54 4.25 1.48 6.12l3.68-2.86z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.73-2.9c-1.08.72-2.45 1.15-4.2 1.15-3.23 0-5.97-2.12-6.84-5.02L1.48 17.18C3.41 21.03 7.39 24 12 24z"
                  />
                </svg>
                <span>{loading ? 'กำลังเชื่อมต่อ Google...' : 'เข้าสู่ระบบด้วย Gmail / Google'}</span>
                {!loading && <ArrowRight className="w-4 h-4 shrink-0" />}
              </button>

              <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
                <p>ข้อมูลทั้งหมดจัดเก็บและซิงค์แบบเรียลไทม์บน Cloud Firestore</p>
                <p className="font-mono text-[11px] text-slate-400">
                  Project ID: db-703c8
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
