const mongoose = require('mongoose');

const LocationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Nama lokasi harus diisi'],
    trim: true,
    maxlength: [100, 'Nama lokasi maksimal 100 karakter']
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: {
      values: ['bank_sampah', 'pengepul', 'daur_ulang'],
      message: '{VALUE} bukan tipe lokasi yang valid. Pilih: bank_sampah, pengepul, daur_ulang'
    },
    required: [true, 'Tipe lokasi harus dipilih']
  },
  description: {
    type: String,
    maxlength: [500, 'Deskripsi maksimal 500 karakter']
  },
  address: {
    street: {
      type: String,
      required: [true, 'Alamat jalan harus diisi']
    },
    city: {
      type: String,
      required: [true, 'Kota harus diisi']
    },
    province: {
      type: String,
      required: [true, 'Provinsi harus diisi']
    },
    postalCode: String,
    fullAddress: String
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: [true, 'Koordinat lokasi harus diisi'],
      validate: {
        validator: function(v) {
          return v.length === 2 && 
                 v[0] >= -180 && v[0] <= 180 && 
                 v[1] >= -90 && v[1] <= 90;
        },
        message: 'Koordinat tidak valid. Format: [longitude, latitude]'
      }
    }
  },
  contact: {
    phone: {
      type: String,
      required: [true, 'Nomor telepon harus diisi']
    },
    email: String,
    whatsapp: String
  },
  operatingHours: {
    monday: { open: String, close: String, isClosed: { type: Boolean, default: false } },
    tuesday: { open: String, close: String, isClosed: { type: Boolean, default: false } },
    wednesday: { open: String, close: String, isClosed: { type: Boolean, default: false } },
    thursday: { open: String, close: String, isClosed: { type: Boolean, default: false } },
    friday: { open: String, close: String, isClosed: { type: Boolean, default: false } },
    saturday: { open: String, close: String, isClosed: { type: Boolean, default: false } },
    sunday: { open: String, close: String, isClosed: { type: Boolean, default: false } }
  },
  acceptedWasteTypes: [{
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WasteCategory',
      required: true
    },
    pricePerKg: {
      type: Number,
      min: 0
    },
    unit: {
      type: String,
      enum: ['kg', 'pcs', 'bundle'],
      default: 'kg'
    }
  }],
  services: [{
    type: String,
    enum: ['pickup', 'dropoff', 'both']
  }],
  photos: [{
    url: String,
    caption: String
  }],
  // Statistik & Rating
  rating: {
    average: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    count: {
      type: Number,
      default: 0
    }
  },
  totalTransactions: {
    type: Number,
    default: 0
  },
  totalWasteCollected: {
    type: Number,
    default: 0 // dalam kg
  },
  // Status & Verifikasi
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationDate: Date,
  isActive: {
    type: Boolean,
    default: true
  },
  isPremium: {
    type: Boolean,
    default: false
  },
  // Untuk moderasi
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  rejectionReason: String,
  // Metadata
  views: {
    type: Number,
    default: 0
  },
  lastActivityDate: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index untuk geospatial queries
LocationSchema.index({ location: '2dsphere' });
LocationSchema.index({ type: 1, isActive: 1 });
LocationSchema.index({ 'rating.average': -1 });
LocationSchema.index({ owner: 1 });
LocationSchema.index({ status: 1 });

// Virtual untuk reviews
LocationSchema.virtual('reviews', {
  ref: 'Review',
  localField: '_id',
  foreignField: 'location',
  justOne: false
});

// Method untuk calculate distance
LocationSchema.methods.calculateDistance = function(userLng, userLat) {
  const R = 6371; // Radius bumi dalam km
  const dLat = this.toRad(userLat - this.location.coordinates[1]);
  const dLon = this.toRad(userLng - this.location.coordinates[0]);
  
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(this.toRad(this.location.coordinates[1])) * 
    Math.cos(this.toRad(userLat)) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c;
  
  return distance.toFixed(2);
};

LocationSchema.methods.toRad = function(value) {
  return value * Math.PI / 180;
};

// Static method untuk find nearby locations
LocationSchema.statics.findNearby = function(lng, lat, radius = 10) {
  return this.find({
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [lng, lat]
        },
        $maxDistance: radius * 1000 // Convert km to meters
      }
    },
    isActive: true,
    status: 'approved'
  });
};

module.exports = mongoose.model('Location', LocationSchema);