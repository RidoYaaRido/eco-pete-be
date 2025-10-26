const mongoose = require('mongoose');

const WasteCategorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Nama kategori harus diisi'],
    unique: true,
    trim: true
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true
  },
  description: {
    type: String,
    maxlength: [200, 'Deskripsi maksimal 200 karakter']
  },
  icon: {
    type: String,
    default: 'recycle-icon.svg'
  },
  color: {
    type: String,
    default: '#4CAF50'
  },
  // Subcategories untuk jenis sampah lebih spesifik
  subcategories: [{
    name: String,
    averagePrice: Number // Harga rata-rata per kg
  }],
  // Informasi edukasi
  recyclingProcess: String,
  environmentalImpact: String,
  tips: [String],
  // Statistik
  totalCollected: {
    type: Number,
    default: 0 // dalam kg
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Auto-generate slug from name
WasteCategorySchema.pre('save', function(next) {
  if (this.isModified('name')) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  next();
});

module.exports = mongoose.model('WasteCategory', WasteCategorySchema);