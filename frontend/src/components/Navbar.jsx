import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ShoppingBag,
  ShoppingCart,
  Store,
  ShieldCheck,
  Package,
  LogOut,
  User,
  Menu,
  X,
  BookOpen,
  ShoppingBasket,
  Coins,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (path) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
      location.pathname === path
        ? 'bg-kirana-700 text-white'
        : 'text-slate-700 hover:bg-kirana-50 hover:text-kirana-700'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-green-100 shadow-sm no-print">
      <div className="bg-gradient-to-r from-kirana-800 via-kirana-700 to-saffron-600 text-white text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
         <span className="font-medium">
            Free Home Delivery above ₹200 | UPI, COD &amp; Online Payment | Exchange at Store Only
          </span>
        </div>
      </div>

     <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
  <div className="flex items-center justify-between h-16">
    <Link to="/" className="flex items-center gap-2.5">
      <img
        src="/kirana-logo.webp"
        alt="Kirana 2.0 Logo"
        className="w-12 h-12 object-contain"
      />
      <div>
        <div className="text-lg font-extrabold tracking-tight text-kirana-900 leading-none">
          Kirana 2.0
        </div>
        <div className="text-[11px] text-slate-500 font-medium">
          Apna Kirana, Apno Ka Bharosa!
        </div>
      </div>
    </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link to="/" className={navLinkClass('/')}>
              <ShoppingBag className="w-4 h-4" /> Storefront
            </Link>

            {user?.role === 'customer' && (
              <>
                <Link to="/orders" className={navLinkClass('/orders')}>
                  <Package className="w-4 h-4" /> My Orders
                </Link>
                <Link to="/ration" className={navLinkClass('/ration')}>
                  <ShoppingBasket className="w-4 h-4" /> My Ration
                </Link>
                <Link to="/khata" className={navLinkClass('/khata')}>
                  <BookOpen className="w-4 h-4" /> My Khata
                </Link>
                <Link to="/tokens" className={navLinkClass('/tokens')}>
                  <Coins className="w-4 h-4" /> Tokens
                </Link>
                <Link to="/profile" className={navLinkClass('/profile')}>
                  <User className="w-4 h-4" /> Profile
                </Link>
              </>
            )}

            {user?.role === 'shopkeeper' && (
              <Link to="/shopkeeper" className={navLinkClass('/shopkeeper')}>
                <Store className="w-4 h-4" /> Shopkeeper Panel
              </Link>
            )}

            {user?.role === 'admin' && (
              <Link to="/admin" className={navLinkClass('/admin')}>
                <ShieldCheck className="w-4 h-4" /> Admin Panel
              </Link>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {(!user || user.role === 'customer') && (
              <Link
                to="/cart"
                className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-saffron-50 text-saffron-700 hover:bg-saffron-100 font-semibold text-sm border border-saffron-200 transition"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Cart</span>
                {itemCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 text-xs font-bold rounded-full bg-saffron-600 text-white">
                    {itemCount}
                  </span>
                )}
              </Link>
            )}

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="text-right">
                  <div className="text-sm font-semibold text-slate-800 leading-tight">{user.full_name}</div>
                  <div className="text-[11px] uppercase tracking-wide font-bold text-kirana-700">
                    {user.role}
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-kirana-700 border border-kirana-200 hover:bg-kirana-50 transition"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-kirana-700 text-white hover:bg-kirana-800 shadow-sm transition"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          <button
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-slate-100 px-4 py-3 space-y-2">
          <Link to="/" onClick={() => setMobileOpen(false)} className={navLinkClass('/')}>
            <ShoppingBag className="w-4 h-4" /> Storefront
          </Link>
          {(!user || user.role === 'customer') && (
            <Link to="/cart" onClick={() => setMobileOpen(false)} className={navLinkClass('/cart')}>
              <ShoppingCart className="w-4 h-4" /> Cart ({itemCount})
            </Link>
          )}
          {user?.role === 'customer' && (
            <>
              <Link to="/orders" onClick={() => setMobileOpen(false)} className={navLinkClass('/orders')}>
                <Package className="w-4 h-4" /> My Orders
              </Link>
              <Link to="/ration" onClick={() => setMobileOpen(false)} className={navLinkClass('/ration')}>
                <ShoppingBasket className="w-4 h-4" /> My Ration
              </Link>
              <Link to="/khata" onClick={() => setMobileOpen(false)} className={navLinkClass('/khata')}>
                <BookOpen className="w-4 h-4" /> My Khata
              </Link>
              <Link to="/tokens" onClick={() => setMobileOpen(false)} className={navLinkClass('/tokens')}>
                <Coins className="w-4 h-4" /> My Tokens
              </Link>
              <Link to="/profile" onClick={() => setMobileOpen(false)} className={navLinkClass('/profile')}>
                <User className="w-4 h-4" /> My Profile
              </Link>
            </>
          )}
          {user?.role === 'shopkeeper' && (
            <Link to="/shopkeeper" onClick={() => setMobileOpen(false)} className={navLinkClass('/shopkeeper')}>
              <Store className="w-4 h-4" /> Shopkeeper Panel
            </Link>
          )}
          {user?.role === 'admin' && (
            <Link to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass('/admin')}>
              <ShieldCheck className="w-4 h-4" /> Admin Panel
            </Link>
          )}
          <div className="pt-2 border-t border-slate-100">
            {user ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <User className="w-4 h-4 text-kirana-700" />
                  <span>{user.full_name} ({user.role})</span>
                </div>
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    handleLogout();
                  }}
                  className="text-sm font-semibold text-red-600"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2 rounded-lg border border-kirana-600 text-kirana-700 font-semibold text-sm"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2 rounded-lg bg-kirana-700 text-white font-semibold text-sm"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
