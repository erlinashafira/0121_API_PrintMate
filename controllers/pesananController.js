const { Op } = require('sequelize');
const { Pesanan, DetailPesanan, Pelanggan, Produk, BahanBaku } = require('../models');

const ALLOWED_STATUS = ['Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'];
const ALLOWED_TRANSITIONS = {
  Menunggu: ['Diproses', 'Selesai', 'Dibatalkan'],
  Diproses: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: [],
};

const cleanSpaces = (str) => (typeof str === 'string' ? str.trim().replace(/\s+/g, ' ') : '');

const attachOrderRelations = async (pesananList) => {
  if (!pesananList.length) return [];

  const orderIds = pesananList.map((p) => p.id_pesanan);
  const pelangganIds = [...new Set(pesananList.map((p) => p.id_pelanggan))];

  const [pelangganRows, detailRows, produkRows, bahanRows] = await Promise.all([
    Pelanggan.findAll({
      where: { id_pelanggan: { [Op.in]: pelangganIds } },
      attributes: ['id_pelanggan', 'nama', 'no_hp'],
    }),
    DetailPesanan.findAll({
      where: { id_pesanan: { [Op.in]: orderIds } },
    }),
    Produk.findAll({
      attributes: ['id_produk', 'id_bahan_baku', 'nama', 'harga'],
    }),
    BahanBaku.findAll({
      attributes: ['id_bahan_baku', 'nama', 'satuan'],
    }),
  ]);

  const pelangganMap = new Map(pelangganRows.map((c) => [c.id_pelanggan, c.toJSON()]));
  const produkMap = new Map(produkRows.map((pr) => [pr.id_produk, pr.toJSON()]));
  const bahanMap = new Map(bahanRows.map((b) => [b.id_bahan_baku, b.toJSON()]));

  const detailsByOrder = new Map();
  for (const d of detailRows) {
    const plain = d.toJSON();
    const produk = produkMap.get(plain.id_produk);
    const bahan = produk ? bahanMap.get(produk.id_bahan_baku) : null;
    const hargaSatuan = plain.harga_satuan != null ? Number(plain.harga_satuan) : Number(produk?.harga || 0);
    const jumlah = Number(plain.jumlah);
    const subtotal = plain.subtotal != null ? Number(plain.subtotal) : hargaSatuan * jumlah;

    const enriched = {
      id_detail_pesanan: plain.id_detail_pesanan ?? plain.id_detail ?? 0,
      id_pesanan: plain.id_pesanan,
      id_produk: plain.id_produk,
      jumlah,
      harga_satuan: hargaSatuan,
      subtotal,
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
      jumlah_item: details.length,
      details,
    };
  });
};

