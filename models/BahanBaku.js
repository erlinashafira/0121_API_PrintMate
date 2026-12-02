const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const BahanBaku = sequelize.define(
  'BahanBaku',
  {
    id_bahan_baku: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    nama: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    satuan: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    stok: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: 'bahan_baku',
    timestamps: false,
  }
);

module.exports = BahanBaku;