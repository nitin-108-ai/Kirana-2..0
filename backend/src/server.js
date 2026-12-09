const express = require('express');
const cors = require('cors');
const fs = require('fs');
const os = require('os');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const shopkeeperRoutes = require('./routes/shopkeeper');
const adminRoutes = require('./routes/admin');
const complaintRoutes = require('./routes/complaints');
const profileRoutes = require('./routes/profile');
const loyaltyRoutes = require('./routes/loyalty');
const rationRoutes = require('./routes/ration');
const pool = require('./config/db');
const { runMigrations } = require('./config/migrate');
const { seedData } = require('./seed');

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const bundledUploadsDir = fs.existsSync(path.join(__dirname, '../uploads'))
  ? path.join(__dirname, '../uploads')
  : path.join(process.cwd(), 'uploads');
if (process.env.VERCEL) {
  app.use('/uploads', express.static(path.join(os.tmpdir(), 'uploads')));
}
app.use('/uploads', express.static(bundledUploadsDir));

let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await runMigrations();
      if (process.env.AUTO_SEED === 'true') {
        await seedData({ reset: false, skipMigrations: true });
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Bharat Kirana & Ration Store API',
    health: '/api/health',
  });
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'Bharat Kirana & Ration Store API', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected', message: err.message });
  }
});

// In serverless environments (e.g. Vercel), initialize schema/seed lazily once per cold start
if (process.env.VERCEL) {
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') return next();
    try {
      await ensureInitialized();
      next();
    } catch (err) {
      next(err);
    }
  });
}

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/shopkeeper', shopkeeperRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/loyalty', loyaltyRoutes);
app.use('/api/ration', rationRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Bharat Kirana & Ration API listening on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Migration failed on startup:', err);
      process.exit(1);
    });
}

module.exports = app;
