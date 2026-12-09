const express = require('express');
const pool = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const {
  formatCreditSummary,
  recordCreditPayment,
  reverseTokens,
  reverseCreditDebit,
} = require('../utils/loyaltyHelper');

const router = express.Router();

router.use(authenticate, requireRole('shopkeeper'));

// Helper to attach shop
const loadShop = async (req, res, next) => {
  try {
    const [shops] = await pool.query('SELECT * FROM shops WHERE user_id = ?', [req.user.id]);
    if (!shops.length) {
      return res.status(404).json({ message: 'Shop profile not found' });
    }
    req.shop = shops[0];
    next();
  } catch (err) {
    res.status(500).json({ message: 'Failed to load shop' });
  }
};

router.use(loadShop);

// Dashboard overview stats
router.get('/dashboard', async (req, res) => {
  try {
    const shopId = req.shop.id;

    const [[prodStats]] = await pool.query(
      `SELECT
        COUNT(*) AS total_products,
        SUM(CASE WHEN stock_quantity <= low_stock_threshold THEN 1 ELSE 0 END) AS low_stock_items,
        SUM(CASE WHEN expiry_date IS NOT NULL AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS expiring_soon
       FROM products WHERE shop_id = ? AND is_active = 1`,
      [shopId]
    );

    const [[orderStats]] = await pool.query(
      `SELECT
        COUNT(*) AS total_orders,
        SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) AS todays_orders,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders,
        COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'rejected') THEN total_amount ELSE 0 END), 0) AS total_sales
       FROM orders WHERE shop_id = ?`,
      [shopId]
    );

    const [lowStockList] = await pool.query(
      `SELECT id, name, name_hi, stock_quantity, low_stock_threshold, pack_quantity, unit, batch_number, expiry_date
       FROM products
       WHERE shop_id = ? AND is_active = 1 AND stock_quantity <= low_stock_threshold
       ORDER BY stock_quantity ASC LIMIT 10`,
      [shopId]
    );

    const [expiringList] = await pool.query(
      `SELECT id, name, name_hi, stock_quantity, batch_number, expiry_date
       FROM products
       WHERE shop_id = ? AND is_active = 1 AND expiry_date IS NOT NULL AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 45 DAY)
       ORDER BY expiry_date ASC LIMIT 10`,
      [shopId]
    );

    res.json({
      shop: req.shop,
      stats: {
        total_products: Number(prodStats.total_products || 0),
        low_stock_items: Number(prodStats.low_stock_items || 0),
        expiring_soon: Number(prodStats.expiring_soon || 0),
        total_orders: Number(orderStats.total_orders || 0),
        todays_orders: Number(orderStats.todays_orders || 0),
        pending_orders: Number(orderStats.pending_orders || 0),
        total_sales: Number(orderStats.total_sales || 0),
      },
      low_stock_list: lowStockList,
      expiring_list: expiringList,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load shopkeeper dashboard' });
  }
});

// List shopkeeper's products
router.get('/products', async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.name_hi AS category_name_hi
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.shop_id = ?
       ORDER BY p.updated_at DESC`,
      [req.shop.id]
    );
    res.json({ products });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch products' });
  }
});

// Create product (supports multipart upload or JSON)
router.post('/products', upload.single('image'), async (req, res) => {
  try {
    if (req.shop.approval_status !== 'approved') {
      return res.status(403).json({ message: 'Your shop must be approved by Admin before adding products' });
    }
    const {
      category_id,
      name,
      name_hi,
      brand,
      description,
      price,
      mrp,
      gst_rate = 5,
      pack_quantity = '1',
      unit = 'kg',
      stock_quantity = 0,
      low_stock_threshold = 10,
      batch_number,
      expiry_date,
      image_url,
      is_pds_item = 0,
    } = req.body;

    if (!category_id || !name || !price) {
      return res.status(400).json({ message: 'Category, product name, and price in ₹ are required' });
    }

    const finalImageUrl = req.file ? `/uploads/${req.file.filename}` : image_url || null;

    const [result] = await pool.query(
      `INSERT INTO products (
        shop_id, category_id, name, name_hi, brand, description,
        price, mrp, gst_rate, pack_quantity, unit,
        stock_quantity, low_stock_threshold, batch_number, expiry_date, image_url, is_pds_item
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.shop.id,
        Number(category_id),
        name.trim(),
        name_hi ? name_hi.trim() : null,
        brand ? brand.trim() : req.shop.shop_name,
        description ? description.trim() : null,
        Number(price),
        mrp ? Number(mrp) : Number(price),
        Number(gst_rate || 0),
        String(pack_quantity).trim(),
        unit,
        Number(stock_quantity || 0),
        Number(low_stock_threshold || 10),
        batch_number ? batch_number.trim() : null,
        expiry_date || null,
        finalImageUrl,
        is_pds_item === 'true' || is_pds_item === true || Number(is_pds_item) === 1 ? 1 : 0,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
    res.status(201).json({ message: 'Product added successfully', product: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to add product' });
  }
});

// Update product
router.put('/products/:id', upload.single('image'), async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const [existing] = await pool.query(
      'SELECT * FROM products WHERE id = ? AND shop_id = ?',
      [productId, req.shop.id]
    );
    if (!existing.length) {
      return res.status(404).json({ message: 'Product not found' });
    }
    const prev = existing[0];
    const b = req.body;
    const finalImageUrl = req.file
      ? `/uploads/${req.file.filename}`
      : b.image_url !== undefined
        ? b.image_url
        : prev.image_url;

    await pool.query(
      `UPDATE products SET
        category_id = ?, name = ?, name_hi = ?, brand = ?, description = ?,
        price = ?, mrp = ?, gst_rate = ?, pack_quantity = ?, unit = ?,
        stock_quantity = ?, low_stock_threshold = ?, batch_number = ?, expiry_date = ?,
        image_url = ?, is_pds_item = ?, is_active = ?
       WHERE id = ? AND shop_id = ?`,
      [
        b.category_id ? Number(b.category_id) : prev.category_id,
        b.name !== undefined ? b.name.trim() : prev.name,
        b.name_hi !== undefined ? (b.name_hi ? b.name_hi.trim() : null) : prev.name_hi,
        b.brand !== undefined ? b.brand.trim() : prev.brand,
        b.description !== undefined ? b.description : prev.description,
        b.price !== undefined ? Number(b.price) : prev.price,
        b.mrp !== undefined ? Number(b.mrp) : prev.mrp,
        b.gst_rate !== undefined ? Number(b.gst_rate) : prev.gst_rate,
        b.pack_quantity !== undefined ? String(b.pack_quantity).trim() : prev.pack_quantity,
        b.unit || prev.unit,
        b.stock_quantity !== undefined ? Number(b.stock_quantity) : prev.stock_quantity,
        b.low_stock_threshold !== undefined ? Number(b.low_stock_threshold) : prev.low_stock_threshold,
        b.batch_number !== undefined ? (b.batch_number || null) : prev.batch_number,
        b.expiry_date !== undefined ? (b.expiry_date || null) : prev.expiry_date,
        finalImageUrl,
        b.is_pds_item !== undefined ? (b.is_pds_item === 'true' || Number(b.is_pds_item) === 1 ? 1 : 0) : prev.is_pds_item,
        b.is_active !== undefined ? (b.is_active === 'false' || Number(b.is_active) === 0 ? 0 : 1) : prev.is_active,
        productId,
        req.shop.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [productId]);
    res.json({ message: 'Product updated', product: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update product' });
  }
});

// Delete product
router.delete('/products/:id', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    // Soft-delete if referenced by order_items, otherwise hard delete
    const [refs] = await pool.query('SELECT COUNT(*) AS cnt FROM order_items WHERE product_id = ?', [productId]);
    if (refs[0].cnt > 0) {
      await pool.query('UPDATE products SET is_active = 0 WHERE id = ? AND shop_id = ?', [productId, req.shop.id]);
      return res.json({ message: 'Product archived (referenced in past orders)' });
    }
    const [result] = await pool.query('DELETE FROM products WHERE id = ? AND shop_id = ?', [productId, req.shop.id]);
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json({ message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete product' });
  }
});

// Quick inventory update (stock, batch, expiry)
router.patch('/inventory/:id', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const { stock_quantity, low_stock_threshold, batch_number, expiry_date } = req.body;
    const [result] = await pool.query(
      `UPDATE products SET
        stock_quantity = COALESCE(?, stock_quantity),
        low_stock_threshold = COALESCE(?, low_stock_threshold),
        batch_number = COALESCE(?, batch_number),
        expiry_date = ?
       WHERE id = ? AND shop_id = ?`,
      [
        stock_quantity !== undefined ? Number(stock_quantity) : null,
        low_stock_threshold !== undefined ? Number(low_stock_threshold) : null,
        batch_number !== undefined ? batch_number : null,
        expiry_date !== undefined ? (expiry_date || null) : null,
        productId,
        req.shop.id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Product not found' });
    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [productId]);
    res.json({ message: 'Inventory updated', product: rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update inventory' });
  }
});

// Shopkeeper's orders
router.get('/orders', async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.customer_id
       WHERE o.shop_id = ?
       ORDER BY o.created_at DESC`,
      [req.shop.id]
    );
    if (!orders.length) return res.json({ orders: [] });

    const orderIds = orders.map((o) => o.id);
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id IN (?)', [orderIds]);
    const map = new Map();
    for (const item of items) {
      if (!map.has(item.order_id)) map.set(item.order_id, []);
      map.get(item.order_id).push(item);
    }
    res.json({ orders: orders.map((o) => ({ ...o, items: map.get(o.id) || [] })) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

// Update order status (automatically deducts stock upon confirmation!)
router.patch('/orders/:id/status', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;
    const allowed = ['confirmed', 'packed', 'out_for_delivery', 'ready_for_pickup', 'delivered', 'rejected'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    await conn.beginTransaction();

    const [orders] = await conn.query(
      'SELECT * FROM orders WHERE id = ? AND shop_id = ? FOR UPDATE',
      [orderId, req.shop.id]
    );
    if (!orders.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    const order = orders[0];

    // Deduct stock when transitioning from pending -> confirmed
    if (order.status === 'pending' && status === 'confirmed') {
      const [items] = await conn.query('SELECT product_id, quantity, product_name FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) {
        const [prodRows] = await conn.query('SELECT stock_quantity FROM products WHERE id = ? FOR UPDATE', [item.product_id]);
        if (!prodRows.length || prodRows[0].stock_quantity < item.quantity) {
          await conn.rollback();
          return res.status(400).json({
            message: `Insufficient stock for ${item.product_name} to confirm order`,
          });
        }
        await conn.query('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?', [
          item.quantity,
          item.product_id,
        ]);
      }
    }

    // Mark COD as paid upon delivery
    let paymentStatus = order.payment_status;
    let refundStatus = order.refund_status;
    if (status === 'delivered' && order.payment_method === 'cod') {
      paymentStatus = 'paid';
    }
    if (status === 'rejected' && order.payment_status === 'paid') {
      refundStatus = 'requested';
    }

    await conn.query(
      'UPDATE orders SET status = ?, payment_status = ?, refund_status = ? WHERE id = ?',
      [status, paymentStatus, refundStatus, orderId]
    );

    if (status === 'rejected' && !['rejected', 'cancelled'].includes(order.status)) {
      if (Number(order.tokens_earned || 0) > 0) {
        await reverseTokens(conn, {
          customerId: order.customer_id,
          orderId,
          shopId: order.shop_id,
          tokens: Number(order.tokens_earned),
          description: `Reversed tokens for rejected order ${order.order_number}`,
        });
      }
      if (Number(order.credit_amount_used || 0) > 0) {
        await reverseCreditDebit(conn, {
          customerId: order.customer_id,
          shopId: order.shop_id,
          orderId,
          amount: Number(order.credit_amount_used),
          transactionRef: `REJ-${order.order_number}-${Date.now().toString().slice(-4)}`,
          description: `Credit reversed for rejected order ${order.order_number}`,
        });
      }
    }

    await conn.commit();
    res.json({ message: `Order status updated to ${status}` });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: 'Failed to update order status' });
  } finally {
    conn.release();
  }
});

// Sales reports (daily, weekly, monthly, best-selling products)
router.get('/reports', async (req, res) => {
  try {
    const shopId = req.shop.id;

    const [[summary]] = await pool.query(
      `SELECT
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN total_amount ELSE 0 END), 0) AS daily_sales,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN total_amount ELSE 0 END), 0) AS weekly_sales,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN total_amount ELSE 0 END), 0) AS monthly_sales,
        COALESCE(SUM(total_amount), 0) AS total_revenue,
        COUNT(*) AS valid_orders
       FROM orders
       WHERE shop_id = ? AND status NOT IN ('cancelled', 'rejected')`,
      [shopId]
    );

    const [dailyTrend] = await pool.query(
      `SELECT DATE_FORMAT(created_at, '%d-%m-%Y') AS date_label,
              DATE(created_at) AS sort_date,
              COUNT(*) AS orders_count,
              COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
       WHERE shop_id = ? AND status NOT IN ('cancelled', 'rejected')
         AND created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
       GROUP BY sort_date, date_label
       ORDER BY sort_date ASC`,
      [shopId]
    );

    const [bestSellers] = await pool.query(
      `SELECT oi.product_id, oi.product_name, oi.product_name_hi, oi.pack_label,
              SUM(oi.quantity) AS units_sold,
              SUM(oi.line_total) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.shop_id = ? AND o.status NOT IN ('cancelled', 'rejected')
       GROUP BY oi.product_id, oi.product_name, oi.product_name_hi, oi.pack_label
       ORDER BY units_sold DESC
       LIMIT 10`,
      [shopId]
    );

    res.json({
      summary: {
        daily_sales: Number(summary.daily_sales || 0),
        weekly_sales: Number(summary.weekly_sales || 0),
        monthly_sales: Number(summary.monthly_sales || 0),
        total_revenue: Number(summary.total_revenue || 0),
        valid_orders: Number(summary.valid_orders || 0),
      },
      daily_trend: dailyTrend.map((r) => ({ ...r, revenue: Number(r.revenue) })),
      best_sellers: bestSellers.map((r) => ({
        ...r,
        units_sold: Number(r.units_sold),
        revenue: Number(r.revenue),
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to generate sales report' });
  }
});

// Helper to resolve date filter range
function resolveDateRange(preset, startDate, endDate) {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  let start = new Date(now);

  switch (preset) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      break;
    case '7d':
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      break;
    case '30d':
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
      break;
    case 'this_month':
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      break;
    case 'this_year':
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      break;
    case 'custom':
      if (startDate) {
        start = new Date(`${startDate}T00:00:00`);
      } else {
        start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      }
      if (endDate) {
        const parsedEnd = new Date(`${endDate}T23:59:59`);
        if (!Number.isNaN(parsedEnd.getTime())) {
          end.setTime(parsedEnd.getTime());
        }
      }
      break;
    default:
      // Default to this year so historical seeded orders are visible immediately
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      break;
  }

  const fmt = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  return { startStr: fmt(start), endStr: fmt(end) };
}

// Comprehensive 6-section Shopkeeper Analytics with date filters
router.get('/analytics', async (req, res) => {
  try {
    const shopId = req.shop.id;
    const {
      preset = 'this_year',
      start_date,
      end_date,
      startDate,
      endDate,
    } = req.query;
    const { startStr, endStr } = resolveDateRange(
      preset,
      start_date || startDate,
      end_date || endDate
    );

    // A. Sales Analytics (excluding cancelled and rejected orders from completed sales revenue)
    const [[salesFixed]] = await pool.query(
      `SELECT
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN total_amount ELSE 0 END), 0) AS daily_sales,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN total_amount ELSE 0 END), 0) AS weekly_sales,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN total_amount ELSE 0 END), 0) AS monthly_sales,
        COALESCE(SUM(CASE WHEN YEAR(created_at) = YEAR(CURDATE()) THEN total_amount ELSE 0 END), 0) AS yearly_sales,
        COALESCE(SUM(total_amount), 0) AS total_revenue
       FROM orders
       WHERE shop_id = ? AND status NOT IN ('cancelled', 'rejected')`,
      [shopId]
    );

    const [[filteredSales]] = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) AS filtered_revenue, COUNT(*) AS valid_orders
       FROM orders
       WHERE shop_id = ? AND status NOT IN ('cancelled', 'rejected')
         AND created_at BETWEEN ? AND ?`,
      [shopId, startStr, endStr]
    );

    const [salesTrend] = await pool.query(
      `SELECT DATE_FORMAT(created_at, '%d-%m-%Y') AS date_label,
              DATE(created_at) AS sort_date,
              COUNT(*) AS orders_count,
              COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
       WHERE shop_id = ? AND status NOT IN ('cancelled', 'rejected')
         AND created_at BETWEEN ? AND ?
       GROUP BY sort_date, date_label
       ORDER BY sort_date ASC`,
      [shopId, startStr, endStr]
    );

    // B. Order Analytics
    const [[orderCounts]] = await pool.query(
      `SELECT
        COUNT(*) AS total_orders,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS completed_orders,
        SUM(CASE WHEN status IN ('pending', 'confirmed', 'packed', 'out_for_delivery', 'ready_for_pickup') THEN 1 ELSE 0 END) AS pending_orders,
        SUM(CASE WHEN status IN ('cancelled', 'rejected') THEN 1 ELSE 0 END) AS cancelled_orders
       FROM orders
       WHERE shop_id = ? AND created_at BETWEEN ? AND ?`,
      [shopId, startStr, endStr]
    );

    const [statusBreakdown] = await pool.query(
      `SELECT status, COUNT(*) AS count
       FROM orders
       WHERE shop_id = ? AND created_at BETWEEN ? AND ?
       GROUP BY status`,
      [shopId, startStr, endStr]
    );

    // C. Product Analytics
    const [topProducts] = await pool.query(
      `SELECT oi.product_id, oi.product_name, oi.product_name_hi, oi.pack_label,
              SUM(oi.quantity) AS units_sold,
              COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.shop_id = ? AND o.status NOT IN ('cancelled', 'rejected')
         AND o.created_at BETWEEN ? AND ?
       GROUP BY oi.product_id, oi.product_name, oi.product_name_hi, oi.pack_label
       ORDER BY units_sold DESC
       LIMIT 8`,
      [shopId, startStr, endStr]
    );

    const [leastProducts] = await pool.query(
      `SELECT p.id AS product_id, p.name AS product_name, p.name_hi AS product_name_hi,
              CONCAT(p.pack_quantity, ' ', p.unit) AS pack_label,
              p.stock_quantity,
              COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END), 0) AS units_sold,
              COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.line_total ELSE 0 END), 0) AS revenue
       FROM products p
       LEFT JOIN order_items oi ON oi.product_id = p.id
       LEFT JOIN orders o ON o.id = oi.order_id
         AND o.status NOT IN ('cancelled', 'rejected')
         AND o.created_at BETWEEN ? AND ?
       WHERE p.shop_id = ? AND p.is_active = 1
       GROUP BY p.id, p.name, p.name_hi, p.pack_quantity, p.unit, p.stock_quantity
       ORDER BY units_sold ASC, p.name ASC
       LIMIT 8`,
      [startStr, endStr, shopId]
    );

    const [categorySales] = await pool.query(
      `SELECT c.name AS category_name,
              COALESCE(SUM(oi.quantity), 0) AS units_sold,
              COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE o.shop_id = ? AND o.status NOT IN ('cancelled', 'rejected')
         AND o.created_at BETWEEN ? AND ?
       GROUP BY c.id, c.name
       ORDER BY revenue DESC`,
      [shopId, startStr, endStr]
    );

    const [stockSummary] = await pool.query(
      `SELECT id, name, name_hi, pack_quantity, unit, stock_quantity, low_stock_threshold, price, batch_number, expiry_date
       FROM products
       WHERE shop_id = ? AND is_active = 1
       ORDER BY stock_quantity ASC`,
      [shopId]
    );
    const lowStockProducts = stockSummary.filter((p) => Number(p.stock_quantity) <= Number(p.low_stock_threshold));

    // D. Customer Analytics
    const [customerFreq] = await pool.query(
      `SELECT u.id, u.full_name, u.mobile, u.email, u.created_at AS joined_at,
              COUNT(o.id) AS orders_count,
              COALESCE(SUM(CASE WHEN o.status NOT IN ('cancelled', 'rejected') THEN o.total_amount ELSE 0 END), 0) AS total_spent,
              MAX(o.created_at) AS last_order_at
       FROM users u
       JOIN orders o ON o.customer_id = u.id
       WHERE o.shop_id = ? AND o.created_at BETWEEN ? AND ?
       GROUP BY u.id, u.full_name, u.mobile, u.email, u.created_at
       ORDER BY orders_count DESC, total_spent DESC`,
      [shopId, startStr, endStr]
    );

    const [[newCustomersRow]] = await pool.query(
      `SELECT COUNT(*) AS count FROM users WHERE role = 'customer' AND created_at BETWEEN ? AND ?`,
      [startStr, endStr]
    );
    const activeCustomers = customerFreq.length;
    const returningCustomers = customerFreq.filter((c) => Number(c.orders_count) > 1).length;

    // E. Khata Analytics
    const [[khataAgg]] = await pool.query(
      `SELECT
        COALESCE(SUM(outstanding_amount), 0) AS total_outstanding,
        COALESCE(SUM(total_paid), 0) AS total_recovered
       FROM customer_credit`
    );

    const [khataBalances] = await pool.query(
      `SELECT u.id AS customer_id, u.full_name, u.mobile, u.email,
              COALESCE(cc.token_balance, 0) AS token_balance,
              COALESCE(cc.is_credit_eligible, 0) AS is_credit_eligible,
              COALESCE(cc.credit_limit, 300) AS credit_limit,
              COALESCE(cc.outstanding_amount, 0) AS outstanding_amount,
              COALESCE(cc.total_paid, 0) AS total_paid
       FROM users u
       LEFT JOIN customer_credit cc ON cc.customer_id = u.id
       WHERE u.role = 'customer'
       ORDER BY COALESCE(cc.outstanding_amount, 0) DESC, u.full_name ASC`
    );

    // F. Token Analytics
    const [[tokenAgg]] = await pool.query(
      `SELECT
        COALESCE(SUM(total_tokens_earned), 0) AS total_issued,
        COALESCE(SUM(total_tokens_redeemed), 0) AS total_redeemed,
        COALESCE(SUM(token_balance), 0) AS total_active_tokens,
        COALESCE(SUM(CASE WHEN token_balance >= 500 OR is_credit_eligible = 1 THEN 1 ELSE 0 END), 0) AS eligible_customers,
        COUNT(*) AS total_customers
       FROM customer_credit`
    );

    res.json({
      filter: { preset, start_date: startStr, end_date: endStr },
      shop: req.shop,
      sales: {
        daily_sales: Number(salesFixed.daily_sales || 0),
        weekly_sales: Number(salesFixed.weekly_sales || 0),
        monthly_sales: Number(salesFixed.monthly_sales || 0),
        yearly_sales: Number(salesFixed.yearly_sales || 0),
        total_revenue: Number(salesFixed.total_revenue || 0),
        filtered_revenue: Number(filteredSales.filtered_revenue || 0),
        valid_orders: Number(filteredSales.valid_orders || 0),
        trend: salesTrend.map((r) => ({
          date_label: r.date_label,
          orders_count: Number(r.orders_count),
          revenue: Number(r.revenue),
        })),
      },
      orders: {
        total_orders: Number(orderCounts.total_orders || 0),
        completed_orders: Number(orderCounts.completed_orders || 0),
        pending_orders: Number(orderCounts.pending_orders || 0),
        cancelled_orders: Number(orderCounts.cancelled_orders || 0),
        status_breakdown: statusBreakdown.map((s) => ({ status: s.status, count: Number(s.count) })),
      },
      products: {
        top_selling: topProducts.map((p) => ({ ...p, units_sold: Number(p.units_sold), revenue: Number(p.revenue) })),
        least_selling: leastProducts.map((p) => ({ ...p, units_sold: Number(p.units_sold), revenue: Number(p.revenue) })),
        category_sales: categorySales.map((c) => ({ ...c, units_sold: Number(c.units_sold), revenue: Number(c.revenue) })),
        total_active_products: stockSummary.length,
        low_stock_count: lowStockProducts.length,
        current_stock: stockSummary,
        low_stock_products: lowStockProducts,
      },
      customers: {
        new_customers: Number(newCustomersRow?.count || 0),
        returning_customers: returningCustomers,
        active_customers: activeCustomers,
        order_frequency: customerFreq.map((c) => ({
          ...c,
          orders_count: Number(c.orders_count),
          total_spent: Number(c.total_spent),
        })),
      },
      khata: {
        total_outstanding: Number(khataAgg.total_outstanding || 0),
        total_recovered: Number(khataAgg.total_recovered || 0),
        pending_credit: Number(khataAgg.total_outstanding || 0),
        customer_balances: khataBalances.map((b) => ({
          ...b,
          ...formatCreditSummary(b),
        })),
      },
      tokens: {
        total_issued: Number(tokenAgg.total_issued || 0),
        total_redeemed: Number(tokenAgg.total_redeemed || 0),
        total_active_tokens: Number(tokenAgg.total_active_tokens || 0),
        eligible_customers: Number(tokenAgg.eligible_customers || 0),
        total_customers: Number(tokenAgg.total_customers || 0),
      },
    });
  } catch (err) {
    console.error('Shopkeeper analytics error:', err);
    res.status(500).json({ message: 'Failed to load shopkeeper analytics' });
  }
});

