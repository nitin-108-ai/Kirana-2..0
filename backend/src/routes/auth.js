const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const {
  isValidIndianMobile,
  isValidIndianPincode,
  isValidEmail,
  isValidGSTIN,
} = require('../utils/validators');

const router = express.Router();

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

router.post('/register', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      full_name,
      mobile,
      email,
      password,
      address,
      state,
      city,
      pincode,
      ration_card_number,
      role = 'customer',
      shop_name,
      shop_name_hi,
      shop_type = 'private_kirana',
      gstin,
      license_number,
      upi_id,
    } = req.body;

    if (!full_name || !mobile || !email || !password || !address || !state || !city || !pincode) {
      return res.status(400).json({ message: 'All required fields must be filled' });
    }
    if (!isValidIndianMobile(mobile)) {
      return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number (starting with 6-9)' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Enter a valid email address' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (!isValidIndianPincode(pincode)) {
      return res.status(400).json({ message: 'Enter a valid 6-digit Indian PIN code' });
    }

    const allowedRole = role === 'shopkeeper' ? 'shopkeeper' : 'customer';

    if (allowedRole === 'shopkeeper') {
      if (!shop_name) {
        return res.status(400).json({ message: 'Shop name is required for shopkeeper registration' });
      }
      if (gstin && !isValidGSTIN(gstin)) {
        return res.status(400).json({ message: 'Enter a valid 15-character Indian GSTIN' });
      }
    }

    const [existing] = await conn.query(
      'SELECT id FROM users WHERE email = ? OR mobile = ?',
      [email.trim().toLowerCase(), mobile.trim()]
    );
    if (existing.length) {
      return res.status(409).json({ message: 'Email or mobile number is already registered' });
    }

    await conn.beginTransaction();
    const password_hash = await bcrypt.hash(password, 10);

    const [userRes] = await conn.query(
      `INSERT INTO users (full_name, mobile, email, password_hash, role, address, state, city, pincode, ration_card_number)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        full_name.trim(),
        mobile.trim(),
        email.trim().toLowerCase(),
        password_hash,
        allowedRole,
        address.trim(),
        state.trim(),
        city.trim(),
        pincode.trim(),
        ration_card_number ? ration_card_number.trim() : null,
      ]
    );

    let shop = null;
    if (allowedRole === 'shopkeeper') {
      const validShopType = shop_type === 'govt_pds_ration' ? 'govt_pds_ration' : 'private_kirana';
      const [shopRes] = await conn.query(
        `INSERT INTO shops (user_id, shop_name, shop_name_hi, shop_type, gstin, license_number, upi_id, phone, address, state, city, pincode, approval_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          userRes.insertId,
          shop_name.trim(),
          shop_name_hi ? shop_name_hi.trim() : null,
          validShopType,
          gstin ? gstin.trim().toUpperCase() : null,
          license_number ? license_number.trim() : null,
          upi_id ? upi_id.trim() : `${mobile.trim()}@upi`,
          mobile.trim(),
          address.trim(),
          state.trim(),
          city.trim(),
          pincode.trim(),
        ]
      );
      const [shopRows] = await conn.query('SELECT * FROM shops WHERE id = ?', [shopRes.insertId]);
      shop = shopRows[0];
    } else {
      await conn.query(
        `INSERT INTO customer_credit (customer_id, token_balance, total_tokens_earned, total_tokens_redeemed, is_credit_eligible, credit_limit, outstanding_amount, total_paid)
         VALUES (?, 0, 0, 0, 0, 300.00, 0.00, 0.00)`,
        [userRes.insertId]
      );
      await conn.query(
        `INSERT INTO customer_addresses (user_id, label, recipient_name, mobile, address_line, city, state, pincode, is_default)
         VALUES (?, 'Home', ?, ?, ?, ?, ?, ?, 1)`,
        [
          userRes.insertId,
          full_name.trim(),
          mobile.trim(),
          address.trim(),
          city.trim(),
          state.trim(),
          pincode.trim(),
        ]
      );
    }

    await conn.commit();

    const [userRows] = await conn.query(
      'SELECT id, full_name, mobile, email, role, address, state, city, pincode, ration_card_number, profile_photo, date_of_birth, is_blocked FROM users WHERE id = ?',
      [userRes.insertId]
    );
    const user = userRows[0];
    const token = signToken(user);

    res.status(201).json({
      message:
        allowedRole === 'shopkeeper'
          ? 'Shopkeeper registered! Your shop is pending admin approval.'
          : 'Registration successful!',
      token,
      user,
      shop,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Register error:', err);
    res.status(500).json({ message: 'Registration failed' });
  } finally {
    conn.release();
  }
});

router.post('/login', async (req, res) => {
  try {
    const { identifier, email, mobile, password } = req.body;
    const loginId = (identifier || email || mobile || '').trim();

    if (!loginId || !password) {
      return res.status(400).json({ message: 'Email/Mobile and password are required' });
    }

    const [rows] = await pool.query(
      'SELECT * FROM users WHERE email = ? OR mobile = ?',
      [loginId.toLowerCase(), loginId]
    );
    if (!rows.length) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const userRow = rows[0];
    if (userRow.is_blocked) {
      return res.status(403).json({ message: 'Your account is blocked by admin' });
    }

    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    let shop = null;
    if (userRow.role === 'shopkeeper') {
      const [shopRows] = await pool.query('SELECT * FROM shops WHERE user_id = ?', [userRow.id]);
      shop = shopRows[0] || null;
    }

    const user = {
      id: userRow.id,
      full_name: userRow.full_name,
      mobile: userRow.mobile,
      email: userRow.email,
      role: userRow.role,
      address: userRow.address,
      state: userRow.state,
      city: userRow.city,
      pincode: userRow.pincode,
      ration_card_number: userRow.ration_card_number,
      profile_photo: userRow.profile_photo,
      date_of_birth: userRow.date_of_birth,
    };

    const token = signToken(user);
    res.json({ token, user, shop });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Login failed' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    let shop = null;
    if (req.user.role === 'shopkeeper') {
      const [shopRows] = await pool.query('SELECT * FROM shops WHERE user_id = ?', [req.user.id]);
      shop = shopRows[0] || null;
    }
    res.json({ user: req.user, shop });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load profile' });
  }
});

router.put('/profile', authenticate, async (req, res) => {
  try {
    const { full_name, address, state, city, pincode, ration_card_number } = req.body;
    if (pincode && !isValidIndianPincode(pincode)) {
      return res.status(400).json({ message: 'Enter a valid 6-digit Indian PIN code' });
    }
    await pool.query(
      `UPDATE users SET full_name = ?, address = ?, state = ?, city = ?, pincode = ?, ration_card_number = ? WHERE id = ?`,
      [
        full_name || req.user.full_name,
        address || req.user.address,
        state || req.user.state,
        city || req.user.city,
        pincode || req.user.pincode,
        ration_card_number !== undefined ? ration_card_number : req.user.ration_card_number,
        req.user.id,
      ]
    );
    const [rows] = await pool.query(
      'SELECT id, full_name, mobile, email, role, address, state, city, pincode, ration_card_number FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ user: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

module.exports = router;
