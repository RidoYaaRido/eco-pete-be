// src/controllers/locationController.js
const Location = require('../models/Location');
const ErrorResponse = require('../utils/errorResponse');
const asyncHandler = require('../middleware/async');
const mongoose = require('mongoose');

// @desc    Get all locations with filters
// @route   GET /api/v1/locations
// @access  Public/Private (tergantung user)
exports.getLocations = asyncHandler(async (req, res, next) => {
  let query;
  const reqQuery = { ...req.query };
  const removeFields = ['select', 'sort', 'page', 'limit', 'lat', 'lng', 'radius'];
  removeFields.forEach(param => delete reqQuery[param]);

  console.log('\n=== GET LOCATIONS DEBUG ===');
  console.log('Original query:', req.query);
  console.log('User:', req.user ? { 
    id: req.user.id, 
    _id: req.user._id,
    role: req.user.role, 
    name: req.user.name 
  } : 'Not authenticated');

  // ✅ CRITICAL FIX: Filter based on user role dengan proper type handling
  if (req.user) {
    if (req.user.role === 'admin') {
      // Admin dapat melihat SEMUA lokasi - NO FILTER
      console.log('✓ Admin accessing all locations');
    } else if (req.user.role === 'mitra') {
      // ✅ CRITICAL FIX: Mitra HANYA melihat lokasi MILIK SENDIRI
      // Hapus filter owner dari query parameter
      delete reqQuery.owner;
      
      // ✅ FIX: Convert ke ObjectId untuk proper comparison
      const ownerObjectId = mongoose.Types.ObjectId.isValid(req.user.id) 
        ? new mongoose.Types.ObjectId(req.user.id)
        : req.user._id; // Fallback ke _id jika id tidak valid
      
      reqQuery.owner = ownerObjectId;
      
      console.log('✓ Mitra filter applied');
      console.log('  - User ID (string):', req.user.id);
      console.log('  - User _ID:', req.user._id);
      console.log('  - Owner ObjectId:', ownerObjectId);
    } else if (req.user.role === 'public') {
      // Public hanya melihat approved & active
      reqQuery.status = 'approved';
      reqQuery.isActive = true;
      console.log('✓ Public filter applied');
    }
  } else {
    // Unauthenticated: hanya approved & active
    reqQuery.status = 'approved';
    reqQuery.isActive = true;
    console.log('✓ Unauthenticated filter applied');
  }

  console.log('Final reqQuery:', reqQuery);

  let queryStr = JSON.stringify(reqQuery);
  queryStr = queryStr.replace(/\b(gt|gte|lt|lte|in)\b/g, match => `$${match}`);

  // ✅ Parse query string back to object
  const parsedQuery = JSON.parse(queryStr);
  console.log('Parsed MongoDB query:', parsedQuery);

  // Geospatial query
  if (req.query.lat && req.query.lng) {
    const radius = req.query.radius || 10;
    
    query = Location.find({
      ...parsedQuery,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(req.query.lng), parseFloat(req.query.lat)]
          },
          $maxDistance: parseFloat(radius) * 1000
        }
      }
    });
  } else {
    query = Location.find(parsedQuery);
  }

  // Select, Sort, Pagination
  if (req.query.select) {
    const fields = req.query.select.split(',').join(' ');
    query = query.select(fields);
  }

  if (req.query.sort) {
    const sortBy = req.query.sort.split(',').join(' ');
    query = query.sort(sortBy);
  } else {
    query = query.sort('-createdAt -rating.average');
  }

  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 25;
  const startIndex = (page - 1) * limit;
  const endIndex = page * limit;
  
  const countQuery = Location.find(parsedQuery);
  const total = await countQuery.countDocuments();

  query = query.skip(startIndex).limit(limit);

  // Populate
  query = query
    .populate({
      path: 'owner',
      select: 'name email phone businessInfo.businessName'
    })
    .populate({
      path: 'acceptedWasteTypes.category',
      select: 'name icon color',
      options: { strictPopulate: false }
    });

  const locations = await query;

  console.log('Query result:');
  console.log('  - Count:', locations.length);
  console.log('  - Total in DB:', total);
  
  // ✅ DEBUG: Log owner dari setiap lokasi
  if (locations.length > 0) {
    locations.forEach((loc, idx) => {
      console.log(`  - Location ${idx + 1}:`, {
        id: loc._id,
        name: loc.name,
        owner: loc.owner?._id || loc.owner,
        status: loc.status,
        isActive: loc.isActive
      });
    });
  } else {
    console.log('  ⚠️ NO LOCATIONS FOUND');
    console.log('  Possible reasons:');
    console.log('  1. No matching documents in database');
    console.log('  2. Owner ID mismatch (string vs ObjectId)');
    console.log('  3. Wrong filter applied');
  }
  console.log('=========================\n');

  const cleanedLocations = locations.map(loc => {
    const locationObj = loc.toObject();
    if (locationObj.acceptedWasteTypes) {
      locationObj.acceptedWasteTypes = locationObj.acceptedWasteTypes.filter(
        waste => waste.category !== null
      );
    }
    return locationObj;
  });

  const pagination = {};
  if (endIndex < total) {
    pagination.next = { page: page + 1, limit };
  }
  if (startIndex > 0) {
    pagination.prev = { page: page - 1, limit };
  }

  res.status(200).json({
    success: true,
    count: cleanedLocations.length,
    total,
    pagination,
    data: cleanedLocations
  });
});

