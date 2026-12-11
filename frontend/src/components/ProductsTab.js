import React, { useState } from 'react';
import { api } from '../api';

export default function ProductsTab({ products, onRefresh }) {
  const [form, setForm] = useState({ name: '', cost: '', price: '' });
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', cost: '', price: '' });

  const handleAdd = async (e) => {
    e.preventDefault();
    await api.addProduct(form);
    setForm({ name: '', cost: '', price: '' });
    onRefresh();
  };

  const startEdit = (product) => {
    setEditId(product.id);
    setEditForm({ name: product.name, cost: product.cost, price: product.price });
  };

  const saveEdit = async (id) => {
    await api.updateProduct(id, editForm);
    setEditId(null);
    onRefresh();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('ยืนยันการลบสินค้านี้?')) return;
    await api.deleteProduct(id);
    onRefresh();
  };

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>เพิ่มรายการสินค้าใหม่</h3>
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        <input placeholder="ชื่อสินค้า" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input" style={{ flex: 2 }} required />
        <input type="number" placeholder="ราคาซื้อ / ต้นทุน" value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} className="input" style={{ flex: 1 }} required />
        <input type="number" placeholder="ราคาขาย" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} className="input" style={{ flex: 1 }} required />
        <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '0 20px' }}>+ เพิ่มสินค้า</button>
      </form>

      <table>
        <thead>
          <tr>
            <th>ชื่อสินค้า</th>
            <th>ราคาซื้อ (ต้นทุน)</th>
            <th>ราคาขาย</th>
            <th>กำไรต่อชิ้น</th>
            <th>จัดการ</th>
          </tr>
        </thead>
        <tbody>
          {products.map(p => (
            <tr key={p.id}>
              {editId === p.id ? (
                <>
                  <td><input value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} className="input" /></td>
                  <td><input type="number" value={editForm.cost} onChange={e => setEditForm({ ...editForm, cost: e.target.value })} className="input" style={{ width: 90 }} /></td>
                  <td><input type="number" value={editForm.price} onChange={e => setEditForm({ ...editForm, price: e.target.value })} className="input" style={{ width: 90 }} /></td>
                  <td style={{ color: '#059669' }}>+{(editForm.price - editForm.cost).toLocaleString()} ฿</td>
                  <td>
                    <button onClick={() => saveEdit(p.id)} className="btn-sm" style={{ background: '#059669', color: '#fff' }}>บันทึก</button>
                    <button onClick={() => setEditId(null)} className="btn-sm" style={{ background: '#cbd5e1' }}>ยกเลิก</button>
                  </td>
                </>
              ) : (
                <>
                  <td>{p.name}</td>
                  <td>{p.cost.toLocaleString()} ฿</td>
                  <td>{p.price.toLocaleString()} ฿</td>
                  <td style={{ color: '#059669', fontWeight: 'bold' }}>+{(p.price - p.cost).toLocaleString()} ฿</td>
                  <td>
                    <button onClick={() => startEdit(p)} className="btn-sm" style={{ background: '#e0f2fe', color: '#0369a1' }}>แก้ไข</button>
                    <button onClick={() => handleDelete(p.id)} className="btn-sm" style={{ background: '#fee2e2', color: '#dc2626' }}>ลบ</button>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}