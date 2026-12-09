const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { sequelize } = require('./models');
const authRoutes = require('./routes/authRoutes');
const kategoriRoutes = require('./routes/kategoriRoutes');
app.use('/api/kategori', kategoriRoutes);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: true, message: 'PrintMate API berjalan.' });
});

app.use('/api/auth', authRoutes);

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