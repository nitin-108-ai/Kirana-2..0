const TOKEN_THRESHOLD_FOR_CREDIT = 500;
const MAX_CREDIT_LIMIT = 300.0;
const RUPEES_PER_TOKEN = 5; // 1 loyalty token earned per ₹5 spent on eligible orders

function calculateTokensForAmount(amount) {
  const num = Number(amount || 0);
  if (num <= 0) return 0;
  return Math.max(1, Math.floor(num / RUPEES_PER_TOKEN));
}

async function ensureCustomerCredit(conn, customerId, forUpdate = false) {
  const lockSql = forUpdate ? ' FOR UPDATE' : '';
  const [rows] = await conn.query(
    `SELECT * FROM customer_credit WHERE customer_id = ?${lockSql}`,
    [customerId]
  );
  if (rows.length) {
    return rows[0];
  }
  await conn.query(
    `INSERT IGNORE INTO customer_credit (customer_id, token_balance, total_tokens_earned, total_tokens_redeemed, is_credit_eligible, credit_limit, outstanding_amount, total_paid)
     VALUES (?, 0, 0, 0, 0, ?, 0.00, 0.00)`,
    [customerId, MAX_CREDIT_LIMIT]
  );
  const [created] = await conn.query(
    `SELECT * FROM customer_credit WHERE customer_id = ?${lockSql}`,
    [customerId]
  );
  return created[0];
}

function formatCreditSummary(row) {
  const tokenBalance = Number(row.token_balance || 0);
  const totalEarned = Number(row.total_tokens_earned || 0);
  const totalRedeemed = Number(row.total_tokens_redeemed || 0);
  const isEligible = tokenBalance >= TOKEN_THRESHOLD_FOR_CREDIT || Number(row.is_credit_eligible) === 1;
  const creditLimit = Number(row.credit_limit || MAX_CREDIT_LIMIT);
  const outstanding = Number(row.outstanding_amount || 0);
  const totalPaid = Number(row.total_paid || 0);
  const availableCredit = isEligible ? Math.max(0, Number((creditLimit - outstanding).toFixed(2))) : 0;

  return {
    token_balance: tokenBalance,
    total_tokens_earned: totalEarned,
    total_tokens_redeemed: totalRedeemed,
    tokens_needed_for_credit: Math.max(0, TOKEN_THRESHOLD_FOR_CREDIT - tokenBalance),
    token_threshold: TOKEN_THRESHOLD_FOR_CREDIT,
    is_credit_eligible: isEligible,
    credit_limit: creditLimit,
    outstanding_amount: outstanding,
    total_paid: totalPaid,
    available_credit: availableCredit,
  };
}

async function awardTokens(conn, { customerId, orderId = null, shopId = null, tokens, description }) {
  if (!tokens || tokens <= 0) return null;
  const acct = await ensureCustomerCredit(conn, customerId, true);
  const nextBalance = Number(acct.token_balance) + Number(tokens);
  const nextEarned = Number(acct.total_tokens_earned) + Number(tokens);
  const nextEligible = nextBalance >= TOKEN_THRESHOLD_FOR_CREDIT || Number(acct.is_credit_eligible) === 1 ? 1 : 0;

  await conn.query(
    `UPDATE customer_credit
     SET token_balance = ?, total_tokens_earned = ?, is_credit_eligible = ?
     WHERE customer_id = ?`,
    [nextBalance, nextEarned, nextEligible, customerId]
  );

  await conn.query(
    `INSERT INTO token_transactions (customer_id, order_id, shop_id, type, tokens, balance_after, description)
     VALUES (?, ?, ?, 'earned', ?, ?, ?)`,
    [customerId, orderId, shopId, tokens, nextBalance, description]
  );

  return { balance_after: nextBalance, is_credit_eligible: nextEligible === 1 };
}

async function reverseTokens(conn, { customerId, orderId = null, shopId = null, tokens, description }) {
  if (!tokens || tokens <= 0) return null;
  const acct = await ensureCustomerCredit(conn, customerId, true);
  const deduct = Math.min(Number(acct.token_balance), Number(tokens));
  const nextBalance = Math.max(0, Number(acct.token_balance) - deduct);
  const nextEarned = Math.max(0, Number(acct.total_tokens_earned) - deduct);
  const nextEligible = nextBalance >= TOKEN_THRESHOLD_FOR_CREDIT ? 1 : Number(acct.outstanding_amount) > 0 ? Number(acct.is_credit_eligible) : 0;

  await conn.query(
    `UPDATE customer_credit
     SET token_balance = ?, total_tokens_earned = ?, is_credit_eligible = ?
     WHERE customer_id = ?`,
    [nextBalance, nextEarned, nextEligible, customerId]
  );

  await conn.query(
    `INSERT INTO token_transactions (customer_id, order_id, shop_id, type, tokens, balance_after, description)
     VALUES (?, ?, ?, 'reversed', ?, ?, ?)`,
    [customerId, orderId, shopId, deduct, nextBalance, description]
  );

  return { balance_after: nextBalance };
}

