const express = require('express');
const cors = require('cors');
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

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'Bharat Kirana & Ration Store API', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected' });
  }
});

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
runMigrations()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Bharat Kirana & Ration API listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Migration failed on startup:', err);
    process.exit(1);
  });
