// eco-peta-backend/routes/dashboardRoutes.js
const express = require('express');
const { getMitraOverview } = require('../controllers/dashboardController');

const router = express.Router();

// Impor middleware otentikasi
const { protect, authorize } = require('../middleware/auth');

// Rute untuk ringkasan dashboard mitra
// Hanya bisa diakses oleh mitra yang sudah login
router.route('/overview').get(protect, authorize('mitra'), getMitraOverview);

module.exports = router;