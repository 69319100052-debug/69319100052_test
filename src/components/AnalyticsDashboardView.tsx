import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Database,
  Download,
  PackagePlus,
  Printer,
  QrCode,
} from 'lucide-react';
import {
  formatCurrency,
  formatDateTime,
  formatMonthLabel,
  formatNumber,
  getCurrentMonthKey,
  getStockHealth,
  Product,
  StockTransaction,
  TransactionType,
} from '../types/inventory';

interface AnalyticsDashboardViewProps {
  products: Product[];
  transactions: StockTransaction[];
  loading: boolean;
  onOpenScanner: () => void;
  onAddProduct: () => void;
  onOpenMovement: (product: Product, type: TransactionType) => void;
  onNavigateInventory: () => void;
  onSeedSampleData: () => Promise<void>;
}

const CATEGORY_COLORS = [
  '#0284C7',
  '#0F172A',
  '#16A34A',
  '#D97706',
  '#6366F1',
  '#64748B',
];

export function AnalyticsDashboardView({
  products,
  transactions,
  loading,
  onOpenScanner,
  onAddProduct,
  onOpenMovement,
  onNavigateInventory,
  onSeedSampleData,
}: AnalyticsDashboardViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [seeding, setSeeding] = useState(false);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getCurrentMonthKey()]);
    transactions.forEach((t) => {
      if (t.monthKey) set.add(t.monthKey);
    });
    return Array.from(set).sort().reverse();
  }, [transactions]);

  const effectiveMonth = availableMonths.includes(selectedMonth)
    ? selectedMonth
    : availableMonths[0];

  const kpi = useMemo(() => {
    let totalUnits = 0;
    let totalCostValue = 0;
    let totalRetailValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const p of products) {
      totalUnits += p.quantity;
      totalCostValue += p.quantity * p.costPrice;
      totalRetailValue += p.quantity * p.sellPrice;
      const health = getStockHealth(p);
      if (health === 'low_stock') lowStockCount++;
      if (health === 'out_of_stock') outOfStockCount++;
    }

    const monthTxs = transactions.filter((t) => t.monthKey === effectiveMonth);
    let monthInQty = 0;
    let monthOutQty = 0;
    let monthInVal = 0;
    let monthOutVal = 0;

    for (const tx of monthTxs) {
      if (tx.type === 'IN') {
        monthInQty += tx.quantity;
        monthInVal += tx.totalValue;
      } else if (tx.type === 'OUT') {
        monthOutQty += tx.quantity;
        monthOutVal += tx.totalValue;
      }
    }

    return {
      totalSkus: products.length,
      totalUnits,
      totalCostValue,
      totalRetailValue,
      lowStockCount,
      outOfStockCount,
      alertCount: lowStockCount + outOfStockCount,
      monthInQty,
      monthOutQty,
      monthInVal,
      monthOutVal,
      monthTxCount: monthTxs.length,
    };
  }, [products, transactions, effectiveMonth]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      {
        monthKey: string;
        label: string;
        inQty: number;
        outQty: number;
        inValue: number;
        outValue: number;
        txCount: number;
      }
    >();

    for (const tx of transactions) {
      const key = tx.monthKey || getCurrentMonthKey();
      if (!map.has(key)) {
        map.set(key, {
          monthKey: key,
          label: formatMonthLabel(key),
          inQty: 0,
          outQty: 0,
          inValue: 0,
          outValue: 0,
          txCount: 0,
        });
      }
      const entry = map.get(key)!;
      entry.txCount++;
      if (tx.type === 'IN') {
        entry.inQty += tx.quantity;
        entry.inValue += tx.totalValue;
      } else if (tx.type === 'OUT') {
        entry.outQty += tx.quantity;
        entry.outValue += tx.totalValue;
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );
  }, [transactions]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; skus: number; units: number; value: number }
    >();
    for (const p of products) {
      const cat = p.category || 'ทั่วไป';
      if (!map.has(cat)) {
        map.set(cat, { name: cat, skus: 0, units: 0, value: 0 });
      }
      const item = map.get(cat)!;
      item.skus++;
      item.units += p.quantity;
      item.value += p.quantity * p.costPrice;
    }
    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [products]);

  const alertProducts = useMemo(() => {
    return products
      .filter((p) => getStockHealth(p) !== 'in_stock')
      .sort((a, b) => a.quantity - b.quantity)
      .slice(0, 6);
  }, [products]);

  const exportMonthlySummaryCsv = () => {
    const headers = [
      'งวดเดือน',
      'เดือน-ปี',
      'จำนวนรับเข้า(ชิ้น)',
      'จำนวนเบิกจ่าย(ชิ้น)',
      'มูลค่ารับเข้า(บาท)',
      'มูลค่าเบิกจ่าย(บาท)',
      'จำนวนรายการทั้งหมด',
    ];
    const rows = monthlySeries.map((m) => [
      m.monthKey,
      m.label,
      m.inQty,
      m.outQty,
      m.inValue,
      m.outValue,
      m.txCount,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((c) => `"${String(c)}"`).join(','))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `monthly-warehouse-summary-${effectiveMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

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
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Empty Banner if no products yet */}
      {products.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              ยินดีต้อนรับสู่ StockPulse WMS
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              เริ่มต้นเพิ่มรายการสินค้าเข้าคลัง หรือโหลดข้อมูลตัวอย่าง (6 สินค้า + ประวัติ 4 เดือน) เพื่อดูกราฟวิเคราะห์และทดสอบสแกน QR
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-4 h-4 text-sky-700" />
              {seeding ? 'กำลังโหลด...' : 'โหลดข้อมูลตัวอย่าง'}
            </button>
            <button
              type="button"
              onClick={onAddProduct}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              เพิ่มสินค้าใหม่
            </button>
          </div>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            สินค้าในคลังทั้งหมด
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatNumber(kpi.totalUnits)}{' '}
            <span className="text-sm font-sans font-normal text-slate-500">
              ชิ้น
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {formatNumber(kpi.totalSkus)} รายการ (SKU)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            มูลค่าสต็อกคงเหลือ (ทุน)
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatCurrency(kpi.totalCostValue)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            มูลค่าขายประเมิน {formatCurrency(kpi.totalRetailValue)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            รับเข้า-เบิกจ่าย ({formatMonthLabel(effectiveMonth)})
          </p>
          <div className="flex items-baseline gap-4 mt-1.5 font-mono tabular-nums">
            <span className="text-lg font-bold text-emerald-600">
              +{formatNumber(kpi.monthInQty)}
            </span>
            <span className="text-lg font-bold text-rose-600">
              -{formatNumber(kpi.monthOutQty)}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {formatNumber(kpi.monthTxCount)} รายการในเดือนนี้
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            แจ้งเตือนจุดสั่งซื้อซ้ำ
          </p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${
              kpi.alertCount > 0 ? 'text-amber-600' : 'text-emerald-600'
            }`}
          >
            {formatNumber(kpi.alertCount)}{' '}
            <span className="text-sm font-sans font-normal text-slate-500">
              รายการ
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-2">
            หมดสต็อก {kpi.outOfStockCount} · ใกล้หมด {kpi.lowStockCount}
          </p>
        </div>
      </div>

      {/* Monthly Filter & Report Actions Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
            สรุปผลประจำเดือน:
          </label>
          <select
            value={effectiveMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)} ({m})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <QrCode className="w-3.5 h-3.5 text-sky-700" />
            สแกนด่วน
          </button>
          <button
            type="button"
            onClick={exportMonthlySummaryCsv}
            disabled={monthlySeries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออกสรุปรายเดือน CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์รายงาน
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Stock Movement Quantity Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                ปริมาณรับเข้า vs เบิกจ่ายรายเดือน (ชิ้น)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                เปรียบเทียบการเคลื่อนไหวสต็อกแยกตามงวดเดือน
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                รับเข้า (IN)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" />
                เบิกจ่าย (OUT)
              </span>
            </div>
          </div>

          {monthlySeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              ยังไม่มีข้อมูลความเคลื่อนไหวรายเดือน
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="inQty"
                    name="รับเข้า (IN)"
                    fill="#16A34A"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="outQty"
                    name="เบิกจ่าย (OUT)"
                    fill="#DC2626"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Category Distribution */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              สัดส่วนมูลค่าสต็อกตามหมวดหมู่
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงยอดรวมมูลค่าทุนของสินค้าคงเหลือแต่ละกลุ่ม
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              ยังไม่มีข้อมูลหมวดหมู่สินค้า
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatCurrency(Number(val) || 0)}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {categoryBreakdown.slice(0, 5).map((cat, idx) => (
                  <div key={cat.name} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{
                          backgroundColor:
                            CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                        }}
                      />
                      <span className="text-slate-700 truncate">{cat.name}</span>
                    </div>
                    <span className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                      {formatCurrency(cat.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Monthly Value Trend Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              แนวโน้มมูลค่าการรับเข้าและเบิกจ่ายรายเดือน (บาท)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ติดตามต้นทุนการรับเข้าเทียบกับมูลค่าสินค้าที่เบิกจ่ายออกจากคลัง
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
              มูลค่ารับเข้า
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" />
              มูลค่าเบิกจ่าย
            </span>
          </div>
        </div>

        {monthlySeries.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-xs text-slate-400">
            ยังไม่มีข้อมูลมูลค่ารายเดือน
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(val) => formatCurrency(Number(val) || 0)}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="inValue"
                  name="มูลค่ารับเข้า"
                  stroke="#0284C7"
                  fill="#0284C7"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="outValue"
                  name="มูลค่าเบิกจ่าย"
                  stroke="#0F172A"
                  fill="#0F172A"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Bottom Split: Restock Alerts + Recent Real-time Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                สินค้าต้องเติมสต็อกด่วน
              </h3>
            </div>
            <button
              type="button"
              onClick={onNavigateInventory}
              className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
            >
              ดูคลังสินค้าทั้งหมด
            </button>
          </div>

          {alertProducts.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              สินค้าทุกรายการมีจำนวนคงเหลือสูงกว่าเกณฑ์ขั้นต่ำ
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {alertProducts.map((p) => (
                <div
                  key={p.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {p.name}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      {p.sku} · คงเหลือ{' '}
                      <strong
                        className={
                          p.quantity <= 0 ? 'text-rose-600' : 'text-amber-600'
                        }
                      >
                        {p.quantity}
                      </strong>{' '}
                      / ขั้นต่ำ {p.minStock} {p.unit}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenMovement(p, 'IN')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    เติมสต็อก
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              รายการรับเข้า-เบิกจ่ายล่าสุด (Real-time)
            </h3>
            <span className="text-xs font-mono text-slate-400">
              ล่าสุด {Math.min(6, transactions.length)} รายการ
            </span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              ยังไม่มีรายการเคลื่อนไหวสินค้าในระบบ
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {tx.type === 'IN' ? (
                        <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      )}
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {tx.productName}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 pl-5 truncate">
                      {tx.performedByName} · {formatDateTime(tx.createdAt)} ·{' '}
                      <span className="font-mono">{tx.referenceNo}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-mono font-semibold tabular-nums ${
                        tx.type === 'IN'
                          ? 'text-emerald-600'
                          : tx.type === 'OUT'
                          ? 'text-rose-600'
                          : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'IN' ? '+' : tx.type === 'OUT' ? '-' : ''}
                      {formatNumber(tx.quantity)}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400">
                      คงเหลือ {formatNumber(tx.newQty)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
