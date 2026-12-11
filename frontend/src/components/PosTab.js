import React, { useState, useEffect } from 'react';
import { api } from '../api';
import Icon from './Icon';

const CATEGORIES = ['ทั้งหมด', 'อาหาร', 'เครื่องดื่ม', 'ของทานเล่น'];

export default function PosTab({ products, onRefresh, showToast }) {
  const [selectedCategory, setSelectedCategory] = useState('ทั้งหมด');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);

  // ระบบจัดการโต๊ะแบบ Dropdown List
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('หน้าร้าน');
  const [newTableName, setNewTableName] = useState('');
  const [showAddTable, setShowAddTable] = useState(false);

  // การชำระเงิน & ใบเสร็จ
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [receivedAmount, setReceivedAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptModal, setReceiptModal] = useState(null);

  const formatCurrency = (num) =>
    '฿' + Number(num || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const getProductCategory = (p) => {
    const cat = (p.category_name || p.category || '').trim();
    return ['อาหาร', 'เครื่องดื่ม', 'ของทานเล่น'].includes(cat) ? cat : 'อาหาร';
  };

  // โหลดรายการโต๊ะจากฐานข้อมูล
  const fetchTables = async () => {
    try {
      if (api.getTables) {
        const data = await api.getTables();
        if (Array.isArray(data) && data.length > 0) {
          setTables(data);
          return;
        }
      }
    } catch (err) {
      console.error('โหลดข้อมูลโต๊ะไม่สำเร็จ:', err);
    }
    setTables([
      { id: 'default-1', table_name: 'หน้าร้าน' },
      { id: 'default-2', table_name: 'โต๊ะ 1' },
      { id: 'default-3', table_name: 'โต๊ะ 2' },
      { id: 'default-4', table_name: 'โต๊ะ 3' },
    ]);
  };

  useEffect(() => {
    fetchTables();
  }, []);

  // เพิ่มโต๊ะใหม่
  const handleAddTable = async (e) => {
    e.preventDefault();
    const cleanName = newTableName.trim();
    if (!cleanName) return;

    try {
      if (api.addTable) {
        await api.addTable({ table_name: cleanName });
        await fetchTables();
      } else {
        setTables((prev) => [...prev, { id: Date.now(), table_name: cleanName }]);
      }
      setSelectedTable(cleanName);
      setNewTableName('');
      setShowAddTable(false);
      showToast(`เพิ่ม "${cleanName}" เรียบร้อยแล้ว`);
    } catch (err) {
      showToast(err.message || 'เพิ่มโต๊ะไม่สำเร็จ', 'error');
    }
  };

  // ลบโต๊ะที่กำลังเลือกอยู่
  const handleDeleteCurrentTable = async () => {
    if (selectedTable === 'หน้าร้าน') {
      showToast('ไม่สามารถลบรายการเริ่มต้น "หน้าร้าน" ได้', 'error');
      return;
    }
    const targetTable = tables.find((t) => (t.table_name || t.name) === selectedTable);
    if (!targetTable) return;

    if (!window.confirm(`ต้องการลบ "${selectedTable}" ออกจากรายการใช่หรือไม่?`)) return;

    try {
      if (api.deleteTable && !String(targetTable.id).startsWith('default-')) {
        await api.deleteTable(targetTable.id);
        await fetchTables();
      } else {
        setTables((prev) => prev.filter((t) => t.id !== targetTable.id));
      }
      setSelectedTable('หน้าร้าน');
      showToast(`ลบ "${selectedTable}" เรียบร้อยแล้ว`);
    } catch (err) {
      showToast(err.message || 'ลบโต๊ะไม่สำเร็จ', 'error');
    }
  };

  const filteredProducts = (products || []).filter((p) => {
    const cat = getProductCategory(p);
    const matchCat = selectedCategory === 'ทั้งหมด' || cat === selectedCategory;
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) => (item.id === product.id ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const clearCart = () => {
    setCart([]);
    setReceivedAmount('');
  };

  const totalAmount = cart.reduce((sum, item) => sum + Number(item.price) * item.qty, 0);
  const totalCost = cart.reduce((sum, item) => sum + Number(item.cost || 0) * item.qty, 0);
  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const changeAmount = Math.max(0, (parseFloat(receivedAmount) || 0) - totalAmount);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (paymentMethod === 'cash' && receivedAmount !== '' && parseFloat(receivedAmount) < totalAmount) {
      showToast('จำนวนเงินที่รับมาน้อยกว่ายอดชำระ', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const orderPayload = {
        table_no: selectedTable,
        payment_method: paymentMethod,
        total_amount: totalAmount,
        total_cost: totalCost,
        profit: totalAmount - totalCost,
        received_amount: paymentMethod === 'cash' ? parseFloat(receivedAmount) || totalAmount : totalAmount,
        change_amount: paymentMethod === 'cash' ? changeAmount : 0,
        items: cart.map((item) => ({
          product_id: item.id,
          name: item.name,
          qty: item.qty,
          price: Number(item.price),
          cost: Number(item.cost || 0),
        })),
      };

      const res = await api.createOrder(orderPayload);
      setReceiptModal({
        ...orderPayload,
        id: res.id || res.order_id || Date.now(),
        created_at: new Date().toLocaleString('th-TH'),
      });
      clearCart();
      showToast('บันทึกการขายเรียบร้อยแล้ว');
      if (onRefresh) onRefresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="flex-1 flex flex-col lg:flex-row lg:h-full lg:overflow-hidden bg-slate-50">
      {/* Left: Table Dropdown + Product Catalog */}
      <div className="flex-1 flex flex-col p-3 sm:p-4 md:p-5 lg:overflow-y-auto space-y-3 sm:space-y-4">
        {/* แถบเลือกโต๊ะแบบ Dropdown List + ปุ่มเพิ่ม / ลบโต๊ะ */}
        <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <Icon name="layout-grid" className="w-4 h-4 text-blue-600" />
              <label htmlFor="table-select" className="text-xs sm:text-sm font-bold text-slate-700">
                เลือกโต๊ะ:
              </label>
            </div>

            <div className="flex flex-1 items-center gap-2">
              <select
                id="table-select"
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:bg-white focus:border-blue-500"
              >
                {tables.map((t) => {
                  const tName = t.table_name || t.name;
                  return (
                    <option key={t.id || tName} value={tName}>
                      {tName}
                    </option>
                  );
                })}
              </select>

              <button
                type="button"
                onClick={() => setShowAddTable(!showAddTable)}
                className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 whitespace-nowrap transition-colors"
                title="เพิ่มโต๊ะใหม่"
              >
                <Icon name="plus" className="w-4 h-4" />
                <span>เพิ่มโต๊ะ</span>
              </button>

              {selectedTable !== 'หน้าร้าน' && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentTable}
                  className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 whitespace-nowrap transition-colors"
                  title={`ลบ ${selectedTable}`}
                >
                  <Icon name="trash-2" className="w-4 h-4" />
                  <span className="hidden sm:inline">ลบโต๊ะ</span>
                </button>
              )}
            </div>
          </div>

          {/* ช่องกรอกชื่อโต๊ะใหม่เมื่อกดปุ่มเพิ่มโต๊ะ */}
          {showAddTable && (
            <form onSubmit={handleAddTable} className="flex gap-2 pt-1">
              <input
                type="text"
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                placeholder="พิมพ์ชื่อโต๊ะใหม่ เช่น โต๊ะ 4, VIP 1, กลับบ้าน..."
                className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:bg-white focus:border-blue-500"
                autoFocus
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm whitespace-nowrap"
              >
                บันทึก
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddTable(false);
                  setNewTableName('');
                }}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl text-xs sm:text-sm"
              >
                ยกเลิก
              </button>
            </form>
          )}
        </div>

        {/* Search & Category Tabs */}
        <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="relative">
            <span className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center">
              <Icon name="search" className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาเมนูอาหาร / เครื่องดื่ม..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm flex flex-col items-center justify-center">
            <Icon name="package" className="w-10 h-10 mb-2 text-slate-300" />
            <p>ไม่พบรายการสินค้าในหมวดหมู่ "{selectedCategory}"</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
            {filteredProducts.map((p) => {
              const inCart = cart.find((c) => c.id === p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col justify-between bg-white hover:shadow-md active:scale-[0.98] ${
                    inCart ? 'border-emerald-500 ring-2 ring-emerald-500/15' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                        {getProductCategory(p)}
                      </span>
                      {inCart && (
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center">
                          {inCart.qty}
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-slate-800 text-sm sm:text-base line-clamp-2">{p.name}</h4>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-extrabold text-emerald-600 text-base sm:text-lg">
                      {formatCurrency(p.price)}
                    </span>
                    <span className="text-xs text-slate-400">+ เพิ่ม</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Cart & Checkout */}
      <div className="w-full lg:w-96 xl:w-[420px] bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col lg:h-full">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Icon name="shopping-bag" className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-slate-800 text-base">รายการสั่งซื้อ ({totalItems})</h3>
            </div>
            <p className="text-xs text-blue-600 font-semibold mt-0.5">โต๊ะที่เลือก: {selectedTable}</p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs text-rose-600 hover:underline font-semibold"
            >
              ล้างรายการ
            </button>
          )}
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 max-h-72 lg:max-h-none">
          {cart.length === 0 ? (
            <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-slate-400 text-sm">
              <p>ยังไม่มีสินค้าในตะกร้า</p>
              <p className="text-xs mt-1">แตะที่รายการสินค้าด้านซ้ายเพื่อเพิ่ม</p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800 text-sm truncate">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {formatCurrency(item.price)} x {item.qty}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateQty(item.id, -1)}
                    className="w-7 h-7 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100"
                  >
                    -
                  </button>
                  <span className="w-6 text-center text-sm font-bold text-slate-800">{item.qty}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.id, 1)}
                    className="w-7 h-7 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100"
                  >
                    +
                  </button>
                </div>
                <div className="w-20 text-right font-bold text-slate-800 text-sm">
                  {formatCurrency(Number(item.price) * item.qty)}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Payment Section */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">ช่องทางชำระเงิน</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
            >
              <option value="cash">เงินสด (Cash)</option>
              <option value="transfer">โอนเงิน / QR</option>
            </select>
          </div>

          {paymentMethod === 'cash' && (
            <div className="grid grid-cols-2 gap-2 items-center bg-white p-2.5 rounded-xl border border-slate-200">
              <div>
                <label className="block text-[11px] text-slate-500">รับเงินมา (฿)</label>
                <input
                  type="number"
                  min="0"
                  value={receivedAmount}
                  onChange={(e) => setReceivedAmount(e.target.value)}
                  placeholder={totalAmount.toFixed(2)}
                  className="w-full mt-0.5 px-2 py-1 border border-slate-300 rounded-lg text-sm font-bold"
                />
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-slate-500">เงินทอน</span>
                <span className="font-extrabold text-blue-600 text-base">{formatCurrency(changeAmount)}</span>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-1">
            <span className="text-sm font-bold text-slate-600">ยอดรวมสุทธิ</span>
            <span className="text-2xl font-extrabold text-emerald-600">{formatCurrency(totalAmount)}</span>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={handleCheckout}
            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold rounded-xl shadow-md transition-all text-sm sm:text-base"
          >
            {isSubmitting ? 'กำลังบันทึกบิล...' : `ชำระเงิน (${selectedTable}) & ออกใบเสร็จ`}
          </button>
        </div>
      </div>

      {/* Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="text-center border-b border-dashed border-slate-300 pb-4">
              <h4 className="font-extrabold text-lg text-slate-800">SmartPOS ใบเสร็จรับเงิน</h4>
              <p className="text-xs text-slate-500 mt-1">{receiptModal.created_at}</p>
              <p className="text-xs font-bold text-blue-600 mt-0.5">โต๊ะ/ลูกค้า: {receiptModal.table_no}</p>
            </div>
            <div className="space-y-1.5 text-xs">
              {receiptModal.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {it.name} x{it.qty}
                  </span>
                  <span className="font-semibold">{formatCurrency(it.price * it.qty)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-dashed border-slate-300 pt-3 space-y-1 text-sm">
              <div className="flex justify-between font-extrabold text-slate-800">
                <span>ยอดรวมทั้งสิ้น</span>
                <span>{formatCurrency(receiptModal.total_amount)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>รับเงิน ({receiptModal.payment_method === 'cash' ? 'เงินสด' : 'โอนเงิน'})</span>
                <span>{formatCurrency(receiptModal.received_amount)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>เงินทอน</span>
                <span>{formatCurrency(receiptModal.change_amount)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReceiptModal(null)}
              className="w-full py-2.5 bg-slate-800 text-white font-bold rounded-xl text-sm"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      )}
    </section>
  );
}