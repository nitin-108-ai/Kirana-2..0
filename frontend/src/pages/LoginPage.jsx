import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck, Store, User, Landmark } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import BackButton from '../components/BackButton';

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'customer@kirana.in', icon: User, color: 'border-kirana-200 bg-kirana-50 text-kirana-800' },
  { label: 'Kirana Owner', email: 'shopkeeper@kirana.in', icon: Store, color: 'border-saffron-200 bg-saffron-50 text-saffron-800' },
  { label: 'Govt PDS Owner', email: 'pds@ration.in', icon: Landmark, color: 'border-amber-200 bg-amber-50 text-amber-800' },
  { label: 'Admin', email: 'admin@kirana.in', icon: ShieldCheck, color: 'border-slate-300 bg-slate-100 text-slate-800' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const performLogin = async (loginEmail, loginPassword) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        identifier: loginEmail,
        password: loginPassword,
      });
      login(res.data.token, res.data.user, res.data.shop);
      const role = res.data.user.role;
      if (role === 'admin') navigate('/admin');
      else if (role === 'shopkeeper') navigate('/shopkeeper');
      else navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    performLogin(identifier, password);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-4">
      <BackButton fallbackTo="/" label="Back to Storefront" />
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 space-y-6">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-kirana-700 text-white flex items-center justify-center mb-3 shadow">
            <LogIn className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign In to Kirana 2.0</h1>
          <p className="text-xs text-slate-500 mt-1">
            Login with your Email or 10-digit Indian Mobile Number
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Email or Mobile Number
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. customer@kirana.in or 9876543210"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 outline-none text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white font-bold text-sm shadow transition disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="text-xs font-bold text-slate-500 text-center uppercase tracking-wider">
            Quick Demo Login (Password: password123)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setIdentifier(acc.email);
                    setPassword('password123');
                    performLogin(acc.email, 'password123');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold hover:opacity-90 transition ${acc.color}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{acc.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-center text-xs text-slate-600">
         New to Kirana 2.0?{' '}
          <Link to="/register" className="font-bold text-saffron-600 hover:underline">
            Create Customer or Shopkeeper Account
          </Link>
        </p>
      </div>
    </div>
  );
}