// @desc    Get single location
// @route   GET /api/v1/locations/:id
// @access  Public/Private
exports.getLocation = asyncHandler(async (req, res, next) => {
  const location = await Location.findById(req.params.id)
    .populate({
      path: 'owner',
      select: 'name email phone businessInfo'
    })
    .populate({
      path: 'acceptedWasteTypes.category',
      select: 'name icon color',
      options: { strictPopulate: false }
    })
    .populate({
      path: 'reviews',
      select: 'rating comment user createdAt',
      populate: {
        path: 'user',
        select: 'name photo'
      },
      options: { sort: { createdAt: -1 }, limit: 10 }
    });

  if (!location) {
    return next(new ErrorResponse(`Location not found with id of ${req.params.id}`, 404));
  }

  // ✅ Cek akses berdasarkan role
  if (req.user) {
    if (req.user.role === 'mitra') {
      // ✅ FIX: Proper comparison dengan toString()
      const locationOwnerId = location.owner._id.toString();
      const currentUserId = req.user.id || req.user._id.toString();
      
      console.log('Location owner ID:', locationOwnerId);
      console.log('Current user ID:', currentUserId);
      
      if (locationOwnerId !== currentUserId) {
        return next(new ErrorResponse('Anda tidak memiliki akses ke lokasi ini', 403));
      }
    }
    // Admin bisa lihat semua
    // Public bisa lihat yang approved
  } else {
    // Unauthenticated hanya bisa lihat yang approved
    if (location.status !== 'approved' || !location.isActive) {
      return next(new ErrorResponse('Lokasi tidak ditemukan', 404));
    }
  }

  // Increment views (hanya jika bukan owner)
  if (!req.user || req.user.id !== location.owner._id.toString()) {
    location.views += 1;
    await location.save();
  }

  res.status(200).json({
    success: true,
    data: location
  });
});

