const express = require('express');
const router = express.Router();
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3307,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '1234',
  database: process.env.DB_NAME || 'pos_db',
  waitForConnections: true,
  connectionLimit: 10
});

// ================= 1. หมวดหมู่สินค้า (Categories) =================
router.get('/categories', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name } = req.body;
    const [result] = await pool.query('INSERT INTO categories (name) VALUES (?)', [name]);
    res.status(201).json({ id: result.insertId, name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= 2. รายการสินค้า (Products) =================
router.get('/products', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, c.name AS category_name 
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

router.post('/products', async (req, res) => {
  try {
    const { category_id, name, cost, price, stock, image_url } = req.body;
    const [result] = await pool.query(
      'INSERT INTO products (category_id, name, cost, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?)',
      [
        category_id || null,
        name,
        Number(cost || 0),
        Number(price || 0),
        Number(stock || 0),
        image_url || null
      ]
    );
    res.status(201).json({
      id: result.insertId,
      category_id: category_id || null,
      name,
      cost: Number(cost || 0),
      price: Number(price || 0),
      stock: Number(stock || 0),
      image_url: image_url || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const { category_id, name, cost, price, stock, image_url } = req.body;
    await pool.query(
      'UPDATE products SET category_id = ?, name = ?, cost = ?, price = ?, stock = ?, image_url = ? WHERE id = ?',
      [category_id || null, name, Number(cost), Number(price), Number(stock), image_url || null, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    await pool.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= 3. โต๊ะในร้าน (Shop Tables) =================
router.get('/tables', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM shop_tables ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/tables', async (req, res) => {
  try {
    const { table_name } = req.body;
    const [result] = await pool.query('INSERT INTO shop_tables (table_name) VALUES (?)', [table_name]);
    res.status(201).json({ id: result.insertId, table_name, status: 'available' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/tables/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM shop_tables WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= 4. บิลการขายและรายการในบิล (Orders & Order Items) =================
router.get('/orders', async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT * FROM orders ORDER BY id DESC');
    const [items] = await pool.query('SELECT * FROM order_items');

    const result = orders.map(order => ({
      ...order,
      items: items.filter(item => item.order_id === order.id)
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/orders', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { order_type, table_label, payment_method, items, total_cost, total_price, net_profit } = req.body;
    const orderNumber = 'INV-' + Date.now();

    const [orderResult] = await conn.query(
      `INSERT INTO orders (order_number, order_type, table_label, payment_method, total_cost, total_price, net_profit) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber,
        order_type || 'dine_in',
        table_label || '-',
        payment_method || 'cash',
        Number(total_cost || 0),
        Number(total_price || 0),
        Number(net_profit || 0)
      ]
    );

    const orderId = orderResult.insertId;

    for (const item of (items || [])) {
      const qty = Number(item.quantity || item.qty || 1);
      const unitCost = Number(item.cost || item.unit_cost || 0);
      const unitPrice = Number(item.price || item.unit_price || 0);

      await conn.query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_cost, unit_price, subtotal) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderId, item.id || item.product_id || null, item.name || item.product_name, qty, unitCost, unitPrice, unitPrice * qty]
      );

      // ตัดสต็อกสินค้าอัตโนมัติ (ถ้ามี stock > 0)
      if (item.id || item.product_id) {
        await conn.query(
          'UPDATE products SET stock = GREATEST(stock - ?, 0) WHERE id = ?',
          [qty, item.id || item.product_id]
        );
      }
    }

    await conn.commit();
    res.status(201).json({ id: orderId, order_number: orderNumber, success: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

module.exports = router;