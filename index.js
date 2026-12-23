const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { sequelize } = require('./models');
const authRoutes = require('./routes/authRoutes');
const kategoriRoutes = require('./routes/kategoriRoutes');
const bahanBakuRoutes = require('./routes/bahanBakuRoutes');
const produkRoutes = require('./routes/produkRoutes');
const pesananRoutes = require('./routes/pesananRoutes');
const pelangganRoutes = require('./routes/pelangganRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use('/api/bahan-baku', bahanBakuRoutes);
app.use('/api/produk', produkRoutes);
app.use('/api/pesanan', pesananRoutes);
app.use('/api/pelanggan', pelangganRoutes);
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ success: true, message: 'PrintMate API berjalan.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/kategori', kategoriRoutes);

sequelize
  .sync({ alter: false })
  .then(() => {
    console.log('Database MySQL terhubung & tabel tersinkronisasi.');
    app.listen(PORT, () => {
      console.log(`Server berjalan di http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Gagal terhubung ke database:', err);
  });
