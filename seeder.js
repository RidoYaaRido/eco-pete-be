const mongoose = require('mongoose');
const dotenv = require('dotenv');
require('colors'); 

// Load env vars
dotenv.config();

// Load models
const User = require('./models/User'); 
const Location = require('./models/Location');
const WasteCategory = require('./models/WasteCategory');

// --- Fungsi Koneksi Database ---
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        console.log(`MongoDB Connected: ${conn.connection.host}`.cyan.underline.bold);
    } catch (err) {
        console.error(`Error connecting to MongoDB: ${err.message}`.red.bold);
        process.exit(1);
    }
};

// Waste Categories Seed Data
const categories = [
  {
    name: 'Plastik',
    slug: 'plastik',
    description: 'Botol plastik, kemasan plastik, dll',
    icon: 'plastic-icon.svg',
    color: '#2196F3',
    subcategories: [
      { name: 'PET (Botol Minuman)', averagePrice: 3000 },
      { name: 'HDPE (Jerigen)', averagePrice: 2500 },
      { name: 'PP (Ember)', averagePrice: 2000 }
    ],
    recyclingProcess: 'Plastik dikumpulkan, dipilah, dicuci, dicacah, dan diolah menjadi pelet untuk produk baru',
    environmentalImpact: 'Mengurangi polusi laut dan tanah, menghemat minyak bumi',
    tips: [
      'Cuci dan keringkan sebelum disetor',
      'Lepaskan tutup dan label',
      'Pisahkan berdasarkan jenis plastik'
    ]
  },
  {
    name: 'Kertas',
    slug: 'kertas',
    description: 'Koran, kardus, kertas HVS',
    icon: 'paper-icon.svg',
    color: '#8D6E63',
    subcategories: [
      { name: 'Kertas Putih', averagePrice: 2000 },
      { name: 'Kardus', averagePrice: 1800 },
      { name: 'Koran', averagePrice: 1500 }
    ],
    recyclingProcess: 'Kertas dipulp dan dibuat menjadi kertas daur ulang',
    environmentalImpact: 'Daur ulang kertas mengurangi penebangan pohon',
    tips: [
      'Pastikan kertas bersih dan kering',
      'Lepaskan klip atau stapler',
      'Lipat kardus untuk menghemat ruang'
    ]
  },
  {
    name: 'Logam',
    slug: 'logam',
    description: 'Kaleng aluminium, besi, tembaga',
    icon: 'metal-icon.svg',
    color: '#607D8B',
    subcategories: [
      { name: 'Kaleng Aluminium', averagePrice: 5000 },
      { name: 'Besi', averagePrice: 3000 },
      { name: 'Tembaga', averagePrice: 50000 }
    ],
    recyclingProcess: 'Logam dilebur dan dibentuk kembali',
    environmentalImpact: 'Daur ulang logam menghemat energi hingga 95%',
    tips: [
      'Cuci kaleng sebelum didaur ulang',
      'Pisahkan jenis logam yang berbeda',
      'Lepaskan label jika memungkinkan'
    ]
  },
  {
    name: 'Kaca',
    slug: 'kaca',
    description: 'Botol kaca, pecahan kaca',
    icon: 'glass-icon.svg',
    color: '#4CAF50',
    subcategories: [
      { name: 'Botol Kaca Bening', averagePrice: 1000 },
      { name: 'Botol Kaca Berwarna', averagePrice: 800 }
    ],
    recyclingProcess: 'Kaca dihancurkan dan dilebur untuk dibuat produk baru',
    environmentalImpact: 'Kaca dapat didaur ulang tanpa batas',
    tips: [
      'Pisahkan berdasarkan warna',
      'Buang tutup dan label',
      'Hati-hati dengan pecahan'
    ]
  },
  {
    name: 'Elektronik',
    slug: 'elektronik',
    description: 'HP bekas, kabel, komponen elektronik',
    icon: 'electronic-icon.svg',
    color: '#FF9800',
    subcategories: [
      { name: 'HP Bekas', averagePrice: 50000 },
      { name: 'Kabel', averagePrice: 10000 },
      { name: 'PCB', averagePrice: 30000 }
    ],
    recyclingProcess: 'Komponen berharga diekstrak dari limbah elektronik',
    environmentalImpact: 'E-waste mengandung bahan berbahaya yang harus ditangani khusus',
    tips: [
      'Hapus data pribadi dari perangkat',
      'Jangan buang baterai sembarangan',
      'Pisahkan kabel dan aksesori'
    ]
  },
  {
    name: 'Minyak Jelantah',
    slug: 'minyak-jelantah',
    description: 'Minyak goreng bekas',
    icon: 'oil-icon.svg',
    color: '#FFC107',
    subcategories: [
      { name: 'Minyak Jelantah', averagePrice: 5000 }
    ],
    recyclingProcess: 'Disaring, dimurnikan, diolah menjadi biodiesel atau sabun',
    environmentalImpact: 'Mencegah pencemaran air, menghasilkan energi terbarukan',
    tips: [
      'Saring dari kotoran',
      'Simpan dalam botol/jerigen bersih',
      'Tutup rapat agar tidak tumpah'
    ]
  }
];

// --- Import into DB ---
const importData = async () => {
  await connectDB(); 

  try {
    // Clear existing data
    await WasteCategory.deleteMany();
    console.log('Existing waste categories cleared'.red.inverse);
    
    // Import categories
    await WasteCategory.insertMany(categories); 
    console.log(`${categories.length} waste categories imported successfully!`.green.inverse);
    
    process.exit(0);
  } catch (err) {
    console.error(`Error during import: ${err.message}`.red.bold);
    process.exit(1);
  }
};

// --- Delete data ---
const deleteData = async () => {
  await connectDB(); 
  
  try {
    // Hapus semua data
    await User.deleteMany();
    await Location.deleteMany();
    await WasteCategory.deleteMany();
    
    console.log('Data Destroyed successfully!'.red.inverse);
    process.exit(0);
  } catch (err) {
    console.error(`Error during deletion: ${err.message}`.red.bold);
    process.exit(1);
  }
};

// --- Eksekusi Script ---
if (process.argv[2] === '-i') {
  importData();
} else if (process.argv[2] === '-d') {
  deleteData();
} else {
  console.log('Usage:'.yellow);
  console.log('  node seeder.js -i   (to import waste categories)'.yellow);
  console.log('  node seeder.js -d   (to delete all data)'.yellow);
  process.exit(0);
}