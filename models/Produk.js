const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Produk = sequelize.define(
  'Produk',
  {
    id_produk: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    id_kategori: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    id_bahan_baku: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    nama: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    harga: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    minimal_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    status: {
      type: DataTypes.ENUM('Tersedia', 'Tidak tersedia'),
      allowNull: false,
      defaultValue: 'Tersedia',
    },
    deskripsi: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'produk',
    timestamps: false,
  }
);

module.exports = Produk;