const express = require('express');
const pool = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { isValidIndianMobile, isValidIndianPincode, isValidUpiId } = require('../utils/validators');
const {
  MAX_CREDIT_LIMIT,
  calculateTokensForAmount,
  awardTokens,
  reverseTokens,
  applyCreditDebit,
  reverseCreditDebit,
} = require('../utils/loyaltyHelper');

const router = express.Router();

const generateCode = (prefix) => {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
};

// Place orders (automatically splits cart by shop_id so each Kirana/PDS shop gets its own order & GST invoice)
router.post('/', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      items,
      delivery_type = 'delivery',
      payment_method = 'cod',
      upi_id,
      upi_transaction_ref,
      delivery_address,
      delivery_city,
      delivery_state,
      delivery_pincode,
      customer_mobile,
      notes,
      credit_amount_used = 0,
      idempotency_key,
    } = req.body;

    if (!Array.isArray(items) || !items.length) {
      return res.status(400).json({ message: 'Cart cannot be empty' });
    }

    // Prevent duplicate order submissions (e.g. double click or browser back)
    if (idempotency_key && String(idempotency_key).trim()) {
      const [existingOrders] = await conn.query(
        'SELECT id, order_number, invoice_number, total_amount, payment_status, upi_transaction_ref, credit_amount_used, tokens_earned, tokens_redeemed FROM orders WHERE idempotency_key = ? AND customer_id = ?',
        [String(idempotency_key).trim(), req.user.id]
      );
      if (existingOrders.length) {
        return res.status(200).json({
          message: 'Order already placed',
          duplicate: true,
          orders: existingOrders,
        });
      }
    }

    const mobileToUse = (customer_mobile || req.user.mobile || '').trim();
    const pincodeToUse = (delivery_pincode || req.user.pincode || '').trim();
    const addressToUse = (delivery_address || req.user.address || '').trim();
    const cityToUse = (delivery_city || req.user.city || '').trim();
    const stateToUse = (delivery_state || req.user.state || '').trim();

    if (!isValidIndianMobile(mobileToUse)) {
      return res.status(400).json({ message: 'Valid 10-digit Indian mobile number is required' });
    }
    if (delivery_type === 'delivery') {
      if (!addressToUse || !cityToUse || !stateToUse) {
        return res.status(400).json({ message: 'Complete Indian delivery address is required' });
      }
      if (!isValidIndianPincode(pincodeToUse)) {
        return res.status(400).json({ message: 'Valid 6-digit Indian PIN code is required' });
      }
    }
    if (!['cod', 'upi', 'online', 'credit'].includes(payment_method)) {
      return res.status(400).json({ message: 'Invalid payment method' });
    }
    if (payment_method === 'upi' && upi_id && !isValidUpiId(upi_id)) {
      return res.status(400).json({ message: 'Invalid UPI ID format (e.g. name@upi)' });
    }

    const requestedCredit = Number(Number(credit_amount_used || 0).toFixed(2));
    if (requestedCredit < 0 || requestedCredit > MAX_CREDIT_LIMIT) {
      return res.status(400).json({
        message: `Credit amount per order must be between ₹0 and ₹${MAX_CREDIT_LIMIT.toFixed(2)}`,
      });
    }

    await conn.beginTransaction();

    // Fetch all products with lock
    const productIds = items.map((i) => Number(i.product_id));
    const [dbProducts] = await conn.query(
      `SELECT p.*, s.approval_status, s.is_active AS shop_active
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       WHERE p.id IN (?) FOR UPDATE`,
      [productIds]
    );
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    // Group items by shop_id
    const shopGroups = new Map();
    for (const item of items) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: 'Invalid item quantity' });
      }
      const prod = productMap.get(Number(item.product_id));
      if (!prod || !prod.is_active || prod.approval_status !== 'approved' || !prod.shop_active) {
        await conn.rollback();
        return res.status(400).json({ message: `Product #${item.product_id} is unavailable` });
      }
      if (prod.stock_quantity < qty) {
        await conn.rollback();
        return res.status(400).json({
          message: `Insufficient stock for ${prod.name}. Available: ${prod.stock_quantity}`,
        });
      }
      if (!shopGroups.has(prod.shop_id)) {
        shopGroups.set(prod.shop_id, []);
      }
      shopGroups.get(prod.shop_id).push({ prod, qty });
    }

    const createdOrders = [];
    let remainingRequestedCredit = requestedCredit;
    let totalTokensEarned = 0;
    let totalTokensRedeemed = 0;
    let groupIndex = 0;

    for (const [shopId, groupItems] of shopGroups.entries()) {
      let subtotal = 0;
      let totalGst = 0;

      const preparedItems = groupItems.map(({ prod, qty }) => {
        const unitPrice = Number(prod.price);
        const gstRate = Number(prod.gst_rate || 0);
        const lineTotalInclusive = unitPrice * qty;
        // Calculate taxable value + GST (Indian retail pricing includes GST or adds GST clearly)
        const lineSubtotal = Number((lineTotalInclusive / (1 + gstRate / 100)).toFixed(2));
        const lineGst = Number((lineTotalInclusive - lineSubtotal).toFixed(2));
        subtotal += lineSubtotal;
        totalGst += lineGst;
        return {
          prod,
          qty,
          unitPrice,
          gstRate,
          lineSubtotal,
          lineGst,
          lineTotal: Number(lineTotalInclusive.toFixed(2)),
        };
      });

      const cgst = Number((totalGst / 2).toFixed(2));
      const sgst = Number((totalGst - cgst).toFixed(2));
      const itemsGross = Number((subtotal + totalGst).toFixed(2));
      const deliveryCharge = delivery_type === 'delivery' && itemsGross < 500 ? 25.0 : 0.0;
      const totalAmount = Number((itemsGross + deliveryCharge).toFixed(2));

      // Determine credit used for this shop's order
      let creditUsedForOrder = 0;
      if (payment_method === 'credit') {
        if (totalAmount > MAX_CREDIT_LIMIT) {
          await conn.rollback();
          return res.status(400).json({
            message: `Full Khata credit is allowed only up to ₹${MAX_CREDIT_LIMIT.toFixed(2)} per order. For larger orders, choose UPI/COD/Online and apply up to ₹300 Khata credit.`,
          });
        }
        creditUsedForOrder = totalAmount;
      } else if (remainingRequestedCredit > 0) {
        creditUsedForOrder = Number(Math.min(remainingRequestedCredit, totalAmount, MAX_CREDIT_LIMIT).toFixed(2));
        remainingRequestedCredit = Number((remainingRequestedCredit - creditUsedForOrder).toFixed(2));
      }

      const tokensEarned = calculateTokensForAmount(totalAmount);
      totalTokensEarned += tokensEarned;

      const orderNumber = generateCode('ORD');
      const invoiceNumber = generateCode('INV');
      const paymentStatus =
        payment_method === 'cod' || payment_method === 'credit' ? 'pending' : 'paid';
      const txnRef =
        payment_method === 'upi'
          ? upi_transaction_ref || `UPI${Date.now()}${Math.floor(Math.random() * 1000)}`
          : payment_method === 'online'
            ? `PAY${Date.now()}${Math.floor(Math.random() * 1000)}`
            : payment_method === 'credit'
              ? `KHT${Date.now()}${Math.floor(Math.random() * 1000)}`
              : null;

      const orderIdemKey =
        idempotency_key && String(idempotency_key).trim()
          ? groupIndex === 0
            ? String(idempotency_key).trim()
            : `${String(idempotency_key).trim()}-${groupIndex}`
          : null;
      groupIndex += 1;

      const [orderRes] = await conn.query(
        `INSERT INTO orders (
          order_number, invoice_number, customer_id, shop_id, delivery_type,
          payment_method, payment_status, upi_transaction_ref, credit_amount_used, tokens_earned, idempotency_key, status,
          subtotal, cgst_amount, sgst_amount, delivery_charge, total_amount,
          delivery_address, delivery_city, delivery_state, delivery_pincode, customer_mobile, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderNumber,
          invoiceNumber,
          req.user.id,
          shopId,
          delivery_type,
          payment_method,
          paymentStatus,
          txnRef,
          creditUsedForOrder,
          tokensEarned,
          orderIdemKey,
          Number(subtotal.toFixed(2)),
          cgst,
          sgst,
          deliveryCharge,
          totalAmount,
          addressToUse,
          cityToUse,
          stateToUse,
          pincodeToUse,
          mobileToUse,
          notes || null,
        ]
      );

      for (const line of preparedItems) {
        await conn.query(
          `INSERT INTO order_items (
            order_id, product_id, product_name, product_name_hi, pack_label,
            unit_price, gst_rate, quantity, line_subtotal, line_gst, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderRes.insertId,
            line.prod.id,
            line.prod.name,
            line.prod.name_hi,
            `${line.prod.pack_quantity} ${line.prod.unit}`,
            line.unitPrice,
            line.gstRate,
            line.qty,
            line.lineSubtotal,
            line.lineGst,
            line.lineTotal,
          ]
        );
      }

      // Apply Khata Credit Debit & deduct loyalty tokens atomically if credit was used
      let tokensRedeemed = 0;
      if (creditUsedForOrder > 0) {
        const debitResult = await applyCreditDebit(conn, {
          customerId: req.user.id,
          shopId,
          orderId: orderRes.insertId,
          amount: creditUsedForOrder,
          transactionRef: `KHT-${orderNumber}`,
          description: `Udhari purchase on order ${orderNumber}`,
        });
        tokensRedeemed = Number(debitResult?.tokens_deducted || 0);
        totalTokensRedeemed += tokensRedeemed;
        if (tokensRedeemed > 0) {
          await conn.query('UPDATE orders SET tokens_redeemed = ? WHERE id = ?', [
            tokensRedeemed,
            orderRes.insertId,
          ]);
        }
      }

      // Award loyalty tokens atomically
      if (tokensEarned > 0) {
        await awardTokens(conn, {
          customerId: req.user.id,
          orderId: orderRes.insertId,
          shopId,
          tokens: tokensEarned,
          description: `Earned on order ${orderNumber} (₹${totalAmount.toFixed(2)})`,
        });
      }

      createdOrders.push({
        id: orderRes.insertId,
        order_number: orderNumber,
        invoice_number: invoiceNumber,
        total_amount: totalAmount,
        credit_amount_used: creditUsedForOrder,
        tokens_earned: tokensEarned,
        tokens_redeemed: tokensRedeemed,
        payment_method,
        payment_status: paymentStatus,
        upi_transaction_ref: txnRef,
      });
    }

    await conn.commit();
    res.status(201).json({
      message: `Order placed successfully! (${createdOrders.length} order${createdOrders.length > 1 ? 's' : ''})`,
      orders: createdOrders,
      total_tokens_earned: totalTokensEarned,
      total_tokens_redeemed: totalTokensRedeemed,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Order creation error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Failed to place order' });
  } finally {
    conn.release();
  }
});

