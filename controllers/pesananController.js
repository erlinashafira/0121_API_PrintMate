const { Op } = require('sequelize');
const {
  sequelize,
  Pesanan,
  DetailPesanan,
  Pelanggan,
  Produk,
  BahanBaku,
} = require('../models');

const ALLOWED_STATUS = ['Diterima', 'Produksi', 'Selesai', 'Diambil'];
const ALLOWED_TRANSITIONS = {
  Diterima: ['Produksi', 'Selesai', 'Diambil'],
  Produksi: ['Selesai', 'Diambil'],
  Selesai: ['Diambil'],
  Diambil: [],
};

const cleanSpaces = (str) =>
  typeof str === 'string' ? str.trim().replace(/\s+/g, ' ') : '';

const getTodayDateString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const isValidDateString = (str) => {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

const attachOrderRelations = async (pesananList) => {
  if (!pesananList.length) return [];

  const orderIds = pesananList.map((p) => p.id_pesanan);
  const pelangganIds = [...new Set(pesananList.map((p) => p.id_pelanggan))];

  const [pelangganRows, detailRows] = await Promise.all([
    Pelanggan.findAll({
      where: { id_pelanggan: { [Op.in]: pelangganIds } },
      attributes: ['id_pelanggan', 'nama', 'no_hp', 'alamat'],
    }),
    DetailPesanan.findAll({
      where: { id_pesanan: { [Op.in]: orderIds } },
    }),
  ]);

  const produkIds = [...new Set(detailRows.map((d) => d.id_produk))];
  const produkRows = produkIds.length
    ? await Produk.findAll({
        where: { id_produk: { [Op.in]: produkIds } },
        attributes: ['id_produk', 'id_bahan_baku', 'nama', 'harga'],
      })
    : [];

  const bahanIds = [...new Set(produkRows.map((pr) => pr.id_bahan_baku).filter(Boolean))];
  const bahanRows = bahanIds.length
    ? await BahanBaku.findAll({
        where: { id_bahan_baku: { [Op.in]: bahanIds } },
        attributes: ['id_bahan_baku', 'nama', 'satuan'],
      })
    : [];

  const pelangganMap = new Map(pelangganRows.map((c) => [c.id_pelanggan, c.toJSON()]));
  const produkMap = new Map(produkRows.map((pr) => [pr.id_produk, pr.toJSON()]));
  const bahanMap = new Map(bahanRows.map((b) => [b.id_bahan_baku, b.toJSON()]));

  const detailsByOrder = new Map();
  for (const d of detailRows) {
    const plain = d.toJSON();
    const produk = produkMap.get(plain.id_produk);
    const bahan = produk ? bahanMap.get(produk.id_bahan_baku) : null;
    const hargaSatuan = Number(plain.harga_satuan ?? produk?.harga ?? 0);
    const jumlah = Number(plain.jumlah);
    const subtotal = Number(plain.subtotal ?? hargaSatuan * jumlah);

    const enriched = {
      id_detail: plain.id_detail,
      id_pesanan: plain.id_pesanan,
      id_produk: plain.id_produk,
      jumlah,
      harga_satuan: hargaSatuan,
      subtotal,
      path_gambar_desain: plain.path_gambar_desain || null,
      nama_produk: produk ? produk.nama : '-',
      nama_bahan_baku: bahan ? bahan.nama : '-',
      satuan_bahan_baku: bahan ? bahan.satuan : '',
    };

    if (!detailsByOrder.has(plain.id_pesanan)) {
      detailsByOrder.set(plain.id_pesanan, []);
    }
    detailsByOrder.get(plain.id_pesanan).push(enriched);
  }

  return pesananList.map((order) => {
    const plain = order.toJSON();
    const pelanggan = pelangganMap.get(plain.id_pelanggan);
    const details = detailsByOrder.get(plain.id_pesanan) || [];
    const totalFromDetails = details.reduce((acc, item) => acc + item.subtotal, 0);

    return {
      ...plain,
      total_harga: plain.total_harga != null ? Number(plain.total_harga) : totalFromDetails,
      nama_pelanggan: pelanggan ? pelanggan.nama : '-',
      no_hp_pelanggan: pelanggan ? pelanggan.no_hp : '-',
      alamat_pelanggan: pelanggan ? pelanggan.alamat : null,
      jumlah_item: details.length,
      details,
    };
  });
};

// GET /api/pesanan?search=&status=
exports.getAllPesanan = async (req, res) => {
  try {
    const search = cleanSpaces(req.query.search);
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const whereClause = {};

    if (ALLOWED_STATUS.includes(status)) {
      whereClause.status = status;
    }

    if (search) {
      const matchingPelanggan = await Pelanggan.findAll({
        where: {
          [Op.or]: [
            { nama: { [Op.like]: `%${search}%` } },
            { no_hp: { [Op.like]: `%${search}%` } },
          ],
        },
        attributes: ['id_pelanggan'],
      });
      const matchedIds = matchingPelanggan.map((p) => p.id_pelanggan);

      const orConditions = [];
      if (matchedIds.length > 0) {
        orConditions.push({ id_pelanggan: { [Op.in]: matchedIds } });
      }
      if (/^\d+$/.test(search)) {
        orConditions.push({ id_pesanan: Number(search) });
      }
      if (orConditions.length === 0) {
        return res.status(200).json({
          success: true,
          message: 'Daftar pesanan berhasil diambil',
          data: [],
        });
      }
      whereClause[Op.or] = orConditions;
    }

    const rows = await Pesanan.findAll({
      where: whereClause,
      order: [['id_pesanan', 'DESC']],
    });
    const data = await attachOrderRelations(rows);

    return res.status(200).json({
      success: true,
      message: 'Daftar pesanan berhasil diambil',
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data pesanan',
      error: error.message,
    });
  }
};

// GET /api/pesanan/:id
exports.getPesananById = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID pesanan tidak valid' });
    }

    const row = await Pesanan.findByPk(id);
    if (!row) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    const [data] = await attachOrderRelations([row]);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail pesanan',
      error: error.message,
    });
  }
};

