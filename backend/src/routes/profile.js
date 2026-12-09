const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { isValidIndianMobile, isValidIndianPincode, isValidEmail } = require('../utils/validators');
const { ensureCustomerCredit, formatCreditSummary } = require('../utils/loyaltyHelper');

const router = express.Router();

router.use(authenticate);

// GET /api/profile - Full customer profile + summary stats + addresses
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const [userRows] = await pool.query(
      `SELECT id, full_name, mobile, email, role, address, state, city, pincode,
              ration_card_number, profile_photo, date_of_birth, created_at
       FROM users WHERE id = ?`,
      [userId]
    );
    if (!userRows.length) return res.status(404).json({ message: 'User not found' });

    const [addresses] = await pool.query(
      'SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, updated_at DESC',
      [userId]
    );

    const [[orderCountRow]] = await pool.query(
      'SELECT COUNT(*) AS count FROM orders WHERE customer_id = ?',
      [userId]
    );
    const [[rationCountRow]] = await pool.query(
      `SELECT COUNT(mri.id) AS count
       FROM my_ration mr
       LEFT JOIN my_ration_items mri ON mri.ration_id = mr.id
       WHERE mr.customer_id = ?`,
      [userId]
    );

    const creditRow = await ensureCustomerCredit(pool, userId);
    const creditSummary = formatCreditSummary(creditRow);

    res.json({
      user: userRows[0],
      addresses,
      summary: {
        orders_count: Number(orderCountRow?.count || 0),
        ration_items_count: Number(rationCountRow?.count || 0),
        ...creditSummary,
      },
    });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ message: 'Failed to load profile' });
  }
});

// PUT /api/profile - Edit personal information
router.put('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const { full_name, mobile, email, date_of_birth, ration_card_number, address, city, state, pincode } = req.body;

    if (!full_name || !full_name.trim()) {
      return res.status(400).json({ message: 'Full name is required' });
    }
    const cleanMobile = (mobile || req.user.mobile || '').trim();
    const cleanEmail = (email || req.user.email || '').trim().toLowerCase();

    if (!isValidIndianMobile(cleanMobile)) {
      return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number (starting with 6-9)' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ message: 'Enter a valid email address' });
    }
    if (pincode && !isValidIndianPincode(pincode)) {
      return res.status(400).json({ message: 'Enter a valid 6-digit Indian PIN code' });
    }

    // Check uniqueness for mobile/email
    const [conflicts] = await pool.query(
      'SELECT id FROM users WHERE (email = ? OR mobile = ?) AND id != ?',
      [cleanEmail, cleanMobile, userId]
    );
    if (conflicts.length) {
      return res.status(409).json({ message: 'Email or mobile number is already used by another account' });
    }

    await pool.query(
      `UPDATE users SET
        full_name = ?,
        mobile = ?,
        email = ?,
        date_of_birth = ?,
        ration_card_number = ?,
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        pincode = COALESCE(?, pincode)
       WHERE id = ?`,
      [
        full_name.trim(),
        cleanMobile,
        cleanEmail,
        date_of_birth ? String(date_of_birth).slice(0, 10) : null,
        ration_card_number !== undefined ? (ration_card_number ? ration_card_number.trim() : null) : req.user.ration_card_number,
        address !== undefined ? address.trim() : null,
        city !== undefined ? city.trim() : null,
        state !== undefined ? state.trim() : null,
        pincode !== undefined ? pincode.trim() : null,
        userId,
      ]
    );

    const [rows] = await pool.query(
      `SELECT id, full_name, mobile, email, role, address, state, city, pincode,
              ration_card_number, profile_photo, date_of_birth, created_at
       FROM users WHERE id = ?`,
      [userId]
    );

    res.json({ message: 'Profile updated successfully', user: rows[0] });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// POST /api/profile/photo - Upload profile photo
router.post('/photo', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file to upload' });
    }
    const photoUrl = `/uploads/${req.file.filename}`;
    await pool.query('UPDATE users SET profile_photo = ? WHERE id = ?', [photoUrl, req.user.id]);
    const [rows] = await pool.query(
      `SELECT id, full_name, mobile, email, role, address, state, city, pincode,
              ration_card_number, profile_photo, date_of_birth, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    res.json({ message: 'Profile photo updated', profile_photo: photoUrl, user: rows[0] });
  } catch (err) {
    console.error('Profile photo upload error:', err);
    res.status(500).json({ message: 'Failed to upload profile photo' });
  }
});

// PUT /api/profile/password - Change password (Account Settings)
router.put('/password', async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    if (String(new_password).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }
    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    const valid = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!valid) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    const nextHash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [nextHash, req.user.id]);
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to change password' });
  }
});

// GET /api/profile/addresses
router.get('/addresses', async (req, res) => {
  try {
    const [addresses] = await pool.query(
      'SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, updated_at DESC',
      [req.user.id]
    );
    res.json({ addresses });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load addresses' });
  }
});

// POST /api/profile/addresses
router.post('/addresses', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { label = 'Home', recipient_name, mobile, address_line, city, state, pincode, is_default = false } = req.body;
    const validLabel = ['Home', 'Work', 'Other'].includes(label) ? label : 'Home';
    const nameToUse = (recipient_name || req.user.full_name || '').trim();
    const mobileToUse = (mobile || req.user.mobile || '').trim();

    if (!nameToUse || !address_line?.trim() || !city?.trim() || !state?.trim()) {
      return res.status(400).json({ message: 'Recipient name, address, city, and state are required' });
    }
    if (!isValidIndianMobile(mobileToUse)) {
      return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number' });
    }
    if (!isValidIndianPincode(pincode)) {
      return res.status(400).json({ message: 'Enter a valid 6-digit Indian PIN code' });
    }

    await conn.beginTransaction();
    const [[countRow]] = await conn.query(
      'SELECT COUNT(*) AS cnt FROM customer_addresses WHERE user_id = ?',
      [req.user.id]
    );
    const makeDefault = Boolean(is_default) || Number(countRow.cnt) === 0 ? 1 : 0;
    if (makeDefault) {
      await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
      await conn.query(
        'UPDATE users SET address = ?, city = ?, state = ?, pincode = ? WHERE id = ?',
        [address_line.trim(), city.trim(), state.trim(), pincode.trim(), req.user.id]
      );
    }

    const [ins] = await conn.query(
      `INSERT INTO customer_addresses (user_id, label, recipient_name, mobile, address_line, city, state, pincode, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, validLabel, nameToUse, mobileToUse, address_line.trim(), city.trim(), state.trim(), pincode.trim(), makeDefault]
    );
    await conn.commit();

    const [rows] = await pool.query('SELECT * FROM customer_addresses WHERE id = ?', [ins.insertId]);
    res.status(201).json({ message: 'Address added successfully', address: rows[0] });
  } catch (err) {
    await conn.rollback();
    console.error('Add address error:', err);
    res.status(500).json({ message: 'Failed to add address' });
  } finally {
    conn.release();
  }
});

