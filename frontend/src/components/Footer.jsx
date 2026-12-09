import React from 'react';
import { ShoppingBag } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-kirana-900 text-green-100 mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <div className="flex items-center gap-2 text-white font-bold text-lg mb-2">
            <ShoppingBag className="w-5 h-5 text-saffron-500" />
            <span>Kirana 2.0</span>
          </div>
          <p className="text-sm text-green-200/80 leading-relaxed">
            Trusted Indian neighbourhood Kirana &amp; Public Distribution System (PDS) digital marketplace
            for daily groceries, grains, spices, dairy, and household essentials.
          </p>
        </div>
       
        <div>
          <h4 className="font-semibold text-white mb-2">Supported Services</h4>
          <ul className="text-sm text-green-200/80 space-y-1">
            <li>Private Kirana Stores &amp; Govt PDS Fair Price Shops</li>
            <li>GST Tax Invoices (CGST + SGST) in Indian Rupees (₹)</li>
            <li>UPI, Cash on Delivery (COD) &amp; Online Payments</li>
            <li>Home Delivery &amp; Self Store Pickup</li>
          </ul>

          <h4 className="font-semibold text-white mt-4 mb-2">Customer Support</h4>
          <ul className="text-sm text-green-200/80 space-y-1">
            <li>Contact Number: +91 9845712687</li>
            <li>Email: support@apnakirana.example</li>
            <li>For Orders, Delivery, Returns &amp; Exchanges, Contact Us.</li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-white mb-2">Role Portals</h4>
          <ul className="text-sm text-green-200/80 space-y-1">
            <li>Customer Portal — Search, Cart, Checkout &amp; Tracking</li>
            <li>Shopkeeper Portal — Products, Stock, Expiry &amp; Bills</li>
            <li>Admin Portal — Approvals, Categories, Refunds &amp; Analytics</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-green-800 py-4 text-center text-xs text-green-300/70">
        © {new Date().getFullYear()} Kirana 2.0 — Apna Kirana, Apno Ka Bharosa!
      </div>
    </footer>
  );
}
