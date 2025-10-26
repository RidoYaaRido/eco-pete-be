const PickupRequest = require('../models/PickupRequest');
const Location = require('../models/Location');
const User = require('../models/User');
const ErrorResponse = require('../utils/errorResponse');
const asyncHandler = require('../middleware/async');

// @desc    Get all pickup requests
// @route   GET /api/v1/pickups
// @access  Private
exports.getPickupRequests = asyncHandler(async (req, res, next) => {
  let query;

  if (req.user.role === 'public') {
    // User only sees their own requests
    query = PickupRequest.find({ user: req.user.id });
  } else if (req.user.role === 'mitra') {
    // Mitra sees requests for their locations
    const mitraLocations = await Location.find({ owner: req.user.id }).select('_id');
    const locationIds = mitraLocations.map(loc => loc._id);
    query = PickupRequest.find({ location: { $in: locationIds } });
  } else {
    // Admin sees all
    query = PickupRequest.find();
  }

  // Apply filters
  if (req.query.status) {
    query = query.where('status').equals(req.query.status);
  }

  // Pagination
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const startIndex = (page - 1) * limit;
  const endIndex = page * limit;
  const total = await PickupRequest.countDocuments(query.getQuery());

  query = query
    .skip(startIndex)
    .limit(limit)
    .sort('-createdAt')
    .populate('user', 'name phone email')
    .populate('location', 'name address contact type')
    .populate('wasteItems.category', 'name icon');

  const pickups = await query;

  // Pagination result
  const pagination = {};
  if (endIndex < total) pagination.next = { page: page + 1, limit };
  if (startIndex > 0) pagination.prev = { page: page - 1, limit };

  res.status(200).json({
    success: true,
    count: pickups.length,
    total,
    pagination,
    data: pickups
  });
});

// @desc    Get single pickup request
// @route   GET /api/v1/pickups/:id
// @access  Private
exports.getPickupRequest = asyncHandler(async (req, res, next) => {
  const pickup = await PickupRequest.findById(req.params.id)
    .populate('user', 'name phone email address')
    .populate('location', 'name address contact type operatingHours')
    .populate('wasteItems.category', 'name icon color');

  if (!pickup) {
    return next(new ErrorResponse(`Pickup request not found with id of ${req.params.id}`, 404));
  }

  // Check access rights
  if (
    req.user.role === 'public' && 
    pickup.user._id.toString() !== req.user.id
  ) {
    return next(new ErrorResponse('Tidak memiliki akses ke request ini', 403));
  }

  if (req.user.role === 'mitra') {
    const location = await Location.findById(pickup.location._id);
    if (location.owner.toString() !== req.user.id) {
      return next(new ErrorResponse('Tidak memiliki akses ke request ini', 403));
    }
  }

  res.status(200).json({
    success: true,
    data: pickup
  });
});

// @desc    Create pickup request
// @route   POST /api/v1/pickups
// @access  Private (Public users)
exports.createPickupRequest = asyncHandler(async (req, res, next) => {
  // Check if location exists and is active
  const location = await Location.findById(req.body.location);
  
  if (!location) {
    return next(new ErrorResponse('Lokasi tidak ditemukan', 404));
  }

  if (!location.isActive || location.status !== 'approved') {
    return next(new ErrorResponse('Lokasi tidak aktif atau belum disetujui', 400));
  }

  // Check if location accepts pickup service
  if (!location.services.includes('pickup') && !location.services.includes('both')) {
    return next(new ErrorResponse('Lokasi ini tidak menyediakan layanan penjemputan', 400));
  }

  // Add user to request body
  req.body.user = req.user.id;

  // Create pickup request
  const pickup = await PickupRequest.create(req.body);

  // Populate before sending response
  await pickup.populate([
    { path: 'user', select: 'name phone email' },
    { path: 'location', select: 'name address contact' },
    { path: 'wasteItems.category', select: 'name icon' }
  ]);

  // TODO: Send notification to mitra
  // sendNotificationToMitra(location.owner, pickup);

  res.status(201).json({
    success: true,
    data: pickup,
    message: 'Permintaan penjemputan berhasil dibuat'
  });
});

// @desc    Update pickup request status
// @route   PUT /api/v1/pickups/:id/status
// @access  Private (Mitra/Admin)
exports.updatePickupStatus = asyncHandler(async (req, res, next) => {
  const { status, notes, assignedDriver, wasteItems } = req.body;

  let pickup = await PickupRequest.findById(req.params.id);

  if (!pickup) {
    return next(new ErrorResponse(`Pickup request not found with id of ${req.params.id}`, 404));
  }

  // Check if mitra owns this location
  if (req.user.role === 'mitra') {
    const location = await Location.findById(pickup.location);
    if (location.owner.toString() !== req.user.id) {
      return next(new ErrorResponse('Tidak memiliki akses untuk mengupdate request ini', 403));
    }
  }

  // Update status using method
  await pickup.updateStatus(status, req.user.id, notes);

  // Update assigned driver if provided
  if (assignedDriver) {
    pickup.assignedDriver = assignedDriver;
  }

  // Update actual weight and calculate prices if status is completed
  if (status === 'completed' && wasteItems) {
    pickup.wasteItems = wasteItems;
    
    // Calculate total and points
    pickup.pointsEarned = pickup.calculatePoints();
    
    // Award points to user
    const user = await User.findById(pickup.user);
    await user.addPoints(pickup.pointsEarned);
    
    // Update location statistics
    const location = await Location.findById(pickup.location);
    location.totalTransactions += 1;
    const totalWeight = wasteItems.reduce((sum, item) => sum + item.actualWeight, 0);
    location.totalWasteCollected += totalWeight;
    location.lastActivityDate = Date.now();
    await location.save();
  }

  await pickup.save();

  // Populate before sending
  await pickup.populate([
    { path: 'user', select: 'name phone' },
    { path: 'location', select: 'name' }
  ]);

  // TODO: Send notification to user
  // sendNotificationToUser(pickup.user, status);

  res.status(200).json({
    success: true,
    data: pickup,
    message: `Status berhasil diupdate menjadi ${status}`
  });
});

