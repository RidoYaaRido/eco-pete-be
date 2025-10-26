const express = require('express');
const dotenv = require('dotenv');
require('colors');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/error');

// Load env vars
dotenv.config();

// Connect to database
connectDB();

// ============================================
// PENTING: Register semua models SEBELUM routes
// ============================================
console.log('Registering models...'.magenta);

// Import models (urutannya penting - model yang tidak dependent duluan)
require('./models/User');
require('./models/WasteCategory');  // <-- INI YANG MISSING!
require('./models/Location');
require('./models/PickupRequest');
require('./models/Review');

console.log('Models registered.'.green);
// ============================================

// Route files
console.log('Loading routes...'.magenta);
const authRoutes = require('./routes/authRoutes');
const locationRoutes = require('./routes/locationRoutes');
const pickupRoutes = require('./routes/pickupRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
console.log('Routes loaded.'.green);

const app = express();

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Enable CORS
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true
}));

// Security headers
app.use(helmet());

// Compression middleware
app.use(compression());

// Dev logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'development' ? 5000 : 100,
  message: 'Terlalu banyak request dari IP ini, silakan coba lagi nanti'
});

if (process.env.NODE_ENV !== 'development') {
  app.use('/api/', limiter);
  console.log('Rate limiting enabled for production.'.cyan);
} else {
  console.log('Rate limiting disabled for development.'.yellow);
}

// Mount routers
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/locations', locationRoutes);
app.use('/api/v1/pickups', pickupRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Eco-Peta API is running',
    timestamp: new Date().toISOString()
  });
});

// Welcome route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Eco-Peta API',
    version: '1.0.0'
  });
});

// Handle 404
app.use((req, res, next) => {
  const err = new Error(`Route tidak ditemukan: ${req.originalUrl}`);
  err.status = 404;
  next(err);
});

// Error handler (must be last)
app.use(errorHandler);

//const PORT = process.env.PORT || 5000;

//const server = app.listen(PORT, () => {
  //console.log(
    //`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`.yellow.bold
  //);
//});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`.red);
  server.close(() => process.exit(1));
});

module.exports = app;