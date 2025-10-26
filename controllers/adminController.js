// eco-peta-backend/controllers/adminController.js
const User = require('../models/User');
const Location = require('../models/Location');
const PickupRequest = require('../models/PickupRequest');
const ErrorResponse = require('../utils/errorResponse');
const asyncHandler = require('../middleware/async');

// @desc    Get dashboard statistics for Admin
// @route   GET /api/v1/admin/stats
// @access  Private (Admin)
exports.getDashboardStats = asyncHandler(async (req, res, next) => {
  // ... (kode getDashboardStats dari langkah sebelumnya) ...
  // (Pastikan kode ini masih ada di sini)
  const totalUsers = await User.countDocuments();
  const totalMitra = await User.countDocuments({ role: 'mitra' });
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const totalPickupsThisMonth = await PickupRequest.countDocuments({
    status: 'completed',
    completedAt: { $gte: startDate, $lte: endDate }
  });

  res.status(200).json({
    success: true,
    data: {
      totalUsers,
      totalMitra,
      totalPickupsThisMonth
    }
  });
});

// --- TAMBAHKAN FUNGSI BARU DI BAWAH INI ---

// @desc    Get all users (for Admin)
// @route   GET /api/v1/admin/users
// @access  Private (Admin)
exports.getUsers = asyncHandler(async (req, res, next) => {
  // Pagination
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const startIndex = (page - 1) * limit;
  const endIndex = page * limit;
  const total = await User.countDocuments();

  const users = await User.find()
    .sort({ createdAt: -1 })
    .skip(startIndex)
    .limit(limit)
    .select('-password'); // Jangan kirim password

  // Pagination result
  const pagination = {};
  if (endIndex < total) pagination.next = { page: page + 1, limit };
  if (startIndex > 0) pagination.prev = { page: page - 1, limit };

  res.status(200).json({
    success: true,
    count: users.length,
    total,
    pagination,
    data: users
  });
});

// @desc    Get single user (for Admin)
// @route   GET /api/v1/admin/users/:id
// @access  Private (Admin)
exports.getUser = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id).select('-password');

  if (!user) {
    return next(new ErrorResponse(`User tidak ditemukan dengan ID ${req.params.id}`, 404));
  }

  res.status(200).json({
    success: true,
    data: user
  });
});

// @desc    Update user (for Admin)
// @route   PUT /api/v1/admin/users/:id
// @access  Private (Admin)
exports.updateUser = asyncHandler(async (req, res, next) => {
  // Ambil field yang boleh di-update oleh admin
  const { name, role, isActive } = req.body;
  const fieldsToUpdate = { name, role, isActive };

  const user = await User.findByIdAndUpdate(req.params.id, fieldsToUpdate, {
    new: true,
    runValidators: true
  });

  if (!user) {
    return next(new ErrorResponse(`User tidak ditemukan dengan ID ${req.params.id}`, 404));
  }

  res.status(200).json({
    success: true,
    data: user
  });
});