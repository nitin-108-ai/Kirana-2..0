const express = require('express');
const pool = require('../config/db');

const router = express.Router();

router.get('/categories', async (req, res) => {
  try {
    const [categories] = await pool.query(
      `SELECT c.*,
        (SELECT COUNT(*) FROM products p
         JOIN shops s ON s.id = p.shop_id
         WHERE p.category_id = c.id AND p.is_active = 1 AND s.approval_status = 'approved' AND s.is_active = 1) AS product_count
       FROM categories c
       WHERE c.is_active = 1
       ORDER BY c.display_order ASC, c.id ASC`
    );
    res.json({ categories });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch categories' });
  }
});

router.get('/shops', async (req, res) => {
  try {
    const [shops] = await pool.query(
      `SELECT id, shop_name, shop_name_hi, shop_type, gstin, upi_id, phone, address, city, state, pincode
       FROM shops
       WHERE approval_status = 'approved' AND is_active = 1
       ORDER BY shop_type ASC, shop_name ASC`
    );
    res.json({ shops });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch shops' });
  }
});

router.get('/', async (req, res) => {
  try {
    const { search, category_id, shop_type, shop_id, pds_only, sort } = req.query;
    const conditions = ['p.is_active = 1', "s.approval_status = 'approved'", 's.is_active = 1'];
    const params = [];

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(p.name LIKE ? OR p.name_hi LIKE ? OR p.brand LIKE ? OR c.name LIKE ? OR c.name_hi LIKE ?)');
      params.push(q, q, q, q, q);
    }
    if (category_id) {
      conditions.push('p.category_id = ?');
      params.push(Number(category_id));
    }
    if (shop_type && ['private_kirana', 'govt_pds_ration'].includes(shop_type)) {
      conditions.push('s.shop_type = ?');
      params.push(shop_type);
    }
    if (shop_id) {
      conditions.push('p.shop_id = ?');
      params.push(Number(shop_id));
    }
    if (pds_only === 'true') {
      conditions.push('p.is_pds_item = 1');
    }

    let orderBy = 'c.display_order ASC, p.id ASC';
    if (sort === 'price_asc') orderBy = 'p.price ASC';
    if (sort === 'price_desc') orderBy = 'p.price DESC';
    if (sort === 'newest') orderBy = 'p.created_at DESC';

    const [products] = await pool.query(
      `SELECT p.*,
        c.name AS category_name,
        c.name_hi AS category_name_hi,
        c.slug AS category_slug,
        c.is_pds AS category_is_pds,
        s.shop_name,
        s.shop_name_hi,
        s.shop_type,
        s.city AS shop_city,
        s.pincode AS shop_pincode,
        s.upi_id AS shop_upi_id
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN shops s ON s.id = p.shop_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY ${orderBy}`,
      params
    );

    res.json({ products });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch products' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*,
        c.name AS category_name,
        c.name_hi AS category_name_hi,
        s.shop_name,
        s.shop_type,
        s.address AS shop_address,
        s.city AS shop_city,
        s.pincode AS shop_pincode
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN shops s ON s.id = p.shop_id
       WHERE p.id = ? AND p.is_active = 1`,
      [Number(req.params.id)]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json({ product: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch product' });
  }
});

module.exports = router;