// @desc    Cancel pickup request
// @route   PUT /api/v1/pickups/:id/cancel
// @access  Private (Owner/Admin)
exports.cancelPickupRequest = asyncHandler(async (req, res, next) => {
  const pickup = await PickupRequest.findById(req.params.id);

  if (!pickup) {
    return next(new ErrorResponse(`Pickup request not found with id of ${req.params.id}`, 404));
  }

  // Check if user can cancel
  if (
    req.user.role === 'public' && 
    pickup.user.toString() !== req.user.id
  ) {
    return next(new ErrorResponse('Tidak dapat membatalkan request ini', 403));
  }

  // Cannot cancel if already completed
  if (pickup.status === 'completed') {
    return next(new ErrorResponse('Tidak dapat membatalkan request yang sudah selesai', 400));
  }

  // Update status to cancelled
  await pickup.updateStatus('cancelled', req.user.id, req.body.reason);
  pickup.cancellationReason = req.body.reason;
  await pickup.save();

  res.status(200).json({
    success: true,
    data: pickup,
    message: 'Request berhasil dibatalkan'
  });
});

// @desc    Get my pickup requests (for logged in user)
// @route   GET /api/v1/pickups/my-requests
// @access  Private
exports.getMyPickupRequests = asyncHandler(async (req, res, next) => {
  const pickups = await PickupRequest.find({ user: req.user.id })
    .sort('-createdAt')
    .populate('location', 'name address contact type')
    .populate('wasteItems.category', 'name icon');

  res.status(200).json({
    success: true,
    count: pickups.length,
    data: pickups
  });
});

// @desc    Get pickup schedule for mitra
// @route   GET /api/v1/pickups/schedule
// @access  Private (Mitra)
exports.getMitraSchedule = asyncHandler(async (req, res, next) => {
  // Get mitra's locations
  const locations = await Location.find({ owner: req.user.id }).select('_id');
  const locationIds = locations.map(loc => loc._id);

  // Get date range (default: today and next 7 days)
  const startDate = req.query.startDate 
    ? new Date(req.query.startDate) 
    : new Date();
  startDate.setHours(0, 0, 0, 0);

  const endDate = req.query.endDate 
    ? new Date(req.query.endDate) 
    : new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
  endDate.setHours(23, 59, 59, 999);

  const pickups = await PickupRequest.find({
    location: { $in: locationIds },
    scheduledDate: { $gte: startDate, $lte: endDate },
    status: { $in: ['pending', 'confirmed', 'on_the_way'] }
  })
    .sort('scheduledDate timeSlot')
    .populate('user', 'name phone address')
    .populate('location', 'name address')
    .populate('wasteItems.category', 'name icon');

  // Group by date
  const schedule = {};
  pickups.forEach(pickup => {
    const dateKey = pickup.scheduledDate.toISOString().split('T')[0];
    if (!schedule[dateKey]) {
      schedule[dateKey] = {
        date: dateKey,
        pickups: []
      };
    }
    schedule[dateKey].pickups.push(pickup);
  });

  res.status(200).json({
    success: true,
    count: pickups.length,
    data: Object.values(schedule)
  });
});

// @desc    Get pickup statistics
// @route   GET /api/v1/pickups/stats
// @access  Private
exports.getPickupStats = asyncHandler(async (req, res, next) => {
  let matchQuery = {};

  if (req.user.role === 'public') {
    matchQuery = { user: req.user._id };
  } else if (req.user.role === 'mitra') {
    const locations = await Location.find({ owner: req.user.id }).select('_id');
    const locationIds = locations.map(loc => loc._id);
    matchQuery = { location: { $in: locationIds } };
  }

  const stats = await PickupRequest.aggregate([
    { $match: matchQuery },
    {
      $facet: {
        byStatus: [
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 }
            }
          }
        ],
        totalWeight: [
          { $unwind: '$wasteItems' },
          {
            $group: {
              _id: null,
              total: { $sum: '$wasteItems.actualWeight' }
            }
          }
        ],
        totalPoints: [
          {
            $group: {
              _id: null,
              total: { $sum: '$pointsEarned' }
            }
          }
        ],
        totalAmount: [
          {
            $group: {
              _id: null,
              total: { $sum: '$totalAmount' }
            }
          }
        ],
        monthlyTrend: [
          {
            $group: {
              _id: {
                year: { $year: '$createdAt' },
                month: { $month: '$createdAt' }
              },
              count: { $sum: 1 },
              totalWeight: { $sum: { $sum: '$wasteItems.actualWeight' } }
            }
          },
          { $sort: { '_id.year': -1, '_id.month': -1 } },
          { $limit: 12 }
        ]
      }
    }
  ]);

  res.status(200).json({
    success: true,
    data: stats[0]
  });
});