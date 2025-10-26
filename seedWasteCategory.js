// scripts/seedWasteCategories.js
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const colors = require('colors');

// Load env vars
dotenv.config();

// Load models
const WasteCategory = require('../models/WasteCategory');

// Connect to DB
mongoose.connect(process.env.MONGO_URI);

const wasteCategories = [
  {
    name: 'Plastik',
    description: 'Botol plastik, kemasan, kantong plastik',
    icon: 'plastic-icon.svg',
    color: '#2196F3',
    subcategories: [
      { name: 'Botol PET', averagePrice: 3000 },
      { name: 'Plastik Keras', averagePrice: 2500 },
      { name: 'Plastik Lembek', averagePrice: 1500 }
    ],
    recyclingProcess: 'Plastik dicuci, dipilah, dan didaur ulang menjadi produk baru',
    environmentalImpact: 'Plastik membutuhkan ratusan tahun untuk terurai',
    tips: [
      'Cuci dan keringkan plastik sebelum didaur ulang',
      'Pisahkan berdasarkan jenis plastik',
      'Hindari plastik yang terkontaminasi makanan'
    ]
  },
  {
    name: 'Kertas',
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
    description: 'Minyak goreng bekas',
    icon: 'oil-icon.svg',
    color: '#FFC107',
    subcategories: [
      { name: 'Minyak Jelantah', averagePrice: 2000 }
    ],
    recyclingProcess: 'Diolah menjadi biodiesel atau sabun',
    environmentalImpact: 'Minyak jelantah mencemari air jika dibuang sembarangan',
    tips: [
      'Saring terlebih dahulu',
      'Simpan dalam wadah tertutup',
      'Jangan campur dengan air'
    ]
  }
];

const seedData = async () => {
  try {
    // Clear existing data
    await WasteCategory.deleteMany();
    console.log('Existing waste categories cleared'.red.inverse);

    // Insert new data
    await WasteCategory.insertMany(wasteCategories);
    console.log(`${wasteCategories.length} waste categories added`.green.inverse);

    process.exit(0);
  } catch (error) {
    console.error(`Error: ${error.message}`.red.bold);
    process.exit(1);
  }
};

seedData();