// Customer-wise Loyalty Tokens & Khata Credit Management
router.get('/customers-credit', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id AS customer_id, u.full_name, u.mobile, u.email, u.city, u.pincode,
              COALESCE(cc.token_balance, 0) AS token_balance,
              COALESCE(cc.total_tokens_earned, 0) AS total_tokens_earned,
              COALESCE(cc.total_tokens_redeemed, 0) AS total_tokens_redeemed,
              COALESCE(cc.is_credit_eligible, 0) AS is_credit_eligible,
              COALESCE(cc.credit_limit, 300.00) AS credit_limit,
              COALESCE(cc.outstanding_amount, 0.00) AS outstanding_amount,
              COALESCE(cc.total_paid, 0.00) AS total_paid,
              (SELECT COUNT(*) FROM orders o WHERE o.customer_id = u.id AND o.shop_id = ?) AS shop_orders_count
       FROM users u
       LEFT JOIN customer_credit cc ON cc.customer_id = u.id
       WHERE u.role = 'customer'
       ORDER BY cc.outstanding_amount DESC, cc.token_balance DESC, u.full_name ASC`,
      [req.shop.id]
    );

    const customers = rows.map((r) => ({
      customer_id: r.customer_id,
      full_name: r.full_name,
      mobile: r.mobile,
      email: r.email,
      city: r.city,
      pincode: r.pincode,
      shop_orders_count: Number(r.shop_orders_count || 0),
      ...formatCreditSummary(r),
    }));

    res.json({ customers });
  } catch (err) {
    console.error('Shopkeeper customers-credit error:', err);
    res.status(500).json({ message: 'Failed to load customer credit records' });
  }
});

// Detailed credit & token history for a specific customer
router.get('/customers-credit/:customerId', async (req, res) => {
  try {
    const customerId = Number(req.params.customerId);
    const [users] = await pool.query(
      'SELECT id, full_name, mobile, email, address, city, state, pincode FROM users WHERE id = ? AND role = ?',
      [customerId, 'customer']
    );
    if (!users.length) return res.status(404).json({ message: 'Customer not found' });

    const [creditRows] = await pool.query('SELECT * FROM customer_credit WHERE customer_id = ?', [customerId]);
    const summary = formatCreditSummary(creditRows[0] || {});

    const [creditTransactions] = await pool.query(
      `SELECT ct.*, o.order_number, s.shop_name
       FROM credit_transactions ct
       LEFT JOIN orders o ON o.id = ct.order_id
       LEFT JOIN shops s ON s.id = ct.shop_id
       WHERE ct.customer_id = ?
       ORDER BY ct.created_at DESC, ct.id DESC`,
      [customerId]
    );

    const [payments] = await pool.query(
      `SELECT cp.*, u.full_name AS recorded_by_name
       FROM credit_payments cp
       LEFT JOIN users u ON u.id = cp.recorded_by
       WHERE cp.customer_id = ?
       ORDER BY cp.payment_date DESC, cp.id DESC`,
      [customerId]
    );

    const [tokenTransactions] = await pool.query(
      `SELECT tt.*, o.order_number
       FROM token_transactions tt
       LEFT JOIN orders o ON o.id = tt.order_id
       WHERE tt.customer_id = ?
       ORDER BY tt.created_at DESC, tt.id DESC`,
      [customerId]
    );

    res.json({
      customer: users[0],
      summary,
      credit_transactions: creditTransactions,
      payments,
      token_transactions: tokenTransactions,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load customer credit details' });
  }
});

// Shopkeeper records a customer's Khata / Udhari payment
router.post('/khata/payments', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { customer_id, amount, payment_mode = 'cash', notes, payment_ref } = req.body;
    if (!customer_id) return res.status(400).json({ message: 'Customer is required' });

    const validMode = ['cash', 'upi', 'online', 'other'].includes(payment_mode) ? payment_mode : 'cash';
    const ref =
      (payment_ref && String(payment_ref).trim()) ||
      `SHPAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    await conn.beginTransaction();
    const result = await recordCreditPayment(conn, {
      customerId: Number(customer_id),
      shopId: req.shop.id,
      recordedBy: req.user.id,
      amount,
      paymentMode: validMode,
      notes: notes ? String(notes).trim() : null,
      paymentRef: ref,
    });
    await conn.commit();

    res.status(201).json({
      message: 'Customer payment recorded successfully!',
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
