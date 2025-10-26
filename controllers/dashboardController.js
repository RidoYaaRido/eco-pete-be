// eco-peta-backend/controllers/dashboardController.js
const Location = require('../models/Location');
const PickupRequest = require('../models/PickupRequest');
const ErrorResponse = require('../utils/errorResponse');
const asyncHandler = require('../middleware/async');

// @desc    Get dashboard overview statistics for Mitra
// @route   GET /api/v1/dashboard/overview
// @access  Private (Mitra)
exports.getMitraOverview = asyncHandler(async (req, res, next) => {
  const mitraId = req.user.id; // Ambil ID mitra yang sedang login

  // --- Ambil ID Lokasi Milik Mitra ---
  const mitraLocations = await Location.find({ owner: mitraId }).select('_id');
  const locationIds = mitraLocations.map(loc => loc._id);

  // --- Hitung Statistik Lokasi ---
  const totalLocationsPromise = Location.countDocuments({ owner: mitraId });
  const activeLocationsPromise = Location.countDocuments({ owner: mitraId, isActive: true });
  const verifiedLocationsPromise = Location.countDocuments({ owner: mitraId, status: 'approved' });
  const pendingLocationsPromise = Location.countDocuments({ owner: mitraId, status: 'pending' });

  // --- Hitung Statistik Penjemputan ---
  const totalPickupsPromise = PickupRequest.countDocuments({ location: { $in: locationIds } });
  const pendingPickupsPromise = PickupRequest.countDocuments({ location: { $in: locationIds }, status: 'pending' });
  
  // Penjemputan Hari Ini (pending, confirmed, on_the_way)
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  const todayPickupsPromise = PickupRequest.countDocuments({
    location: { $in: locationIds },
    scheduledDate: { $gte: todayStart, $lte: todayEnd },
    status: { $in: ['pending', 'confirmed', 'on_the_way'] }
  });
  const completedPickupsPromise = PickupRequest.countDocuments({ location: { $in: locationIds }, status: 'completed' });

  // --- Hitung Statistik Performa (Agregasi) ---
  const performancePromise = Location.aggregate([
    { $match: { owner: mitraId } }, // Hanya lokasi milik mitra ini
    {
      $group: {
        _id: null, // Group semua jadi satu
        totalWasteCollected: { $sum: '$totalWasteCollected' },
        totalTransactions: { $sum: '$totalTransactions' },
        // Untuk rating rata2, kita perlu hitung manual dari semua rating lokasi mitra
        // Cara simpel: ambil total rating & count dari semua lokasi
        totalRatingSum: { $sum: { $multiply: ['$rating.average', '$rating.count'] } },
        totalRatingCount: { $sum: '$rating.count' }
      }
    }
  ]);


  // --- Jalankan semua query secara paralel ---
  try {
    const [
      totalLocations,
      activeLocations,
      verifiedLocations,
      pendingLocations,
      totalPickups,
      pendingPickups,
      todayPickups,
      completedPickups,
      performanceResult // Ini array, ambil elemen pertama
    ] = await Promise.all([
      totalLocationsPromise,
      activeLocationsPromise,
      verifiedLocationsPromise,
      pendingLocationsPromise,
      totalPickupsPromise,
      pendingPickupsPromise,
      todayPickupsPromise,
      completedPickupsPromise,
      performancePromise
    ]);

    const performance = performanceResult[0] || { // Default jika belum ada lokasi/data
        totalWasteCollected: 0, 
        totalTransactions: 0, 
        totalRatingSum: 0, 
        totalRatingCount: 0 
    };
    
    // Hitung rating rata-rata
    const averageRating = performance.totalRatingCount > 0 
        ? performance.totalRatingSum / performance.totalRatingCount 
        : 0;


    // --- Susun data respons ---
    const dashboardData = {
      locations: {
        total: totalLocations,
        active: activeLocations,
        verified: verifiedLocations,
        pending: pendingLocations,
      },
      pickups: {
        total: totalPickups,
        pending: pendingPickups,
        today: todayPickups,
        completed: completedPickups,
      },
      performance: {
        totalWasteCollected: performance.totalWasteCollected,
        averageRating: averageRating,
        totalTransactions: performance.totalTransactions,
      },
    };

    res.status(200).json({
      success: true,
      data: dashboardData
    });

  } catch (error) {
     console.error("Error fetching Mitra Overview:", error);
     return next(new ErrorResponse('Gagal mengambil data overview', 500));
  }
});