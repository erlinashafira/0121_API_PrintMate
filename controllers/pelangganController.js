const { Op } = require('sequelize');
const { Pelanggan, Pesanan } = require('../models');

const NAMA_PELANGGAN_REGEX = /^[a-zA-Z0-9\s.'\-,()&]+$/;
const HAS_LETTER_REGEX = /[a-zA-Z]/;
const NO_HP_REGEX = /^(?:\+62|62|0)8[1-9][0-9]{7,11}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const cleanSpaces = (str) => (typeof str === 'string' ? str.trim().replace(/\s+/g, ' ') : '');
const cleanPhone = (str) => (typeof str === 'string' ? str.trim().replace(/[\s\-()]/g, '') : '');
const normalizePhone = (hp) => hp.replace(/^\+?62/, '0');

const validatePelangganPayload = (body) => {
  const nama = cleanSpaces(body.nama);
  const rawNoHp = cleanPhone(body.no_hp);
  const email = body.email ? cleanSpaces(body.email).toLowerCase() : '';
  const alamat = body.alamat ? cleanSpaces(body.alamat) : '';

  if (!nama) {
    return { error: 'Nama pelanggan wajib diisi' };
  }
  if (nama.length < 2 || nama.length > 100 || !NAMA_PELANGGAN_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
    return {
      error: 'Nama pelanggan minimal 2 karakter, maksimal 100 karakter, wajib mengandung huruf, dan tidak boleh memakai simbol khusus',
    };
  }

  if (!rawNoHp) {
    return { error: 'Nomor HP wajib diisi' };
  }
  if (!NO_HP_REGEX.test(rawNoHp)) {
    return {
      error: 'Nomor HP tidak valid (gunakan format Indonesia seperti 081234567890 atau +6281234567890)',
    };
  }

  if (email && (email.length > 100 || !EMAIL_REGEX.test(email))) {
    return { error: 'Format email tidak valid' };
  }

  if (alamat && (alamat.length < 5 || alamat.length > 255 || !HAS_LETTER_REGEX.test(alamat))) {
    return { error: 'Alamat minimal 5 karakter, maksimal 255 karakter, dan wajib mengandung huruf' };
  }

  return {
    error: null,
    data: {
      nama,
      no_hp: normalizePhone(rawNoHp),
      email: email || null,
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

    if (payload.email) {
      const duplicateEmail = await Pelanggan.findOne({ where: { email: payload.email } });
      if (duplicateEmail) {
        return res.status(409).json({ success: false, message: 'Email sudah terdaftar pada pelanggan lain' });
      }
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

    if (payload.email) {
      const duplicateEmail = await Pelanggan.findOne({
        where: { email: payload.email, id_pelanggan: { [Op.ne]: id } },
      });
      if (duplicateEmail) {
        return res.status(409).json({ success: false, message: 'Email sudah terdaftar pada pelanggan lain' });
      }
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

    if (Pesanan) {
      const totalPesanan = await Pesanan.count({ where: { id_pelanggan: id } });
      if (totalPesanan > 0) {
        return res.status(409).json({
          success: false,
          message: 'Pelanggan tidak dapat dihapus karena sudah memiliki riwayat pesanan',
        });
      }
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
