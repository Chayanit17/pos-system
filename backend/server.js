require('dotenv').config();
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');

const app = express();
app.use(cors());
app.use(express.json());

// เชื่อมต่อเส้นทาง API ทั้งหมดภายใต้ /api
app.use('/api', apiRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Backend พร้อมใช้งานที่ http://localhost:${PORT}`);
});