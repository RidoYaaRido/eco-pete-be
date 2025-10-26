// eco-peta-backend/routes/adminRoutes.js
const express = require('express');
const { 
  getDashboardStats,
  getUsers,     // <-- TAMBAHKAN INI
  getUser,      // <-- TAMBAHKAN INI
  updateUser    // <-- TAMBAHKAN INI
} = require('../controllers/adminController');

const router = express.Router();

// Impor middleware otentikasi
const { protect, authorize } = require('../middleware/auth');

// Hanya bisa diakses oleh admin yang sudah login
router.route('/stats').get(protect, authorize('admin'), getDashboardStats);

// --- TAMBAHKAN RUTE BARU DI BAWAH INI ---

// Rute untuk manajemen pengguna oleh admin
router.route('/users')
  .get(protect, authorize('admin'), getUsers);

router.route('/users/:id')
  .get(protect, authorize('admin'), getUser)
  .put(protect, authorize('admin'), updateUser);

module.exports = router;