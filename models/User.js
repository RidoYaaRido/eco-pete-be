// models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Nama harus diisi'],
    trim: true,
    maxlength: [50, 'Nama maksimal 50 karakter']
  },
  email: {
    type: String,
    required: [true, 'Email harus diisi'],
    unique: true,
    lowercase: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Format email tidak valid'
    ]
  },
  password: {
    type: String,
    required: [true, 'Password harus diisi'],
    minlength: [6, 'Password minimal 6 karakter'],
    select: false // Tidak akan muncul di query default
  },
  phone: {
    type: String,
    required: [true, 'Nomor telepon harus diisi'],
    match: [/^(\+62|62|0)[0-9]{9,12}$/, 'Format nomor telepon tidak valid']
  },
  role: {
    type: String,
    enum: ['public', 'mitra', 'admin'],
    default: 'public'
  },
  address: {
    street: String,
    city: String,
    province: String,
    postalCode: String,
    coordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        index: '2dsphere'
      }
    }
  },
  photo: {
    type: String,
    default: 'default-avatar.jpg'
  },
  // Khusus untuk Mitra
  businessInfo: {
    businessName: String,
    businessType: {
      type: String,
      enum: ['bank_sampah', 'pengepul', 'jasa_angkut']
    },
    operatingHours: {
      open: String,
      close: String,
      days: [String]
    },
    acceptedWasteTypes: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WasteCategory'
    }],
    pricing: mongoose.Schema.Types.Mixed,
    isVerified: {
      type: Boolean,
      default: false
    },
    verificationDocuments: [String]
  },
  // Statistik & Gamifikasi
  points: {
    type: Number,
    default: 0
  },
  totalWasteCollected: {
    type: Number,
    default: 0 // dalam kg
  },
  badge: {
    type: String,
    enum: ['bronze', 'silver', 'gold', 'platinum'],
    default: 'bronze'
  },
  // Notifikasi preferences
  notifications: {
    email: {
      type: Boolean,
      default: true
    },
    push: {
      type: Boolean,
      default: true
    },
    whatsapp: {
      type: Boolean,
      default: false
    }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  resetPasswordToken: String,
  resetPasswordExpire: Date
}, {
  timestamps: true,
  // CRITICAL: Enable virtuals untuk toJSON dan toObject
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// CRITICAL: Virtual untuk id (convert _id ke id)
// Ini penting agar req.user.id bisa diakses di controller
UserSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

// Encrypt password sebelum save
UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    next();
  }
  
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Method untuk generate JWT token
UserSchema.methods.getSignedJwtToken = function() {
  return jwt.sign(
    { id: this._id, role: this.role }, 
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );
};

// Method untuk compare password
UserSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Method untuk update points dan badge
UserSchema.methods.addPoints = async function(points) {
  this.points += points;
  
  // Update badge berdasarkan points
  if (this.points >= 10000) {
    this.badge = 'platinum';
  } else if (this.points >= 5000) {
    this.badge = 'gold';
  } else if (this.points >= 1000) {
    this.badge = 'silver';
  }
  
  await this.save();
  return this.points;
};

module.exports = mongoose.model('User', UserSchema);