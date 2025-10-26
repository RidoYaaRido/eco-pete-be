# Eco-Peta Backend API

Backend API untuk platform Eco-Peta - Platform pengelolaan limbah daur ulang berbasis komunitas yang menghubungkan rumah tangga dengan Bank Sampah dan jasa angkut limbah.

## 🚀 Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB (NoSQL)
- **Authentication:** JWT (JSON Web Tokens)
- **Security:** Helmet, CORS, Rate Limiting
- **Validation:** Express Validator

## 📁 Struktur Folder

(
eco-peta-backend/
├── config/
│   └── db.js                 # Database connection
├── controllers/
│   ├── authController.js     # Authentication logic
│   ├── locationController.js # Location CRUD
│   ├── pickupController.js   # Pickup request management
│   └── reviewController.js   # Review & rating
├── middleware/
│   ├── auth.js              # JWT verification
│   ├── error.js             # Error handler
│   └── async.js             # Async wrapper
├── models/
│   ├── User.js              # User schema
│   ├── Location.js          # Location schema
│   ├── PickupRequest.js     # Pickup request schema
│   ├── Review.js            # Review schema
│   └── WasteCategory.js     # Waste category schema
├── routes/
│   ├── authRoutes.js        # Auth endpoints
│   ├── locationRoutes.js    # Location endpoints
│   ├── pickupRoutes.js      # Pickup endpoints
│   └── reviewRoutes.js      # Review endpoints
├── utils/
│   └── errorResponse.js     # Custom error class
├── .env.example             # Environment variables template
├── server.js                # Main server file
├── seeder.js                # Database seeder
└── package.json             # Dependencies
)

## ⚙️ Installation & Setup

### 1. Clone Repository

```bash
git clone <repository-url>
cd eco-peta-backend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Setup Environment Variables

Buat file `.env` dari template `.env.example`:

```bash
cp .env.example .env
```

Edit file `.env` dan sesuaikan dengan konfigurasi Anda:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/eco-peta
JWT_SECRET=your_secret_key_here
JWT_EXPIRE=30d
CLIENT_URL=http://localhost:3000
```

### 4. Setup MongoDB

**Option A: Local MongoDB**
```bash
# Install MongoDB di sistem Anda
# Jalankan MongoDB service
mongod
```

**Option B: MongoDB Atlas (Cloud)**
1. Buat akun di [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Buat cluster baru
3. Whitelist IP address Anda
4. Dapatkan connection string dan masukkan ke `MONGO_URI`

### 5. Seed Database (Optional)

Import data kategori sampah awal:

```bash
node seeder.js -i
```

Hapus semua data:

```bash
node seeder.js -d
```

### 6. Run Server

**Development mode (with auto-reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

Server akan berjalan di `http://localhost:5000`

## 📡 API Endpoints

### Authentication

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/v1/auth/register` | Register user baru | Public |
| POST | `/api/v1/auth/login` | Login user | Public |
| GET | `/api/v1/auth/logout` | Logout user | Private |
| GET | `/api/v1/auth/me` | Get current user | Private |
| PUT | `/api/v1/auth/updatedetails` | Update user details | Private |
| PUT | `/api/v1/auth/updatepassword` | Update password | Private |
| PUT | `/api/v1/auth/updatebusiness` | Update business info | Private (Mitra) |

### Locations

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/v1/locations` | Get all locations (dengan filter) | Public |
| GET | `/api/v1/locations/:id` | Get single location | Public |
| POST | `/api/v1/locations` | Create location | Private (Mitra/Admin) |
| PUT | `/api/v1/locations/:id` | Update location | Private (Owner/Admin) |
| DELETE | `/api/v1/locations/:id` | Delete location | Private (Owner/Admin) |
| PUT | `/api/v1/locations/:id/approve` | Approve location | Private (Admin) |
| PUT | `/api/v1/locations/:id/reject` | Reject location | Private (Admin) |
| GET | `/api/v1/locations/admin/stats` | Get statistics | Private (Admin) |

### Pickup Requests

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/v1/pickups` | Get all pickups | Private |
| GET | `/api/v1/pickups/:id` | Get single pickup | Private |
| POST | `/api/v1/pickups` | Create pickup request | Private |
| GET | `/api/v1/pickups/my-requests` | Get user's pickups | Private |
| GET | `/api/v1/pickups/schedule` | Get mitra schedule | Private (Mitra) |
| GET | `/api/v1/pickups/stats` | Get statistics | Private |
| PUT | `/api/v1/pickups/:id/status` | Update status | Private (Mitra/Admin) |
| PUT | `/api/v1/pickups/:id/cancel` | Cancel pickup | Private |

### Reviews

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/v1/locations/:locationId/reviews` | Get location reviews | Public |
| GET | `/api/v1/reviews/:id` | Get single review | Public |
| POST | `/api/v1/locations/:locationId/reviews` | Add review | Private |
| PUT | `/api/v1/reviews/:id` | Update review | Private (Owner) |
| DELETE | `/api/v1/reviews/:id` | Delete review | Private (Owner/Admin) |
| PUT | `/api/v1/reviews/:id/helpful` | Mark as helpful | Private |
| PUT | `/api/v1/reviews/:id/response` | Add response | Private (Mitra) |
| PUT | `/api/v1/reviews/:id/flag` | Flag review | Private |
| PUT | `/api/v1/reviews/:id/moderate` | Moderate review | Private (Admin) |

## 🔐 Authentication

API menggunakan JWT (JSON Web Token) untuk authentication. 

### Request dengan Authentication

Sertakan token di header:

```
Authorization: Bearer <your_jwt_token>
```

### Example Request (cURL)

```bash
curl -X GET http://localhost:5000/api/v1/auth/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

## 📝 Example API Usage

### 1. Register User

```bash
POST /api/v1/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "phone": "08123456789",
  "role": "public",
  "address": {
    "street": "Jl. Sudirman No. 123",
    "city": "Jakarta",
    "province": "DKI Jakarta",
    "coordinates": {
      "coordinates": [106.8229, -6.2088]
    }
  }
}
```

### 2. Login

```bash
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

Response:
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "...",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "public",
    "points": 0,
    "badge": "bronze"
  }
}
```

### 3. Get Nearby Locations

```bash
GET /api/v1/locations?lat=-6.2088&lng=106.8229&radius=5
```

### 4. Create Pickup Request

```bash
POST /api/v1/pickups
Authorization: Bearer <token>
Content-Type: application/json