// GET /api/pesanan?search=&status=
exports.getAllPesanan = async (req, res) => {
  try {
    const search = cleanSpaces(req.query.search);
    const status = (req.query.status || '').trim();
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
  const t = await Pesanan.sequelize.transaction();
  try {
    const id_pelanggan = Number(req.body.id_pelanggan);
    const catatan = req.body.catatan ? cleanSpaces(req.body.catatan) : null;
    const desain_uri = typeof req.body.desain_uri === 'string' && req.body.desain_uri.trim()
      ? req.body.desain_uri.trim()
      : null;
    const rawItems = req.body.items;

    if (!Number.isInteger(id_pelanggan) || id_pelanggan <= 0) {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Pelanggan wajib dipilih' });
    }
    if (catatan && catatan.length > 500) {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Catatan maksimal 500 karakter' });
    }
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Minimal tambahkan 1 item produk dalam pesanan' });
    }

    // Gabungkan item dengan id_produk yang sama
    const mergedMap = new Map();
    for (const item of rawItems) {
      const idProduk = Number(item?.id_produk);
      const jumlah = Number(item?.jumlah);
      if (!Number.isInteger(idProduk) || idProduk <= 0) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'Produk pada item pesanan tidak valid' });
      }
      if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 999999) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'Jumlah pesanan wajib berupa bilangan bulat 1–999.999' });
      }
      mergedMap.set(idProduk, (mergedMap.get(idProduk) || 0) + jumlah);
    }

    const pelanggan = await Pelanggan.findByPk(id_pelanggan, { transaction: t });
    if (!pelanggan) {
      await t.rollback();
      return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });
    }

    const produkIds = [...mergedMap.keys()];
    const produkRows = await Produk.findAll({
      where: { id_produk: { [Op.in]: produkIds } },
      transaction: t,
    });
    const produkMap = new Map(produkRows.map((p) => [p.id_produk, p]));

    const kebutuhanStok = new Map();
    const detailPayloads = [];
    let totalHarga = 0;

    for (const [idProduk, jumlah] of mergedMap.entries()) {
      const produk = produkMap.get(idProduk);
      if (!produk) {
        await t.rollback();
        return res.status(404).json({ success: false, message: `Produk dengan ID ${idProduk} tidak ditemukan` });
      }
      if (produk.status && produk.status !== 'Tersedia') {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: `Produk "${produk.nama}" sedang tidak tersedia`,
        });
      }
      if (jumlah < Number(produk.minimal_order)) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: `Jumlah "${produk.nama}" minimal ${produk.minimal_order}`,
        });
      }

      const hargaSatuan = Number(produk.harga);
      const subtotal = hargaSatuan * jumlah;
      totalHarga += subtotal;

      kebutuhanStok.set(
        produk.id_bahan_baku,
        (kebutuhanStok.get(produk.id_bahan_baku) || 0) + jumlah
      );

      detailPayloads.push({
        id_produk: idProduk,
        jumlah,
        harga_satuan: hargaSatuan,
        subtotal,
      });
    }

    // Kunci & validasi stok bahan baku
    const bahanIds = [...kebutuhanStok.keys()];
    const bahanRows = await BahanBaku.findAll({
      where: { id_bahan_baku: { [Op.in]: bahanIds } },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    const bahanMap = new Map(bahanRows.map((b) => [b.id_bahan_baku, b]));

    for (const [idBahan, qtyNeeded] of kebutuhanStok.entries()) {
      const bahan = bahanMap.get(idBahan);
      if (!bahan) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'Bahan baku terkait produk tidak ditemukan' });
      }
      if (Number(bahan.stok) < qtyNeeded) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: `Stok "${bahan.nama}" tidak cukup (butuh ${qtyNeeded} ${bahan.satuan}, tersisa ${bahan.stok} ${bahan.satuan})`,
        });
      }
    }

    // Kurangi stok bahan baku
    for (const [idBahan, qtyNeeded] of kebutuhanStok.entries()) {
      const bahan = bahanMap.get(idBahan);
      await bahan.update({ stok: Number(bahan.stok) - qtyNeeded }, { transaction: t });
    }

    const attrs = Pesanan.rawAttributes || {};
    const orderPayload = {
      id_pelanggan,
      total_harga: totalHarga,
      status: 'Menunggu',
    };
    if (attrs.id_user && (req.user?.id_user || req.user?.id)) {
      orderPayload.id_user = req.user.id_user ?? req.user.id;
    }
    if (attrs.tanggal_pesan) {
      orderPayload.tanggal_pesan = new Date();
    }
    if (attrs.catatan) {
      orderPayload.catatan = catatan;
    }
    if (attrs.desain_uri) {
      orderPayload.desain_uri = desain_uri;
    }

    const createdOrder = await Pesanan.create(orderPayload, { transaction: t });

    for (const d of detailPayloads) {
      await DetailPesanan.create(
        {
          id_pesanan: createdOrder.id_pesanan,
          ...d,
        },
        { transaction: t }
      );
    }

    await t.commit();
    const [data] = await attachOrderRelations([createdOrder]);
    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat',
      data,
    });
  } catch (error) {
    await t.rollback();
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat pesanan',
      error: error.message,
    });
  }
};

