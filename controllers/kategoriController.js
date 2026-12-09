const { Op } = require('sequelize');
const { Kategori, Produk } = require('../models');

// GET /api/kategori?search=
exports.getAllKategori = async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    const whereClause = search ? { nama: { [Op.like]: `%${search}%` } } : {};

    const data = await Kategori.findAll({
      where: whereClause,
      order: [['id_kategori', 'DESC']]
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar kategori berhasil diambil',
      data
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data kategori',
      error: error.message
    });
  }
};

// GET /api/kategori/:id
exports.getKategoriById = async (req, res) => {
  try {
    const data = await Kategori.findByPk(req.params.id);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
    }
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail kategori',
      error: error.message
    });
  }
};

// POST /api/kategori
exports.createKategori = async (req, res) => {
  try {
    const nama = (req.body.nama || '').trim();
    const deskripsi = req.body.deskripsi ? req.body.deskripsi.trim() : null;

    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
    }

    const data = await Kategori.create({ nama, deskripsi: deskripsi || null });
    return res.status(201).json({
      success: true,
      message: 'Kategori berhasil ditambahkan',
      data
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan kategori',
      error: error.message
    });
  }
};

// PUT /api/kategori/:id
exports.updateKategori = async (req, res) => {
  try {
    const nama = (req.body.nama || '').trim();
    const deskripsi = req.body.deskripsi ? req.body.deskripsi.trim() : null;

    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
    }

    const kategori = await Kategori.findByPk(req.params.id);
    if (!kategori) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
    }

    await kategori.update({ nama, deskripsi: deskripsi || null });
    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil diperbarui',
      data: kategori
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui kategori',
      error: error.message
    });
  }
};

// DELETE /api/kategori/:id
exports.deleteKategori = async (req, res) => {
  try {
    const { id } = req.params;
    const totalProduk = await Produk.count({ where: { id_kategori: id } });

    if (totalProduk > 0) {
      return res.status(409).json({
        success: false,
        message: 'Kategori tidak dapat dihapus karena masih digunakan oleh produk'
      });
    }

    const deleted = await Kategori.destroy({ where: { id_kategori: id } });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
    }

    return res.status(200).json({ success: true, message: 'Kategori berhasil dihapus' });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus kategori',
      error: error.message
    });
  }
};