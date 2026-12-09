const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const {
  ensureCustomerCredit,
  formatCreditSummary,
  recordCreditPayment,
} = require('../utils/loyaltyHelper');

const router = express.Router();

router.use(authenticate);

// GET /api/loyalty/summary - Customer loyalty token balance, eligibility & full history
router.get('/summary', async (req, res) => {
  try {
    const customerId = req.user.id;
    const creditRow = await ensureCustomerCredit(pool, customerId);
    const summary = formatCreditSummary(creditRow);

    const [transactions] = await pool.query(
      `SELECT tt.*, o.order_number, s.shop_name
       FROM token_transactions tt
       LEFT JOIN orders o ON o.id = tt.order_id
       LEFT JOIN shops s ON s.id = tt.shop_id
       WHERE tt.customer_id = ?
       ORDER BY tt.created_at DESC, tt.id DESC`,
      [customerId]
    );

    res.json({ summary, transactions });
  } catch (err) {
    console.error('Loyalty summary error:', err);
    res.status(500).json({ message: 'Failed to load loyalty token data' });
  }
});

// GET /api/loyalty/khata - Customer My Khata (Udhari) full statement
router.get('/khata', async (req, res) => {
  try {
    const customerId = req.user.id;
    const creditRow = await ensureCustomerCredit(pool, customerId);
    const summary = formatCreditSummary(creditRow);

    const [transactions] = await pool.query(
      `SELECT ct.*, o.order_number, o.invoice_number, s.shop_name, s.address AS shop_address, s.city AS shop_city, s.pincode AS shop_pincode
       FROM credit_transactions ct
       LEFT JOIN orders o ON o.id = ct.order_id
       LEFT JOIN shops s ON s.id = ct.shop_id
       WHERE ct.customer_id = ?
       ORDER BY ct.created_at DESC, ct.id DESC`,
      [customerId]
    );

    const [payments] = await pool.query(
      `SELECT cp.*, s.shop_name, u.full_name AS recorded_by_name
       FROM credit_payments cp
       LEFT JOIN shops s ON s.id = cp.shop_id
       LEFT JOIN users u ON u.id = cp.recorded_by
       WHERE cp.customer_id = ?
       ORDER BY cp.payment_date DESC, cp.id DESC`,
      [customerId]
    );

    res.json({
      customer: {
        id: req.user.id,
        full_name: req.user.full_name,
        mobile: req.user.mobile,
        email: req.user.email,
        address: req.user.address,
        city: req.user.city,
        state: req.user.state,
        pincode: req.user.pincode,
      },
      summary,
      transactions,
      payments,
    });
  } catch (err) {
    console.error('Khata fetch error:', err);
    res.status(500).json({ message: 'Failed to load Khata account' });
  }
});

// POST /api/loyalty/khata/pay - Customer pays off udhari balance via UPI / Online
router.post('/khata/pay', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { amount, payment_mode = 'upi', notes, payment_ref } = req.body;
    const validMode = ['upi', 'online', 'cash', 'other'].includes(payment_mode) ? payment_mode : 'upi';
    const ref =
      (payment_ref && String(payment_ref).trim()) ||
      `KHPAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    await conn.beginTransaction();
    // Attach default kirana shop if customer had recent credit transaction
    const [lastDebit] = await conn.query(
      'SELECT shop_id FROM credit_transactions WHERE customer_id = ? AND shop_id IS NOT NULL ORDER BY created_at DESC LIMIT 1',
      [req.user.id]
    );
    const shopId = lastDebit.length ? lastDebit[0].shop_id : null;

    const result = await recordCreditPayment(conn, {
      customerId: req.user.id,
      shopId,
      recordedBy: req.user.id,
      amount,
      paymentMode: validMode,
      notes: notes || 'Paid online by customer',
      paymentRef: ref,
    });
    await conn.commit();

    res.status(201).json({
      message: 'Khata payment recorded successfully',
      ...result,
    });
  } catch (err) {
    await conn.rollback();
    res.status(err.status || 500).json({ message: err.message || 'Failed to record payment' });
  } finally {
    conn.release();
  }
});

module.exports = router;