// PUT /api/pesanan/:id/status
exports.updateStatusPesanan = async (req, res) => {
  const t = await Pesanan.sequelize.transaction();
  try {
    const id = Number(req.params.id);
    const newStatus = (req.body.status || '').trim();

    if (!Number.isInteger(id) || id <= 0) {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'ID pesanan tidak valid' });
    }
    if (!ALLOWED_STATUS.includes(newStatus)) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'Status pesanan tidak valid (gunakan Menunggu, Diproses, Selesai, atau Dibatalkan)',
      });
    }

    const pesanan = await Pesanan.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!pesanan) {
      await t.rollback();
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    const currentStatus = pesanan.status;
    if (currentStatus === newStatus) {
      await t.rollback();
      return res.status(400).json({ success: false, message: `Pesanan sudah berstatus ${newStatus}` });
    }
    if (!ALLOWED_TRANSITIONS[currentStatus]?.includes(newStatus)) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: `Status tidak dapat diubah dari "${currentStatus}" ke "${newStatus}"`,
      });
    }

    // Kembalikan stok bahan baku jika pesanan dibatalkan
    if (newStatus === 'Dibatalkan') {
      const detailRows = await DetailPesanan.findAll({
        where: { id_pesanan: id },
        transaction: t,
      });
      const produkIds = [...new Set(detailRows.map((d) => d.id_produk))];
      if (produkIds.length > 0) {
        const produkRows = await Produk.findAll({
          where: { id_produk: { [Op.in]: produkIds } },
          transaction: t,
        });
        const produkMap = new Map(produkRows.map((p) => [p.id_produk, p]));

        const restoreMap = new Map();
        for (const d of detailRows) {
          const produk = produkMap.get(d.id_produk);
          if (produk) {
            restoreMap.set(
              produk.id_bahan_baku,
              (restoreMap.get(produk.id_bahan_baku) || 0) + Number(d.jumlah)
            );
          }
        }

        const bahanIds = [...restoreMap.keys()];
        if (bahanIds.length > 0) {
          const bahanRows = await BahanBaku.findAll({
            where: { id_bahan_baku: { [Op.in]: bahanIds } },
            transaction: t,
            lock: t.LOCK.UPDATE,
          });
          for (const bahan of bahanRows) {
            const tambah = restoreMap.get(bahan.id_bahan_baku) || 0;
            await bahan.update({ stok: Number(bahan.stok) + tambah }, { transaction: t });
          }
        }
      }
    }

    await pesanan.update({ status: newStatus }, { transaction: t });
    await t.commit();

    const [data] = await attachOrderRelations([pesanan]);
    return res.status(200).json({
      success: true,
      message: newStatus === 'Dibatalkan'
        ? 'Pesanan dibatalkan dan stok bahan baku dikembalikan'
        : `Status pesanan diperbarui menjadi ${newStatus}`,
      data,
    });
  } catch (error) {
    await t.rollback();
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status pesanan',
      error: error.message,
    });
  }
};

// DELETE /api/pesanan/:id
exports.deletePesanan = async (req, res) => {
  const t = await Pesanan.sequelize.transaction();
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

    if (pesanan.status === 'Diproses' || pesanan.status === 'Selesai') {
      await t.rollback();
      return res.status(409).json({
        success: false,
        message: 'Pesanan yang sedang diproses atau sudah selesai tidak dapat dihapus',
      });
    }

    // Jika dihapus saat masih Menunggu, kembalikan stok dulu (kalau Dibatalkan stok sudah kembali)
    if (pesanan.status === 'Menunggu') {
      const detailRows = await DetailPesanan.findAll({
        where: { id_pesanan: id },
        transaction: t,
      });
      const produkIds = [...new Set(detailRows.map((d) => d.id_produk))];
      if (produkIds.length > 0) {
        const produkRows = await Produk.findAll({
          where: { id_produk: { [Op.in]: produkIds } },
          transaction: t,
        });
        const produkMap = new Map(produkRows.map((p) => [p.id_produk, p]));

        const restoreMap = new Map();
        for (const d of detailRows) {
          const produk = produkMap.get(d.id_produk);
          if (produk) {
            restoreMap.set(
              produk.id_bahan_baku,
              (restoreMap.get(produk.id_bahan_baku) || 0) + Number(d.jumlah)
            );
          }
        }

        const bahanIds = [...restoreMap.keys()];
        if (bahanIds.length > 0) {
          const bahanRows = await BahanBaku.findAll({
            where: { id_bahan_baku: { [Op.in]: bahanIds } },
            transaction: t,
            lock: t.LOCK.UPDATE,
          });
          for (const bahan of bahanRows) {
            const tambah = restoreMap.get(bahan.id_bahan_baku) || 0;
            await bahan.update({ stok: Number(bahan.stok) + tambah }, { transaction: t });
          }
        }
      }
    }

    await DetailPesanan.destroy({ where: { id_pesanan: id }, transaction: t });
    await pesanan.destroy({ transaction: t });
    await t.commit();

    return res.status(200).json({
      success: true,
      message: 'Pesanan berhasil dihapus',
    });
  } catch (error) {
    await t.rollback();
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus pesanan',
      error: error.message,
    });
  }
};