async function applyCreditDebit(conn, { customerId, shopId, orderId, amount, transactionRef, description }) {
  const debitAmount = Number(Number(amount).toFixed(2));
  if (debitAmount <= 0) return null;

  const acct = await ensureCustomerCredit(conn, customerId, true);
  const summary = formatCreditSummary(acct);

  if (!summary.is_credit_eligible) {
    const err = new Error(
      `Credit facility unlocks at ${TOKEN_THRESHOLD_FOR_CREDIT} loyalty tokens. You currently have ${summary.token_balance} tokens.`
    );
    err.status = 400;
    throw err;
  }
  if (debitAmount > MAX_CREDIT_LIMIT) {
    const err = new Error(`Maximum credit allowed per order is ₹${MAX_CREDIT_LIMIT.toFixed(2)}.`);
    err.status = 400;
    throw err;
  }
  if (debitAmount > summary.available_credit) {
    const err = new Error(
      `Insufficient available credit. Available: ₹${summary.available_credit.toFixed(2)}, Requested: ₹${debitAmount.toFixed(2)}.`
    );
    err.status = 400;
    throw err;
  }

  const nextOutstanding = Number((summary.outstanding_amount + debitAmount).toFixed(2));
  const requestedTokenDeduction = Math.min(MAX_CREDIT_LIMIT, Math.round(debitAmount));
  const tokensToDeduct = Math.min(Number(acct.token_balance || 0), requestedTokenDeduction);
  const nextTokenBalance = Math.max(0, Number(acct.token_balance || 0) - tokensToDeduct);
  const nextTotalRedeemed = Number(acct.total_tokens_redeemed || 0) + tokensToDeduct;
  const nextEligible = nextTokenBalance >= TOKEN_THRESHOLD_FOR_CREDIT ? 1 : nextOutstanding > 0 ? 1 : 0;

  await conn.query(
    `UPDATE customer_credit
     SET outstanding_amount = ?, token_balance = ?, total_tokens_redeemed = ?, is_credit_eligible = ?
     WHERE customer_id = ?`,
    [nextOutstanding, nextTokenBalance, nextTotalRedeemed, nextEligible, customerId]
  );

  await conn.query(
    `INSERT INTO credit_transactions (customer_id, shop_id, order_id, transaction_ref, type, amount, balance_after, status, description)
     VALUES (?, ?, ?, ?, 'debit', ?, ?, 'pending', ?)`,
    [customerId, shopId, orderId, transactionRef, debitAmount, nextOutstanding, description]
  );

  if (tokensToDeduct > 0) {
    await conn.query(
      `INSERT INTO token_transactions (customer_id, order_id, shop_id, type, tokens, balance_after, description)
       VALUES (?, ?, ?, 'redeemed', ?, ?, ?)`,
      [
        customerId,
        orderId,
        shopId,
        tokensToDeduct,
        nextTokenBalance,
        `Deducted for ₹${debitAmount.toFixed(2)} Khata credit used (${transactionRef})`,
      ]
    );
  }

  return {
    balance_after: nextOutstanding,
    tokens_deducted: tokensToDeduct,
    token_balance_after: nextTokenBalance,
  };
}

async function reverseCreditDebit(conn, { customerId, shopId, orderId, amount, transactionRef, description }) {
  const revAmount = Number(Number(amount).toFixed(2));
  if (revAmount <= 0) return null;

  const acct = await ensureCustomerCredit(conn, customerId, true);
  const curOutstanding = Number(acct.outstanding_amount || 0);
  const nextOutstanding = Math.max(0, Number((curOutstanding - revAmount).toFixed(2)));

  const [[redeemedRow]] = await conn.query(
    `SELECT COALESCE(SUM(tokens), 0) AS tokens_redeemed
     FROM token_transactions
     WHERE order_id = ? AND customer_id = ? AND type = 'redeemed'`,
    [orderId, customerId]
  );
  const tokensToRestore = Number(redeemedRow?.tokens_redeemed || 0);
  const nextTokenBalance = Number(acct.token_balance || 0) + tokensToRestore;
  const nextTotalRedeemed = Math.max(0, Number(acct.total_tokens_redeemed || 0) - tokensToRestore);
  const nextEligible =
    nextTokenBalance >= TOKEN_THRESHOLD_FOR_CREDIT
      ? 1
      : nextOutstanding > 0
        ? Number(acct.is_credit_eligible)
        : 0;

  await conn.query(
    `UPDATE customer_credit
     SET outstanding_amount = ?, token_balance = ?, total_tokens_redeemed = ?, is_credit_eligible = ?
     WHERE customer_id = ?`,
    [nextOutstanding, nextTokenBalance, nextTotalRedeemed, nextEligible, customerId]
  );

  await conn.query(
    `UPDATE credit_transactions SET status = 'cancelled' WHERE order_id = ? AND type = 'debit'`,
    [orderId]
  );

  await conn.query(
    `INSERT INTO credit_transactions (customer_id, shop_id, order_id, transaction_ref, type, amount, balance_after, status, description)
     VALUES (?, ?, ?, ?, 'reversal', ?, ?, 'completed', ?)`,
    [customerId, shopId, orderId, transactionRef, revAmount, nextOutstanding, description]
  );

  if (tokensToRestore > 0) {
    await conn.query(
      `INSERT INTO token_transactions (customer_id, order_id, shop_id, type, tokens, balance_after, description)
       VALUES (?, ?, ?, 'adjusted', ?, ?, ?)`,
      [customerId, orderId, shopId, tokensToRestore, nextTokenBalance, `Restored tokens (${description})`]
    );
  }

  return { balance_after: nextOutstanding, tokens_restored: tokensToRestore };
}

