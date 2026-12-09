CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  mobile VARCHAR(15) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'shopkeeper', 'admin')),
  address TEXT,
  state VARCHAR(80),
  city VARCHAR(80),
  pincode VARCHAR(10),
  ration_card_number VARCHAR(40) DEFAULT NULL,
  profile_photo VARCHAR(500) DEFAULT NULL,
  date_of_birth DATE DEFAULT NULL,
  is_blocked SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shops (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  shop_name VARCHAR(160) NOT NULL,
  shop_name_hi VARCHAR(160) DEFAULT NULL,
  shop_type VARCHAR(30) NOT NULL DEFAULT 'private_kirana' CHECK (shop_type IN ('private_kirana', 'govt_pds_ration')),
  gstin VARCHAR(20) DEFAULT NULL,
  license_number VARCHAR(60) DEFAULT NULL,
  upi_id VARCHAR(100) DEFAULT NULL,
  phone VARCHAR(15) NOT NULL,
  address TEXT NOT NULL,
  state VARCHAR(80) NOT NULL,
  city VARCHAR(80) NOT NULL,
  pincode VARCHAR(10) NOT NULL,
  approval_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  name_hi VARCHAR(120) DEFAULT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  icon VARCHAR(40) DEFAULT 'package',
  is_pds SMALLINT NOT NULL DEFAULT 0,
  display_order INT NOT NULL DEFAULT 0,
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  shop_id INT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  category_id INT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name VARCHAR(160) NOT NULL,
  name_hi VARCHAR(160) DEFAULT NULL,
  brand VARCHAR(100) DEFAULT 'Local Kirana',
  description TEXT,
  price NUMERIC(10, 2) NOT NULL,
  mrp NUMERIC(10, 2) DEFAULT NULL,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
  pack_quantity VARCHAR(40) NOT NULL DEFAULT '1',
  unit VARCHAR(20) NOT NULL DEFAULT 'kg' CHECK (unit IN ('kg', 'g', 'litre', 'ml', 'packet', 'piece')),
  stock_quantity INT NOT NULL DEFAULT 0,
  low_stock_threshold INT NOT NULL DEFAULT 10,
  batch_number VARCHAR(60) DEFAULT NULL,
  expiry_date DATE DEFAULT NULL,
  image_url VARCHAR(500) DEFAULT NULL,
  is_pds_item SMALLINT NOT NULL DEFAULT 0,
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_number VARCHAR(40) NOT NULL UNIQUE,
  invoice_number VARCHAR(40) NOT NULL UNIQUE,
  customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shop_id INT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  delivery_type VARCHAR(20) NOT NULL DEFAULT 'delivery' CHECK (delivery_type IN ('delivery', 'pickup')),
  payment_method VARCHAR(20) NOT NULL DEFAULT 'cod' CHECK (payment_method IN ('cod', 'upi', 'online', 'credit')),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  upi_transaction_ref VARCHAR(80) DEFAULT NULL,
  credit_amount_used NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  tokens_earned INT NOT NULL DEFAULT 0,
  tokens_redeemed INT NOT NULL DEFAULT 0,
  idempotency_key VARCHAR(80) DEFAULT NULL UNIQUE,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'packed', 'out_for_delivery', 'ready_for_pickup', 'delivered', 'rejected', 'cancelled')),
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  cgst_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  sgst_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  delivery_charge NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  delivery_address TEXT,
  delivery_city VARCHAR(80),
  delivery_state VARCHAR(80),
  delivery_pincode VARCHAR(10),
  customer_mobile VARCHAR(15),
  notes TEXT,
  cancellation_reason TEXT DEFAULT NULL,
  refund_status VARCHAR(20) NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none', 'requested', 'approved', 'refunded')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  product_name VARCHAR(160) NOT NULL,
  product_name_hi VARCHAR(160) DEFAULT NULL,
  pack_label VARCHAR(60) NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
  quantity INT NOT NULL,
  line_subtotal NUMERIC(10, 2) NOT NULL,
  line_gst NUMERIC(10, 2) NOT NULL,
  line_total NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'closed')),
  admin_response TEXT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(20) NOT NULL DEFAULT 'Home' CHECK (label IN ('Home', 'Work', 'Other')),
  recipient_name VARCHAR(120) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  address_line TEXT NOT NULL,
  city VARCHAR(80) NOT NULL,
  state VARCHAR(80) NOT NULL,
  pincode VARCHAR(10) NOT NULL,
  is_default SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customer_credit (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  token_balance INT NOT NULL DEFAULT 0,
  total_tokens_earned INT NOT NULL DEFAULT 0,
  total_tokens_redeemed INT NOT NULL DEFAULT 0,
  is_credit_eligible SMALLINT NOT NULL DEFAULT 0,
  credit_limit NUMERIC(10, 2) NOT NULL DEFAULT 300.00,
  outstanding_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  total_paid NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS token_transactions (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id INT DEFAULT NULL REFERENCES orders(id) ON DELETE SET NULL,
  shop_id INT DEFAULT NULL REFERENCES shops(id) ON DELETE SET NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('earned', 'redeemed', 'adjusted', 'reversed')),
  tokens INT NOT NULL,
  balance_after INT NOT NULL DEFAULT 0,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS credit_transactions (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shop_id INT DEFAULT NULL REFERENCES shops(id) ON DELETE SET NULL,
  order_id INT DEFAULT NULL REFERENCES orders(id) ON DELETE SET NULL,
  transaction_ref VARCHAR(80) NOT NULL UNIQUE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('debit', 'payment', 'reversal')),
  amount NUMERIC(10, 2) NOT NULL,
  balance_after NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'cancelled')),
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS credit_payments (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shop_id INT DEFAULT NULL REFERENCES shops(id) ON DELETE SET NULL,
  recorded_by INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
  payment_ref VARCHAR(80) NOT NULL UNIQUE,
  amount NUMERIC(10, 2) NOT NULL,
  payment_mode VARCHAR(20) NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'online', 'other')),
  notes VARCHAR(255) DEFAULT NULL,
  payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS my_ration (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL DEFAULT 'My Monthly Ration',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS my_ration_items (
  id SERIAL PRIMARY KEY,
  ration_id INT NOT NULL REFERENCES my_ration(id) ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (ration_id, product_id)
);
