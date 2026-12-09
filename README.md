# Kirana 2.0 – Apna Kirana, Apno Ka Bharosa!

Kirana 2.0 is a full-stack Indian Kirana Store & Government PDS Ration Shop web application built with **React**, **Tailwind CSS**, **Node.js**, **Express.js**, **MySQL**, and **JWT Role-Based Access Control**.

It supports customers, private Kirana storekeepers, Government Fair Price (PDS) ration shop dealers, and platform administrators with bilingual (English + Hindi) product catalogs, GST billing, digital Khata (udhari) credit, loyalty tokens, and saved monthly ration lists.

---

## Key Features

### Customer Portal
- **Bilingual Storefront**: 10 Indian grocery & PDS categories with 75 seeded products featuring English/Hindi names, product photos, search, sorting, and Private Kirana vs. Govt PDS Ration shop filtering.
- **Smart Cart & Checkout**: Multi-shop cart splitting (automatically generates separate orders and GST invoices per shop), Home Delivery (`₹25` under `₹500`, free at `₹500+`) or Store Pickup, and Indian mobile (`10-digit`), 6-digit PIN code, and UPI ID validation.
- **Flexible Payments**: Cash on Delivery (`COD`), `UPI`, `Online`, and `Khata` credit (`₹300` max credit limit).
- **GST Invoices & PDF Receipts**: Printable/downloadable A4 and thermal receipt PDFs (`DD-MM-YYYY`, `₹`) with CGST, SGST, and IGST breakdowns via `jsPDF`.
- **My Ration (`/ration`)**: Save monthly staple lists with live pricing, stock availability warnings, and quick re-ordering.
- **Loyalty Tokens (`/tokens`)**: Earn `1` loyalty token per `₹5` spent; unlock a `₹300` Khata credit limit once you reach `500` tokens.
- **My Khata (`/khata`)**: View udhari balance, credit utilization, and transaction ledger; repay balances via UPI/Online and download PDF Khata statements and payment receipts.
- **Profile, Orders & Complaints**: Manage profile photo, ration card number, saved Home/Work/Other delivery addresses, track orders, cancel orders (with automatic stock, token, and credit reversal), and raise order complaints.

### Shopkeeper Portal (`/shopkeeper`)
- **Dashboard KPIs & Alerts**: Monitor orders, revenue, low-stock items, and expiring-soon product batches.
- **Product & Inventory Management**: Create/edit/delete products with image uploads (`multer`), GST rates, MRP, batch numbers, expiry dates, and quick stock adjustments.
- **Order Fulfillment**: Accept, pack, dispatch (`out_for_delivery` / `ready_for_pickup`), deliver, or reject orders with automatic stock management and GST invoice viewing.
- **Analytics & Reports**: Interactive Recharts revenue, category, and order analytics with date presets (`Today`, `7d`, `30d`, `This Month`, `This Year`, `Custom Range`), PDF report downloads, and CSV exports.
- **Customer Khata Management**: View customer credit accounts, inspect full Khata ledgers, record Cash/UPI/Online repayments, and generate PDF statements and receipts.

### Admin Portal (`/admin`)
- **Platform Analytics**: Recharts visualizations for platform revenue, monthly orders, top products, and user growth.
- **Shopkeeper Approvals**: Approve, reject, or toggle active status for Private Kirana and Govt PDS Ration shopkeepers.
- **User, Category & Product Oversight**: Edit or block/unblock users, manage categories, and monitor product listings.
- **Orders & Complaints Resolution**: Track platform orders and resolve customer complaints and refund requests.

---

## Tech Stack

- **Frontend**: React 18, Vite 5, Tailwind CSS 3, React Router v6, Axios, Lucide React, Recharts, jsPDF (`jspdf`, `jspdf-autotable`)
- **Backend**: Node.js, Express.js, MySQL (`mysql2`), JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `cors`, `dotenv`
- **Database**: MySQL 8.0+ (`utf8mb4`)

---

## Project Structure

