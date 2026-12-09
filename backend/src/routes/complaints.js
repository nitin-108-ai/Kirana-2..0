const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/', async (req, res) => {
  try {
    const { order_id, subject, description } = req.body;
    const cleanSubject = String(subject || '').trim();
    const cleanDesc = String(description || '').trim();

    if (!order_id || !cleanSubject || !cleanDesc) {
      return res.status(400).json({ message: 'Order, subject, and details are all required' });
    }
    if (cleanSubject.length < 3) {
      return res.status(400).json({ message: 'Subject must be at least 3 characters' });
    }
    if (cleanDesc.length < 5) {
      return res.status(400).json({ message: 'Please provide more details (at least 5 characters)' });
    }

    const [orders] = await pool.query(
      'SELECT id FROM orders WHERE id = ? AND customer_id = ?',
      [Number(order_id), req.user.id]
    );
    if (!orders.length) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const [result] = await pool.query(
      'INSERT INTO complaints (order_id, customer_id, subject, description) VALUES (?, ?, ?, ?)',
      [Number(order_id), req.user.id, cleanSubject, cleanDesc]
    );
    const [rows] = await pool.query('SELECT * FROM complaints WHERE id = ?', [result.insertId]);
    res.status(201).json({ message: 'Your report has been submitted successfully!', complaint: rows[0] });
  } catch (err) {
    console.error('Complaint submission error:', err);
    res.status(500).json({ message: 'Failed to submit report. Please try again.' });
  }
});

router.get('/my', async (req, res) => {
  try {
    const [complaints] = await pool.query(
      `SELECT cp.*, o.order_number
       FROM complaints cp
       JOIN orders o ON o.id = cp.order_id
       WHERE cp.customer_id = ?
       ORDER BY cp.created_at DESC`,
      [req.user.id]
    );
    res.json({ complaints });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch complaints' });
  }
});

module.exports = router;
