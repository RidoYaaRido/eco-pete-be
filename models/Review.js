const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  location: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Location',
    required: true
  },
  pickupRequest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PickupRequest'
  },
  rating: {
    type: Number,
    required: [true, 'Rating harus diisi'],
    min: 1,
    max: 5
  },
  // Breakdown rating (opsional)
  ratingBreakdown: {
    service: { type: Number, min: 1, max: 5 },
    cleanliness: { type: Number, min: 1, max: 5 },
    pricing: { type: Number, min: 1, max: 5 },
    responsiveness: { type: Number, min: 1, max: 5 }
  },
  comment: {
    type: String,
    maxlength: [500, 'Komentar maksimal 500 karakter']
  },
  photos: [String],
  // Helpful votes
  helpfulCount: {
    type: Number,
    default: 0
  },
  helpfulVotes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    isHelpful: Boolean
  }],
  // Response dari mitra
  response: {
    text: String,
    respondedAt: Date,
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  // Moderation
  isApproved: {
    type: Boolean,
    default: true
  },
  isFlagged: {
    type: Boolean,
    default: false
  },
  flagReason: String
}, {
  timestamps: true
});

// Indexes
ReviewSchema.index({ location: 1, rating: -1 });
ReviewSchema.index({ user: 1 });

// Prevent duplicate review per pickup request
ReviewSchema.index({ user: 1, pickupRequest: 1 }, { unique: true, sparse: true });

// Static method untuk calculate average rating
ReviewSchema.statics.calculateAverageRating = async function(locationId) {
  const stats = await this.aggregate([
    {
      $match: { location: locationId, isApproved: true }
    },
    {
      $group: {
        _id: '$location',
        averageRating: { $avg: '$rating' },
        count: { $sum: 1 }
      }
    }
  ]);

  if (stats.length > 0) {
    await this.model('Location').findByIdAndUpdate(locationId, {
      'rating.average': Math.round(stats[0].averageRating * 10) / 10,
      'rating.count': stats[0].count
    });
  } else {
    await this.model('Location').findByIdAndUpdate(locationId, {
      'rating.average': 0,
      'rating.count': 0
    });
  }
};

// Update average rating setelah save
ReviewSchema.post('save', function() {
  this.constructor.calculateAverageRating(this.location);
});

// Update average rating setelah remove
ReviewSchema.post('remove', function() {
  this.constructor.calculateAverageRating(this.location);
});

module.exports = mongoose.model('Review', ReviewSchema);