```text
Kirana-2.0-main/
├── backend/
│   ├── src/
│   │   ├── config/          # MySQL pool, schema.sql, auto-migrations, product_images.json
│   │   ├── middleware/      # JWT auth & multer image upload config
│   │   ├── routes/          # Auth, products, orders, ration, loyalty, profile, complaints, shopkeeper, admin
│   │   ├── utils/           # Loyalty/Khata helpers & Indian format validators
│   │   ├── seed.js          # Database schema setup & realistic seed script
│   │   └── server.js        # Express app entry point
│   ├── uploads/             # Seeded & uploaded product images
│   ├── .env.example         # Environment variables template
│   └── package.json
├── frontend/
│   ├── public/              # Static assets (logo)
│   ├── src/
│   │   ├── api/             # Axios client with JWT interceptor
│   │   ├── components/      # Navbar, Footer, InvoiceModal, UpiPaymentModal, Khata & Analytics sections
│   │   ├── context/         # AuthContext & CartContext
│   │   ├── pages/           # Storefront, ProductDetail, CartCheckout, Orders, Ration, Khata, Tokens, Profile, Dashboards
│   │   ├── utils/           # INR/date formatters, constants, jsPDF generators
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vite.config.js       # Proxies /api and /uploads to backend port 5000
│   └── package.json
├── .gitignore
└── README.md
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js** (v18+ recommended)
- **MySQL Server** 8.0+

### 1. Clone the Repository
```bash
git clone https://github.com/nitin-108-ai/Kirana-2..0.git
cd Kirana-2..0
```

### 2. Create MySQL Database & User
```sql
CREATE DATABASE IF NOT EXISTS kirana_ration_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'kirana_user'@'localhost' IDENTIFIED WITH mysql_native_password BY 'kirana_pass_2026';
GRANT ALL PRIVILEGES ON kirana_ration_db.* TO 'kirana_user'@'localhost';
FLUSH PRIVILEGES;
```

### 3. Configure Backend Environment
Copy the example environment file and update credentials if needed:
```bash
cd backend
cp .env.example .env
```
Default environment variables (`backend/.env.example`):
```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=kirana_user
DB_PASSWORD=your_mysql_password
DB_NAME=kirana_ration_db
JWT_SECRET=your_secure_jwt_secret
CLIENT_URL=http://localhost:5173
```

### 4. Install, Seed & Run Backend
```bash
cd backend
npm install
npm run seed
npm start
```
- Use `npm run dev` for watch mode (`node --watch src/server.js`).
- The backend runs schema migrations automatically on startup and serves the API at `http://localhost:5000` (health check: `GET /api/health`).

### 5. Install & Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/uploads` requests to `http://localhost:5000`.

---

## API Endpoints Overview

| Route Group | Description |
|---|---|
| `/api/health` | Service and MySQL connectivity health check |
| `/api/auth` | User/shopkeeper registration, login, current user, profile updates |
| `/api/products` | Categories, approved shops, product listing & product detail |
| `/api/orders` | Multi-shop order placement, customer orders, cancellations, GST invoices |
| `/api/ration` | Saved monthly ration list (`My Ration`) CRUD |
| `/api/loyalty` | Loyalty token summary, Khata ledger statement, and Khata repayments |
| `/api/profile` | Customer profile, photo upload, password update, and saved addresses |
| `/api/complaints` | Customer order complaint submission & history |
| `/api/shopkeeper` | Store KPIs, product/inventory CRUD, orders, reports, analytics, customer Khata |
| `/api/admin` | Platform analytics, user/shopkeeper moderation, categories, orders, complaints |

---

## Demo Login Accounts

All seeded accounts use the password **`password123`**:

| Role | Email | Notes |
|---|---|---|
| Customer | `customer@kirana.in` | Pre-seeded with Loyalty Tokens, Khata ledger & My Ration list |
| Private Kirana Owner | `shopkeeper@kirana.in` | Sharma Kirana & General Store (Approved) |
| Govt PDS Ration Owner | `pds@ration.in` | Janata Fair Price Ration Shop (Approved) |
| Pending Shopkeeper | `pending@kirana.in` | Patel Daily Needs Kirana (Pending Admin approval) |
| Admin | `admin@kirana.in` | Full platform administration & analytics |