// PUT /api/profile/addresses/:id
router.put('/addresses/:id', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const addrId = Number(req.params.id);
    const [existing] = await conn.query(
      'SELECT * FROM customer_addresses WHERE id = ? AND user_id = ?',
      [addrId, req.user.id]
    );
    if (!existing.length) return res.status(404).json({ message: 'Address not found' });

    const { label, recipient_name, mobile, address_line, city, state, pincode, is_default } = req.body;
    const validLabel = ['Home', 'Work', 'Other'].includes(label) ? label : existing[0].label;
    const nameToUse = (recipient_name || existing[0].recipient_name).trim();
    const mobileToUse = (mobile || existing[0].mobile).trim();
    const addrToUse = (address_line || existing[0].address_line).trim();
    const cityToUse = (city || existing[0].city).trim();
    const stateToUse = (state || existing[0].state).trim();
    const pinToUse = (pincode || existing[0].pincode).trim();

    if (!isValidIndianMobile(mobileToUse)) {
      return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number' });
    }
    if (!isValidIndianPincode(pinToUse)) {
      return res.status(400).json({ message: 'Enter a valid 6-digit Indian PIN code' });
    }

    await conn.beginTransaction();
    const makeDefault = is_default !== undefined ? (is_default ? 1 : 0) : existing[0].is_default;
    if (makeDefault) {
      await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
      await conn.query(
        'UPDATE users SET address = ?, city = ?, state = ?, pincode = ? WHERE id = ?',
        [addrToUse, cityToUse, stateToUse, pinToUse, req.user.id]
      );
    }

    await conn.query(
      `UPDATE customer_addresses
       SET label = ?, recipient_name = ?, mobile = ?, address_line = ?, city = ?, state = ?, pincode = ?, is_default = ?
       WHERE id = ? AND user_id = ?`,
      [validLabel, nameToUse, mobileToUse, addrToUse, cityToUse, stateToUse, pinToUse, makeDefault, addrId, req.user.id]
    );
    await conn.commit();

    const [rows] = await pool.query('SELECT * FROM customer_addresses WHERE id = ?', [addrId]);
    res.json({ message: 'Address updated successfully', address: rows[0] });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Failed to update address' });
  } finally {
    conn.release();
  }
});

// PATCH /api/profile/addresses/:id/default
router.patch('/addresses/:id/default', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const addrId = Number(req.params.id);
    const [existing] = await conn.query(
      'SELECT * FROM customer_addresses WHERE id = ? AND user_id = ?',
      [addrId, req.user.id]
    );
    if (!existing.length) return res.status(404).json({ message: 'Address not found' });

    await conn.beginTransaction();
    await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
    await conn.query('UPDATE customer_addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [addrId, req.user.id]);
    await conn.query(
      'UPDATE users SET address = ?, city = ?, state = ?, pincode = ? WHERE id = ?',
      [existing[0].address_line, existing[0].city, existing[0].state, existing[0].pincode, req.user.id]
    );
    await conn.commit();

    res.json({ message: 'Default delivery address updated' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Failed to set default address' });
  } finally {
    conn.release();
  }
});

// DELETE /api/profile/addresses/:id
router.delete('/addresses/:id', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const addrId = Number(req.params.id);
    const [existing] = await conn.query(
      'SELECT * FROM customer_addresses WHERE id = ? AND user_id = ?',
      [addrId, req.user.id]
    );
    if (!existing.length) return res.status(404).json({ message: 'Address not found' });

    await conn.beginTransaction();
    await conn.query('DELETE FROM customer_addresses WHERE id = ? AND user_id = ?', [addrId, req.user.id]);
    if (existing[0].is_default) {
      const [remaining] = await conn.query(
        'SELECT id FROM customer_addresses WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1',
        [req.user.id]
      );
      if (remaining.length) {
        await conn.query('UPDATE customer_addresses SET is_default = 1 WHERE id = ?', [remaining[0].id]);
      }
    }
    await conn.commit();
    res.json({ message: 'Address deleted successfully' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: 'Failed to delete address' });
  } finally {
    conn.release();
  }
});

module.exports = router;
