require('dotenv').config();
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');

const app = express();
app.use(cors());
app.use(express.json());

// เชื่อมต่อเส้นทาง API หลักทั้งหมดจากไฟล์ routes/api.js
app.use('/api', apiRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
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