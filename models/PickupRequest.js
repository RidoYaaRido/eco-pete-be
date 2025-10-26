const mongoose = require('mongoose');

const PickupRequestSchema = new mongoose.Schema({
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
  wasteItems: [{
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WasteCategory',
      required: true
    },
    estimatedWeight: {
      type: Number,
      required: true,
      min: 0
    },
    actualWeight: Number,
    unit: {
      type: String,
      enum: ['kg', 'pcs', 'bundle'],
      default: 'kg'
    },
    pricePerUnit: Number,
    totalPrice: Number,
    notes: String
  }],
  pickupAddress: {
    street: {
      type: String,
      required: true
    },
    city: String,
    province: String,
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    },
    notes: String // Patokan/petunjuk alamat
  },
  scheduledDate: {
    type: Date,
    required: [true, 'Tanggal penjemputan harus diisi']
  },
  timeSlot: {
    type: String,
    enum: ['morning', 'afternoon', 'evening'],
    required: true
  },
  status: {
    type: String,
    enum: [
      'pending',      // Menunggu konfirmasi mitra
      'confirmed',    // Dikonfirmasi mitra
      'on_the_way',   // Driver dalam perjalanan
      'completed',    // Selesai dijemput
      'cancelled'     // Dibatalkan
    ],
    default: 'pending'
  },
  assignedDriver: {
    name: String,
    phone: String,
    vehicleNumber: String
  },
  // Tracking
  statusHistory: [{
    status: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    notes: String,
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  // Payment & Points
  totalAmount: {
    type: Number,
    default: 0
  },
  pointsEarned: {
    type: Number,
    default: 0
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'transfer', 'points'],
    default: 'cash'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed'],
    default: 'pending'
  },
  // Photos & Evidence
  beforePhotos: [String],
  afterPhotos: [String],
  // Rating & Review (filled after completion)
  userRating: {
    type: Number,
    min: 1,
    max: 5
  },
  userReview: String,
  // Cancellation
  cancellationReason: String,
  cancelledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  cancelledAt: Date,
  // Metadata
  estimatedDistance: Number, // dalam km
  estimatedDuration: Number, // dalam menit
  actualPickupTime: Date,
  completedAt: Date
}, {
  timestamps: true
});

// Indexes
PickupRequestSchema.index({ user: 1, status: 1 });
PickupRequestSchema.index({ location: 1, status: 1 });
PickupRequestSchema.index({ scheduledDate: 1 });

// Method untuk calculate points
PickupRequestSchema.methods.calculatePoints = function() {
  let points = 0;
  this.wasteItems.forEach(item => {
    points += Math.floor((item.actualWeight || item.estimatedWeight) * 10);
  });
  return points;
};

// Method untuk update status
PickupRequestSchema.methods.updateStatus = async function(newStatus, userId, notes) {
  this.status = newStatus;
  this.statusHistory.push({
    status: newStatus,
    timestamp: new Date(),
    notes: notes || '',
    updatedBy: userId
  });
  
  if (newStatus === 'completed') {
    this.completedAt = new Date();
    this.pointsEarned = this.calculatePoints();
  }
  
  if (newStatus === 'cancelled') {
    this.cancelledAt = new Date();
    this.cancelledBy = userId;
  }
  
  await this.save();
};

// Pre-save middleware untuk calculate total amount
PickupRequestSchema.pre('save', function(next) {
  if (this.isModified('wasteItems')) {
    let total = 0;
    this.wasteItems.forEach(item => {
      if (item.pricePerUnit && item.actualWeight) {
        item.totalPrice = item.pricePerUnit * item.actualWeight;
        total += item.totalPrice;
      }
    });
    this.totalAmount = total;
  }
  next();
});

module.exports = mongoose.model('PickupRequest', PickupRequestSchema);