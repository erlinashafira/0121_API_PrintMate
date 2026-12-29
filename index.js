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

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ success: true, message: 'PrintMate API berjalan.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/kategori', kategoriRoutes);
app.use('/api/bahan-baku', bahanBakuRoutes);
app.use('/api/produk', produkRoutes);
app.use('/api/pesanan', pesananRoutes);
app.use('/api/pelanggan', pelangganRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint tidak ditemukan.',
  });
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Format JSON tidak valid.',
    });
  }

  return res.status(err.status || 500).json({
    success: false,
    message: 'Terjadi kesalahan pada server.',
    error: err.message,
  });
});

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
