import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Store, User } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { INDIAN_STATES } from '../utils/constants';
import { isValidIndianMobile, isValidIndianPincode } from '../utils/format';
import BackButton from '../components/BackButton';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('customer');
  const [form, setForm] = useState({
    full_name: '',
    mobile: '',
    email: '',
    password: '',
    address: '',
    state: 'Rajasthan',
    city: '',
    pincode: '',
    ration_card_number: '',
    shop_name: '',
    shop_name_hi: '',
    shop_type: 'private_kirana',
    gstin: '',
    license_number: '',
    upi_id: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isValidIndianMobile(form.mobile)) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    if (!isValidIndianPincode(form.pincode)) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/register', { ...form, role });
      login(res.data.token, res.data.user, res.data.shop);
      navigate(role === 'shopkeeper' ? '/shopkeeper' : '/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
      <BackButton fallbackTo="/" label="Back to Storefront" />
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-saffron-500 text-white flex items-center justify-center mb-3 shadow">
            <UserPlus className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Create Your Account</h1>
          <p className="text-xs text-slate-500 mt-1">
            Register as an Indian Household Customer or a Kirana / PDS Shopkeeper
          </p>
        </div>

        {/* Role Switcher */}
        <div className="grid grid-cols-2 gap-3 p-1.5 bg-stone-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition ${
              role === 'customer' ? 'bg-kirana-700 text-white shadow' : 'text-slate-600'
            }`}
          >
            <User className="w-4 h-4" /> Customer Account
          </button>
          <button
            type="button"
            onClick={() => setRole('shopkeeper')}
            className={`py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition ${
              role === 'shopkeeper' ? 'bg-saffron-600 text-white shadow' : 'text-slate-600'
            }`}
          >
            <Store className="w-4 h-4" /> Shopkeeper Registration
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
              <input
                name="full_name"
                required
                value={form.full_name}
                onChange={handleChange}
                placeholder="e.g. Rohan Kumar"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Indian Mobile Number (10 digits) *
              </label>
              <input
                name="mobile"
                required
                maxLength={10}
                value={form.mobile}
                onChange={handleChange}
                placeholder="9876543210"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                name="email"
                required
                value={form.email}
                onChange={handleChange}
                placeholder="rohan@example.in"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
              <input
                type="password"
                name="password"
                required
                value={form.password}
                onChange={handleChange}
                placeholder="Min 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Full Address *</label>
            <input
              name="address"
              required
              value={form.address}
              onChange={handleChange}
              placeholder="House / Flat No., Street, Locality"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">State *</label>
              <select
                name="state"
                value={form.state}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-kirana-600 outline-none"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
              <input
                name="city"
                required
                value={form.city}
                onChange={handleChange}
                placeholder="e.g. Jaipur"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">PIN Code (6 digits) *</label>
              <input
                name="pincode"
                required
                maxLength={6}
                value={form.pincode}
                onChange={handleChange}
                placeholder="302017"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
          </div>

          {role === 'customer' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ration Card Number (Optional — for Govt PDS Ration items)
              </label>
              <input
                name="ration_card_number"
                value={form.ration_card_number}
                onChange={handleChange}
                placeholder="e.g. RJ-BPL-2024-008912"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
          )}

          {role === 'shopkeeper' && (
            <div className="p-4 rounded-2xl bg-saffron-50/70 border border-saffron-200 space-y-4">
              <div className="text-xs font-extrabold uppercase tracking-wide text-saffron-800">
                Shop / Kirana Store Details (Admin Approval Required)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name (English) *</label>
                  <input
                    name="shop_name"
                    required
                    value={form.shop_name}
                    onChange={handleChange}
                    placeholder="e.g. Gupta Kirana Store"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name (Hindi)</label>
                  <input
                    name="shop_name_hi"
                    value={form.shop_name_hi}
                    onChange={handleChange}
                    placeholder="उदा. गुप्ता किराना स्टोर"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop Type *</label>
                  <select
                    name="shop_type"
                    value={form.shop_type}
                    onChange={handleChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="private_kirana">Private Kirana / Grocery Store</option>
                    <option value="govt_pds_ration">Govt PDS Fair Price Ration Shop</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop UPI ID</label>
                  <input
                    name="upi_id"
                    value={form.upi_id}
                    onChange={handleChange}
                    placeholder="shopname@upi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
                  <input
                    name="gstin"
                    value={form.gstin}
                    onChange={handleChange}
                    placeholder="15-char GSTIN"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">FSSAI / PDS License No.</label>
                  <input
                    name="license_number"
                    value={form.license_number}
                    onChange={handleChange}
                    placeholder="License Number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white font-bold text-sm shadow transition disabled:opacity-60"
          >
            {loading ? 'Creating Account...' : role === 'shopkeeper' ? 'Register Shop' : 'Register Account'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-kirana-700 hover:underline">
            Login here
          </Link>
        </p>
      </div>
    </div>
  );
}
