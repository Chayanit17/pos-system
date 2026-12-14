import React, { useState } from 'react';
import Icon from './Icon';

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

export default function ReportTab({ orders, onRefresh }) {
  const now = new Date();
  const [filterMode, setFilterMode] = useState('today'); // 'today' | 'week' | 'month' | 'year' | 'all'
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedBill, setSelectedBill] = useState(null);
  const [showSummaryBill, setShowSummaryBill] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const formatCurrency = (num) =>
    '฿' + Number(num || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleDeleteOrder = async (order) => {
    const billCode = order.order_number || `INV-${order.id}`;
    const isConfirmed = window.confirm(
      `ยืนยันการลบบิลเลขที่ ${billCode} ยอดเงิน ${formatCurrency(order.total_price)} ใช่หรือไม่?\n(หากลบแล้วจะไม่สามารถกู้คืนข้อมูลได้)`
    );
    if (!isConfirmed) return;

    setDeletingId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || errData.message || 'ลบบิลไม่สำเร็จ');
      }
      if (selectedBill?.id === order.id) {
        setSelectedBill(null);
      }
      if (onRefresh) {
        await onRefresh();
      }
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการลบบิล: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const availableYears = Array.from(
    new Set([
      now.getFullYear(),
      ...orders.map((o) => new Date(o.created_at).getFullYear()).filter((y) => !isNaN(y))
    ])
  ).sort((a, b) => b - a);

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfToday.getDate() - 6);

  const filteredOrders = orders.filter((o) => {
    const d = new Date(o.created_at);
    if (isNaN(d.getTime())) return false;

    if (filterMode === 'all') return true;
    if (filterMode === 'today') return d >= startOfToday;
    if (filterMode === 'week') return d >= startOfWeek;
    if (filterMode === 'month') {
      return d.getFullYear() === Number(selectedYear) && d.getMonth() === Number(selectedMonth);
    }
    if (filterMode === 'year') {
      return d.getFullYear() === Number(selectedYear);
    }
    return true;
  });

  const monthlyStats = THAI_MONTHS.map((mName, mIdx) => {
    const monthOrders = orders.filter((o) => {
      const d = new Date(o.created_at);
      return d.getFullYear() === Number(selectedYear) && d.getMonth() === mIdx;
    });
    const sales = monthOrders.reduce((s, o) => s + Number(o.total_price || 0), 0);
    return {
      index: mIdx,
      name: mName,
      count: monthOrders.length,
      sales
    };
  });

  const getReportTitle = () => {
    const thaiYear = Number(selectedYear) + 543;
    if (filterMode === 'today') return 'รายงานสรุปยอดขายประจำวัน';
    if (filterMode === 'week') return 'รายงานสรุปยอดขายประจำสัปดาห์';
    if (filterMode === 'month') return `รายงานสรุปยอดขายประจำเดือน${THAI_MONTHS[selectedMonth]} ${thaiYear}`;
    if (filterMode === 'year') return `รายงานสรุปยอดขายประจำปี พ.ศ. ${thaiYear}`;
    return 'รายงานสรุปยอดขายทั้งหมด';
  };

  const getPeriodDescription = () => {
    const thaiYear = Number(selectedYear) + 543;
    if (filterMode === 'today') {
      return `รายวัน (${now.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })})`;
    }
    if (filterMode === 'week') {
      return `รายสัปดาห์ (${startOfWeek.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} - ${now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })})`;
    }
    if (filterMode === 'month') return `รายเดือน (${THAI_MONTHS[selectedMonth]} พ.ศ. ${thaiYear})`;
    if (filterMode === 'year') return `รายปี (ทั้งปี พ.ศ. ${thaiYear})`;
    return 'ทั้งหมดตั้งแต่เปิดร้าน';
  };

  const totalSales = filteredOrders.reduce((sum, o) => sum + Number(o.total_price || 0), 0);
  const totalCost = filteredOrders.reduce((sum, o) => sum + Number(o.total_cost || 0), 0);
  const netProfit = filteredOrders.reduce((sum, o) => sum + Number(o.net_profit || 0), 0);
  const margin = totalSales > 0 ? ((netProfit / totalSales) * 100).toFixed(1) : 0;

  const productSummaryMap = {};
  filteredOrders.forEach((o) => {
    (o.items || []).forEach((item) => {
      const pName = item.product_name || item.name || 'สินค้า';
      const qty = Number(item.quantity || item.qty || 1);
      const price = Number(item.unit_price || item.price || 0);
      if (!productSummaryMap[pName]) {
        productSummaryMap[pName] = { name: pName, qty: 0, total: 0 };
      }
      productSummaryMap[pName].qty += qty;
      productSummaryMap[pName].total += price * qty;
    });
  });
  const soldItemsSummary = Object.values(productSummaryMap).sort((a, b) => b.total - a.total);

  return (
    <section className="flex-1 flex flex-col lg:h-full lg:overflow-y-auto p-3 sm:p-4 md:p-6">
      <div className="max-w-6xl w-full mx-auto space-y-4 sm:space-y-6 pb-8">
        {/* Header & Period Filter Buttons */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
            <div>
              <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-800">สรุปยอดขาย & กำไรสุทธิ</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                ช่วงเวลาที่แสดง: <span className="font-semibold text-emerald-600">{getPeriodDescription()}</span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1 bg-slate-100 p-1.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFilterMode('today')}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all text-center ${
                    filterMode === 'today' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white/60'
                  }`}
                >
                  รายวัน
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('week')}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all text-center ${
                    filterMode === 'week' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white/60'
                  }`}
                >
                  รายสัปดาห์
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('month')}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all text-center ${
                    filterMode === 'month' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white/60'
                  }`}
                >
                  รายเดือน
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('year')}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all text-center ${
                    filterMode === 'year' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white/60'
                  }`}
                >
                  รายปี
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all text-center ${
                    filterMode === 'all' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white/60'
                  }`}
                >
                  ทั้งหมด
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSummaryBill(true)}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 text-xs sm:text-sm whitespace-nowrap transition-all"
              >
                <Icon name="printer" className="w-4 h-4" />
                <span>ออกบิลสรุปยอด</span>
              </button>
            </div>
          </div>

          {/* แผงเลือกปี และ List รายเดือน */}
          {(filterMode === 'month' || filterMode === 'year') && (
            <div className="pt-3.5 sm:pt-4 border-t border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <label className="text-xs sm:text-sm font-bold text-slate-700 flex items-center gap-1.5">
                    <Icon name="calendar-days" className="w-4 h-4 text-emerald-600" />
                    <span>เลือกปี:</span>
                  </label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="bg-slate-50 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        พ.ศ. {y + 543} ({y})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setFilterMode('year')}
                  className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                    filterMode === 'year'
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  รวมทั้งปี พ.ศ. {Number(selectedYear) + 543}
                </button>
              </div>

              {/* List 12 เดือน */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {monthlyStats.map((m) => {
                  const isSelected = filterMode === 'month' && selectedMonth === m.index;
                  const hasData = m.count > 0;
                  return (
                    <button
                      key={m.index}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(m.index);
                        setFilterMode('month');
                      }}
                      className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : hasData
                          ? 'bg-emerald-50/40 border-emerald-200/80 text-slate-800 hover:border-emerald-400'
                          : 'bg-slate-50/60 border-slate-200/70 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1 gap-1">
                        <span className="font-bold text-xs sm:text-sm truncate">{m.name}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold flex-shrink-0 ${
                            isSelected
                              ? 'bg-emerald-700 text-white'
                              : hasData
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {m.count} บิล
                        </span>
                      </div>
                      <span
                        className={`text-xs font-semibold truncate ${
                          isSelected ? 'text-emerald-100' : hasData ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {formatCurrency(m.sales)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex justify-between items-start mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500">ยอดขายรวม</span>
              <div className="p-1.5 sm:p-2 bg-blue-50 text-blue-600 rounded-xl"><Icon name="wallet" className="w-4 h-4 sm:w-5 sm:h-5" /></div>
            </div>
            <h3 className="text-lg sm:text-2xl font-bold text-blue-600 truncate">{formatCurrency(totalSales)}</h3>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-1 sm:mt-2 truncate">{getPeriodDescription()}</p>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex justify-between items-start mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500">ต้นทุนรวม</span>
              <div className="p-1.5 sm:p-2 bg-amber-50 text-amber-600 rounded-xl"><Icon name="coins" className="w-4 h-4 sm:w-5 sm:h-5" /></div>
            </div>
            <h3 className="text-lg sm:text-2xl font-bold text-amber-600 truncate">{formatCurrency(totalCost)}</h3>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-1 sm:mt-2 truncate">ต้นทุนสินค้าที่ขาย</p>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-emerald-200 bg-gradient-to-br from-white to-emerald-50/50">
            <div className="flex justify-between items-start mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-emerald-700">กำไรสุทธิ</span>
              <div className="p-1.5 sm:p-2 bg-emerald-100 text-emerald-600 rounded-xl"><Icon name="trending-up" className="w-4 h-4 sm:w-5 sm:h-5" /></div>
            </div>
            <h3 className="text-lg sm:text-2xl font-bold text-emerald-600 truncate">{formatCurrency(netProfit)}</h3>
            <p className="text-[11px] sm:text-xs text-emerald-600 font-medium mt-1 sm:mt-2">อัตรากำไร {margin}%</p>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex justify-between items-start mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500">จำนวนบิล</span>
              <div className="p-1.5 sm:p-2 bg-purple-50 text-purple-600 rounded-xl"><Icon name="receipt" className="w-4 h-4 sm:w-5 sm:h-5" /></div>
            </div>
            <h3 className="text-lg sm:text-2xl font-bold text-slate-800">{filteredOrders.length} บิล</h3>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-1 sm:mt-2">ชำระเงินแล้ว</p>
          </div>
        </div>

        {/* Sales History Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm sm:text-base text-slate-800 flex items-center gap-2">
              <Icon name="history" className="w-4 h-4 sm:w-5 sm:h-5 text-slate-500" />
              <span>ประวัติบิลย้อนหลัง ({getPeriodDescription()})</span>
            </h3>
            <button
              type="button"
              onClick={onRefresh}
              className="text-xs text-emerald-600 hover:bg-emerald-50 px-3 py-1.5 sm:py-2 rounded-xl border border-emerald-200 font-medium flex items-center gap-1.5"
            >
              <Icon name="refresh-cw" className="w-3.5 h-3.5" />
              <span>รีเฟรชข้อมูล</span>
            </button>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredOrders.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">
                ยังไม่มีประวัติการขายในช่วง "{getPeriodDescription()}"
              </div>
            ) : (
              filteredOrders.map((o) => {
                const isWalkin = o.order_type !== 'dine_in';
                const items = o.items || [];
                const summary = items.map((i) => `${i.product_name || i.name} (x${i.quantity || i.qty})`).join(', ');
                return (
                  <div key={o.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-700">{o.order_number || `INV-${o.id}`}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${isWalkin ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800'}`}>
                          {o.table_label || 'ซื้อหน้าร้าน'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedBill(o)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                        >
                          ดูบิล
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === o.id}
                          onClick={() => handleDeleteOrder(o)}
                          className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-semibold disabled:opacity-50 flex items-center gap-1"
                        >
                          <Icon name="trash-2" className="w-3.5 h-3.5" />
                          <span>{deletingId === o.id ? '...' : 'ลบ'}</span>
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-1">{summary}</p>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-400">{new Date(o.created_at).toLocaleString('th-TH')}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-slate-800">{formatCurrency(o.total_price)}</span>
                        <span className="font-bold text-emerald-600">+{formatCurrency(o.net_profit)}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop & Tablet Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-bold">
                  <th className="py-3.5 px-5">เลขที่บิล</th>
                  <th className="py-3.5 px-4">วัน-เวลา</th>
                  <th className="py-3.5 px-4">ประเภท / โต๊ะที่</th>
                  <th className="py-3.5 px-4">รายการสินค้า</th>
                  <th className="py-3.5 px-4 text-right">ยอดขาย</th>
                  <th className="py-3.5 px-4 text-right">ต้นทุน</th>
                  <th className="py-3.5 px-4 text-right">กำไรสุทธิ</th>
                  <th className="py-3.5 px-5 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-10 text-center text-slate-400">
                      ยังไม่มีประวัติการขายในช่วง "{getPeriodDescription()}"
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => {
                    const isWalkin = o.order_type !== 'dine_in';
                    const items = o.items || [];
                    const summary = items.map((i) => `${i.product_name || i.name} (x${i.quantity || i.qty})`).join(', ');
                    return (
                      <tr key={o.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-5 font-mono text-xs font-bold text-slate-700">{o.order_number || `INV-${o.id}`}</td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs whitespace-nowrap">{new Date(o.created_at).toLocaleString('th-TH')}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${isWalkin ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800'}`}>
                            {o.table_label || 'ซื้อหน้าร้าน'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[200px] truncate" title={summary}>{summary}</td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-800">{formatCurrency(o.total_price)}</td>
                        <td className="py-3.5 px-4 text-right text-slate-500">{formatCurrency(o.total_cost)}</td>
                        <td className="py-3.5 px-4 text-right font-bold text-emerald-600">+{formatCurrency(o.net_profit)}</td>
                        <td className="py-3.5 px-5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedBill(o)}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                            >
                              ดูบิล
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === o.id}
                              onClick={() => handleDeleteOrder(o)}
                              title="ลบบิลนี้"
                              className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-semibold disabled:opacity-50 flex items-center gap-1 transition-colors"
                            >
                              <Icon name="trash-2" className="w-3.5 h-3.5" />
                              <span>{deletingId === o.id ? '...' : 'ลบ'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL 1: ออกบิลสรุปยอดขาย */}
      {showSummaryBill && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden max-h-[95dvh] flex flex-col">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div className="flex items-center gap-2">
                <Icon name="file-text" className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base sm:text-lg text-slate-800">ตัวอย่างบิลสรุปยอดขาย</h3>
              </div>
              <button type="button" onClick={() => setShowSummaryBill(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <Icon name="x" className="w-5 h-5" />
              </button>
            </div>

            <div id="receipt-print-area" className="p-5 sm:p-6 bg-white text-slate-800 overflow-y-auto space-y-4">
              <div className="text-center border-b-2 border-dashed border-slate-300 pb-4">
                <h4 className="font-bold text-lg sm:text-xl text-slate-900">SmartPOS Store</h4>
                <p className="font-bold text-sm sm:text-base text-emerald-700 mt-1">{getReportTitle()}</p>
                <p className="text-xs text-slate-500 mt-0.5">{getPeriodDescription()}</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  วันที่ออกเอกสาร: {new Date().toLocaleString('th-TH')}
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">จำนวนบิลทั้งหมด:</span>
                  <span className="font-bold text-slate-800">{filteredOrders.length} บิล</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">ยอดขายรวม (รายรับ):</span>
                  <span className="font-bold text-blue-600">{formatCurrency(totalSales)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">ต้นทุนสินค้ารวม:</span>
                  <span className="font-semibold text-amber-600">{formatCurrency(totalCost)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-dashed border-slate-300 text-sm sm:text-base font-bold">
                  <span className="text-slate-800">กำไรสุทธิ ({margin}%):</span>
                  <span className="text-emerald-600">+{formatCurrency(netProfit)}</span>
                </div>
              </div>

              {soldItemsSummary.length > 0 && (
                <div>
                  <h5 className="font-bold text-xs text-slate-600 uppercase tracking-wider mb-2 border-b border-slate-200 pb-1">
                    สรุปรายการสินค้าที่ขายได้ ({soldItemsSummary.length} เมนู)
                  </h5>
                  <div className="space-y-1.5 text-xs">
                    {soldItemsSummary.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center">
                        <span className="text-slate-700">
                          {idx + 1}. {item.name} <span className="text-slate-400 font-semibold">(x{item.qty})</span>
                        </span>
                        <span className="font-semibold text-slate-800">{formatCurrency(item.total)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {filteredOrders.length > 0 && (
                <div>
                  <h5 className="font-bold text-xs text-slate-600 uppercase tracking-wider mb-2 border-b border-slate-200 pb-1">
                    รายละเอียดบิลในงวด ({filteredOrders.length} บิล)
                  </h5>
                  <div className="space-y-1 text-[11px]">
                    {filteredOrders.map((o) => (
                      <div key={o.id} className="flex justify-between items-center text-slate-600">
                        <span>
                          {o.order_number || `INV-${o.id}`} ({o.table_label || 'หน้าร้าน'}) -{' '}
                          {new Date(o.created_at).toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit' })}
                        </span>
                        <span className="font-semibold text-slate-800">{formatCurrency(o.total_price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="text-center text-[11px] text-slate-400 pt-3 border-t border-dashed border-slate-300">
                --- จบรายงานสรุปยอดขาย SmartPOS ---
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md flex items-center justify-center gap-2 text-sm"
              >
                <Icon name="printer" className="w-4 h-4" />
                <span>พิมพ์บิลสรุป / บันทึก PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSummaryBill(false)}
                className="px-5 py-2.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-xl text-sm hover:bg-slate-50"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ดูรายละเอียดบิลรายออเดอร์ + พิมพ์ใบเสร็จย้อนหลัง + ลบบิล */}
      {selectedBill && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden max-h-[95dvh] flex flex-col">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-base sm:text-lg text-slate-800">
                บิลเลขที่ {selectedBill.order_number || `INV-${selectedBill.id}`} ({selectedBill.table_label || 'ซื้อหน้าร้าน'})
              </h3>
              <button type="button" onClick={() => setSelectedBill(null)} className="text-slate-400 hover:text-slate-600 p-1">
                <Icon name="x" className="w-5 h-5" />
              </button>
            </div>

            <div id="receipt-print-area" className="p-4 sm:p-6 space-y-4 overflow-y-auto bg-white">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <h4 className="font-bold text-base text-slate-800">ใบเสร็จรับเงิน (สำเนา)</h4>
                <p className="text-xs text-slate-500">
                  เลขที่: {selectedBill.order_number || `INV-${selectedBill.id}`} | {selectedBill.table_label || 'ซื้อหน้าร้าน'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  วันที่: {new Date(selectedBill.created_at).toLocaleString('th-TH')}
                </p>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(selectedBill.items || []).map((i, idx) => {
                  const qty = Number(i.quantity || i.qty || 1);
                  const cost = Number(i.unit_cost || i.cost || 0);
                  const price = Number(i.unit_price || i.price || 0);
                  return (
                    <div key={idx} className="flex justify-between text-sm py-1 border-b border-slate-50">
                      <div>
                        <span className="font-semibold text-slate-800">{i.product_name || i.name}</span>
                        <span className="text-xs text-slate-400 block">ทุน {formatCurrency(cost)} | ขาย {formatCurrency(price)} x {qty}</span>
                      </div>
                      <span className="font-bold text-slate-800">{formatCurrency(price * qty)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="bg-slate-50 p-3.5 sm:p-4 rounded-xl space-y-1.5 text-xs sm:text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>ยอดขายรวม</span>
                  <span className="font-bold text-slate-800">{formatCurrency(selectedBill.total_price)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>ต้นทุนรวม</span>
                  <span>{formatCurrency(selectedBill.total_cost)}</span>
                </div>
                <div className="flex justify-between text-emerald-600 font-bold pt-1 border-t border-slate-200">
                  <span>กำไรสุทธิบิลนี้</span>
                  <span>+{formatCurrency(selectedBill.net_profit)}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-2.5">
              <button
                type="button"
                disabled={deletingId === selectedBill.id}
                onClick={() => handleDeleteOrder(selectedBill)}
                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 font-semibold rounded-xl flex items-center justify-center gap-1.5 text-sm disabled:opacity-50"
              >
                <Icon name="trash-2" className="w-4 h-4" />
                <span>{deletingId === selectedBill.id ? 'กำลังลบ...' : 'ลบบิล'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-xl flex items-center justify-center gap-2 text-sm hover:bg-slate-50"
              >
                <Icon name="printer" className="w-4 h-4" />
                <span>พิมพ์ใบเสร็จ</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedBill(null)}
                className="px-5 py-2.5 bg-slate-800 text-white font-semibold rounded-xl text-sm"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}