const express = require('express');
const router = express.Router();
const mysql = require('mysql2/promise');

const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'pos_db',
  waitForConnections: true,
  connectionLimit: 10,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
});

const ALLOWED_CATEGORIES = ['อาหาร', 'เครื่องดื่ม', 'ของทานเล่น'];

async function getOrCreateCategoryId(categoryName) {
  const cleanName = (categoryName || '').trim();
  const finalName = ALLOWED_CATEGORIES.includes(cleanName) ? cleanName : 'อาหาร';

  const [rows] = await db.query('SELECT id FROM categories WHERE name = ? LIMIT 1', [finalName]);
  if (rows.length > 0) {
    return rows[0].id;
  }
  const [result] = await db.query('INSERT INTO categories (name) VALUES (?)', [finalName]);
  return result.insertId;
}

// 1. ดึงรายการสินค้าทั้งหมดพร้อมชื่อหมวดหมู่ (อาหาร, เครื่องดื่ม, ของทานเล่น)
router.get('/products', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        p.id, 
        p.name, 
        p.cost,
        p.price, 
        p.category_id,
        CASE 
          WHEN c.name IN ('อาหาร', 'เครื่องดื่ม', 'ของทานเล่น') THEN c.name
          ELSE 'อาหาร'
        END AS category_name,
        CASE 
          WHEN c.name IN ('อาหาร', 'เครื่องดื่ม', 'ของทานเล่น') THEN c.name
          ELSE 'อาหาร'
        END AS category
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
      ORDER BY p.id DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error('GET /products error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 2. เพิ่มสินค้าใหม่
router.post('/products', async (req, res) => {
  try {
    const { name, category, category_name, cost, price } = req.body;
    const finalCatId = await getOrCreateCategoryId(category || category_name);

    const [result] = await db.query(
      'INSERT INTO products (name, category_id, cost, price, is_active) VALUES (?, ?, ?, ?, 1)',
      [name, finalCatId, Number(cost || 0), Number(price || 0)]
    );

    res.json({ id: result.insertId, message: 'เพิ่มสินค้าสำเร็จ' });
  } catch (err) {
    console.error('POST /products error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 3. แก้ไขสินค้า
router.put('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, category_name, cost, price } = req.body;
    const finalCatId = await getOrCreateCategoryId(category || category_name);

    await db.query(
      'UPDATE products SET name = ?, category_id = ?, cost = ?, price = ? WHERE id = ?',
      [name, finalCatId, Number(cost || 0), Number(price || 0), id]
    );

    res.json({ message: 'แก้ไขสินค้าสำเร็จ' });
  } catch (err) {
    console.error('PUT /products error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 4. ลบสินค้า
router.delete('/products/:id', async (req, res) => {
  try {
    await db.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'ลบสินค้าสำเร็จ' });
  } catch (err) {
    console.error('DELETE /products error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 5. ดึงรายการบิลขายทั้งหมดสำหรับหน้ารายงาน
router.get('/orders', async (req, res) => {
  try {
    const [orders] = await db.query('SELECT * FROM orders ORDER BY id DESC');
    const [items] = await db.query('SELECT * FROM order_items');

    const result = orders.map((o) => {
      const orderItems = items
        .filter((it) => it.order_id === o.id)
        .map((it) => ({
          ...it,
          name: it.product_name,
          qty: it.quantity,
          price: it.unit_price,
          cost: it.unit_cost,
        }));

      return {
        ...o,
        table_no: o.table_label || 'หน้าร้าน',
        total_amount: o.total_price,
        profit: o.net_profit,
        items: orderItems,
      };
    });
    res.json(result);
  } catch (err) {
    console.error('GET /orders error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 6. บันทึกบิลการขายใหม่
router.post('/orders', async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const {
      order_number,
      order_type,
      table_label,
      table_no,
      payment_method,
      total_price,
      total_amount,
      total_cost,
      net_profit,
      profit,
      items,
    } = req.body;

    const finalTableLabel = table_label || table_no || 'ซื้อหน้าร้าน';
    const finalOrderType =
      order_type || (finalTableLabel === 'หน้าร้าน' || finalTableLabel === 'ซื้อหน้าร้าน' ? 'takeaway' : 'dine_in');
    const finalTotalPrice = Number(total_price ?? total_amount ?? 0);
    const finalTotalCost = Number(total_cost ?? 0);
    const finalNetProfit = Number(net_profit ?? profit ?? finalTotalPrice - finalTotalCost);
    const finalOrderNumber = order_number || `INV-${Date.now()}`;
    const validPaymentMethods = ['cash', 'qr_promptpay', 'transfer'];
    const finalPayment = validPaymentMethods.includes(payment_method) ? payment_method : 'cash';

    const [orderRes] = await conn.query(
      `INSERT INTO orders (order_number, order_type, table_label, payment_method, total_cost, total_price, net_profit, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, 'completed')`,
      [
        finalOrderNumber,
        finalOrderType,
        finalTableLabel,
        finalPayment,
        finalTotalCost,
        finalTotalPrice,
        finalNetProfit,
      ]
    );

    const orderId = orderRes.insertId;

    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        const qty = Number(item.qty || item.quantity || 1);
        const unitPrice = Number(item.unit_price ?? item.price ?? 0);
        const unitCost = Number(item.unit_cost ?? item.cost ?? 0);
        const subtotal = Number(item.subtotal ?? unitPrice * qty);

        await conn.query(
          `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_cost, unit_price, subtotal) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            item.product_id || item.id || null,
            item.product_name || item.name || 'สินค้า',
            qty,
            unitCost,
            unitPrice,
            subtotal,
          ]
        );
      }
    }

    await conn.commit();
    res.json({ id: orderId, order_number: finalOrderNumber, message: 'บันทึกบิลขายสำเร็จ' });
  } catch (err) {
    await conn.rollback();
    console.error('POST /orders error:', err);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// 7. ลบบิลแต่ละบิล (ลบ orders และลบ order_items ที่เชื่อมกัน)
router.delete('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM orders WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'ไม่พบบิลที่ต้องการลบ' });
    }
    res.json({ success: true, message: 'ลบบิลเรียบร้อยแล้ว' });
  } catch (err) {
    console.error('DELETE /orders error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 8. ดึงรายการโต๊ะทั้งหมดจากตาราง shop_tables
router.get('/tables', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM shop_tables ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    console.error('GET /tables error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 9. เพิ่มโต๊ะใหม่ลงตาราง shop_tables
router.post('/tables', async (req, res) => {
  try {
    const tableName = (req.body.table_name || req.body.name || '').trim();
    if (!tableName) return res.status(400).json({ error: 'กรุณาระบุชื่อโต๊ะ' });

    const [result] = await db.query('INSERT INTO shop_tables (table_name) VALUES (?)', [tableName]);
    res.json({ id: result.insertId, table_name: tableName, message: 'เพิ่มโต๊ะสำเร็จ' });
  } catch (err) {
    console.error('POST /tables error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 10. ลบโต๊ะออกจากตาราง shop_tables
router.delete('/tables/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM shop_tables WHERE id = ?', [req.params.id]);
    res.json({ message: 'ลบโต๊ะสำเร็จ' });
  } catch (err) {
    console.error('DELETE /tables error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;