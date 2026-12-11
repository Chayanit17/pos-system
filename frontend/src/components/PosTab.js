import React, { useState } from 'react';
import { api } from '../api';

export default function PosTab({ products, onOrderSuccess }) {
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState('walk-in');
  const [tableNo, setTableNo] = useState('โต๊ะ 1');

  const addToCart = (product) => {
    setCart(prev => {
      const found = prev.find(i => i.id === product.id);
      if (found) return prev.map(i => i.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const changeQty = (id, delta) => {
    setCart(prev =>
      prev.map(i => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter(i => i.qty > 0)
    );
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return alert('กรุณาเลือกสินค้าลงบิล');
    await api.createOrder({ orderType, tableNo, items: cart });
    setCart([]);
    onOrderSuccess();
    alert('ออกบิลเรียบร้อย');
  };

  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  return (
    <div className="pos-grid">
      <div className="card">
        <h3 style={{ marginTop: 0 }}>เลือกสินค้า</h3>
        <div className="product-grid">
          {products.map(p => (
            <div key={p.id} onClick={() => addToCart(p)} className="product-item">
              <div style={{ fontWeight: 'bold' }}>{p.name}</div>
              <div style={{ color: '#059669', marginTop: 4 }}>{p.price.toLocaleString()} ฿</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>รายละเอียดบิล</h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 15 }}>
          <select value={orderType} onChange={e => setOrderType(e.target.value)} className="input">
            <option value="walk-in">ซื้อหน้าร้าน</option>
            <option value="table">นั่งทานที่โต๊ะ</option>
          </select>
          {orderType === 'table' && (
            <input
              value={tableNo}
              onChange={e => setTableNo(e.target.value)}
              placeholder="ระบุโต๊ะ เช่น โต๊ะ 1"
              className="input"
              style={{ flex: 1 }}
            />
          )}
        </div>

        {cart.length === 0 ? (
          <p style={{ color: '#64748b', textAlign: 'center', padding: '20px 0' }}>ยังไม่มีรายการในบิล</p>
        ) : (
          cart.map(item => (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #e2e8f0' }}>
              <div>
                <div>{item.name}</div>
                <small style={{ color: '#64748b' }}>{item.price.toLocaleString()} ฿ / ชิ้น</small>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button onClick={() => changeQty(item.id, -1)} className="qty-btn">-</button>
                <span>{item.qty}</span>
                <button onClick={() => changeQty(item.id, 1)} className="qty-btn">+</button>
              </div>
            </div>
          ))
        )}

        <div style={{ marginTop: 15, paddingTop: 15, borderTop: '2px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 'bold', marginBottom: 12 }}>
            <span>ยอดรวมสุทธิ</span>
            <span>{total.toLocaleString()} บาท</span>
          </div>
          <button onClick={handleCheckout} className="btn-primary">ยืนยันออกบิล</button>
        </div>
      </div>
    </div>
  );
}