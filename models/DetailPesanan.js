const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const DetailPesanan = sequelize.define(
  'DetailPesanan',
  {
    id_detail: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    id_pesanan: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    id_produk: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    jumlah: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    harga_satuan: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    subtotal: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    path_gambar_desain: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
  },
  {
    tableName: 'detail_pesanan',
    timestamps: false,
  }
);

module.exports = DetailPesanan;