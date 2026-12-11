const express = require('express');
const fs = require('fs');
const path = require('path');

const router = express.Router();
const DB_PATH = path.join(__dirname, '..', process.env.DB_FILE || 'db.json');

const readDB = () => {
  if (!fs.existsSync(DB_PATH)) {
    const initial = { products: [], orders: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
};

const writeDB = (data) => fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));

// 1. ดึงรายการสินค้า
router.get('/products', (req, res) => {
  res.json(readDB().products);
});

// 2. เพิ่มสินค้าใหม่
router.post('/products', (req, res) => {
  const { name, cost, price } = req.body;
  if (!name || cost === undefined || price === undefined) {
    return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบ' });
  }
  const db = readDB();
  const newProduct = {
    id: Date.now(),
    name,
    cost: Number(cost),
    price: Number(price)
  };
  db.products.push(newProduct);
  writeDB(db);
  res.json(newProduct);
});

// 3. แก้ไขราคา/ชื่อสินค้า
router.put('/products/:id', (req, res) => {
  const { name, cost, price } = req.body;
  const db = readDB();
  const index = db.products.findIndex(p => p.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: 'ไม่พบสินค้า' });

  db.products[index] = {
    ...db.products[index],
    name: name ?? db.products[index].name,
    cost: cost !== undefined ? Number(cost) : db.products[index].cost,
    price: price !== undefined ? Number(price) : db.products[index].price
  };
  writeDB(db);
  res.json(db.products[index]);
});

// 4. ลบสินค้า
router.delete('/products/:id', (req, res) => {
  const db = readDB();
  db.products = db.products.filter(p => p.id !== Number(req.params.id));
  writeDB(db);
  res.json({ success: true });
});

// 5. บันทึกการออกบิล (โต๊ะ / หน้าร้าน)
router.post('/orders', (req, res) => {
  const { orderType, tableNo, items } = req.body;
  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'ไม่มีรายการสินค้า' });
  }

  const db = readDB();
  const totalCost = items.reduce((sum, i) => sum + i.cost * i.qty, 0);
  const totalPrice = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  const newOrder = {
    id: Date.now(),
    createdAt: new Date().toLocaleString('th-TH'),
    orderType,
    tableLabel: orderType === 'table' ? (tableNo || 'ไม่ระบุโต๊ะ') : 'ซื้อหน้าร้าน',
    items,
    totalCost,
    totalPrice,
    netProfit: totalPrice - totalCost
  };

  db.orders.unshift(newOrder);
  writeDB(db);
  res.json(newOrder);
});

// 6. รายงานสรุปยอดขาย / ต้นทุน / รายได้สุทธิ
router.get('/report', (req, res) => {
  const db = readDB();
  const summary = db.orders.reduce(
    (acc, o) => ({
      totalSales: acc.totalSales + o.totalPrice,
      totalCost: acc.totalCost + o.totalCost,
      netProfit: acc.netProfit + o.netProfit
    }),
    { totalSales: 0, totalCost: 0, netProfit: 0 }
  );
  res.json({ summary, orders: db.orders });
});

module.exports = router;