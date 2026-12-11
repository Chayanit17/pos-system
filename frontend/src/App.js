import React, { useState, useEffect } from 'react';
import './App.css';
import { api } from './api';
import PosTab from './components/PosTab';
import ProductsTab from './components/ProductsTab';
import ReportTab from './components/ReportTab';

export default function App() {
  const [tab, setTab] = useState('pos');
  const [products, setProducts] = useState([]);
  const [report, setReport] = useState({
    summary: { totalSales: 0, totalCost: 0, netProfit: 0 },
    orders: []
  });

  const loadData = async () => {
    try {
      const [pData, rData] = await Promise.all([api.getProducts(), api.getReport()]);
      setProducts(pData);
      setReport(rData);
    } catch (err) {
      console.error('ไม่สามารถเชื่อมต่อ Backend ได้:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="container">
      <div className="nav-tabs">
        <button onClick={() => setTab('pos')} className={`tab-btn ${tab === 'pos' ? 'active' : ''}`}>
          🧾 ออกบิลขาย
        </button>
        <button onClick={() => setTab('products')} className={`tab-btn ${tab === 'products' ? 'active' : ''}`}>
          📦 รายการสินค้า
        </button>
        <button onClick={() => setTab('report')} className={`tab-btn ${tab === 'report' ? 'active' : ''}`}>
          💰 สรุปยอดขายและกำไร
        </button>
      </div>

      {tab === 'pos' && <PosTab products={products} onOrderSuccess={loadData} />}
      {tab === 'products' && <ProductsTab products={products} onRefresh={loadData} />}
      {tab === 'report' && <ReportTab report={report} />}
    </div>
  );
}