// POST /api/pesanan
exports.createPesanan = async (req, res) => {
  const t = await sequelize.transaction();
  let createdOrder;

  const reject = async (code, message) => {
    await t.rollback();
    return res.status(code).json({ success: false, message });
  };

  try {
    const id_pelanggan = Number(req.body?.id_pelanggan);
    const tanggal_target =
      typeof req.body?.tanggal_target === 'string' ? req.body.tanggal_target.trim() : '';
    const catatan = req.body?.catatan ? cleanSpaces(req.body.catatan) : null;
    const rawItems = req.body?.items;

    if (!Number.isInteger(id_pelanggan) || id_pelanggan <= 0) {
      return await reject(400, 'Pelanggan wajib dipilih');
    }
    if (!isValidDateString(tanggal_target)) {
      return await reject(400, 'Tanggal target wajib diisi dengan format YYYY-MM-DD');
    }
    if (tanggal_target < getTodayDateString()) {
      return await reject(400, 'Tanggal target tidak boleh sebelum hari ini');
    }
    if (catatan && catatan.length > 500) {
      return await reject(400, 'Catatan maksimal 500 karakter');
    }
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return await reject(400, 'Minimal tambahkan 1 item produk dalam pesanan');
    }

    // Setiap baris disimpan sendiri, jadi produk sama boleh punya desain berbeda
    const items = [];
    for (const item of rawItems) {
      const idProduk = Number(item?.id_produk);
      const jumlah = Number(item?.jumlah);
      const rawPath = item?.path_gambar_desain;
      const pathGambar =
        typeof rawPath === 'string' && rawPath.trim() ? rawPath.trim() : null;

      if (!Number.isInteger(idProduk) || idProduk <= 0) {
        return await reject(400, 'Produk pada item pesanan tidak valid');
      }
      if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 999999) {
        return await reject(400, 'Jumlah pesanan wajib berupa bilangan bulat 1–999.999');
      }
      if (pathGambar && pathGambar.length > 255) {
        return await reject(400, 'Path gambar desain maksimal 255 karakter');
      }
      items.push({ idProduk, jumlah, path_gambar_desain: pathGambar });
    }

    const pelanggan = await Pelanggan.findByPk(id_pelanggan, { transaction: t });
    if (!pelanggan) {
      return await reject(404, 'Pelanggan tidak ditemukan');
    }

    const produkIds = [...new Set(items.map((i) => i.idProduk))];
    const produkRows = await Produk.findAll({
      where: { id_produk: { [Op.in]: produkIds } },
      transaction: t,
    });
    const produkMap = new Map(produkRows.map((p) => [p.id_produk, p]));

    const detailPayloads = [];
    let totalHarga = 0;

    for (const { idProduk, jumlah, path_gambar_desain } of items) {
      const produk = produkMap.get(idProduk);
      if (!produk) {
        return await reject(404, `Produk dengan ID ${idProduk} tidak ditemukan`);
      }
      if (produk.status !== 'Tersedia') {
        return await reject(400, `Produk "${produk.nama}" sedang tidak tersedia`);
      }
      if (jumlah < Number(produk.minimal_order)) {
        return await reject(400, `Jumlah "${produk.nama}" minimal ${produk.minimal_order}`);
      }

      const hargaSatuan = Number(produk.harga);
      const subtotal = Number((hargaSatuan * jumlah).toFixed(2));
      totalHarga = Number((totalHarga + subtotal).toFixed(2));

      detailPayloads.push({
        id_produk: idProduk,
        jumlah,
        harga_satuan: hargaSatuan,
        subtotal,
        path_gambar_desain,
      });
    }

    if (totalHarga > 9999999999.99) {
      return await reject(400, 'Total pesanan terlalu besar');
    }

    // Pembuatan pesanan tidak mengurangi stok bahan baku otomatis (SRS BHN-3)
    createdOrder = await Pesanan.create(
      {
        id_pelanggan,
        tanggal_pesan: getTodayDateString(),
        tanggal_target,
        status: 'Diterima',
        catatan: catatan || null,
        total_harga: totalHarga,
      },
      { transaction: t }
    );

    for (const d of detailPayloads) {
      await DetailPesanan.create(
        { id_pesanan: createdOrder.id_pesanan, ...d },
        { transaction: t }
      );
    }

    await t.commit();
  } catch (error) {
    if (!t.finished) await t.rollback();
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat pesanan: ' + (error.original?.sqlMessage || error.message),
      error: error.message,
    });
  }

  try {
    const [data] = await attachOrderRelations([createdOrder]);
    return res.status(201).json({ success: true, message: 'Pesanan berhasil dibuat', data });
  } catch (error) {
    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat',
      data: createdOrder.toJSON(),
    });
  }
};