async function recordCreditPayment(conn, { customerId, shopId = null, recordedBy = null, amount, paymentMode = 'cash', notes = null, paymentRef }) {
  const payAmount = Number(Number(amount).toFixed(2));
  if (!Number.isFinite(payAmount) || payAmount <= 0) {
    const err = new Error('Payment amount must be greater than ₹0');
    err.status = 400;
    throw err;
  }

  // Duplicate payment protection
  const [dup] = await conn.query('SELECT id FROM credit_payments WHERE payment_ref = ?', [paymentRef]);
  if (dup.length) {
    const err = new Error('Duplicate payment reference detected. This payment was already recorded.');
    err.status = 409;
    throw err;
  }

  const acct = await ensureCustomerCredit(conn, customerId, true);
  const curOutstanding = Number(acct.outstanding_amount || 0);
  if (curOutstanding <= 0) {
    const err = new Error('Customer has no outstanding udhari balance to pay.');
    err.status = 400;
    throw err;
  }
  if (payAmount > curOutstanding) {
    const err = new Error(
      `Payment amount (₹${payAmount.toFixed(2)}) cannot exceed outstanding balance (₹${curOutstanding.toFixed(2)}).`
    );
    err.status = 400;
    throw err;
  }

  const nextOutstanding = Number((curOutstanding - payAmount).toFixed(2));
  const nextTotalPaid = Number((Number(acct.total_paid || 0) + payAmount).toFixed(2));
  const nextEligible =
    Number(acct.token_balance || 0) >= TOKEN_THRESHOLD_FOR_CREDIT
      ? 1
      : nextOutstanding > 0
        ? Number(acct.is_credit_eligible)
        : 0;

  await conn.query(
    `UPDATE customer_credit SET outstanding_amount = ?, total_paid = ?, is_credit_eligible = ? WHERE customer_id = ?`,
    [nextOutstanding, nextTotalPaid, nextEligible, customerId]
  );

  const [payRes] = await conn.query(
    `INSERT INTO credit_payments (customer_id, shop_id, recorded_by, payment_ref, amount, payment_mode, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [customerId, shopId, recordedBy, paymentRef, payAmount, paymentMode, notes]
  );

  // If balance is fully cleared, mark pending debits as completed
  if (nextOutstanding === 0) {
    await conn.query(
      `UPDATE credit_transactions SET status = 'completed' WHERE customer_id = ? AND type = 'debit' AND status = 'pending'`,
      [customerId]
    );
  }

  const modeLabel = String(paymentMode).toUpperCase();
  await conn.query(
    `INSERT INTO credit_transactions (customer_id, shop_id, order_id, transaction_ref, type, amount, balance_after, status, description)
     VALUES (?, ?, NULL, ?, 'payment', ?, ?, 'completed', ?)`,
    [
      customerId,
      shopId,
      paymentRef,
      payAmount,
      nextOutstanding,
      notes ? `Khata payment (${modeLabel}): ${notes}` : `Khata payment received (${modeLabel})`,
    ]
  );

  const [paymentRows] = await conn.query('SELECT * FROM credit_payments WHERE id = ?', [payRes.insertId]);
  const [updatedCredit] = await conn.query('SELECT * FROM customer_credit WHERE customer_id = ?', [customerId]);

  return {
    payment: paymentRows[0],
    summary: formatCreditSummary(updatedCredit[0]),
  };
}

module.exports = {
  TOKEN_THRESHOLD_FOR_CREDIT,
  MAX_CREDIT_LIMIT,
  RUPEES_PER_TOKEN,
  calculateTokensForAmount,
  ensureCustomerCredit,
  formatCreditSummary,
  awardTokens,
  reverseTokens,
  applyCreditDebit,
  reverseCreditDebit,
  recordCreditPayment,
};