{
  "location": "location_id_here",
  "wasteItems": [
    {
      "category": "category_id_here",
      "estimatedWeight": 5,
      "unit": "kg"
    }
  ],
  "pickupAddress": {
    "street": "Jl. Gatot Subroto 45",
    "city": "Jakarta",
    "coordinates": [106.8229, -6.2088],
    "notes": "Dekat minimarket"
  },
  "scheduledDate": "2024-11-01",
  "timeSlot": "morning"
}
```

## 🧪 Testing

### Test dengan Postman

1. Import collection dari `/docs/postman_collection.json` (jika ada)
2. Set environment variable `{{base_url}}` = `http://localhost:5000/api/v1`
3. Set `{{token}}` setelah login

### Manual Testing

```bash
# Health check
curl http://localhost:5000/health

# Get all locations
curl http://localhost:5000/api/v1/locations
```

## 🔒 Security Features

- ✅ Helmet untuk security headers
- ✅ CORS enabled
- ✅ Rate limiting (100 requests per 15 minutes)
- ✅ Password hashing dengan bcrypt
- ✅ JWT authentication
- ✅ Input validation
- ✅ MongoDB injection prevention
- ✅ XSS protection

## 🐛 Error Handling

API mengembalikan error dalam format:

```json
{
  "success": false,
  "error": "Error message here"
}
```

### HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

## 🚀 Deployment

### Deploy ke Railway/Render/Heroku

1. Push code ke GitHub
2. Connect repository di platform pilihan
3. Set environment variables
4. Deploy!

### Environment Variables untuk Production

```env
NODE_ENV=production
MONGO_URI=<your_mongodb_atlas_uri>
JWT_SECRET=<strong_secret_key>
CLIENT_URL=<your_frontend_url>
```

## 📦 NPM Scripts

```bash
npm start          # Run server (production)
npm run dev        # Run with nodemon (development)
node seeder -i     # Import seed data
node seeder -d     # Delete all data
```

## 👨‍💻 Development Tips

1. **Gunakan Postman/Insomnia** untuk testing API
2. **Install MongoDB Compass** untuk melihat database secara visual
3. **Check logs** di terminal untuk debugging
4. **Gunakan Morgan** untuk request logging di development

## 📄 License

MIT License

## 👥 Contributors

- Your Name

## 📞 Support

Untuk pertanyaan dan dukungan, hubungi: support@eco-peta.com
lGrk1ga10ZlC69fQ