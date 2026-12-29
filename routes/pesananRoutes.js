const express = require('express');
const router = express.Router();
const pesananController = require('../controllers/pesananController');
const { verifyToken } = require('../middlewares/authMiddleware');

router.use(verifyToken);

router.get('/', pesananController.getAllPesanan);
router.get('/:id', pesananController.getPesananById);
router.post('/', pesananController.createPesanan);
router.put('/:id/status', pesananController.updateStatusPesanan);
router.put('/:id', pesananController.updatePesanan);
router.delete('/:id', pesananController.deletePesanan);

module.exports = router;