// @desc    Create new location
// @route   POST /api/v1/locations
// @access  Private (Mitra/Admin)
exports.createLocation = asyncHandler(async (req, res, next) => {
  console.log('\n=== CREATE LOCATION DEBUG ===');
  console.log('User:', { 
    id: req.user.id, 
    _id: req.user._id,
    role: req.user.role, 
    name: req.user.name 
  });
  console.log('Request body:', req.body);

  // ✅ Validasi: Hanya Mitra dan Admin
  if (req.user.role !== 'mitra' && req.user.role !== 'admin') {
    return next(new ErrorResponse('Hanya mitra dan admin yang dapat menambahkan lokasi', 403));
  }

  // Validasi type
  const validTypes = ['bank_sampah', 'pengepul', 'daur_ulang'];
  if (!validTypes.includes(req.body.type)) {
    return next(new ErrorResponse(`Tipe lokasi tidak valid. Pilih: ${validTypes.join(', ')}`, 400));
  }

  // Validasi koordinat
  if (!req.body.location || !req.body.location.coordinates || req.body.location.coordinates.length !== 2) {
    return next(new ErrorResponse('Koordinat lokasi harus diisi [longitude, latitude]', 400));
  }

  const [lng, lat] = req.body.location.coordinates;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    return next(new ErrorResponse('Koordinat tidak valid', 400));
  }

  // ✅ CRITICAL FIX: Set owner dengan proper type
  delete req.body.owner; // Hapus owner dari body untuk keamanan
  
  // Gunakan _id langsung dari Mongoose document
  req.body.owner = req.user._id;
  
  console.log('Owner set to (ObjectId):', req.user._id);
  console.log('Owner type:', typeof req.user._id);

  // ✅ Set status berdasarkan role
  if (req.user.role === 'admin') {
    req.body.status = 'approved';
    req.body.isVerified = true;
    req.body.isActive = true;
    console.log('Admin creating - status: approved');
  } else {
    // Mitra: selalu pending
    req.body.status = 'pending';
    req.body.isVerified = false;
    req.body.isActive = false; // ✅ Pending = tidak aktif di peta
    console.log('Mitra creating - status: pending');
  }

  // Set fullAddress
  if (req.body.address && !req.body.address.fullAddress) {
    req.body.address.fullAddress = `${req.body.address.street}, ${req.body.address.city}, ${req.body.address.province}`;
  }

  try {
    const location = await Location.create(req.body);
    console.log('✅ Location created successfully:');
    console.log('  - ID:', location._id);
    console.log('  - Name:', location.name);
    console.log('  - Owner:', location.owner);
    console.log('  - Owner type:', typeof location.owner);
    console.log('  - Status:', location.status);
    console.log('  - isActive:', location.isActive);

    await location.populate('owner', 'name email phone');
    console.log('===========================\n');

    res.status(201).json({
      success: true,
      data: location,
      message: req.user.role === 'admin' 
        ? 'Lokasi berhasil ditambahkan' 
        : 'Lokasi berhasil ditambahkan dan menunggu persetujuan admin'
    });
  } catch (error) {
    console.error('❌ Error creating location:', error);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return next(new ErrorResponse(messages.join(', '), 400));
    }
    return next(error);
  }
});

// @desc    Update location
// @route   PUT /api/v1/locations/:id
// @access  Private (Owner/Admin)
exports.updateLocation = asyncHandler(async (req, res, next) => {
  console.log('\n=== UPDATE LOCATION DEBUG ===');
  console.log('Location ID:', req.params.id);
  console.log('User:', { id: req.user.id, _id: req.user._id, role: req.user.role });

  let location = await Location.findById(req.params.id);

  if (!location) {
    return next(new ErrorResponse(`Location not found with id of ${req.params.id}`, 404));
  }

  console.log('Current location owner:', location.owner);

  // ✅ CRITICAL: Validasi ownership dengan proper comparison
  const locationOwnerId = location.owner.toString();
  const currentUserId = req.user.id || req.user._id.toString();
  const isOwner = locationOwnerId === currentUserId;
  const isAdmin = req.user.role === 'admin';

  console.log('Ownership check:');
  console.log('  - Location owner ID:', locationOwnerId);
  console.log('  - Current user ID:', currentUserId);
  console.log('  - Is Owner:', isOwner);
  console.log('  - Is Admin:', isAdmin);

  if (!isOwner && !isAdmin) {
    return next(new ErrorResponse('Anda tidak memiliki akses untuk mengupdate lokasi ini', 403));
  }

  // ✅ CRITICAL: Cegah perubahan owner
  delete req.body.owner;

  // ✅ CRITICAL: Atur status berdasarkan role
  if (req.user.role === 'mitra') {
    console.log('Mitra updating location...');
    console.log('Current status:', location.status);
    
    // Jika lokasi sudah approved, kembalikan ke pending saat di-edit
    if (location.status === 'approved') {
      req.body.status = 'pending';
      req.body.isVerified = false;
      req.body.isActive = false;
      console.log('Status changed from approved to pending');
    }
    
    // Mitra tidak bisa mengubah status/verified secara manual
    if (req.body.hasOwnProperty('status') && req.body.status !== 'pending') {
      delete req.body.status;
    }
    if (req.body.hasOwnProperty('isVerified')) {
      delete req.body.isVerified;
    }
    if (req.body.hasOwnProperty('isActive') && location.status === 'approved') {
      delete req.body.isActive;
    }
  } else if (req.user.role === 'admin') {
    console.log('Admin updating location - can change status directly');
    // Admin bisa ubah status, verified, active secara bebas
    if (req.body.status === 'approved') {
      req.body.isActive = true;
    } else if (req.body.status === 'pending' || req.body.status === 'rejected') {
      req.body.isActive = false;
    }
  }

  // Update fullAddress jika ada perubahan
  if (req.body.address) {
    const currentAddress = location.address.toObject();
    const updatedAddress = { ...currentAddress, ...req.body.address };
    req.body.address.fullAddress = `${updatedAddress.street}, ${updatedAddress.city}, ${updatedAddress.province}`;
  }

  console.log('Final update data:', req.body);

  location = await Location.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  }).populate('owner', 'name email phone');

  console.log('✅ Location updated:', {
    id: location._id,
    status: location.status,
    isActive: location.isActive,
    isVerified: location.isVerified
  });
  console.log('===========================\n');

  res.status(200).json({
    success: true,
    data: location,
    message: req.user.role === 'admin' 
      ? 'Lokasi berhasil diupdate' 
      : 'Lokasi berhasil diupdate dan menunggu persetujuan admin'
  });
});