// Get logged-in customer's orders
router.get('/my', authenticate, async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*,
        s.shop_name, s.shop_name_hi, s.shop_type, s.gstin AS shop_gstin,
        s.address AS shop_address, s.city AS shop_city, s.state AS shop_state,
        s.pincode AS shop_pincode, s.phone AS shop_phone,
        u.full_name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN shops s ON s.id = o.shop_id
       JOIN users u ON u.id = o.customer_id
       WHERE o.customer_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );

    if (!orders.length) return res.json({ orders: [] });

    const orderIds = orders.map((o) => o.id);
    const [items] = await pool.query(
      'SELECT * FROM order_items WHERE order_id IN (?)',
      [orderIds]
    );

    const itemsByOrder = new Map();
    for (const item of items) {
      if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
      itemsByOrder.get(item.order_id).push(item);
    }

    const enriched = orders.map((o) => ({
      ...o,
      items: itemsByOrder.get(o.id) || [],
    }));

    res.json({ orders: enriched });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

// Customer cancels pending order
router.patch('/:id/cancel', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const orderId = Number(req.params.id);
    const { reason } = req.body;

    await conn.beginTransaction();

    const [orders] = await conn.query(
      'SELECT * FROM orders WHERE id = ? AND customer_id = ? FOR UPDATE',
      [orderId, req.user.id]
    );
    if (!orders.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    const order = orders[0];
    if (!['pending', 'confirmed'].includes(order.status)) {
      await conn.rollback();
      return res.status(400).json({ message: 'Only pending or confirmed orders can be cancelled' });
    }

    // If order was already confirmed, restore stock
    if (order.status === 'confirmed') {
      const [items] = await conn.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) {
        await conn.query('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?', [
          item.quantity,
          item.product_id,
        ]);
      }
    }

    const refundStatus = order.payment_status === 'paid' ? 'requested' : 'none';
    await conn.query(
      `UPDATE orders SET status = 'cancelled', cancellation_reason = ?, refund_status = ? WHERE id = ?`,
      [reason || 'Cancelled by customer', refundStatus, orderId]
    );

    // Reverse loyalty tokens earned on this order
    if (Number(order.tokens_earned || 0) > 0) {
      await reverseTokens(conn, {
        customerId: order.customer_id,
        orderId,
        shopId: order.shop_id,
        tokens: Number(order.tokens_earned),
        description: `Reversed tokens for cancelled order ${order.order_number}`,
      });
    }

    // Reverse Khata credit debit if credit was used on this order
    if (Number(order.credit_amount_used || 0) > 0) {
      await reverseCreditDebit(conn, {
        customerId: order.customer_id,
        shopId: order.shop_id,
        orderId,
        amount: Number(order.credit_amount_used),
        transactionRef: `REV-${order.order_number}-${Date.now().toString().slice(-4)}`,
        description: `Credit reversed for cancelled order ${order.order_number}`,
      });
    }

    await conn.commit();
    res.json({ message: 'Your order has been cancelled successfully!', refund_status: refundStatus });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ message: 'Failed to cancel order' });
  } finally {
    conn.release();
  }
});

// Get single order with full invoice details
router.get('/:id/invoice', authenticate, async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const [orders] = await pool.query(
      `SELECT o.*,
        s.shop_name, s.shop_name_hi, s.shop_type, s.gstin AS shop_gstin,
        s.license_number AS shop_license, s.address AS shop_address,
        s.city AS shop_city, s.state AS shop_state, s.pincode AS shop_pincode, s.phone AS shop_phone,
        u.full_name AS customer_name, u.email AS customer_email, u.mobile AS customer_account_mobile
       FROM orders o
       JOIN shops s ON s.id = o.shop_id
       JOIN users u ON u.id = o.customer_id
       WHERE o.id = ?`,
      [orderId]
    );
    if (!orders.length) return res.status(404).json({ message: 'Invoice not found' });

    const order = orders[0];
    if (req.user.role === 'customer' && order.customer_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'shopkeeper') {
      const [shops] = await pool.query('SELECT id FROM shops WHERE user_id = ?', [req.user.id]);
      if (!shops.length || shops[0].id !== order.shop_id) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    res.json({ invoice: { ...order, items } });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load invoice' });
  }
});

module.exports = router;
