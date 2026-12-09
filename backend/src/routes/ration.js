const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

async function ensureRation(conn, customerId) {
  const [rows] = await conn.query('SELECT * FROM my_ration WHERE customer_id = ?', [customerId]);
  if (rows.length) return rows[0];
  const [ins] = await conn.query(
    `INSERT INTO my_ration (customer_id, name) VALUES (?, 'My Monthly Ration')`,
    [customerId]
  );
  const [created] = await conn.query('SELECT * FROM my_ration WHERE id = ?', [ins.insertId]);
  return created[0];
}

async function fetchRationWithItems(customerId) {
  const ration = await ensureRation(pool, customerId);
  const [items] = await pool.query(
    `SELECT
       mri.id AS ration_item_id,
       mri.quantity,
       mri.updated_at AS saved_at,
       p.id AS product_id,
       p.name,
       p.name_hi,
       p.brand,
       p.price,
       p.mrp,
       p.gst_rate,
       p.pack_quantity,
       p.unit,
       p.stock_quantity,
       p.image_url,
       p.is_active,
       p.is_pds_item,
       p.shop_id,
       c.name AS category_name,
       s.shop_name,
       s.shop_type,
       s.approval_status,
       s.is_active AS shop_active
     FROM my_ration_items mri
     JOIN products p ON p.id = mri.product_id
     JOIN categories c ON c.id = p.category_id
     JOIN shops s ON s.id = p.shop_id
     WHERE mri.ration_id = ?
     ORDER BY mri.created_at DESC`,
    [ration.id]
  );

  const enriched = items.map((item) => {
    const available =
      item.is_active === 1 &&
      item.shop_active === 1 &&
      item.approval_status === 'approved' &&
      Number(item.stock_quantity) > 0;
    const stockWarning = !available
      ? 'Out of stock or currently unavailable'
      : Number(item.stock_quantity) < Number(item.quantity)
        ? `Only ${item.stock_quantity} left in stock (saved qty: ${item.quantity})`
        : null;

    return {
      ...item,
      id: item.product_id, // Keep compatible with ProductCard/CartContext product object
      price: Number(item.price),
      mrp: Number(item.mrp || item.price),
      gst_rate: Number(item.gst_rate || 0),
      stock_quantity: Number(item.stock_quantity || 0),
      quantity: Number(item.quantity),
      line_total: Number((Number(item.price) * Number(item.quantity)).toFixed(2)),
      is_available: available,
      warning: stockWarning,
    };
  });

  const totalEstimate = Number(
    enriched.reduce((sum, i) => sum + (i.is_available ? i.line_total : 0), 0).toFixed(2)
  );
  const warnings = enriched.filter((i) => i.warning).map((i) => ({
    product_id: i.product_id,
    name: i.name,
    warning: i.warning,
  }));

  return { ration, items: enriched, total_estimate: totalEstimate, warnings };
}

// GET /api/ration - Fetch customer's saved My Ration list with live catalog prices & stock
router.get('/', async (req, res) => {
  try {
    const data = await fetchRationWithItems(req.user.id);
    res.json(data);
  } catch (err) {
    console.error('Get ration error:', err);
    res.status(500).json({ message: 'Failed to load My Ration list' });
  }
});

// POST /api/ration/items - Add or update product in My Ration
router.post('/items', async (req, res) => {
  try {
    const { product_id, quantity = 1 } = req.body;
    const qty = Number(quantity);
    if (!product_id || !Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Valid product and positive quantity are required' });
    }

    const [prods] = await pool.query('SELECT id, name FROM products WHERE id = ? AND is_active = 1', [Number(product_id)]);
    if (!prods.length) {
      return res.status(404).json({ message: 'Product not found in catalog' });
    }

    const ration = await ensureRation(pool, req.user.id);
    await pool.query(
      `INSERT INTO my_ration_items (ration_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [ration.id, Number(product_id), qty]
    );

    const data = await fetchRationWithItems(req.user.id);
    res.status(201).json({ message: `${prods[0].name} saved to My Ration`, ...data });
  } catch (err) {
    console.error('Add ration item error:', err);
    res.status(500).json({ message: 'Failed to add product to My Ration' });
  }
});

// PUT /api/ration/items/:id - Update quantity of a saved ration item
router.put('/items/:id', async (req, res) => {
  try {
    const rationItemId = Number(req.params.id);
    const qty = Number(req.body.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Quantity must be at least 1' });
    }

    const ration = await ensureRation(pool, req.user.id);
    const [result] = await pool.query(
      'UPDATE my_ration_items SET quantity = ? WHERE id = ? AND ration_id = ?',
      [qty, rationItemId, ration.id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Saved ration item not found' });
    }

    const data = await fetchRationWithItems(req.user.id);
    res.json({ message: 'Quantity updated', ...data });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update quantity' });
  }
});

// DELETE /api/ration/items/:id - Remove item from My Ration
router.delete('/items/:id', async (req, res) => {
  try {
    const rationItemId = Number(req.params.id);
    const ration = await ensureRation(pool, req.user.id);
    const [result] = await pool.query(
      'DELETE FROM my_ration_items WHERE id = ? AND ration_id = ?',
      [rationItemId, ration.id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Saved ration item not found' });
    }

    const data = await fetchRationWithItems(req.user.id);
    res.json({ message: 'Product removed from My Ration', ...data });
  } catch (err) {
    res.status(500).json({ message: 'Failed to remove item' });
  }
});

module.exports = router;