// @desc    Delete location
// @route   DELETE /api/v1/locations/:id
// @access  Private (Owner/Admin)
exports.deleteLocation = asyncHandler(async (req, res, next) => {
  const location = await Location.findById(req.params.id);

  if (!location) {
    return next(new ErrorResponse(`Location not found with id of ${req.params.id}`, 404));
  }

  // ✅ Validasi ownership dengan proper comparison
  const isOwner = location.owner.toString() === (req.user.id || req.user._id.toString());
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    return next(new ErrorResponse('Anda tidak memiliki akses untuk menghapus lokasi ini', 403));
  }

  await location.deleteOne();

  res.status(200).json({
    success: true,
    data: {},
    message: 'Lokasi berhasil dihapus'
  });
});

// @desc    Approve location (admin only)
// @route   PUT /api/v1/locations/:id/approve
// @access  Private (Admin)
exports.approveLocation = asyncHandler(async (req, res, next) => {
  const location = await Location.findByIdAndUpdate(
    req.params.id,
    {
      status: 'approved',
      isVerified: true,
      verificationDate: Date.now(),
      isActive: true
    },
    { new: true, runValidators: true }
  ).populate('owner', 'name email phone');

  if (!location) {
    return next(new ErrorResponse(`Location not found with id of ${req.params.id}`, 404));
  }

  res.status(200).json({
    success: true,
    data: location,
    message: 'Lokasi berhasil disetujui'
  });
});

// @desc    Reject location (admin only)
// @route   PUT /api/v1/locations/:id/reject
// @access  Private (Admin)
exports.rejectLocation = asyncHandler(async (req, res, next) => {
  if (!req.body.reason || !req.body.reason.trim()) {
    return next(new ErrorResponse('Alasan penolakan harus diisi', 400));
  }

  const location = await Location.findByIdAndUpdate(
    req.params.id,
    {
      status: 'rejected',
      rejectionReason: req.body.reason,
      isActive: false,
      isVerified: false
    },
    { new: true, runValidators: true }
  ).populate('owner', 'name email phone');

  if (!location) {
    return next(new ErrorResponse(`Location not found with id of ${req.params.id}`, 404));
  }

  res.status(200).json({
    success: true,
    data: location,
    message: 'Lokasi ditolak'
  });
});

// @desc    Get locations statistics (admin)
// @route   GET /api/v1/locations/stats
// @access  Private (Admin)
exports.getLocationStats = asyncHandler(async (req, res, next) => {
  const stats = await Location.aggregate([
    {
      $facet: {
        totalByType: [
          { $group: { _id: '$type', count: { $sum: 1 } } }
        ],
        totalByStatus: [
          { $group: { _id: '$status', count: { $sum: 1 } } }
        ],
        topRated: [
          { $match: { status: 'approved' } },
          { $sort: { 'rating.average': -1 } },
          { $limit: 10 },
          { $project: { name: 1, 'rating.average': 1, 'rating.count': 1, type: 1 } }
        ],
        totalWasteCollected: [
          { $group: { _id: null, total: { $sum: '$totalWasteCollected' } } }
        ]
      }
    }
  ]);

  res.status(200).json({
    success: true,
    data: stats[0]
  });
});