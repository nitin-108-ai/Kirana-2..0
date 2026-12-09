const express = require('express');
const pool = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

// Admin Dashboard Overview + Analytics
router.get('/dashboard', async (req, res) => {
  try {
    const [[counts]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'customer') AS total_users,
        (SELECT COUNT(*) FROM shops) AS total_shopkeepers,
        (SELECT COUNT(*) FROM shops WHERE approval_status = 'approved' AND is_active = 1) AS active_shops,
        (SELECT COUNT(*) FROM shops WHERE approval_status = 'pending') AS pending_shops,
        (SELECT COUNT(*) FROM products WHERE is_active = 1) AS total_products,
        (SELECT COUNT(*) FROM orders) AS total_orders,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status NOT IN ('cancelled', 'rejected')) AS total_revenue,
        (SELECT COUNT(*) FROM complaints WHERE status IN ('open', 'in_review')) AS open_complaints
    `);

    const [monthlySales] = await pool.query(`
      SELECT DATE_FORMAT(created_at, '%b %Y') AS month_label,
             DATE_FORMAT(created_at, '%Y-%m') AS sort_month,
             COUNT(*) AS orders_count,
             COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'rejected') THEN total_amount ELSE 0 END), 0) AS revenue
      FROM orders
      GROUP BY sort_month, month_label
      ORDER BY sort_month ASC
      LIMIT 12
    `);

    const [topProducts] = await pool.query(`
      SELECT oi.product_name, oi.product_name_hi,
             SUM(oi.quantity) AS units_sold,
             SUM(oi.line_total) AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status NOT IN ('cancelled', 'rejected')
      GROUP BY oi.product_id, oi.product_name, oi.product_name_hi
      ORDER BY units_sold DESC
      LIMIT 8
    `);

    const [userGrowth] = await pool.query(`
      SELECT DATE_FORMAT(created_at, '%b %Y') AS month_label,
             DATE_FORMAT(created_at, '%Y-%m') AS sort_month,
             COUNT(*) AS new_users
      FROM users
      WHERE role IN ('customer', 'shopkeeper')
      GROUP BY sort_month, month_label
      ORDER BY sort_month ASC
      LIMIT 12
    `);

    const [categoryRevenue] = await pool.query(`
      SELECT c.name AS category_name,
             COALESCE(SUM(oi.line_total), 0) AS revenue,
             COALESCE(SUM(oi.quantity), 0) AS units_sold
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      LEFT JOIN orders o ON o.id = oi.order_id AND o.status NOT IN ('cancelled', 'rejected')
      GROUP BY c.id, c.name
      HAVING COALESCE(SUM(oi.line_total), 0) > 0
      ORDER BY revenue DESC
      LIMIT 8
    `);

    res.json({
      stats: {
        total_users: Number(counts.total_users || 0),
        total_shopkeepers: Number(counts.total_shopkeepers || 0),
        active_shops: Number(counts.active_shops || 0),
        pending_shops: Number(counts.pending_shops || 0),
        total_products: Number(counts.total_products || 0),
        total_orders: Number(counts.total_orders || 0),
        total_revenue: Number(counts.total_revenue || 0),
        open_complaints: Number(counts.open_complaints || 0),
      },
      analytics: {
        monthly_sales: monthlySales.map((r) => ({ ...r, revenue: Number(r.revenue), orders_count: Number(r.orders_count) })),
        top_products: topProducts.map((r) => ({ ...r, units_sold: Number(r.units_sold), revenue: Number(r.revenue) })),
        user_growth: userGrowth.map((r) => ({ ...r, new_users: Number(r.new_users) })),
        category_revenue: categoryRevenue.map((r) => ({ ...r, revenue: Number(r.revenue), units_sold: Number(r.units_sold) })),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load admin dashboard' });
  }
});

// User Management
router.get('/users', async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT id, full_name, mobile, email, role, address, state, city, pincode, ration_card_number, is_blocked, created_at
       FROM users
       ORDER BY created_at DESC`
    );
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

router.put('/users/:id', async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { full_name, mobile, address, state, city, pincode, is_blocked } = req.body;
    await pool.query(
      `UPDATE users SET
        full_name = COALESCE(?, full_name),
        mobile = COALESCE(?, mobile),
        address = COALESCE(?, address),
        state = COALESCE(?, state),
        city = COALESCE(?, city),
        pincode = COALESCE(?, pincode),
        is_blocked = COALESCE(?, is_blocked)
       WHERE id = ? AND role != 'admin'`,
      [
        full_name || null,
        mobile || null,
        address || null,
        state || null,
        city || null,
        pincode || null,
        is_blocked !== undefined ? (is_blocked ? 1 : 0) : null,
        userId,
      ]
    );
    const [rows] = await pool.query(
      'SELECT id, full_name, mobile, email, role, address, state, city, pincode, is_blocked, created_at FROM users WHERE id = ?',
      [userId]
    );
    res.json({ message: 'User updated', user: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update user' });
  }
});

// Shopkeeper Management
router.get('/shopkeepers', async (req, res) => {
  try {
    const [shops] = await pool.query(
      `SELECT s.*, u.full_name AS owner_name, u.email AS owner_email, u.mobile AS owner_mobile, u.is_blocked AS owner_blocked,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.is_active = 1) AS product_count,
        (SELECT COUNT(*) FROM orders o WHERE o.shop_id = s.id) AS order_count
       FROM shops s
       JOIN users u ON u.id = s.user_id
       ORDER BY CASE s.approval_status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 WHEN 'rejected' THEN 3 ELSE 4 END, s.created_at DESC`
    );
    res.json({ shopkeepers: shops });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch shopkeepers' });
  }
});

