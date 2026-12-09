const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./config/db');

async function seedData({ reset = true, skipMigrations = false } = {}) {
  if (!skipMigrations) {
    const { runMigrations } = require('./config/migrate');
    console.log('Applying MySQL schema & migrations...');
    await runMigrations();
  }

  if (!reset) {
    const [cntRows] = await pool.query('SELECT COUNT(*) AS cnt FROM users');
    if (Number(cntRows[0]?.cnt || 0) > 0) {
      console.log('Database already seeded; skipping auto-seed.');
      return { skipped: true };
    }
  }

  if (reset) {
    const tables = [
      'my_ration_items',
      'my_ration',
      'credit_payments',
      'credit_transactions',
      'token_transactions',
      'customer_credit',
      'customer_addresses',
      'complaints',
      'order_items',
      'orders',
      'products',
      'categories',
      'shops',
      'users',
    ];
    if (pool.isPostgres) {
      for (const table of tables) {
        await pool.query(`DELETE FROM ${table}`);
      }
    } else {
      // Clear existing data in safe order for clean re-seeding
      await pool.query('SET FOREIGN_KEY_CHECKS = 0');
      for (const table of tables) {
        await pool.query(`TRUNCATE TABLE ${table}`);
      }
      await pool.query('SET FOREIGN_KEY_CHECKS = 1');
    }
  }

  const passHash = await bcrypt.hash('password123', 10);

  // 1. Seed Users (Admin, Shopkeepers, Customers)
  const usersData = [
    ['Rajeshwar Verma (Admin)', '9810000001', 'admin@kirana.in', 'admin', 'Plot 12, Connaught Place', 'Delhi', 'New Delhi', '110001', null, '2026-06-10 10:00:00'],
    ['Ramesh Sharma', '9820112233', 'shopkeeper@kirana.in', 'shopkeeper', 'Shop 14, Main Bazaar, Malviya Nagar', 'Rajasthan', 'Jaipur', '302017', null, '2026-06-15 11:00:00'],
    ['Suresh Yadav (PDS Dealer)', '9830445566', 'pds@ration.in', 'shopkeeper', 'Govt Fair Price Shop No. 42, Civil Lines', 'Uttar Pradesh', 'Lucknow', '226001', null, '2026-07-02 09:30:00'],
    ['Mahesh Patel', '9898776655', 'pending@kirana.in', 'shopkeeper', 'G-8, Navrangpura Market', 'Gujarat', 'Ahmedabad', '380009', null, '2026-11-28 14:00:00'],
    ['Ananya Sharma', '9876543210', 'customer@kirana.in', 'customer', 'Flat 304, Shanti Niketan Apartments, Vaishali Nagar', 'Rajasthan', 'Jaipur', '302021', 'RJ-BPL-2024-008912', '2026-07-18 16:00:00'],
    ['Vikram Singh', '9711223344', 'vikram@example.in', 'customer', 'House 45, Sector 18', 'Uttar Pradesh', 'Noida', '201301', 'UP-PHH-2024-112233', '2026-08-22 12:15:00'],
    ['Priya Nair', '9845098765', 'priya@example.in', 'customer', '19, Indiranagar 2nd Stage', 'Karnataka', 'Bengaluru', '560038', null, '2026-09-14 18:20:00'],
    ['Amitabh Joshi', '9822334455', 'amitabh@example.in', 'customer', 'B-12, Kothrud Society', 'Maharashtra', 'Pune', '411038', 'MH-APL-2024-556677', '2026-10-05 10:45:00'],
    ['Sunita Devi', '9415112299', 'sunita@example.in', 'customer', 'Mohalla Alambagh, Lane 3', 'Uttar Pradesh', 'Lucknow', '226005', 'UP-AAY-2024-990011', '2026-11-11 15:10:00'],
  ];

  const userIds = {};
  for (const u of usersData) {
    const [res] = await pool.query(
      `INSERT INTO users (full_name, mobile, email, password_hash, role, address, state, city, pincode, ration_card_number, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [u[0], u[1], u[2], passHash, u[3], u[4], u[5], u[6], u[7], u[8], u[9]]
    );
    userIds[u[2]] = res.insertId;
  }

  // 2. Seed Shops (Private Kirana + Govt PDS Ration + Pending Kirana)
  const [kiranaShopRes] = await pool.query(
    `INSERT INTO shops (user_id, shop_name, shop_name_hi, shop_type, gstin, license_number, upi_id, phone, address, state, city, pincode, approval_status, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 1)`,
    [
      userIds['shopkeeper@kirana.in'],
      'Sharma Kirana & General Store',
      'शर्मा किराना एवं जनरल स्टोर',
      'private_kirana',
      '08AABCS1429B1ZB',
      'RJ-FSSAI-22224012000451',
      'sharmakirana@upi',
      '9820112233',
      'Shop 14, Main Bazaar, Malviya Nagar',
      'Rajasthan',
      'Jaipur',
      '302017',
    ]
  );
  const kiranaShopId = kiranaShopRes.insertId;

  const [pdsShopRes] = await pool.query(
    `INSERT INTO shops (user_id, shop_name, shop_name_hi, shop_type, gstin, license_number, upi_id, phone, address, state, city, pincode, approval_status, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 1)`,
    [
      userIds['pds@ration.in'],
      'Janata Fair Price Ration Shop (PDS)',
      'जनता उचित मूल्य राशन दुकान (सरकारी)',
      'govt_pds_ration',
      null,
      'UP-PDS-FPS-2024-0042',
      'janatapds42@sbi',
      '9830445566',
      'Govt Fair Price Shop No. 42, Civil Lines',
      'Uttar Pradesh',
      'Lucknow',
      '226001',
    ]
  );
  const pdsShopId = pdsShopRes.insertId;

  await pool.query(
    `INSERT INTO shops (user_id, shop_name, shop_name_hi, shop_type, gstin, license_number, upi_id, phone, address, state, city, pincode, approval_status, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1)`,
    [
      userIds['pending@kirana.in'],
      'Patel Daily Needs Kirana',
      'पटेल डेली नीड्स किराना',
      'private_kirana',
      '24AAECP8821K1Z5',
      'GJ-FSSAI-10724001928374',
      'patelkirana@okaxis',
      '9898776655',
      'G-8, Navrangpura Market',
      'Gujarat',
      'Ahmedabad',
      '380009',
    ]
  );

  // 3. Seed All 10 Categories (A through I + J PDS Ration)
  const categoriesData = [
    ['Food Grains & Atta', 'अनाज एवं आटा', 'food-grains-atta', 'wheat', 0, 1],
    ['Pulses & Dal', 'दालें एवं अनाज', 'pulses-dal', 'bean', 0, 2],
    ['Oil & Ghee', 'तेल एवं घी', 'oil-ghee', 'droplet', 0, 3],
    ['Spices & Masala', 'मसाले', 'spices-masala', 'flame', 0, 4],
    ['Sugar & Other Essentials', 'चीनी, चाय एवं नमक', 'sugar-essentials', 'coffee', 0, 5],
    ['Dry Fruits', 'सूखे मेवे', 'dry-fruits', 'nut', 0, 6],
    ['Dairy & Packaged Food', 'डेयरी एवं पैकेज्ड फूड', 'dairy-packaged', 'milk', 0, 7],
    ['Household Necessities', 'घरेलू आवश्यक वस्तुएं', 'household-necessities', 'home', 0, 8],
    ['Fresh Vegetables', 'ताज़ी सब्ज़ियाँ', 'fresh-vegetables', 'carrot', 0, 9],
    ['Govt Ration / PDS Items', 'सरकारी राशन (PDS)', 'govt-ration-pds', 'landmark', 1, 10],
  ];

  const catIds = {};
  for (const c of categoriesData) {
    const [res] = await pool.query(
      'INSERT INTO categories (name, name_hi, slug, icon, is_pds, display_order) VALUES (?, ?, ?, ?, ?, ?)',
      c
    );
    catIds[c[2]] = res.insertId;
  }

  // 4. Seed Authentic Indian Grocery Products (All items from prompt!)
  // [shopId, catSlug, name, name_hi, brand, price, mrp, gst_rate, pack_qty, unit, stock, low_threshold, batch, expiry, is_pds, description]
  const productsData = [
    // A. Food Grains & Atta
    [kiranaShopId, 'food-grains-atta', 'Basmati Rice', 'बासमती चावल', 'India Gate', 540, 595, 5, '5', 'kg', 45, 10, 'IGR-2601', '2027-08-30', 0, 'Aged long-grain fragrant Basmati rice ideal for daily meals and biryani.'],
    [kiranaShopId, 'food-grains-atta', 'Sharbati Whole Wheat', 'शरबती गेहूं', 'MP Sharbati', 380, 420, 0, '10', 'kg', 35, 8, 'MPS-2602', '2027-06-15', 0, 'Cleaned MP Sharbati golden wheat grains for fresh chakki grinding.'],
    [kiranaShopId, 'food-grains-atta', 'Chakki Fresh Wheat Flour (Atta)', 'चक्की फ्रेश आटा', 'Aashirvaad', 245, 265, 5, '5', 'kg', 60, 12, 'ASH-2609', '2027-03-20', 0, '100% whole wheat chakki atta for soft rotis that stay fresh longer.'],
    [kiranaShopId, 'food-grains-atta', 'Refined Flour (Maida)', 'मैदा', 'Rajdhani', 48, 55, 5, '1', 'kg', 40, 10, 'RJD-2610', '2027-04-10', 0, 'Fine quality maida suitable for poori, bhatura, samosa, and baking.'],
    [kiranaShopId, 'food-grains-atta', 'Suji / Rava (Semolina)', 'सूजी / रवा', 'Fortune', 42, 48, 5, '500', 'g', 50, 10, 'FRT-2611', '2027-04-25', 0, 'Hygienically packed roasted-ready suji for upma, halwa, and idli.'],
    [kiranaShopId, 'food-grains-atta', 'Chana Besan (Gram Flour)', 'चना बेसन', 'Tata Sampann', 68, 75, 5, '500', 'g', 38, 10, 'TSB-2612', '2027-05-15', 0, '100% unpolished chana dal besan for pakoras, kadhi, and laddoo.'],
    [kiranaShopId, 'food-grains-atta', 'Thick Poha (Flattened Rice)', 'पोहा', 'Rajdhani', 52, 60, 5, '500', 'g', 42, 10, 'RJP-2613', '2027-05-01', 0, 'Clean medium-thick Indori poha for quick Indian breakfast.'],
    [kiranaShopId, 'food-grains-atta', 'Broken Wheat (Daliya)', 'दलिया', 'Patanjali', 55, 62, 5, '500', 'g', 28, 8, 'PTD-2614', '2027-04-18', 0, 'Nutritious fibre-rich whole wheat daliya for khichdi and kheer.'],

    // B. Pulses & Dal
    [kiranaShopId, 'pulses-dal', 'Toor Dal (Arhar Dal)', 'अरहर / तूर दाल', 'Tata Sampann', 172, 190, 0, '1', 'kg', 55, 12, 'TST-2601', '2027-09-10', 0, 'Unpolished natural protein-rich Arhar dal for authentic tadka dal.'],
    [kiranaShopId, 'pulses-dal', 'Yellow Moong Dal', 'मूंग दाल', 'Tata Sampann', 142, 155, 0, '1', 'kg', 44, 10, 'TSM-2602', '2027-09-12', 0, 'Light, easy-to-digest split yellow moong dal.'],
    [kiranaShopId, 'pulses-dal', 'Red Masoor Dal', 'मसूर दाल', 'Organic Tattva', 124, 138, 0, '1', 'kg', 36, 10, 'OTM-2603', '2027-08-22', 0, 'Quick-cooking split red lentils packed with iron and protein.'],
    [kiranaShopId, 'pulses-dal', 'Chana Dal', 'चना दाल', 'Rajdhani', 98, 110, 0, '1', 'kg', 48, 10, 'RJC-2604', '2027-08-30', 0, 'Premium sorted split Bengal gram for dal fry and puran poli.'],
    [kiranaShopId, 'pulses-dal', 'Urad Dal (Split White)', 'उड़द दाल', 'Tata Sampann', 165, 180, 0, '1', 'kg', 30, 8, 'TSU-2605', '2027-08-18', 0, 'Ideal for idli/dosa batter, medu vada, and dal makhani.'],
    [kiranaShopId, 'pulses-dal', 'Kabuli Chana (Chickpeas)', 'काबुली चना', 'Fortune', 158, 175, 0, '1', 'kg', 25, 8, 'FKC-2606', '2027-09-05', 0, 'Bold-grain white chickpeas for Amritsari chole.'],
    [kiranaShopId, 'pulses-dal', 'Chitra Rajma', 'राजमा', 'Rajdhani', 148, 165, 0, '1', 'kg', 29, 8, 'RJR-2607', '2027-09-01', 0, 'Creamy North Indian Chitra rajma for Punjabi rajma chawal.'],
    [kiranaShopId, 'pulses-dal', 'Kala Chana (Black Gram)', 'काला चना', 'Local Kirana', 92, 105, 0, '1', 'kg', 40, 10, 'KLC-2608', '2027-09-20', 0, 'High-fibre desi kala chana for sprouts and sukha chana.'],

    // C. Oil & Ghee
    [kiranaShopId, 'oil-ghee', 'Kachi Ghani Mustard Oil', 'सरसों का तेल', 'Fortune', 168, 185, 5, '1', 'litre', 52, 12, 'FMO-2611', '2027-06-30', 0, '100% pure cold-pressed kachi ghani mustard oil with natural pungency.'],
    [kiranaShopId, 'oil-ghee', 'Refined Sunflower Oil', 'सूरजमुखी तेल', 'Saffola Gold', 155, 172, 5, '1', 'litre', 48, 10, 'SFO-2612', '2027-07-15', 0, 'Light heart-friendly refined sunflower cooking oil.'],
    [kiranaShopId, 'oil-ghee', 'Refined Soybean Oil', 'सोयाबीन तेल', 'Fortune', 136, 150, 5, '1', 'litre', 40, 10, 'SBO-2613', '2027-07-01', 0, 'Fortified with Vitamin A & D for everyday Indian frying and tadka.'],
    [kiranaShopId, 'oil-ghee', 'Filtered Groundnut Oil', 'मूंगफली का तेल', 'Dhara', 205, 225, 5, '1', 'litre', 22, 8, 'DGO-2614', '2027-06-25', 0, 'Traditional filtered peanut oil with rich aroma.'],
    [kiranaShopId, 'oil-ghee', 'Pure Coconut Oil', 'नारियल का तेल', 'Parachute', 148, 160, 5, '500', 'ml', 35, 10, 'PCO-2615', '2027-10-10', 0, '100% pure edible coconut oil made from sun-dried copra.'],
    [kiranaShopId, 'oil-ghee', 'Pure Desi Cow Ghee', 'शुद्ध देसी घी', 'Amul', 325, 345, 12, '500', 'ml', 6, 10, 'AMG-2616', '2027-02-28', 0, 'Rich granular aroma pure cow ghee from Anand, Gujarat.'],

    // D. Spices & Masala
    [kiranaShopId, 'spices-masala', 'Turmeric Powder (Haldi)', 'हल्दी पाउडर', 'Everest', 62, 68, 5, '200', 'g', 65, 15, 'EVH-2601', '2027-08-15', 0, 'High-curcumin Salem turmeric powder with natural golden colour.'],
    [kiranaShopId, 'spices-masala', 'Red Chilli Powder (Mirch)', 'लाल मिर्च पाउडर', 'MDH Deggi Mirch', 94, 105, 5, '200', 'g', 50, 12, 'MDM-2602', '2027-07-20', 0, 'Balanced colour and spice Kashmiri-blend red chilli powder.'],
    [kiranaShopId, 'spices-masala', 'Coriander Powder (Dhaniya)', 'धनिया पाउडर', 'Everest', 58, 65, 5, '200', 'g', 58, 12, 'EVD-2603', '2027-08-10', 0, 'Aromatic freshly ground Indian coriander seeds powder.'],
    [kiranaShopId, 'spices-masala', 'Whole Cumin Seeds (Jeera)', 'जीरा', 'Catch', 115, 128, 5, '200', 'g', 34, 10, 'CTJ-2604', '2027-09-05', 0, 'Cleaned bold Unjha cumin seeds for fragrant tadka.'],
    [kiranaShopId, 'spices-masala', 'Garam Masala', 'गरम मसाला', 'MDH', 88, 96, 5, '100', 'g', 46, 10, 'MDG-2605', '2027-07-30', 0, 'Classic North Indian blend of 12 whole roasted spices.'],
    [kiranaShopId, 'spices-masala', 'Mustard Seeds (Rai)', 'राई / सरसों दाना', 'Catch', 34, 40, 5, '200', 'g', 40, 10, 'CTR-2606', '2027-09-18', 0, 'Small black mustard seeds for tempering and pickles.'],
    [kiranaShopId, 'spices-masala', 'Compounded Hing (Asafoetida)', 'हींग', 'Everest', 84, 92, 5, '50', 'g', 28, 8, 'EVHG-2607', '2027-06-30', 0, 'Strong aromatic Hathras-style hing for dal and sabzi.'],
    [kiranaShopId, 'spices-masala', 'Whole Black Pepper (Kali Mirch)', 'काली मिर्च', 'Tata Sampann', 135, 150, 5, '100', 'g', 22, 8, 'TSK-2608', '2027-10-12', 0, 'Malabar bold black peppercorns with sharp natural flavour.'],

    // E. Sugar & Other Essentials
    [kiranaShopId, 'sugar-essentials', 'Sulphur-Free White Sugar', 'चीनी', 'Madhur', 49, 56, 5, '1', 'kg', 90, 20, 'MDS-2601', '2027-11-30', 0, 'Hygienic sparkling white crystal sugar untouched by hand.'],
    [kiranaShopId, 'sugar-essentials', 'Organic Desi Jaggery (Gur)', 'देसी गुड़', '24 Mantra', 82, 95, 0, '1', 'kg', 34, 10, 'MTG-2602', '2027-05-20', 0, 'Chemical-free traditional sugarcane jaggery blocks.'],
    [kiranaShopId, 'sugar-essentials', 'Iodized Vacuum Salt', 'नमक', 'Tata Salt', 28, 30, 0, '1', 'kg', 120, 25, 'TTS-2603', '2028-01-31', 0, 'Desh Ka Namak — vacuum evaporated iodized table salt.'],
    [kiranaShopId, 'sugar-essentials', 'Assam CTC Leaf Tea', 'चाय पत्ती', 'Tata Tea Gold', 158, 175, 5, '250', 'g', 54, 12, 'TTG-2604', '2027-09-15', 0, 'Rich Assam CTC tea blended with 15% aromatic long leaves.'],
    [kiranaShopId, 'sugar-essentials', 'Instant Coffee', 'कॉफी', 'Bru Instant', 165, 180, 18, '100', 'g', 32, 8, 'BRU-2605', '2027-08-25', 0, 'Authentic South Indian coffee-chicory blend.'],
    [kiranaShopId, 'sugar-essentials', 'Natural Jaggery Powder', 'गुड़ पाउडर (शक्कर)', 'Organic India', 74, 85, 0, '500', 'g', 26, 8, 'OJP-2606', '2027-05-12', 0, 'Fine desi shakkar powder, natural substitute for white sugar.'],

    // F. Dry Fruits
    [kiranaShopId, 'dry-fruits', 'California Almonds (Badam)', 'बादाम', 'Happilo', 265, 299, 12, '250', 'g', 24, 8, 'HPA-2601', '2027-07-20', 0, 'Crunchy whole unroasted almonds rich in Vitamin E.'],
    [kiranaShopId, 'dry-fruits', 'Whole Cashews W320 (Kaju)', 'काजू', 'Happilo', 285, 320, 12, '250', 'g', 7, 10, 'HPC-2602', '2027-06-18', 0, 'Premium whole Goa-grade W320 cashew nuts.'],
    [kiranaShopId, 'dry-fruits', 'Green Seedless Raisins (Kishmish)', 'किशमिश', 'Farmley', 112, 130, 5, '250', 'g', 30, 8, 'FMK-2603', '2027-07-05', 0, 'Naturally sweet Nashik green raisins for kheer and snacking.'],
    [kiranaShopId, 'dry-fruits', 'Raw Peanuts (Moongfali)', 'मूंगफली दाना', 'Local Kirana', 88, 98, 5, '500', 'g', 45, 10, 'MGF-2604', '2027-06-10', 0, 'Fresh bold Gujarat peanuts for poha, chutney, and roasting.'],

    // G. Dairy & Packaged Food
    [kiranaShopId, 'dairy-packaged', 'Full Cream Milk', 'ताज़ा दूध', 'Amul Gold', 34, 34, 0, '500', 'ml', 40, 15, 'MLK-1204', '2026-12-08', 0, 'Pasteurized homogenized full cream milk pouch.'],
    [kiranaShopId, 'dairy-packaged', 'Fresh Dahi (Curd)', 'दही', 'Amul Masti', 35, 35, 0, '400', 'g', 25, 10, 'CRD-1204', '2026-12-12', 0, 'Thick creamy set curd in hygienic cup.'],
    [kiranaShopId, 'dairy-packaged', 'Fresh Malai Paneer', 'पनीर', 'Amul', 92, 95, 5, '200', 'g', 18, 8, 'PNR-1204', '2026-12-14', 0, 'Soft fresh cottage cheese cubes for shahi paneer and bhurji.'],
    [kiranaShopId, 'dairy-packaged', 'Pasteurized Salted Butter', 'मक्खन', 'Amul', 58, 60, 12, '100', 'g', 35, 10, 'BTR-2611', '2027-03-10', 0, 'Utterly Butterly Delicious Amul table butter.'],
    [kiranaShopId, 'dairy-packaged', 'Glucose Biscuits Family Pack', 'पारले-जी बिस्किट', 'Parle-G', 85, 90, 18, '800', 'g', 70, 15, 'PRG-2610', '2027-05-15', 0, 'India’s favourite chai-time glucose biscuits family pack.'],
    [kiranaShopId, 'dairy-packaged', 'Aloo Bhujia Namkeen', 'आलू भुजिया नमकीन', 'Haldiram', 98, 105, 12, '400', 'g', 45, 10, 'HLD-2610', '2027-04-20', 0, 'Crispy spicy Bikaneri aloo bhujia snack.'],
    [kiranaShopId, 'dairy-packaged', '2-Minute Masala Instant Noodles', 'मैगी नूडल्स', 'Maggi', 84, 88, 18, '420', 'g', 62, 15, 'MGI-2611', '2027-06-15', 0, 'Pack of 6 masala instant noodles with tastemaker.'],
    [kiranaShopId, 'dairy-packaged', 'Roasted Vermicelli (Seviyan)', 'सेवइयां', 'Bambino', 46, 52, 12, '400', 'g', 38, 10, 'BMB-2609', '2027-07-01', 0, 'Roasted wheat vermicelli for kheer and vermicelli upma.'],
    [kiranaShopId, 'dairy-packaged', 'Urad Masala Papad', 'लिज्जत पापड़', 'Lijjat', 68, 72, 0, '200', 'g', 50, 10, 'LJT-2610', '2027-06-28', 0, 'Crispy hand-rolled Punjabi masala urad papad.'],
    [kiranaShopId, 'dairy-packaged', 'Mango Pickle (Aam Ka Achar)', 'आम का अचार', 'Mother’s Recipe', 132, 145, 12, '500', 'g', 28, 8, 'MTR-2608', '2027-08-30', 0, 'Traditional homestyle spicy mango pickle in mustard oil.'],

    // H. Household Necessities
    [kiranaShopId, 'household-necessities', 'Bathing Soap (Pack of 4)', 'नहाने का साबुन', 'Dettol Original', 152, 165, 18, '4', 'piece', 48, 12, 'DTL-2610', '2028-04-01', 0, 'Germ-protection bathing soap value pack of 4 x 125g.'],
    [kiranaShopId, 'household-necessities', 'Detergent Powder', 'वॉशिंग पाउडर', 'Surf Excel Easy Wash', 142, 155, 18, '1', 'kg', 55, 12, 'SRF-2611', '2028-02-15', 0, 'Stain-removal detergent powder for bucket and machine wash.'],
    [kiranaShopId, 'household-necessities', 'Detergent Bar', 'कपड़े धोने का साबुन', 'Rin', 32, 35, 18, '250', 'g', 80, 15, 'RIN-2611', '2028-03-01', 0, 'Bright-clean detergent bar for stubborn collar stains.'],
    [kiranaShopId, 'household-necessities', 'Dishwashing Soap Bar', 'बर्तन धोने का साबुन', 'Vim', 34, 38, 18, '300', 'g', 75, 15, 'VIM-2611', '2028-01-20', 0, 'Power of 100 lemons grease-cutting dishwash bar.'],
    [kiranaShopId, 'household-necessities', 'Disinfectant Floor Cleaner', 'फ्लोर क्लीनर', 'Lizol Citrus', 198, 215, 18, '1', 'litre', 32, 8, 'LZL-2610', '2028-02-28', 0, 'Kills 99.9% germs and leaves fresh citrus fragrance.'],
    [kiranaShopId, 'household-necessities', 'PowerPlus Toilet Cleaner', 'टॉयलेट क्लीनर', 'Harpic', 102, 112, 18, '500', 'ml', 40, 10, 'HRP-2610', '2028-01-15', 0, '10x better stain removal thick liquid toilet cleaner.'],
    [kiranaShopId, 'household-necessities', 'Strong Teeth Toothpaste', 'टूथपेस्ट', 'Colgate', 112, 125, 18, '200', 'g', 60, 12, 'CLG-2611', '2027-11-30', 0, 'Calcium-boost anti-cavity family toothpaste.'],
    [kiranaShopId, 'household-necessities', 'Soft Bristle Toothbrush (Pack of 2)', 'टूथब्रश', 'Oral-B', 58, 65, 18, '2', 'piece', 50, 10, 'ORB-2609', null, 0, 'Gentle criss-cross bristles for daily plaque removal.'],
    [kiranaShopId, 'household-necessities', 'Anti-Dandruff Shampoo', 'शैंपू', 'Clinic Plus', 185, 205, 18, '355', 'ml', 28, 8, 'CLP-2610', '2028-03-10', 0, 'Milk protein formula for strong & healthy hair.'],
    [kiranaShopId, 'household-necessities', 'Amla Hair Oil', 'आंवला हेयर ऑयल', 'Dabur Amla', 118, 130, 18, '275', 'ml', 36, 10, 'DBR-2610', '2028-01-30', 0, 'Nourishing Indian gooseberry hair oil.'],
    [kiranaShopId, 'household-necessities', 'Safety Matchbox (Pack of 10)', 'माचिस', 'Ship', 20, 22, 12, '10', 'packet', 95, 20, 'SHP-2608', null, 0, 'Damp-resistant carbonized safety matchboxes.'],
    [kiranaShopId, 'household-necessities', 'Sandalwood Agarbatti', 'अगरबत्ती', 'Cycle Three-in-One', 65, 72, 5, '1', 'packet', 60, 12, 'CYC-2609', null, 0, 'Long-lasting traditional pooja incense sticks (100 sticks).'],
    [kiranaShopId, 'household-necessities', 'Soft Toilet Paper Rolls (4 Pack)', 'टॉयलेट पेपर', 'Origami', 145, 160, 12, '4', 'piece', 24, 8, 'ORG-2610', null, 0, '2-ply soft hygienic virgin pulp tissue rolls.'],
    [kiranaShopId, 'household-necessities', 'Ultra Sanitary Napkins XL (15 Pads)', 'सैनिटरी नैपकिन', 'Whisper Ultra', 165, 180, 0, '1', 'packet', 42, 10, 'WSP-2610', '2028-06-30', 0, 'GST-exempt hygienic cottony-soft XL pads with wings.'],

    // I. Fresh Vegetables
    [kiranaShopId, 'fresh-vegetables', 'Fresh Farm Potatoes', 'आलू', 'Farm Fresh', 32, 38, 0, '1', 'kg', 80, 15, 'VEG-1204', '2026-12-18', 0, 'Clean soil-free Pahadi & Agra potatoes.'],
    [kiranaShopId, 'fresh-vegetables', 'Nashik Red Onions', 'प्याज़', 'Nashik Mandi', 42, 48, 0, '1', 'kg', 75, 15, 'VEG-1204', '2026-12-20', 0, 'Crisp pungent medium-sized Nashik red onions.'],
    [kiranaShopId, 'fresh-vegetables', 'Desi Red Tomatoes', 'टमाटर', 'Farm Fresh', 38, 44, 0, '1', 'kg', 50, 12, 'VEG-1204', '2026-12-10', 0, 'Juicy vine-ripened desi tomatoes for everyday gravies.'],
    [kiranaShopId, 'fresh-vegetables', 'Fresh Garlic (Lehsun)', 'लहसुन', 'Kota Farm', 65, 75, 0, '250', 'g', 35, 10, 'VEG-1204', '2026-12-28', 0, 'Aromatic medium-clove dry garlic bulbs.'],
    [kiranaShopId, 'fresh-vegetables', 'Fresh Ginger (Adrak)', 'अदरक', 'Farm Fresh', 36, 42, 0, '250', 'g', 30, 10, 'VEG-1204', '2026-12-16', 0, 'Washed fresh aromatic ginger for chai and cooking.'],
    [kiranaShopId, 'fresh-vegetables', 'Fresh Green Chilli', 'हरी मिर्च', 'Farm Fresh', 22, 26, 0, '250', 'g', 28, 10, 'VEG-1204', '2026-12-11', 0, 'Crisp spicy dark green chillies.'],

    // J. Government Ration / PDS Items (at Janata Fair Price Ration Shop)
    [pdsShopId, 'govt-ration-pds', 'PDS Subsidized Rice (NFSA)', 'सरकारी राशन चावल', 'Govt PDS / FCI', 3, 35, 0, '1', 'kg', 250, 40, 'PDS-R-2612', '2027-10-31', 1, 'Public Distribution System (NFSA) subsidized parboiled rice for Ration Card holders.'],
    [pdsShopId, 'govt-ration-pds', 'PDS Subsidized Wheat (NFSA)', 'सरकारी राशन गेहूं', 'Govt PDS / FCI', 2, 28, 0, '1', 'kg', 300, 50, 'PDS-W-2612', '2027-10-31', 1, 'Public Distribution System (NFSA) subsidized wheat at ₹2/kg for eligible families.'],
    [pdsShopId, 'govt-ration-pds', 'PDS Subsidized Sugar (AAY)', 'सरकारी राशन चीनी', 'Govt PDS', 13.5, 45, 0, '1', 'kg', 120, 25, 'PDS-S-2612', '2027-09-30', 1, 'Subsidized ration sugar under Antyodaya Anna Yojana quota.'],
    [pdsShopId, 'govt-ration-pds', 'PDS Subsidized Toor Dal', 'सरकारी अरहर दाल', 'NAFED / PDS', 60, 160, 0, '1', 'kg', 85, 20, 'PDS-D-2612', '2027-08-31', 1, 'Subsidized protein-rich dal distributed via Fair Price Shops.'],
    [pdsShopId, 'govt-ration-pds', 'Bharat Fortified Atta (Subsidized)', 'भारत फोर्टिफाइड आटा', 'NCCF / Govt', 27.5, 45, 0, '1', 'kg', 8, 20, 'PDS-A-2612', '2027-01-15', 1, 'Government Bharat Atta fortified with Iron, Folic Acid & Vitamin B12.'],
  ];

  const imageMapPath = path.join(__dirname, 'config/product_images.json');
  const productImages = fs.existsSync(imageMapPath)
    ? JSON.parse(fs.readFileSync(imageMapPath, 'utf8'))
    : {};

  const prodIdByName = {};
  for (const p of productsData) {
    const imgUrl = productImages[p[2]] || null;
    const [res] = await pool.query(
      `INSERT INTO products (
        shop_id, category_id, name, name_hi, brand, price, mrp, gst_rate,
        pack_quantity, unit, stock_quantity, low_stock_threshold, batch_number,
        expiry_date, is_pds_item, description, image_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p[0], catIds[p[1]], p[2], p[3], p[4], p[5], p[6], p[7],
        p[8], p[9], p[10], p[11], p[12], p[13], p[14], p[15], imgUrl,
      ]
    );
    prodIdByName[p[2]] = { id: res.insertId, price: p[5], gst: p[7], name: p[2], name_hi: p[3], pack: `${p[8]} ${p[9]}` };
  }

  // 5. Seed Realistic Historical Orders across months (for Analytics & Sales Reports)
  const sampleOrders = [
    {
      order_number: 'ORD-260812-1001',
      invoice_number: 'INV-260812-1001',
      customer: 'customer@kirana.in',
      shopId: kiranaShopId,
      delivery_type: 'delivery',
      payment_method: 'upi',
      payment_status: 'paid',
      upi_ref: 'UPI260812991001',
      status: 'delivered',
      created_at: '2026-08-12 10:30:00',
      items: [
        { name: 'Basmati Rice', qty: 2 },
        { name: 'Chakki Fresh Wheat Flour (Atta)', qty: 2 },
        { name: 'Toor Dal (Arhar Dal)', qty: 2 },
        { name: 'Kachi Ghani Mustard Oil', qty: 2 },
      ],
    },
    {
      order_number: 'ORD-260915-1002',
      invoice_number: 'INV-260915-1002',
      customer: 'vikram@example.in',
      shopId: kiranaShopId,
      delivery_type: 'delivery',
      payment_method: 'online',
      payment_status: 'paid',
      upi_ref: 'PAY2609154421',
      status: 'delivered',
      created_at: '2026-09-15 15:20:00',
      items: [
        { name: 'Pure Desi Cow Ghee', qty: 2 },
        { name: 'California Almonds (Badam)', qty: 2 },
        { name: 'Whole Cashews W320 (Kaju)', qty: 1 },
        { name: 'Assam CTC Leaf Tea', qty: 2 },
      ],
    },
    {
      order_number: 'ORD-261018-1003',
      invoice_number: 'INV-261018-1003',
      customer: 'priya@example.in',
      shopId: kiranaShopId,
      delivery_type: 'pickup',
      payment_method: 'upi',
      payment_status: 'paid',
      upi_ref: 'UPI2610187732',
      status: 'delivered',
      created_at: '2026-10-18 11:45:00',
      items: [
        { name: 'Turmeric Powder (Haldi)', qty: 2 },
        { name: 'Red Chilli Powder (Mirch)', qty: 2 },
        { name: 'Garam Masala', qty: 2 },
        { name: 'Detergent Powder', qty: 2 },
        { name: 'Disinfectant Floor Cleaner', qty: 1 },
      ],
    },
    {
      order_number: 'ORD-261110-1004',
      invoice_number: 'INV-261110-1004',
      customer: 'sunita@example.in',
      shopId: pdsShopId,
      delivery_type: 'pickup',
      payment_method: 'cod',
      payment_status: 'paid',
      upi_ref: null,
      status: 'delivered',
      created_at: '2026-11-10 09:15:00',
      items: [
        { name: 'PDS Subsidized Rice (NFSA)', qty: 10 },
        { name: 'PDS Subsidized Wheat (NFSA)', qty: 15 },
        { name: 'PDS Subsidized Sugar (AAY)', qty: 2 },
        { name: 'PDS Subsidized Toor Dal', qty: 2 },
      ],
    },
    {
      order_number: 'ORD-261125-1005',
      invoice_number: 'INV-261125-1005',
      customer: 'amitabh@example.in',
      shopId: kiranaShopId,
      delivery_type: 'delivery',
      payment_method: 'upi',
      payment_status: 'paid',
      upi_ref: 'UPI2611255519',
      status: 'delivered',
      created_at: '2026-11-25 17:40:00',
      items: [
        { name: 'Basmati Rice', qty: 1 },
        { name: 'Chakki Fresh Wheat Flour (Atta)', qty: 2 },
        { name: 'Sulphur-Free White Sugar', qty: 3 },
        { name: 'Iodized Vacuum Salt', qty: 2 },
        { name: 'Bathing Soap (Pack of 4)', qty: 1 },
      ],
    },
    {
      order_number: 'ORD-261202-1006',
      invoice_number: 'INV-261202-1006',
      customer: 'customer@kirana.in',
      shopId: kiranaShopId,
      delivery_type: 'delivery',
      payment_method: 'upi',
      payment_status: 'paid',
      upi_ref: 'UPI2612028834',
      status: 'out_for_delivery',
      created_at: '2026-12-02 14:10:00',
      items: [
        { name: 'Toor Dal (Arhar Dal)', qty: 2 },
        { name: 'Kachi Ghani Mustard Oil', qty: 1 },
        { name: 'Fresh Farm Potatoes', qty: 2 },
        { name: 'Nashik Red Onions', qty: 2 },
        { name: 'Desi Red Tomatoes', qty: 1 },
      ],
    },
    {
      order_number: 'ORD-261204-1007',
      invoice_number: 'INV-261204-1007',
      customer: 'customer@kirana.in',
      shopId: kiranaShopId,
      delivery_type: 'delivery',
      payment_method: 'cod',
      payment_status: 'pending',
      upi_ref: null,
      status: 'pending',
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      items: [
        { name: 'Chakki Fresh Wheat Flour (Atta)', qty: 1 },
        { name: 'Assam CTC Leaf Tea', qty: 1 },
        { name: 'Glucose Biscuits Family Pack', qty: 2 },
        { name: 'Full Cream Milk', qty: 2 },
      ],
    },
    {
      order_number: 'ORD-261203-1008',
      invoice_number: 'INV-261203-1008',
      customer: 'vikram@example.in',
      shopId: kiranaShopId,
      delivery_type: 'delivery',
      payment_method: 'upi',
      payment_status: 'paid',
      upi_ref: 'UPI2612031212',
      status: 'cancelled',
      cancellation_reason: 'Ordered wrong pack size by mistake',
      refund_status: 'requested',
      created_at: '2026-12-03 16:00:00',
      items: [
        { name: 'Refined Sunflower Oil', qty: 2 },
      ],
    },
  ];

  let complaintOrderId = null;

  for (const ord of sampleOrders) {
    let subtotal = 0;
    let totalGst = 0;
    const lines = ord.items.map((it) => {
      const p = prodIdByName[it.name];
      const lineTotal = Number((p.price * it.qty).toFixed(2));
      const lineSubtotal = Number((lineTotal / (1 + p.gst / 100)).toFixed(2));
      const lineGst = Number((lineTotal - lineSubtotal).toFixed(2));
      subtotal += lineSubtotal;
      totalGst += lineGst;
      return { p, qty: it.qty, lineSubtotal, lineGst, lineTotal };
    });

    const cgst = Number((totalGst / 2).toFixed(2));
    const sgst = Number((totalGst - cgst).toFixed(2));
    const gross = Number((subtotal + totalGst).toFixed(2));
    const deliveryCharge = ord.delivery_type === 'delivery' && gross < 500 ? 25 : 0;
    const totalAmount = Number((gross + deliveryCharge).toFixed(2));

    const cust = usersData.find((u) => u[2] === ord.customer);
    const [oRes] = await pool.query(
      `INSERT INTO orders (
        order_number, invoice_number, customer_id, shop_id, delivery_type,
        payment_method, payment_status, upi_transaction_ref, status,
        subtotal, cgst_amount, sgst_amount, delivery_charge, total_amount,
        delivery_address, delivery_city, delivery_state, delivery_pincode, customer_mobile,
        cancellation_reason, refund_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ord.order_number, ord.invoice_number, userIds[ord.customer], ord.shopId, ord.delivery_type,
        ord.payment_method, ord.payment_status, ord.upi_ref, ord.status,
        Number(subtotal.toFixed(2)), cgst, sgst, deliveryCharge, totalAmount,
        cust[4], cust[6], cust[5], cust[7], cust[1],
        ord.cancellation_reason || null, ord.refund_status || 'none', ord.created_at,
      ]
    );

    if (ord.order_number === 'ORD-261202-1006') {
      complaintOrderId = oRes.insertId;
    }

    for (const l of lines) {
      await pool.query(
        `INSERT INTO order_items (
          order_id, product_id, product_name, product_name_hi, pack_label,
          unit_price, gst_rate, quantity, line_subtotal, line_gst, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [oRes.insertId, l.p.id, l.p.name, l.p.name_hi, l.p.pack, l.p.price, l.p.gst, l.qty, l.lineSubtotal, l.lineGst, l.lineTotal]
      );
    }
  }

  // 6. Seed a sample complaint for Admin complaint handling demo
  if (complaintOrderId) {
    await pool.query(
      `INSERT INTO complaints (order_id, customer_id, subject, description, status)
       VALUES (?, ?, ?, ?, 'open')`,
      [
        complaintOrderId,
        userIds['customer@kirana.in'],
        'Delivery slightly delayed',
        'Order has been out for delivery for over 2 hours. Please check with the delivery person.',
      ]
    );
  }

  // 7. Seed Customer Addresses
  for (const u of usersData.filter((x) => x[3] === 'customer')) {
    await pool.query(
      `INSERT INTO customer_addresses (user_id, label, recipient_name, mobile, address_line, city, state, pincode, is_default)
       VALUES (?, 'Home', ?, ?, ?, ?, ?, ?, 1)`,
      [userIds[u[2]], u[0], u[1], u[4], u[6], u[5], u[7]]
    );
  }
  // Extra Work address for demo customer Ananya Sharma
  await pool.query(
    `INSERT INTO customer_addresses (user_id, label, recipient_name, mobile, address_line, city, state, pincode, is_default)
     VALUES (?, 'Work', 'Ananya Sharma', '9876543210', 'Office 402, Tech Park, Malviya Nagar', 'Jaipur', 'Rajasthan', '302017', 0)`,
    [userIds['customer@kirana.in']]
  );
  // Set sample DOB for Ananya Sharma
  await pool.query(`UPDATE users SET date_of_birth = '1994-05-18' WHERE id = ?`, [userIds['customer@kirana.in']]);

  // 8. Seed Customer Loyalty Tokens, Credit Accounts, Khata Transactions & Payments
  const creditSeeds = [
    { email: 'customer@kirana.in', balance: 620, earned: 650, redeemed: 30, eligible: 1, limit: 300, outstanding: 150, paid: 100 },
    { email: 'priya@example.in', balance: 540, earned: 540, redeemed: 0, eligible: 1, limit: 300, outstanding: 0, paid: 0 },
    { email: 'amitabh@example.in', balance: 510, earned: 510, redeemed: 0, eligible: 1, limit: 300, outstanding: 220, paid: 80 },
    { email: 'vikram@example.in', balance: 340, earned: 340, redeemed: 0, eligible: 0, limit: 300, outstanding: 0, paid: 0 },
    { email: 'sunita@example.in', balance: 180, earned: 180, redeemed: 0, eligible: 0, limit: 300, outstanding: 0, paid: 0 },
  ];

  for (const cs of creditSeeds) {
    await pool.query(
      `INSERT INTO customer_credit (customer_id, token_balance, total_tokens_earned, total_tokens_redeemed, is_credit_eligible, credit_limit, outstanding_amount, total_paid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userIds[cs.email], cs.balance, cs.earned, cs.redeemed, cs.eligible, cs.limit, cs.outstanding, cs.paid]
    );
  }

  // Token transaction history
  const tokenHistory = [
    [userIds['customer@kirana.in'], null, kiranaShopId, 'earned', 400, 400, 'Earned on order ORD-260812-1001', '2026-08-12 10:35:00'],
    [userIds['customer@kirana.in'], null, kiranaShopId, 'earned', 250, 650, 'Earned on order ORD-261202-1006', '2026-12-02 14:15:00'],
    [userIds['customer@kirana.in'], null, kiranaShopId, 'redeemed', 30, 620, 'Redeemed loyalty festival discount', '2026-12-03 11:00:00'],
    [userIds['priya@example.in'], null, kiranaShopId, 'earned', 540, 540, 'Earned on order ORD-261018-1003 & loyalty bonus', '2026-10-18 11:50:00'],
    [userIds['amitabh@example.in'], null, kiranaShopId, 'earned', 510, 510, 'Earned on order ORD-261125-1005 & repeat buyer bonus', '2026-11-25 17:45:00'],
    [userIds['vikram@example.in'], null, kiranaShopId, 'earned', 340, 340, 'Earned on order ORD-260915-1002', '2026-09-15 15:25:00'],
    [userIds['sunita@example.in'], null, pdsShopId, 'earned', 180, 180, 'Earned on PDS ration order ORD-261110-1004', '2026-11-10 09:20:00'],
  ];
  for (const th of tokenHistory) {
    await pool.query(
      `INSERT INTO token_transactions (customer_id, order_id, shop_id, type, tokens, balance_after, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      th
    );
  }

  // Credit / Udhari transactions & payments (100% matching customer_credit balances)
  await pool.query(
    `INSERT INTO credit_transactions (customer_id, shop_id, order_id, transaction_ref, type, amount, balance_after, status, description, created_at)
     VALUES
      (?, ?, NULL, 'KHT-261120-1001', 'debit', 250.00, 250.00, 'pending', 'Udhari grocery purchase at Sharma Kirana Store', '2026-11-20 12:00:00'),
      (?, ?, NULL, 'PAY-261128-1002', 'payment', 100.00, 150.00, 'completed', 'Partial Khata payment received (UPI)', '2026-11-28 18:30:00'),
      (?, ?, NULL, 'KHT-261126-1003', 'debit', 300.00, 300.00, 'pending', 'Monthly Kirana Udhari purchase', '2026-11-26 10:15:00'),
      (?, ?, NULL, 'PAY-261201-1004', 'payment', 80.00, 220.00, 'completed', 'Partial Khata payment received (Cash)', '2026-12-01 16:45:00')`,
    [
      userIds['customer@kirana.in'], kiranaShopId,
      userIds['customer@kirana.in'], kiranaShopId,
      userIds['amitabh@example.in'], kiranaShopId,
      userIds['amitabh@example.in'], kiranaShopId,
    ]
  );

  await pool.query(
    `INSERT INTO credit_payments (customer_id, shop_id, recorded_by, payment_ref, amount, payment_mode, notes, payment_date)
     VALUES
      (?, ?, ?, 'PAY-261128-1002', 100.00, 'upi', 'Received via PhonePe UPI', '2026-11-28 18:30:00'),
      (?, ?, ?, 'PAY-261201-1004', 80.00, 'cash', 'Paid in cash at counter', '2026-12-01 16:45:00')`,
    [
      userIds['customer@kirana.in'], kiranaShopId, userIds['shopkeeper@kirana.in'],
      userIds['amitabh@example.in'], kiranaShopId, userIds['shopkeeper@kirana.in'],
    ]
  );

  // 9. Seed My Ration Saved Grocery List for Ananya Sharma
  const [rationRes] = await pool.query(
    `INSERT INTO my_ration (customer_id, name) VALUES (?, 'My Monthly Kirana Ration')`,
    [userIds['customer@kirana.in']]
  );
  const rationStaples = [
    { name: 'Basmati Rice', qty: 1 },
    { name: 'Chakki Fresh Wheat Flour (Atta)', qty: 2 },
    { name: 'Toor Dal (Arhar Dal)', qty: 1 },
    { name: 'Kachi Ghani Mustard Oil', qty: 1 },
    { name: 'Iodized Vacuum Salt', qty: 2 },
  ];
  for (const item of rationStaples) {
    const p = prodIdByName[item.name];
    if (p) {
      await pool.query(
        `INSERT INTO my_ration_items (ration_id, product_id, quantity) VALUES (?, ?, ?)`,
        [rationRes.insertId, p.id, item.qty]
      );
    }
  }

  console.log('Seed completed successfully!');
  console.log('Demo Accounts (all password: password123):');
  console.log('  Admin:            admin@kirana.in');
  console.log('  Kirana Owner:     shopkeeper@kirana.in');
  console.log('  PDS Ration Owner: pds@ration.in');
  console.log('  Customer:         customer@kirana.in');
  return { skipped: false };
}

if (require.main === module) {
  seedData({ reset: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedData };
