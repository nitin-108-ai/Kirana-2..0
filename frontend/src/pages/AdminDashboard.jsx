import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Store,
  Package,
  ClipboardList,
  BarChart3,
  CheckCircle2,
  XCircle,
  Ban,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../api/client';
import { formatINR, formatDateIN } from '../utils/format';
import { ORDER_STATUS_META } from '../utils/constants';
import FeedbackModal from '../components/FeedbackModal';
import { ArrowLeft } from 'lucide-react';

export default function AdminDashboard() {
  const [tab, setTab] = useState('analytics');
  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState([]);
  const [shopkeepers, setShopkeepers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newCat, setNewCat] = useState({ name: '', name_hi: '', is_pds: false });
  const [editingUser, setEditingUser] = useState(null);
  const [resolvingComplaint, setResolvingComplaint] = useState(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [feedback, setFeedback] = useState({ open: false, type: 'success', title: '', message: '' });
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dashRes, usersRes, shopRes, catRes, prodRes, ordRes, compRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/users'),
        api.get('/admin/shopkeepers'),
        api.get('/admin/categories'),
        api.get('/admin/products'),
        api.get('/admin/orders'),
        api.get('/admin/complaints'),
      ]);
      setDashboard(dashRes.data);
      setUsers(usersRes.data.users || []);
      setShopkeepers(shopRes.data.shopkeepers || []);
      setCategories(catRes.data.categories || []);
      setProducts(prodRes.data.products || []);
      setOrders(ordRes.data.orders || []);
      setComplaints(compRes.data.complaints || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const toggleBlockUser = async (u) => {
    await api.put(`/admin/users/${u.id}`, { is_blocked: !u.is_blocked });
    notify(u.is_blocked ? `Unblocked ${u.full_name}` : `Blocked ${u.full_name}`);
    loadAll();
  };

  const saveEditUser = async (e) => {
    e.preventDefault();
    await api.put(`/admin/users/${editingUser.id}`, editingUser);
    setEditingUser(null);
    notify('User details updated');
    loadAll();
  };

  const updateShop = async (id, payload) => {
    await api.patch(`/admin/shopkeepers/${id}`, payload);
    notify('Shopkeeper status updated');
    loadAll();
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', newCat);
      setNewCat({ name: '', name_hi: '', is_pds: false });
      notify('Category added');
      loadAll();
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Failed to Add Category',
        message: err.response?.data?.message || 'Failed to add category.',
      });
    }
  };

  const toggleProductActive = async (p) => {
    await api.patch(`/admin/products/${p.id}`, { is_active: !p.is_active });
    notify('Product listing updated');
    loadAll();
  };

  const updateOrderAdmin = async (orderId, payload) => {
    await api.patch(`/admin/orders/${orderId}`, payload);
    notify('Order / refund updated');
    loadAll();
  };

  const resolveComplaint = (c) => {
    setResolvingComplaint(c);
    setResolutionNote(c.admin_response || 'Issue resolved and verified with shopkeeper.');
  };

  const confirmResolveComplaint = async (e) => {
    e.preventDefault();
    if (!resolvingComplaint) return;
    try {
      await api.patch(`/admin/complaints/${resolvingComplaint.id}`, {
        status: 'resolved',
        admin_response: resolutionNote.trim() || 'Issue resolved.',
      });
      setResolvingComplaint(null);
      notify('Complaint marked as resolved');
      loadAll();
      setFeedback({
        open: true,
        type: 'success',
        title: 'Complaint Resolved',
        message: 'The customer complaint has been marked as resolved.',
      });
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Resolution Failed',
        message: err.response?.data?.message || 'Could not update complaint.',
      });
    }
  };

  if (loading || !dashboard) {
    return <div className="max-w-7xl mx-auto p-8 text-center text-slate-500">Loading Admin Control Panel...</div>;
  }

  const { stats, analytics } = dashboard;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-kirana-900 to-kirana-800 text-white rounded-2xl p-6 shadow flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-saffron-500 flex items-center justify-center shadow">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Admin Control Center</h1>
            <p className="text-xs text-green-200">
              Platform Governance • Shopkeeper Approvals • User Management • Refunds &amp; Analytics
            </p>
          </div>
        </div>
        {stats.pending_shops > 0 && (
          <button
            onClick={() => setTab('shopkeepers')}
            className="px-4 py-2 rounded-xl bg-saffron-500 hover:bg-saffron-600 text-xs font-bold shadow"
          >
            {stats.pending_shops} Pending Shop Approval
          </button>
        )}
      </div>

      {toast && (
        <div className="bg-kirana-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow">
          {toast}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Users', value: stats.total_users },
          { label: 'Shopkeepers', value: stats.total_shopkeepers },
          { label: 'Active Shops', value: stats.active_shops },
          { label: 'Total Products', value: stats.total_products },
          { label: 'Total Orders', value: stats.total_orders },
          { label: 'Total Revenue', value: formatINR(stats.total_revenue) },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{k.label}</div>
            <div className="text-xl font-extrabold text-kirana-900 mt-1">{k.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: 'analytics', label: 'Analytics & Graphs', icon: BarChart3 },
            { id: 'shopkeepers', label: `Shopkeepers (${shopkeepers.length})`, icon: Store },
            { id: 'users', label: `Users (${users.length})`, icon: Users },
            { id: 'catalog', label: 'Categories & Products', icon: Package },
            { id: 'orders', label: `Orders, Refunds & Complaints`, icon: ClipboardList },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
                  tab === t.id
                    ? 'bg-kirana-700 text-white border-kirana-700 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-kirana-400'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>
        {tab !== 'analytics' && (
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-kirana-50 hover:text-kirana-800 text-xs font-bold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Overview
          </button>
        )}
      </div>

      {/* ANALYTICS TAB */}
      {tab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4">Monthly Revenue Graph (₹)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.monthly_sales}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month_label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Area type="monotone" dataKey="revenue" stroke="#15803d" fill="#bbf7d0" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4">Monthly Orders Chart</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.monthly_sales}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month_label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="orders_count" name="Orders" fill="#ea580c" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4">Most Purchased Indian Grocery Products</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.top_products} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="product_name" width={120} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="units_sold" name="Units Sold" fill="#15803d" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4">User Growth Statistics</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.user_growth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month_label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="new_users" name="New Users" stroke="#ea580c" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* SHOPKEEPERS TAB */}
      {tab === 'shopkeepers' && (
        <div className="space-y-4">
          {shopkeepers.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-slate-900">{s.shop_name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 font-semibold text-slate-700">
                    {s.shop_type === 'govt_pds_ration' ? 'Govt PDS Ration' : 'Private Kirana'}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-bold uppercase ${
                      s.approval_status === 'approved'
                        ? 'bg-green-100 text-green-800'
                        : s.approval_status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {s.approval_status}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                      s.is_active ? 'bg-kirana-50 text-kirana-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {s.is_active ? 'Active' : 'Deactivated'}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  Owner: <strong>{s.owner_name}</strong> ({s.owner_email} • +91 {s.owner_mobile})
                </div>
                <div className="text-xs text-slate-500">
                  {s.address}, {s.city}, {s.state} - {s.pincode} • Products: {s.product_count} • Orders: {s.order_count}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {s.approval_status === 'pending' && (
                  <>
                    <button
                      onClick={() => updateShop(s.id, { approval_status: 'approved', is_active: true })}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-kirana-700 text-white text-xs font-bold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => updateShop(s.id, { approval_status: 'rejected', is_active: false })}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                )}
                {s.approval_status === 'approved' && (
                  <button
                    onClick={() => updateShop(s.id, { is_active: !s.is_active })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      s.is_active
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-kirana-200 bg-kirana-50 text-kirana-800'
                    }`}
                  >
                    {s.is_active ? 'Deactivate Shop' : 'Activate Shop'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3.5">User</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Location</th>
                <th className="p-3.5">Joined</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5">
                    <div className="font-bold text-slate-900">{u.full_name}</div>
                    <div className="text-xs text-slate-500">{u.email} • +91 {u.mobile}</div>
                  </td>
                  <td className="p-3.5 uppercase text-xs font-bold text-kirana-800">{u.role}</td>
                  <td className="p-3.5 text-xs text-slate-600">
                    {u.city}, {u.state} ({u.pincode})
                  </td>
                  <td className="p-3.5 text-xs text-slate-500">{formatDateIN(u.created_at)}</td>
                  <td className="p-3.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        u.is_blocked ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {u.is_blocked ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td className="p-3.5 text-right space-x-2">
                    {u.role !== 'admin' && (
                      <>
                        <button
                          onClick={() => setEditingUser({ ...u })}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => toggleBlockUser(u)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                            u.is_blocked
                              ? 'bg-kirana-50 text-kirana-800 border border-kirana-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          <Ban className="w-3 h-3" /> {u.is_blocked ? 'Unblock' : 'Block'}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* CATALOG (CATEGORIES + PRODUCTS) TAB */}
      {tab === 'catalog' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900">Manage Indian Grocery Categories</h3>
            <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
              <input
                required
                placeholder="Category Name (English)"
                value={newCat.name}
                onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs flex-1 min-w-[180px]"
              />
              <input
                placeholder="Hindi Name (उदा. पूजा सामग्री)"
                value={newCat.name_hi}
                onChange={(e) => setNewCat({ ...newCat, name_hi: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs flex-1 min-w-[180px]"
              />
              <label className="flex items-center gap-1.5 text-xs font-semibold px-2">
                <input
                  type="checkbox"
                  checked={newCat.is_pds}
                  onChange={(e) => setNewCat({ ...newCat, is_pds: e.target.checked })}
                />
                PDS Category
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-kirana-700 text-white text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Category
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="px-3 py-1.5 rounded-xl bg-stone-50 border border-slate-200 text-xs flex items-center gap-2"
                >
                  <span className="font-bold text-slate-800">{c.name}</span>
                  {c.name_hi && <span className="text-saffron-700">({c.name_hi})</span>}
                  <span className="text-slate-400">• {c.product_count} items</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
              All Platform Products ({products.length})
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Shop</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price (₹)</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3 text-right">Listing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.slice(0, 30).map((p) => (
                  <tr key={p.id}>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.name_hi} • {p.pack_quantity} {p.unit}</div>
                    </td>
                    <td className="p-3 text-xs text-slate-600">{p.shop_name}</td>
                    <td className="p-3 text-xs text-slate-600">{p.category_name}</td>
                    <td className="p-3 font-bold text-kirana-800">{formatINR(p.price)}</td>
                    <td className="p-3 text-xs">{p.stock_quantity}</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => toggleProductActive(p)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                          p.is_active ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {p.is_active ? 'Active' : 'Hidden'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS, REFUNDS & COMPLAINTS TAB */}
      {tab === 'orders' && (
        <div className="space-y-6">
          {/* Customer Complaints */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-900">Customer Complaints ({complaints.length})</h3>
            {complaints.length === 0 ? (
              <p className="text-xs text-slate-500">No complaints reported.</p>
            ) : (
              <div className="space-y-3">
                {complaints.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl bg-stone-50 border border-slate-200 flex flex-wrap justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{c.subject}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold uppercase">
                          {c.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{c.description}</p>
                      <div className="text-[11px] text-slate-500">
                        Order: {c.order_number} • Customer: {c.customer_name} (+91 {c.customer_mobile}) • Shop: {c.shop_name}
                      </div>
                      {c.admin_response && (
                        <div className="text-xs text-kirana-800 font-semibold">
                          Admin Resolution: {c.admin_response}
                        </div>
                      )}
                    </div>
                    {c.status !== 'resolved' && (
                      <button
                        onClick={() => resolveComplaint(c)}
                        className="h-fit px-3 py-1.5 rounded-lg bg-kirana-700 text-white text-xs font-bold"
                      >
                        Resolve Complaint
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All Orders & Refunds */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
              All Platform Orders &amp; Refund Management ({orders.length})
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Order / Date</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Shop</th>
                  <th className="p-3">Amount (₹)</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Refund Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.pending;
                  return (
                    <tr key={o.id}>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{o.order_number}</div>
                        <div className="text-xs text-slate-500">{formatDateIN(o.created_at)}</div>
                      </td>
                      <td className="p-3 text-xs">
                        <div className="font-semibold">{o.customer_name}</div>
                        <div className="text-slate-500">PIN: {o.delivery_pincode}</div>
                      </td>
                      <td className="p-3 text-xs text-slate-600">{o.shop_name}</td>
                      <td className="p-3 font-bold text-kirana-800">{formatINR(o.total_amount)}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        {o.refund_status && o.refund_status !== 'none' ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-xs font-bold uppercase text-amber-700">{o.refund_status}</span>
                            {o.refund_status !== 'refunded' && (
                              <button
                                onClick={() => updateOrderAdmin(o.id, { refund_status: 'refunded' })}
                                className="px-2.5 py-1 rounded-lg bg-saffron-600 text-white text-xs font-bold"
                              >
                                Issue Refund
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form onSubmit={saveEditUser} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-2xl">
            <h3 className="font-extrabold text-lg text-slate-900">Edit User Details</h3>
            <div>
              <label className="block text-xs font-bold mb-1">Full Name</label>
              <input
                value={editingUser.full_name}
                onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Mobile</label>
              <input
                value={editingUser.mobile}
                onChange={(e) => setEditingUser({ ...editingUser, mobile: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold mb-1">City</label>
                <input
                  value={editingUser.city || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">PIN Code</label>
                <input
                  value={editingUser.pincode || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, pincode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-kirana-700 text-white text-xs font-bold">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Resolve Complaint Modal */}
      {resolvingComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={confirmResolveComplaint}
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="bg-gradient-to-r from-kirana-800 to-saffron-600 px-5 py-3.5 text-white">
              <h3 className="font-extrabold text-base">Resolve Customer Complaint</h3>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-xs text-slate-600">
                <strong>Subject:</strong> {resolvingComplaint.subject}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Admin Resolution Note *</label>
                <textarea
                  required
                  rows={3}
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResolvingComplaint(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold"
                >
                  Mark Resolved
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <FeedbackModal
        open={feedback.open}
        type={feedback.type}
        title={feedback.title}
        message={feedback.message}
        onClose={() => setFeedback({ ...feedback, open: false })}
      />
    </div>
  );
}
