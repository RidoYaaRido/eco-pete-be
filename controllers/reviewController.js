const Review = require('../models/Review');
const Location = require('../models/Location');
const PickupRequest = require('../models/PickupRequest');
const ErrorResponse = require('../utils/errorResponse');
const asyncHandler = require('../middleware/async');

// @desc    Get reviews for a location
// @route   GET /api/v1/locations/:locationId/reviews
// @access  Public
exports.getReviews = asyncHandler(async (req, res, next) => {
  const reviews = await Review.find({ 
    location: req.params.locationId,
    isApproved: true 
  })
    .populate('user', 'name photo badge')
    .sort('-createdAt');

  res.status(200).json({
    success: true,
    count: reviews.length,
    data: reviews
  });
});

// @desc    Get single review
// @route   GET /api/v1/reviews/:id
// @access  Public
exports.getReview = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id)
    .populate('user', 'name photo badge')
    .populate('location', 'name address');

  if (!review) {
    return next(new ErrorResponse(`Review not found with id of ${req.params.id}`, 404));
  }

  res.status(200).json({
    success: true,
    data: review
  });
});

// @desc    Add review for a location
// @route   POST /api/v1/locations/:locationId/reviews
// @access  Private
exports.addReview = asyncHandler(async (req, res, next) => {
  req.body.location = req.params.locationId;
  req.body.user = req.user.id;

  // Check if location exists
  const location = await Location.findById(req.params.locationId);

  if (!location) {
    return next(new ErrorResponse(`Location not found with id of ${req.params.locationId}`, 404));
  }

  // Check if user has completed pickup from this location
  if (req.body.pickupRequest) {
    const pickup = await PickupRequest.findById(req.body.pickupRequest);
    
    if (!pickup) {
      return next(new ErrorResponse('Pickup request tidak ditemukan', 404));
    }

    if (pickup.user.toString() !== req.user.id) {
      return next(new ErrorResponse('Anda tidak dapat memberikan review untuk pickup request ini', 403));
    }

    if (pickup.status !== 'completed') {
      return next(new ErrorResponse('Hanya dapat memberikan review setelah pickup selesai', 400));
    }

    if (pickup.location.toString() !== req.params.locationId) {
      return next(new ErrorResponse('Pickup request tidak terkait dengan lokasi ini', 400));
    }

    // Check if review already exists for this pickup
    const existingReview = await Review.findOne({ 
      pickupRequest: req.body.pickupRequest 
    });

    if (existingReview) {
      return next(new ErrorResponse('Anda sudah memberikan review untuk pickup ini', 400));
    }
  }

  const review = await Review.create(req.body);

  // Populate before sending
  await review.populate('user', 'name photo badge');

  res.status(201).json({
    success: true,
    data: review,
    message: 'Review berhasil ditambahkan'
  });
});

// @desc    Update review
// @route   PUT /api/v1/reviews/:id
// @access  Private
exports.updateReview = asyncHandler(async (req, res, next) => {
  let review = await Review.findById(req.params.id);

  if (!review) {
    return next(new ErrorResponse(`Review not found with id of ${req.params.id}`, 404));
  }

  // Make sure review belongs to user
  if (review.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(new ErrorResponse('Tidak memiliki akses untuk mengupdate review ini', 403));
  }

  // Don't allow updating certain fields
  delete req.body.user;
  delete req.body.location;
  delete req.body.pickupRequest;

  review = await Review.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  }).populate('user', 'name photo');

  res.status(200).json({
    success: true,
    data: review
  });
});

// @desc    Delete review
// @route   DELETE /api/v1/reviews/:id
// @access  Private
exports.deleteReview = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new ErrorResponse(`Review not found with id of ${req.params.id}`, 404));
  }

  // Make sure review belongs to user or user is admin
  if (review.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(new ErrorResponse('Tidak memiliki akses untuk menghapus review ini', 403));
  }

  await review.deleteOne();

  res.status(200).json({
    success: true,
    data: {},
    message: 'Review berhasil dihapus'
  });
});

// @desc    Add helpful vote to review
// @route   PUT /api/v1/reviews/:id/helpful
// @access  Private
exports.markHelpful = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new ErrorResponse(`Review not found with id of ${req.params.id}`, 404));
  }

  // Check if user already voted
  const existingVote = review.helpfulVotes.find(
    vote => vote.user.toString() === req.user.id
  );

  if (existingVote) {
    // Update vote
    existingVote.isHelpful = req.body.isHelpful;
  } else {
    // Add new vote
    review.helpfulVotes.push({
      user: req.user.id,
      isHelpful: req.body.isHelpful
    });
  }

  // Recalculate helpful count
  review.helpfulCount = review.helpfulVotes.filter(vote => vote.isHelpful).length;

  await review.save();

  res.status(200).json({
    success: true,
    data: review
  });
});

// @desc    Add response to review (mitra only)
// @route   PUT /api/v1/reviews/:id/response
// @access  Private (Mitra/Admin)
exports.addResponse = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id).populate('location');

  if (!review) {
    return next(new ErrorResponse(`Review not found with id of ${req.params.id}`, 404));
  }

  // Check if user is the location owner
  const location = await Location.findById(review.location._id);
  
  if (location.owner.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(new ErrorResponse('Hanya pemilik lokasi yang dapat merespon review', 403));
  }

  review.response = {
    text: req.body.text,
    respondedAt: Date.now(),
    respondedBy: req.user.id
  };

  await review.save();

  res.status(200).json({
    success: true,
    data: review,
    message: 'Response berhasil ditambahkan'
  });
});

// @desc    Flag review (report inappropriate content)
// @route   PUT /api/v1/reviews/:id/flag
// @access  Private
exports.flagReview = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new ErrorResponse(`Review not found with id of ${req.params.id}`, 404));
  }

  review.isFlagged = true;
  review.flagReason = req.body.reason;
  await review.save();

  res.status(200).json({
    success: true,
    message: 'Review berhasil dilaporkan. Tim kami akan meninjaunya.'
  });
});

// @desc    Approve/reject flagged review (admin only)
// @route   PUT /api/v1/reviews/:id/moderate
// @access  Private (Admin)
exports.moderateReview = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new ErrorResponse(`Review not found with id of ${req.params.id}`, 404));
  }

  review.isApproved = req.body.isApproved;
  review.isFlagged = false;
  
  if (!req.body.isApproved) {
    review.flagReason = req.body.reason || review.flagReason;
  }

  await review.save();

  res.status(200).json({
    success: true,
    data: review,
    message: req.body.isApproved ? 'Review disetujui' : 'Review ditolak'
  });
});