const express = require('express');
const router = express.Router();
const pelangganController = require('../controllers/pelangganController');
const { verifyToken } = require('../middlewares/authMiddleware');

router.use(verifyToken);

router.get('/', pelangganController.getAllPelanggan);
router.get('/:id', pelangganController.getPelangganById);
router.post('/', pelangganController.createPelanggan);
router.put('/:id', pelangganController.updatePelanggan);
router.delete('/:id', pelangganController.deletePelanggan);

module.exports = router;
