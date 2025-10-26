const express = require('express');
const {
  getPickupRequests,
  getPickupRequest,
  createPickupRequest,
  updatePickupStatus,
  cancelPickupRequest,
  getMyPickupRequests,
  getMitraSchedule,
  getPickupStats
} = require('../controllers/pickupController');

const router = express.Router();

const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// General routes
router.get('/', getPickupRequests);
router.get('/stats', getPickupStats);
router.get('/my-requests', getMyPickupRequests);
router.get('/schedule', authorize('mitra', 'admin'), getMitraSchedule);
router.get('/:id', getPickupRequest);

// User can create and cancel
router.post('/', authorize('public', 'mitra'), createPickupRequest);
router.put('/:id/cancel', cancelPickupRequest);

// Mitra and admin can update status
router.put('/:id/status', authorize('mitra', 'admin'), updatePickupStatus);

module.exports = router;