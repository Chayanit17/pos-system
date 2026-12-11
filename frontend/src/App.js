import React, { useState, useEffect } from 'react';
import { api } from './api';
import Icon from './components/Icon';
import PosTab from './components/PosTab';
import ProductsTab from './components/ProductsTab';
import ReportTab from './components/ReportTab';
import './App.css';

export default function App() {
  const [activeTab, setActiveTab] = useState('pos');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [dbConnected, setDbConnected] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2500);
  };

  const loadData = async () => {
    try {
      const [prodData, orderData] = await Promise.all([
        api.getProducts(),
        api.getOrders()
      ]);
      setProducts(prodData);
      setOrders(orderData);
      setDbConnected(true);
    } catch (err) {
      console.error(err);
      setDbConnected(false);
      showToast('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Backend (พอร์ต 5000)', 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="text-slate-800 min-h-[100dvh] lg:h-[100dvh] flex flex-col lg:overflow-hidden select-none bg-slate-50">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-3 left-3 right-3 sm:left-auto sm:right-4 sm:top-4 z-50 flex justify-center sm:justify-end pointer-events-none">
          <div className={`${toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'} text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2 max-w-full`}>
            <Icon name={toast.type === 'error' ? 'alert-circle' : 'check-circle'} className="w-4 h-4" />
            <span className="truncate">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Top Header Navigation */}
      <header className="bg-white border-b border-slate-200 px-3 sm:px-4 md:px-6 py-2.5 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 z-20 shadow-sm flex-shrink-0 sticky top-0 lg:static">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-200 flex-shrink-0">
              <Icon name="store" className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h1 className="font-bold text-base sm:text-lg text-slate-800 leading-tight">SmartPOS</h1>
              <p className="text-[11px] sm:text-xs text-slate-400">ระบบจัดการร้านค้า & ขายหน้าร้าน</p>
            </div>
          </div>

          <div className="flex xl:hidden items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-600">
            <span className={`w-2 h-2 rounded-full ${dbConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
            <span>{dbConnected ? 'MySQL' : 'Offline'}</span>
          </div>
        </div>

        {/* 3-Page Navigation Tabs */}
        <nav className="grid grid-cols-3 md:flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className={`flex items-center justify-center md:justify-start gap-1.5 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl font-semibold transition-all text-xs sm:text-sm whitespace-nowrap ${
              activeTab === 'pos' ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20' : 'text-slate-600 bg-slate-100/70 md:bg-transparent hover:bg-slate-100'
            }`}
          >
            <Icon name="shopping-bag" className="w-4 h-4" />
            <span className="truncate">1. ขายหน้าร้าน</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`flex items-center justify-center md:justify-start gap-1.5 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl font-semibold transition-all text-xs sm:text-sm whitespace-nowrap ${
              activeTab === 'products' ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20' : 'text-slate-600 bg-slate-100/70 md:bg-transparent hover:bg-slate-100'
            }`}
          >
            <Icon name="package" className="w-4 h-4" />
            <span className="truncate">2. สินค้า & เมนู</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('report')}
            className={`flex items-center justify-center md:justify-start gap-1.5 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl font-semibold transition-all text-xs sm:text-sm whitespace-nowrap ${
              activeTab === 'report' ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20' : 'text-slate-600 bg-slate-100/70 md:bg-transparent hover:bg-slate-100'
            }`}
          >
            <Icon name="bar-chart-3" className="w-4 h-4" />
            <span className="truncate">3. สรุปยอดขาย</span>
          </button>
        </nav>

        <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/80">
          <span className={`w-2 h-2 rounded-full ${dbConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
          <span>{dbConnected ? 'เชื่อมต่อฐานข้อมูล MySQL' : 'ขาดการเชื่อมต่อ Backend'}</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col lg:overflow-hidden bg-slate-50/70">
        {activeTab === 'pos' && (
          <PosTab
            products={products}
            onOrderSuccess={loadData}
            showToast={showToast}
          />
        )}
        {activeTab === 'products' && (
          <ProductsTab
            products={products}
            onRefresh={loadData}
            showToast={showToast}
          />
        )}
        {activeTab === 'report' && (
          <ReportTab
            orders={orders}
            onRefresh={loadData}
          />
        )}
      </main>
    </div>
  );
}