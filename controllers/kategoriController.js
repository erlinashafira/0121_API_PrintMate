const { Op } = require('sequelize');
const { Kategori, Produk } = require('../models');

const KATEGORI_NAMA_REGEX = /^[a-zA-Z0-9\s\-\/()+]+$/;
const HAS_LETTER_REGEX = /[a-zA-Z]/;
const cleanSpaces = (str) => (str || '').trim().replace(/\s+/g, ' ');

// GET /api/kategori?search=
exports.getAllKategori = async (req, res) => {
  try {
    const search = cleanSpaces(req.query.search);
    const whereClause = search ? { nama: { [Op.like]: `%${search}%` } } : {};

    const data = await Kategori.findAll({
      where: whereClause,
      order: [['id_kategori', 'DESC']],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar kategori berhasil diambil',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data kategori',
      error: error.message,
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
      error: error.message,
    });
  }
};

// POST /api/kategori
exports.createKategori = async (req, res) => {
  try {
    const nama = cleanSpaces(req.body.nama);
    const deskripsi = req.body.deskripsi ? cleanSpaces(req.body.deskripsi) : null;

    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
    }
    if (nama.length < 2 || nama.length > 100 || !KATEGORI_NAMA_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori minimal 2 huruf, maksimal 100 karakter, dan tidak boleh mengandung simbol khusus',
      });
    }

    const duplicate = await Kategori.findOne({ where: { nama } });
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'Nama kategori sudah ada' });
    }

    const data = await Kategori.create({ nama, deskripsi: deskripsi || null });
    return res.status(201).json({
      success: true,
      message: 'Kategori berhasil ditambahkan',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan kategori',
      error: error.message,
    });
  }
};

// PUT /api/kategori/:id
exports.updateKategori = async (req, res) => {
  try {
    const nama = cleanSpaces(req.body.nama);
    const deskripsi = req.body.deskripsi ? cleanSpaces(req.body.deskripsi) : null;

    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
    }
    if (nama.length < 2 || nama.length > 100 || !KATEGORI_NAMA_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori minimal 2 huruf, maksimal 100 karakter, dan tidak boleh mengandung simbol khusus',
      });
    }

    const kategori = await Kategori.findByPk(req.params.id);
    if (!kategori) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
    }

    const duplicate = await Kategori.findOne({
      where: { nama, id_kategori: { [Op.ne]: req.params.id } },
    });
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'Nama kategori sudah ada' });
    }

    await kategori.update({ nama, deskripsi: deskripsi || null });
    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil diperbarui',
      data: kategori,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui kategori',
      error: error.message,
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
        message: 'Kategori tidak dapat dihapus karena masih digunakan oleh produk',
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
      error: error.message,
    });
  }
};