// PUT /api/pesanan/:id
exports.updatePesanan = async (req, res) => {
  const t = await sequelize.transaction();
  let pesanan;

  const reject = async (code, message) => {
    await t.rollback();
    return res.status(code).json({ success: false, message });
  };

  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return await reject(400, 'ID pesanan tidak valid');
    }

    pesanan = await Pesanan.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!pesanan) {
      return await reject(404, 'Pesanan tidak ditemukan');
    }

    const tanggal_target = typeof req.body?.tanggal_target === 'string'
      ? req.body.tanggal_target.trim()
      : pesanan.tanggal_target;
    const status = typeof req.body?.status === 'string'
      ? req.body.status.trim()
      : pesanan.status;
    const catatan = req.body?.catatan !== undefined
      ? (req.body.catatan ? cleanSpaces(req.body.catatan) : null)
      : pesanan.catatan;

    if (!isValidDateString(tanggal_target)) {
      return await reject(400, 'Format tanggal target wajib YYYY-MM-DD');
    }
    if (tanggal_target !== pesanan.tanggal_target && tanggal_target < getTodayDateString()) {
      return await reject(400, 'Tanggal target tidak boleh sebelum hari ini');
    }
    if (!ALLOWED_STATUS.includes(status)) {
      return await reject(400, 'Status pesanan tidak valid');
    }
    if (catatan && catatan.length > 500) {
      return await reject(400, 'Catatan maksimal 500 karakter');
    }

    await pesanan.update({ tanggal_target, status, catatan }, { transaction: t });
    await t.commit();
  } catch (error) {
    if (!t.finished) await t.rollback();
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui pesanan',
      error: error.message,
    });
  }

  try {
    const [data] = await attachOrderRelations([pesanan]);
    return res.status(200).json({ success: true, message: 'Pesanan berhasil diperbarui', data });
  } catch (error) {
    return res.status(200).json({
      success: true,
      message: 'Pesanan berhasil diperbarui',
      data: pesanan.toJSON(),
    });
  }
};

// PUT /api/pesanan/:id/status
exports.updateStatusPesanan = async (req, res) => {
  const t = await sequelize.transaction();
  let pesanan;
  let newStatus;

  const reject = async (code, message) => {
    await t.rollback();
    return res.status(code).json({ success: false, message });
  };

  try {
    const id = Number(req.params.id);
    newStatus = typeof req.body?.status === 'string' ? req.body.status.trim() : '';

    if (!Number.isInteger(id) || id <= 0) {
      return await reject(400, 'ID pesanan tidak valid');
    }
    if (!ALLOWED_STATUS.includes(newStatus)) {
      return await reject(400, 'Status pesanan tidak valid (gunakan Diterima, Produksi, Selesai, atau Diambil)');
    }

    pesanan = await Pesanan.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!pesanan) {
      return await reject(404, 'Pesanan tidak ditemukan');
    }

    const currentStatus = pesanan.status;
    if (currentStatus === newStatus) {
      return await reject(400, `Pesanan sudah berstatus ${newStatus}`);
    }
    if (!ALLOWED_TRANSITIONS[currentStatus]?.includes(newStatus)) {
      return await reject(400, `Status tidak dapat diubah dari "${currentStatus}" ke "${newStatus}"`);
    }

    await pesanan.update({ status: newStatus }, { transaction: t });
    await t.commit();
  } catch (error) {
    if (!t.finished) await t.rollback();
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status pesanan',
      error: error.message,
    });
  }

  const message = `Status pesanan diperbarui menjadi ${newStatus}`;
  try {
    const [data] = await attachOrderRelations([pesanan]);
    return res.status(200).json({ success: true, message, data });
  } catch (error) {
    return res.status(200).json({ success: true, message, data: pesanan.toJSON() });
  }
};

// DELETE /api/pesanan/:id
exports.deletePesanan = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'ID pesanan tidak valid' });
    }

    const pesanan = await Pesanan.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!pesanan) {
      await t.rollback();
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    await DetailPesanan.destroy({ where: { id_pesanan: id }, transaction: t });
    await pesanan.destroy({ transaction: t });
    await t.commit();

    return res.status(200).json({ success: true, message: 'Pesanan berhasil dihapus' });
  } catch (error) {
    if (!t.finished) await t.rollback();
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus pesanan',
      error: error.message,
    });
  }
};