router.patch('/shopkeepers/:id', async (req, res) => {
  try {
    const shopId = Number(req.params.id);
    const { approval_status, is_active } = req.body;
    const updates = [];
    const params = [];

    if (approval_status && ['pending', 'approved', 'rejected'].includes(approval_status)) {
      updates.push('approval_status = ?');
      params.push(approval_status);
    }
    if (is_active !== undefined) {
      updates.push('is_active = ?');
      params.push(is_active ? 1 : 0);
    }
    if (!updates.length) return res.status(400).json({ message: 'Nothing to update' });

    params.push(shopId);
    await pool.query(`UPDATE shops SET ${updates.join(', ')} WHERE id = ?`, params);
    const [rows] = await pool.query('SELECT * FROM shops WHERE id = ?', [shopId]);
    res.json({ message: 'Shopkeeper updated', shop: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update shopkeeper' });
  }
});

// Category Management
router.get('/categories', async (req, res) => {
  try {
    const [categories] = await pool.query(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
       FROM categories c ORDER BY c.display_order ASC, c.id ASC`
    );
    res.json({ categories });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch categories' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, name_hi, is_pds = 0, display_order = 99 } = req.body;
    if (!name) return res.status(400).json({ message: 'Category name is required' });
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const [resInsert] = await pool.query(
      'INSERT INTO categories (name, name_hi, slug, is_pds, display_order) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), name_hi ? name_hi.trim() : null, slug, is_pds ? 1 : 0, Number(display_order)]
    );
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [resInsert.insertId]);
    res.status(201).json({ message: 'Category created', category: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to create category (name may already exist)' });
  }
});

router.put('/categories/:id', async (req, res) => {
  try {
    const catId = Number(req.params.id);
    const { name, name_hi, is_pds, is_active, display_order } = req.body;
    await pool.query(
      `UPDATE categories SET
        name = COALESCE(?, name),
        name_hi = COALESCE(?, name_hi),
        is_pds = COALESCE(?, is_pds),
        is_active = COALESCE(?, is_active),
        display_order = COALESCE(?, display_order)
       WHERE id = ?`,
      [
        name || null,
        name_hi !== undefined ? name_hi : null,
        is_pds !== undefined ? (is_pds ? 1 : 0) : null,
        is_active !== undefined ? (is_active ? 1 : 0) : null,
        display_order !== undefined ? Number(display_order) : null,
        catId,
      ]
    );
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [catId]);
    res.json({ message: 'Category updated', category: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update category' });
  }
});

// All Products Monitoring
router.get('/products', async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.*, c.name AS category_name, s.shop_name, s.shop_type
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN shops s ON s.id = p.shop_id
       ORDER BY p.updated_at DESC`
    );
    res.json({ products });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch products' });
  }
});

router.patch('/products/:id', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const { price, is_active } = req.body;
    await pool.query(
      `UPDATE products SET
        price = COALESCE(?, price),
        is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [price !== undefined ? Number(price) : null, is_active !== undefined ? (is_active ? 1 : 0) : null, productId]
    );
    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [productId]);
    res.json({ message: 'Product listing updated', product: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update product' });
  }
});

// All Orders + Refunds Management
router.get('/orders', async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, u.full_name AS customer_name, u.mobile AS customer_account_mobile,
        s.shop_name, s.shop_type
       FROM orders o
       JOIN users u ON u.id = o.customer_id
       JOIN shops s ON s.id = o.shop_id
       ORDER BY o.created_at DESC`
    );
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

router.patch('/orders/:id', async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status, refund_status, payment_status } = req.body;
    const updates = [];
    const params = [];

    if (status) {
      updates.push('status = ?');
      params.push(status);
    }
    if (refund_status) {
      updates.push('refund_status = ?');
      params.push(refund_status);
      if (refund_status === 'refunded') {
        updates.push("payment_status = 'refunded'");
      }
    }
    if (payment_status && refund_status !== 'refunded') {
      updates.push('payment_status = ?');
      params.push(payment_status);
    }
    if (!updates.length) return res.status(400).json({ message: 'No updates provided' });

    params.push(orderId);
    await pool.query(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Order updated by admin' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update order' });
  }
});

// Complaints Management
router.get('/complaints', async (req, res) => {
  try {
    const [complaints] = await pool.query(
      `SELECT cp.*, o.order_number, o.total_amount, u.full_name AS customer_name, u.mobile AS customer_mobile, s.shop_name
       FROM complaints cp
       JOIN orders o ON o.id = cp.order_id
       JOIN users u ON u.id = cp.customer_id
       JOIN shops s ON s.id = o.shop_id
       ORDER BY CASE cp.status WHEN 'open' THEN 1 WHEN 'in_review' THEN 2 WHEN 'resolved' THEN 3 WHEN 'closed' THEN 4 ELSE 5 END, cp.created_at DESC`
    );
    res.json({ complaints });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch complaints' });
  }
});

router.patch('/complaints/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, admin_response } = req.body;
    await pool.query(
      `UPDATE complaints SET
        status = COALESCE(?, status),
        admin_response = COALESCE(?, admin_response)
       WHERE id = ?`,
      [status || null, admin_response !== undefined ? admin_response : null, id]
    );
    res.json({ message: 'Complaint updated' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update complaint' });
  }
});

module.exports = router;
