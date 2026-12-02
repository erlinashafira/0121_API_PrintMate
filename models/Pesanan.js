const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pesanan = sequelize.define(
  'Pesanan',
  {
    id_pesanan: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    id_pelanggan: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    tanggal_pesan: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    tanggal_target: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('Diterima', 'Produksi', 'Selesai', 'Diambil'),
      allowNull: false,
      defaultValue: 'Diterima',
    },
    catatan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    total_harga: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: 'pesanan',
    timestamps: false,
  }
);

module.exports = Pesanan;