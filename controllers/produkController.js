const { Op } = require('sequelize');
const { Produk, Kategori, BahanBaku, DetailPesanan } = require('../models');

const NAMA_PRODUK_REGEX = /^[a-zA-Z0-9\s\-\/()+]+$/;
const HAS_LETTER_REGEX = /[a-zA-Z]/;
const ALLOWED_STATUS = ['Tersedia', 'Tidak tersedia'];
const cleanSpaces = (str) => (str || '').trim().replace(/\s+/g, ' ');

const attachRelations = async (produkList) => {
  const [kategoriList, bahanBakuList] = await Promise.all([
    Kategori.findAll({ attributes: ['id_kategori', 'nama'] }),
    BahanBaku.findAll({ attributes: ['id_bahan_baku', 'nama', 'satuan'] }),
  ]);

  const kategoriMap = new Map(kategoriList.map((k) => [k.id_kategori, k.nama]));
  const bahanMap = new Map(
    bahanBakuList.map((b) => [b.id_bahan_baku, { nama: b.nama, satuan: b.satuan }])
  );

  return produkList.map((item) => {
    const plain = item.toJSON();
    const bahan = bahanMap.get(plain.id_bahan_baku);
    return {
      ...plain,
      harga: Number(plain.harga),
      nama_kategori: kategoriMap.get(plain.id_kategori) || '-',
      nama_bahan_baku: bahan ? bahan.nama : '-',
      satuan_bahan_baku: bahan ? bahan.satuan : '',
    };
  });
};

// GET /api/produk?search=&id_kategori=&status=
exports.getAllProduk = async (req, res) => {
  try {
    const search = cleanSpaces(req.query.search);
    const idKategori = Number(req.query.id_kategori);
    const status = (req.query.status || '').trim();

    const whereClause = {};
    if (search) {
      whereClause.nama = { [Op.like]: `%${search}%` };
    }
    if (Number.isInteger(idKategori) && idKategori > 0) {
      whereClause.id_kategori = idKategori;
    }
    if (ALLOWED_STATUS.includes(status)) {
      whereClause.status = status;
    }

    const rows = await Produk.findAll({
      where: whereClause,
      order: [['id_produk', 'DESC']],
    });

    const data = await attachRelations(rows);
    return res.status(200).json({
      success: true,
      message: 'Daftar produk berhasil diambil',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data produk',
      error: error.message,
    });
  }
};

// GET /api/produk/:id
exports.getProdukById = async (req, res) => {
  try {
    const row = await Produk.findByPk(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }

    const [data] = await attachRelations([row]);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail produk',
      error: error.message,
    });
  }
};

// POST /api/produk
exports.createProduk = async (req, res) => {
  try {
    const id_kategori = Number(req.body.id_kategori);
    const id_bahan_baku = Number(req.body.id_bahan_baku);
    const nama = cleanSpaces(req.body.nama);
    const deskripsi = req.body.deskripsi ? cleanSpaces(req.body.deskripsi) : null;
    const harga = Number(req.body.harga);
    const minimal_order = Number(req.body.minimal_order);
    const status = (req.body.status || 'Tersedia').trim();

    if (!Number.isInteger(id_kategori) || id_kategori <= 0) {
      return res.status(400).json({ success: false, message: 'Kategori wajib dipilih' });
    }
    if (!Number.isInteger(id_bahan_baku) || id_bahan_baku <= 0) {
      return res.status(400).json({ success: false, message: 'Bahan baku wajib dipilih' });
    }
    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama produk wajib diisi' });
    }
    if (nama.length < 2 || nama.length > 150 || !NAMA_PRODUK_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: 'Nama produk minimal 2 huruf, maksimal 150 karakter, dan tidak boleh memakai simbol khusus',
      });
    }
    if (!Number.isFinite(harga) || harga < 500 || harga > 100000000) {
      return res.status(400).json({
        success: false,
        message: 'Harga produk wajib diisi antara Rp 500 hingga Rp 100.000.000',
      });
    }
    if (!Number.isInteger(minimal_order) || minimal_order < 1 || minimal_order > 999999) {
      return res.status(400).json({
        success: false,
        message: 'Minimal order wajib berupa bilangan bulat minimal 1',
      });
    }
    if (!ALLOWED_STATUS.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status produk hanya boleh Tersedia atau Tidak tersedia',
      });
    }

    const [kategori, bahanBaku, duplicate] = await Promise.all([
      Kategori.findByPk(id_kategori),
      BahanBaku.findByPk(id_bahan_baku),
      Produk.findOne({ where: { nama } }),
    ]);

    if (!kategori) {
      return res.status(404).json({ success: false, message: 'Kategori yang dipilih tidak ditemukan' });
    }
    if (!bahanBaku) {
      return res.status(404).json({ success: false, message: 'Bahan baku yang dipilih tidak ditemukan' });
    }
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'Nama produk sudah terdaftar' });
    }

    const created = await Produk.create({
      id_kategori,
      id_bahan_baku,
      nama,
      deskripsi: deskripsi || null,
      harga,
      minimal_order,
      status,
    });

    const [data] = await attachRelations([created]);
    return res.status(201).json({
      success: true,
      message: 'Produk berhasil ditambahkan',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan produk',
      error: error.message,
    });
  }
};

