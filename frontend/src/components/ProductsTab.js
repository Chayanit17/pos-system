import React, { useState } from 'react';
import { api } from '../api';
import Icon from './Icon';

const CATEGORIES = ['อาหาร', 'เครื่องดื่ม', 'ของทานเล่น'];

export default function ProductsTab({ products, onRefresh, showToast }) {
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('อาหาร');
  const [cost, setCost] = useState('');
  const [price, setPrice] = useState('');

  const formatCurrency = (num) =>
    '฿' + Number(num || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const getProductCategory = (p) => {
    const cat = (p.category_name || p.category || '').trim();
    return CATEGORIES.includes(cat) ? cat : 'อาหาร';
  };

  const filtered = (products || []).filter((p) => {
    const cat = getProductCategory(p);
    return p.name.toLowerCase().includes(search.toLowerCase()) || cat.toLowerCase().includes(search.toLowerCase());
  });

  const openModal = (product = null) => {
    if (product) {
      setEditId(product.id);
      setName(product.name);
      setCategory(getProductCategory(product));
      setCost(product.cost);
      setPrice(product.price);
    } else {
      setEditId(null);
      setName('');
      setCategory('อาหาร');
      setCost('');
      setPrice('');
    }
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const selectedCat = CATEGORIES.includes(category) ? category : 'อาหาร';
      const payload = {
        name: name.trim(),
        category: selectedCat,
        category_name: selectedCat,
        cost: Number(cost || 0),
        price: Number(price || 0),
      };

      if (editId) {
        await api.updateProduct(editId, payload);
        showToast('แก้ไขข้อมูลสินค้าใน MySQL เรียบร้อย');
      } else {
        await api.addProduct(payload);
        showToast('เพิ่มสินค้าใหม่ลง MySQL เรียบร้อย');
      }

      setShowModal(false);
      onRefresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`คุณต้องการลบ "${product.name}" ออกจากฐานข้อมูลใช่หรือไม่?`)) return;
    try {
      await api.deleteProduct(product.id);
      showToast('ลบสินค้าเรียบร้อยแล้ว');
      onRefresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const profitPreview = (parseFloat(price) || 0) - (parseFloat(cost) || 0);

  return (
    <section className="flex-1 flex flex-col lg:h-full lg:overflow-y-auto p-3 sm:p-4 md:p-6">
      <div className="max-w-6xl w-full mx-auto space-y-4 sm:space-y-5 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-800">รายการสินค้า & เมนูร้านค้า</h2>
            <p className="text-xs sm:text-sm text-slate-500">จัดการชื่อสินค้า หมวดหมู่ ราคาต้นทุน ราคาขาย และกำไรต่อชิ้น</p>
          </div>
          <button
            type="button"
            onClick={() => openModal()}
            className="w-full sm:w-auto px-5 py-2.5 sm:py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 text-sm whitespace-nowrap"
          >
            <Icon name="plus-circle" className="w-5 h-5" />
            <span>+ เพิ่มสินค้าใหม่</span>
          </button>
        </div>

        {/* Search & Count */}
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <span className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center">
              <Icon name="search" className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า หรือหมวดหมู่..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <div className="text-xs sm:text-sm text-slate-600 bg-white px-4 py-2.5 rounded-xl border border-slate-200 text-center sm:text-left">
            แสดงสินค้าทั้งหมด <span className="font-bold text-slate-800">{filtered.length}</span> รายการ
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="sm:hidden space-y-2.5">
          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-slate-400 text-sm border border-slate-200">
              ยังไม่มีรายการสินค้า กดปุ่ม "+ เพิ่มสินค้าใหม่" ด้านบนเพื่อเริ่มต้น
            </div>
          ) : (
            filtered.map((p) => {
              const profit = Number(p.price) - Number(p.cost);
              return (
                <div key={p.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-semibold">
                        {getProductCategory(p)}
                      </span>
                      <h4 className="font-bold text-slate-800 text-base mt-1">{p.name}</h4>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openModal(p)}
                        className="p-2 text-blue-600 bg-blue-50 rounded-lg"
                      >
                        <Icon name="edit-3" className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="p-2 text-rose-600 bg-rose-50 rounded-lg"
                      >
                        <Icon name="trash-2" className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 block">ต้นทุน</span>
                      <span className="font-semibold text-slate-600">{formatCurrency(p.cost)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">ราคาขาย</span>
                      <span className="font-bold text-slate-800">{formatCurrency(p.price)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block">กำไร/ชิ้น</span>
                      <span className={`font-bold ${profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        +{formatCurrency(profit)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Tablet & Desktop Table View */}
        <div className="hidden sm:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-bold">
                  <th className="py-3.5 px-5">ชื่อสินค้า</th>
                  <th className="py-3.5 px-4">หมวดหมู่</th>
                  <th className="py-3.5 px-4 text-right">ราคาต้นทุน</th>
                  <th className="py-3.5 px-4 text-right">ราคาขาย</th>
                  <th className="py-3.5 px-4 text-right">กำไรต่อชิ้น</th>
                  <th className="py-3.5 px-5 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">
                      ยังไม่มีรายการสินค้า กดปุ่ม "+ เพิ่มสินค้าใหม่" ด้านบนเพื่อเริ่มต้น
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => {
                    const profit = Number(p.price) - Number(p.cost);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-5 font-semibold text-slate-800">{p.name}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-semibold">
                            {getProductCategory(p)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-500">{formatCurrency(p.cost)}</td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-800">{formatCurrency(p.price)}</td>
                        <td className={`py-3.5 px-4 text-right font-bold ${profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          +{formatCurrency(profit)}
                        </td>
                        <td className="py-3.5 px-5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openModal(p)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="แก้ไขสินค้า"
                            >
                              <Icon name="edit-3" className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="ลบสินค้า"
                            >
                              <Icon name="trash-2" className="w-4 h-4" />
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

      {/* Add/Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden max-h-[95dvh] overflow-y-auto">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-base sm:text-lg text-slate-800">{editId ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่'}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <Icon name="x" className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">ชื่อสินค้า <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-blue-500"
                  placeholder="เช่น ข้าวกะเพราไก่ไข่ดาว, น้ำแข็ง, เฟรนช์ฟรายส์"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                  หมวดหมู่ <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all border ${
                        category === cat
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-1">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">ราคาต้นทุน (฿) <span className="text-rose-500">*</span></label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-blue-500"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">ราคาขาย (฿) <span className="text-rose-500">*</span></label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-blue-500"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex justify-between items-center text-xs sm:text-sm">
                <span className="text-slate-600">กำไรต่อชิ้น:</span>
                <span className={`font-bold ${profitPreview >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {formatCurrency(profitPreview)}
                </span>
              </div>

              <div className="pt-2 flex gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-2.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-xl text-sm">ยกเลิก</button>
                <button type="submit" className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md text-sm">บันทึกสินค้า</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}