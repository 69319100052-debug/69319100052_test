import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  formatCurrency,
  formatDateTime,
  formatMonthLabel,
  formatNumber,
  StockTransaction,
  TransactionType,
} from '../types/inventory';

interface TransactionsViewProps {
  transactions: StockTransaction[];
  loading: boolean;
}

export function TransactionsView({
  transactions,
  loading,
}: TransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');

  const availableMonths = useMemo(() => {
    const set = new Set(transactions.map((t) => t.monthKey).filter(Boolean));
    return Array.from(set).sort().reverse();
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (monthFilter !== 'ALL' && tx.monthKey !== monthFilter) return false;
      if (!q) return true;
      return (
        tx.productName.toLowerCase().includes(q) ||
        tx.productSku.toLowerCase().includes(q) ||
        tx.referenceNo.toLowerCase().includes(q) ||
        tx.performedByName.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery, typeFilter, monthFilter]);

  const exportCsv = () => {
    const headers = [
      'วันที่-เวลา',
      'งวดเดือน',
      'ประเภท',
      'SKU',
      'ชื่อสินค้า',
      'จำนวนเปลี่ยนแปลง',
      'ยอดเดิม',
      'ยอดคงเหลือใหม่',
      'มูลค่ารวม(บาท)',
      'เลขที่อ้างอิง',
      'ผู้ทำรายการ',
      'หมายเหตุ',
    ];

    const rows = filteredTransactions.map((tx) => [
      formatDateTime(tx.createdAt),
      tx.monthKey,
      tx.type,
      tx.productSku,
      tx.productName,
      tx.quantity,
      tx.previousQty,
      tx.newQty,
      tx.totalValue,
      tx.referenceNo,
      tx.performedByName,
      tx.note,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) =>
          row
            .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
            .join(',')
        )
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-ledger-${monthFilter === 'ALL' ? 'all' : monthFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า, เลขที่เอกสาร PO/SO, ชื่อพนักงาน..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            <option value="ALL">ทุกเดือน</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)} ({m})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            {(
              [
                { key: 'ALL', label: 'ทั้งหมด' },
                { key: 'IN', label: 'รับเข้า' },
                { key: 'OUT', label: 'เบิกจ่าย' },
                { key: 'ADJUST', label: 'ปรับยอด' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          disabled={filteredTransactions.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          ส่งออก CSV ({filteredTransactions.length})
        </button>
      </div>

      {filteredTransactions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            ยังไม่มีประวัติการรับเข้า-เบิกจ่ายสินค้า
          </p>
          <p className="text-xs text-slate-500">
            ประวัติความเคลื่อนไหวทั้งหมดจะถูกบันทึกโดยอัตโนมัติเมื่อมีการรับเข้า เบิกออก หรือปรับยอดสินค้า
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">เวลาทำรายการ · งวด</th>
                  <th className="py-3 px-4">ประเภท</th>
                  <th className="py-3 px-4">สินค้า / SKU</th>
                  <th className="py-3 px-4 text-right">จำนวน</th>
                  <th className="py-3 px-4 text-right">ยอดเดิม → ใหม่</th>
                  <th className="py-3 px-4 text-right">มูลค่า</th>
                  <th className="py-3 px-4">อ้างอิง / หมายเหตุ</th>
                  <th className="py-3 px-4">ผู้ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      <div className="font-mono tabular-nums text-slate-700">
                        {formatDateTime(tx.createdAt)}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        งวด {tx.monthKey}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold">
                      {tx.type === 'IN' ? (
                        <span className="text-emerald-600">รับเข้า (IN)</span>
                      ) : tx.type === 'OUT' ? (
                        <span className="text-rose-600">เบิกจ่าย (OUT)</span>
                      ) : (
                        <span className="text-slate-700">ปรับยอด (ADJ)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-900 truncate">
                        {tx.productName}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {tx.productSku} · {tx.category}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono font-semibold tabular-nums">
                      <span
                        className={
                          tx.type === 'IN'
                            ? 'text-emerald-600'
                            : tx.type === 'OUT'
                            ? 'text-rose-600'
                            : 'text-slate-900'
                        }
                      >
                        {tx.type === 'IN' ? '+' : tx.type === 'OUT' ? '-' : ''}
                        {formatNumber(tx.quantity)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                      {formatNumber(tx.previousQty)} →{' '}
                      <strong className="text-slate-900">
                        {formatNumber(tx.newQty)}
                      </strong>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-800">
                      {formatCurrency(tx.totalValue)}
                    </td>
                    <td className="py-3 px-4 max-w-[200px] text-xs">
                      <div className="font-mono text-slate-700 truncate">
                        {tx.referenceNo || '-'}
                      </div>
                      {tx.note && (
                        <div className="text-slate-500 truncate">{tx.note}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700">
                      {tx.performedByName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
