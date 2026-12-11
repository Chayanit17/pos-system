import React from 'react';

export default function ReportTab({ report }) {
  const { summary, orders } = report;

  return (
    <div>
      <div className="summary-grid">
        <div className="card" style={{ borderTop: '4px solid #2563eb' }}>
          <div style={{ color: '#64748b' }}>รวมยอดขาย (ราคาขาย)</div>
          <h2 style={{ margin: '8px 0 0' }}>{summary.totalSales.toLocaleString()} ฿</h2>
        </div>
        <div className="card" style={{ borderTop: '4px solid #dc2626' }}>
          <div style={{ color: '#64748b' }}>รวมราคาต้นทุน</div>
          <h2 style={{ margin: '8px 0 0' }}>{summary.totalCost.toLocaleString()} ฿</h2>
        </div>
        <div className="card" style={{ borderTop: '4px solid #059669' }}>
          <div style={{ color: '#64748b' }}>รายได้สุทธิ (กำไร)</div>
          <h2 style={{ margin: '8px 0 0', color: '#059669' }}>{summary.netProfit.toLocaleString()} ฿</h2>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>ประวัติการออกบิล</h3>
        <table>
          <thead>
            <tr>
              <th>วัน-เวลา</th>
              <th>ประเภท / โต๊ะ</th>
              <th>รายการสินค้า</th>
              <th>ต้นทุนรวม</th>
              <th>ยอดขายรวม</th>
              <th>รายได้สุทธิ</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', color: '#64748b', padding: 20 }}>ยังไม่มีประวัติการขาย</td>
              </tr>
            ) : (
              orders.map(o => (
                <tr key={o.id}>
                  <td>{o.createdAt}</td>
                  <td><strong>{o.tableLabel}</strong></td>
                  <td>{o.items.map(i => `${i.name} x${i.qty}`).join(', ')}</td>
                  <td>{o.totalCost.toLocaleString()} ฿</td>
                  <td>{o.totalPrice.toLocaleString()} ฿</td>
                  <td style={{ color: '#059669', fontWeight: 'bold' }}>+{o.netProfit.toLocaleString()} ฿</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}