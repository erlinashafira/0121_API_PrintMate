const { Op } = require('sequelize');
const { Pelanggan, Pesanan } = require('../models');

const NAMA_PELANGGAN_REGEX = /^[a-zA-Z0-9\s.'\-,()&]+$/;
const HAS_LETTER_REGEX = /[a-zA-Z]/;
const NO_HP_REGEX = /^[0-9]{8,15}$/;

const cleanSpaces = (str) => (typeof str === 'string' ? str.trim().replace(/\s+/g, ' ') : '');

const validatePelangganPayload = (body) => {
  const nama = cleanSpaces(body?.nama);
  const noHp = typeof body?.no_hp === 'string' ? body.no_hp.trim() : '';
  const alamat = body?.alamat ? cleanSpaces(body.alamat) : '';

  if (!nama) {
    return { error: 'Nama pelanggan wajib diisi' };
  }
  if (nama.length < 2 || nama.length > 100 || !NAMA_PELANGGAN_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
    return {
      error: 'Nama pelanggan minimal 2 karakter, maksimal 100 karakter, wajib mengandung huruf, dan tidak boleh memakai simbol khusus',
    };
  }

  if (!noHp) {
    return { error: 'Nomor HP wajib diisi' };
  }
  if (!NO_HP_REGEX.test(noHp)) {
    return {
      error: 'Nomor HP hanya boleh berisi angka (8–15 digit, contoh: 081234567890)',
    };
  }

  if (alamat && alamat.length < 5) {
  return { error: 'Alamat terlalu pendek, minimal 5 karakter' };
  }
  if (alamat && alamat.length > 255) {
    return { error: 'Alamat maksimal 255 karakter' };
  }
  if (alamat && !HAS_LETTER_REGEX.test(alamat)) {
    return { error: 'Alamat harus mengandung huruf, tidak boleh angka atau simbol saja' };
  }

  return {
    error: null,
    data: {
      nama,
      no_hp: noHp,
      alamat: alamat || null,
    },
  };
};

exports.getAllPelanggan = async (req, res) => {
  try {
    const search = cleanSpaces(req.query.search);
    const whereClause = search
      ? {
          [Op.or]: [
            { nama: { [Op.like]: `%${search}%` } },
            { no_hp: { [Op.like]: `%${search}%` } },
          ],
        }
      : {};

    const data = await Pelanggan.findAll({
      where: whereClause,
      order: [['id_pelanggan', 'DESC']],
    });

    return res.status(200).json({ success: true, message: 'Daftar pelanggan berhasil diambil', data });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil data pelanggan', error: error.message });
  }
};

exports.getPelangganById = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID pelanggan tidak valid' });
    }
    const data = await Pelanggan.findByPk(id);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });
    }
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil detail pelanggan', error: error.message });
  }
};

exports.createPelanggan = async (req, res) => {
  try {
    const { error, data: payload } = validatePelangganPayload(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    const duplicatePhone = await Pelanggan.findOne({ where: { no_hp: payload.no_hp } });
    if (duplicatePhone) {
      return res.status(409).json({ success: false, message: 'Nomor HP sudah terdaftar pada pelanggan lain' });
    }

    const data = await Pelanggan.create(payload);
    return res.status(201).json({ success: true, message: 'Pelanggan berhasil ditambahkan', data });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Gagal menambahkan pelanggan', error: error.message });
  }
};

exports.updatePelanggan = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID pelanggan tidak valid' });
    }
    const { error, data: payload } = validatePelangganPayload(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    const pelanggan = await Pelanggan.findByPk(id);
    if (!pelanggan) {
      return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });
    }

    const duplicatePhone = await Pelanggan.findOne({
      where: { no_hp: payload.no_hp, id_pelanggan: { [Op.ne]: id } },
    });
    if (duplicatePhone) {
      return res.status(409).json({ success: false, message: 'Nomor HP sudah terdaftar pada pelanggan lain' });
    }

    await pelanggan.update(payload);
    return res.status(200).json({ success: true, message: 'Pelanggan berhasil diperbarui', data: pelanggan });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Gagal memperbarui pelanggan', error: error.message });
  }
};

exports.deletePelanggan = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID pelanggan tidak valid' });
    }

    const totalPesanan = await Pesanan.count({ where: { id_pelanggan: id } });
    if (totalPesanan > 0) {
      return res.status(409).json({
        success: false,
        message: 'Pelanggan tidak dapat dihapus karena sudah memiliki riwayat pesanan',
      });
    }

    const deleted = await Pelanggan.destroy({ where: { id_pelanggan: id } });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });
    }
    return res.status(200).json({ success: true, message: 'Pelanggan berhasil dihapus' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus pelanggan', error: error.message });
  }
};
