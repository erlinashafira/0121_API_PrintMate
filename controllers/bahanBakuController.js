const { Op } = require('sequelize');
const { BahanBaku, Produk } = require('../models');

const NAMA_BAHAN_REGEX = /^[a-zA-Z0-9\s\-\/()+]+$/;
const SATUAN_REGEX = /^[a-zA-Z\s]+$/;
const HAS_LETTER_REGEX = /[a-zA-Z]/;
const cleanSpaces = (str) => (str || '').trim().replace(/\s+/g, ' ');

// GET /api/bahan-baku?search=
exports.getAllBahanBaku = async (req, res) => {
  try {
    const search = cleanSpaces(req.query.search);
    const whereClause = search ? { nama: { [Op.like]: `%${search}%` } } : {};

    const data = await BahanBaku.findAll({
      where: whereClause,
      order: [['id_bahan_baku', 'DESC']],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar bahan baku berhasil diambil',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data bahan baku',
      error: error.message,
    });
  }
};

// GET /api/bahan-baku/:id
exports.getBahanBakuById = async (req, res) => {
  try {
    const data = await BahanBaku.findByPk(req.params.id);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Bahan baku tidak ditemukan' });
    }
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail bahan baku',
      error: error.message,
    });
  }
};

// POST /api/bahan-baku
exports.createBahanBaku = async (req, res) => {
  try {
    const nama = cleanSpaces(req.body.nama);
    const satuan = cleanSpaces(req.body.satuan).toLowerCase();
    const rawStok = req.body.stok;

    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama bahan baku wajib diisi' });
    }
    if (nama.length < 2 || nama.length > 100 || !NAMA_BAHAN_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: 'Nama bahan baku minimal 2 huruf, maksimal 100 karakter, dan tidak boleh mengandung simbol khusus',
      });
    }

    if (!satuan) {
      return res.status(400).json({ success: false, message: 'Satuan bahan baku wajib diisi' });
    }
    if (satuan.length > 30 || !SATUAN_REGEX.test(satuan)) {
      return res.status(400).json({
        success: false,
        message: 'Satuan hanya boleh berisi huruf (contoh: lembar, pcs, meter) maksimal 30 karakter',
      });
    }

    if (rawStok === undefined || rawStok === null || String(rawStok).trim() === '') {
      return res.status(400).json({ success: false, message: 'Stok wajib diisi' });
    }
    const stokNumber = Number(rawStok);
    if (!Number.isInteger(stokNumber) || stokNumber < 0 || stokNumber > 999999) {
      return res.status(400).json({
        success: false,
        message: 'Stok harus berupa bilangan bulat 0 sampai 999.999',
      });
    }

    const duplicate = await BahanBaku.findOne({ where: { nama } });
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'Nama bahan baku sudah terdaftar' });
    }

    const data = await BahanBaku.create({ nama, satuan, stok: stokNumber });
    return res.status(201).json({
      success: true,
      message: 'Bahan baku berhasil ditambahkan',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan bahan baku',
      error: error.message,
    });
  }
};

// PUT /api/bahan-baku/:id
exports.updateBahanBaku = async (req, res) => {
  try {
    const nama = cleanSpaces(req.body.nama);
    const satuan = cleanSpaces(req.body.satuan).toLowerCase();
    const rawStok = req.body.stok;

    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama bahan baku wajib diisi' });
    }
    if (nama.length < 2 || nama.length > 100 || !NAMA_BAHAN_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: 'Nama bahan baku minimal 2 huruf, maksimal 100 karakter, dan tidak boleh mengandung simbol khusus',
      });
    }

    if (!satuan) {
      return res.status(400).json({ success: false, message: 'Satuan bahan baku wajib diisi' });
    }
    if (satuan.length > 30 || !SATUAN_REGEX.test(satuan)) {
      return res.status(400).json({
        success: false,
        message: 'Satuan hanya boleh berisi huruf (contoh: lembar, pcs, meter) maksimal 30 karakter',
      });
    }

    if (rawStok === undefined || rawStok === null || String(rawStok).trim() === '') {
      return res.status(400).json({ success: false, message: 'Stok wajib diisi' });
    }
    const stokNumber = Number(rawStok);
    if (!Number.isInteger(stokNumber) || stokNumber < 0 || stokNumber > 999999) {
      return res.status(400).json({
        success: false,
        message: 'Stok harus berupa bilangan bulat 0 sampai 999.999',
      });
    }

    const bahanBaku = await BahanBaku.findByPk(req.params.id);
    if (!bahanBaku) {
      return res.status(404).json({ success: false, message: 'Bahan baku tidak ditemukan' });
    }

    const duplicate = await BahanBaku.findOne({
      where: { nama, id_bahan_baku: { [Op.ne]: req.params.id } },
    });
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'Nama bahan baku sudah terdaftar' });
    }

    await bahanBaku.update({ nama, satuan, stok: stokNumber });
    return res.status(200).json({
      success: true,
      message: 'Bahan baku berhasil diperbarui',
      data: bahanBaku,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui bahan baku',
      error: error.message,
    });
  }
};

// DELETE /api/bahan-baku/:id
exports.deleteBahanBaku = async (req, res) => {
  try {
    const { id } = req.params;
    const totalProduk = await Produk.count({ where: { id_bahan_baku: id } });

    if (totalProduk > 0) {
      return res.status(409).json({
        success: false,
        message: 'Bahan baku tidak dapat dihapus karena masih digunakan oleh produk',
      });
    }

    const deleted = await BahanBaku.destroy({ where: { id_bahan_baku: id } });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Bahan baku tidak ditemukan' });
    }

    return res.status(200).json({ success: true, message: 'Bahan baku berhasil dihapus' });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus bahan baku',
      error: error.message,
    });
  }
};