// PUT /api/produk/:id
exports.updateProduk = async (req, res) => {
  try {
    const id_kategori = Number(req.body.id_kategori);
    const id_bahan_baku = Number(req.body.id_bahan_baku);
    const nama = cleanSpaces(req.body.nama);
    const deskripsi = req.body.deskripsi ? cleanSpaces(req.body.deskripsi) : null;
    const harga = Number(req.body.harga);
    const minimal_order = Number(req.body.minimal_order);
    const status = (req.body.status || 'Tersedia').trim();

    if (!Number.isInteger(id_kategori) || id_kategori <= 0) {
      return res.status(400).json({ success: false, message: 'Kategori wajib dipilih' });
    }
    if (!Number.isInteger(id_bahan_baku) || id_bahan_baku <= 0) {
      return res.status(400).json({ success: false, message: 'Bahan baku wajib dipilih' });
    }
    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama produk wajib diisi' });
    }
    if (nama.length < 2 || nama.length > 150 || !NAMA_PRODUK_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: 'Nama produk minimal 2 huruf, maksimal 150 karakter, dan tidak boleh memakai simbol khusus',
      });
    }
    if (!Number.isFinite(harga) || harga < 500 || harga > 100000000) {
      return res.status(400).json({
        success: false,
        message: 'Harga produk wajib diisi antara Rp 500 hingga Rp 100.000.000',
      });
    }
    if (!Number.isInteger(minimal_order) || minimal_order < 1 || minimal_order > 999999) {
      return res.status(400).json({
        success: false,
        message: 'Minimal order wajib berupa bilangan bulat minimal 1',
      });
    }
    if (!ALLOWED_STATUS.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status produk hanya boleh Tersedia atau Tidak tersedia',
      });
    }

    const produk = await Produk.findByPk(req.params.id);
    if (!produk) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }

    const [kategori, bahanBaku, duplicate] = await Promise.all([
      Kategori.findByPk(id_kategori),
      BahanBaku.findByPk(id_bahan_baku),
      Produk.findOne({ where: { nama, id_produk: { [Op.ne]: req.params.id } } }),
    ]);

    if (!kategori) {
      return res.status(404).json({ success: false, message: 'Kategori yang dipilih tidak ditemukan' });
    }
    if (!bahanBaku) {
      return res.status(404).json({ success: false, message: 'Bahan baku yang dipilih tidak ditemukan' });
    }
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'Nama produk sudah terdaftar' });
    }

    await produk.update({
      id_kategori,
      id_bahan_baku,
      nama,
      deskripsi: deskripsi || null,
      harga,
      minimal_order,
      status,
    });

    const [data] = await attachRelations([produk]);
    return res.status(200).json({
      success: true,
      message: 'Produk berhasil diperbarui',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui produk',
      error: error.message,
    });
  }
};

// DELETE /api/produk/:id
exports.deleteProduk = async (req, res) => {
  try {
    const { id } = req.params;
    const totalDetail = await DetailPesanan.count({ where: { id_produk: id } });
    if (totalDetail > 0) {
      return res.status(409).json({
        success: false,
        message: 'Produk tidak dapat dihapus karena sudah tercatat dalam pesanan',
      });
    }

    const deleted = await Produk.destroy({ where: { id_produk: id } });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }

    return res.status(200).json({ success: true, message: 'Produk berhasil dihapus' });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus produk',
      error: error.message,
    });
  }
};
