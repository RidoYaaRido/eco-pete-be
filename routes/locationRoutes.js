const express = require('express');
const {
  getLocations,
  getLocation,
  createLocation,
  updateLocation,
  deleteLocation,
  approveLocation,
  rejectLocation,
  getLocationStats
} = require('../controllers/locationController');

const router = express.Router();

const { protect, authorize } = require('../middleware/auth');

// Include other resource routers
const reviewRouter = require('./reviewRoutes');

// Re-route into other resource routers
router.use('/:locationId/reviews', reviewRouter);

// Public routes
router.get('/', getLocations);
router.get('/:id', getLocation);

// Protected routes
router.use(protect); // All routes after this require authentication

router.post('/', authorize('mitra', 'admin'), createLocation);
router.put('/:id', authorize('mitra', 'admin'), updateLocation);
router.delete('/:id', authorize('mitra', 'admin'), deleteLocation);

// Admin only routes
router.get('/admin/stats', authorize('admin'), getLocationStats);
router.put('/:id/approve', authorize('admin'), approveLocation);
router.put('/:id/reject', authorize('admin'), rejectLocation);

module.exports = router;