const API_BASE_URL = '/api';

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
    res.status(500).json({ error: err.message });
  }
});

// 4. ลบสินค้า
router.delete('/products/:id', async (req, res) => {
  try {
    await db.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'ลบสินค้าสำเร็จ' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. ดึงรายการบิลขายทั้งหมดสำหรับหน้ารายงาน
router.get('/orders', async (req, res) => {
  try {
    const [orders] = await db.query('SELECT * FROM orders ORDER BY id DESC');
    const [items] = await db.query('SELECT * FROM order_items');

    const result = orders.map((o) => ({
      ...o,
      items: items.filter((it) => it.order_id === o.id),
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. บันทึกบิลการขายใหม่
router.post('/orders', async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { table_no, payment_method, total_amount, total_cost, profit, received_amount, change_amount, items } = req.body;

    const [orderRes] = await conn.query(
      `INSERT INTO orders (table_no, payment_method, total_amount, total_cost, profit, received_amount, change_amount) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        table_no || 'หน้าร้าน',
        payment_method || 'cash',
        Number(total_amount || 0),
        Number(total_cost || 0),
        Number(profit || 0),
        Number(received_amount || 0),
        Number(change_amount || 0),
      ]
    );

    const orderId = orderRes.insertId;

    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        await conn.query(
          `INSERT INTO order_items (order_id, product_id, product_name, quantity, price, cost) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            item.product_id || item.id,
            item.name,
            Number(item.qty || item.quantity || 1),
            Number(item.price || 0),
            Number(item.cost || 0),
          ]
        );
      }
    }

    await conn.commit();
    res.json({ id: orderId, message: 'บันทึกบิลขายสำเร็จ' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// 7. ดึงรายการโต๊ะทั้งหมดจากตาราง shop_tables
router.get('/tables', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM shop_tables ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. เพิ่มโต๊ะใหม่ลงตาราง shop_tables
router.post('/tables', async (req, res) => {
  try {
    const tableName = (req.body.table_name || req.body.name || '').trim();
    if (!tableName) return res.status(400).json({ error: 'กรุณาระบุชื่อโต๊ะ' });

    const [result] = await db.query('INSERT INTO shop_tables (table_name) VALUES (?)', [tableName]);
    res.json({ id: result.insertId, table_name: tableName, message: 'เพิ่มโต๊ะสำเร็จ' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. ลบโต๊ะออกจากตาราง shop_tables
router.delete('/tables/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM shop_tables WHERE id = ?', [req.params.id]);
    res.json({ message: 'ลบโต๊ะสำเร็จ' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;