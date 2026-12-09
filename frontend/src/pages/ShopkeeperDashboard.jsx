import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Boxes,
  ClipboardList,
  BarChart3,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  BookOpen,
  TrendingUp,
  ArrowLeft,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../api/client';
import { formatINR, formatDateIN } from '../utils/format';
import { INDIAN_UNITS, ORDER_STATUS_META } from '../utils/constants';
import InvoiceModal from '../components/InvoiceModal';
import ShopkeeperAnalyticsSection from '../components/ShopkeeperAnalyticsSection';
import ShopkeeperKhataSection from '../components/ShopkeeperKhataSection';
import FeedbackModal from '../components/FeedbackModal';
import ErrorBoundary from '../components/ErrorBoundary';

const EMPTY_FORM = {
  category_id: '',
  name: '',
  name_hi: '',
  brand: '',
  description: '',
  price: '',
  mrp: '',
  gst_rate: '5',
  pack_quantity: '1',
  unit: 'kg',
  stock_quantity: '20',
  low_stock_threshold: '10',
  batch_number: '',
  expiry_date: '',
  is_pds_item: false,
};

export default function ShopkeeperDashboard() {
  const [tab, setTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showProductModal, setShowProductModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invEdits, setInvEdits] = useState({});
  const [toast, setToast] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState({ open: false, type: 'success', title: '', message: '' });

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dashRes, prodRes, catRes, ordRes, repRes] = await Promise.all([
        api.get('/shopkeeper/dashboard'),
        api.get('/shopkeeper/products'),
        api.get('/products/categories'),
        api.get('/shopkeeper/orders'),
        api.get('/shopkeeper/reports'),
      ]);
      setDashboard(dashRes.data);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
      setOrders(ordRes.data.orders || []);
      setReports(repRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openAddProduct = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || '' });
    setImageFile(null);
    setShowProductModal(true);
  };

  const openEditProduct = (p) => {
    setEditingId(p.id);
    setForm({
      category_id: p.category_id,
      name: p.name || '',
      name_hi: p.name_hi || '',
      brand: p.brand || '',
      description: p.description || '',
      price: p.price,
      mrp: p.mrp || p.price,
      gst_rate: p.gst_rate ?? 5,
      pack_quantity: p.pack_quantity || '1',
      unit: p.unit || 'kg',
      stock_quantity: p.stock_quantity,
      low_stock_threshold: p.low_stock_threshold,
      batch_number: p.batch_number || '',
      expiry_date: p.expiry_date ? String(p.expiry_date).slice(0, 10) : '',
      is_pds_item: p.is_pds_item === 1,
    });
    setImageFile(null);
    setShowProductModal(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        fd.append(k, v === true ? '1' : v === false ? '0' : v ?? '');
      });
      if (imageFile) fd.append('image', imageFile);

      if (editingId) {
        await api.put(`/shopkeeper/products/${editingId}`, fd);
        notify('Product updated successfully');
      } else {
        await api.post('/shopkeeper/products', fd);
        notify('New Indian grocery product added');
      }
      setShowProductModal(false);
      loadAll();
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Save Failed',
        message: err.response?.data?.message || 'Failed to save product.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = (id) => {
    setDeleteTargetId(id);
  };

  const confirmDeleteProduct = async () => {
    if (!deleteTargetId || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/shopkeeper/products/${deleteTargetId}`);
      setDeleteTargetId(null);
      notify('Product removed');
      loadAll();
      setFeedback({
        open: true,
        type: 'success',
        title: 'Product Deleted',
        message: 'The product has been removed from your store catalog.',
      });
    } catch (err) {
      setDeleteTargetId(null);
      setFeedback({
        open: true,
        type: 'error',
        title: 'Delete Failed',
        message: err.response?.data?.message || 'Unable to delete this product.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleQuickInventorySave = async (p) => {
    const patch = invEdits[p.id];
    if (!patch) return;
    try {
      await api.patch(`/shopkeeper/inventory/${p.id}`, {
        stock_quantity: patch.stock_quantity ?? p.stock_quantity,
        batch_number: patch.batch_number ?? p.batch_number,
        expiry_date: patch.expiry_date !== undefined ? patch.expiry_date : p.expiry_date ? String(p.expiry_date).slice(0, 10) : '',
      });
      notify(`Inventory updated for ${p.name}`);
      loadAll();
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Inventory Update Failed',
        message: err.response?.data?.message || 'Failed to update inventory.',
      });
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    try {
      await api.patch(`/shopkeeper/orders/${orderId}/status`, { status });
      notify(`Order marked as ${status.replace(/_/g, ' ')}`);
      loadAll();
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Order Update Failed',
        message: err.response?.data?.message || 'Status update failed.',
      });
    }
  };

  const openInvoice = async (orderId) => {
    try {
      const res = await api.get(`/orders/${orderId}/invoice`);
      setSelectedInvoice(res.data.invoice);
    } catch {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Invoice Error',
        message: 'Failed to load GST invoice. Please try again.',
      });
    }
  };

  if (loading || !dashboard) {
    return <div className="max-w-7xl mx-auto p-8 text-center text-slate-500">Loading Shopkeeper Dashboard...</div>;
  }

  const { shop, stats, low_stock_list, expiring_list } = dashboard;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-extrabold text-kirana-900">{shop.shop_name}</h1>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                shop.shop_type === 'govt_pds_ration'
                  ? 'bg-saffron-100 text-saffron-800'
                  : 'bg-kirana-100 text-kirana-800'
              }`}
            >
              {shop.shop_type === 'govt_pds_ration' ? 'Govt PDS Ration Shop' : 'Private Kirana Store'}
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase ${
                shop.approval_status === 'approved'
                  ? 'bg-green-100 text-green-800'
                  : shop.approval_status === 'pending'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-800'
              }`}
            >
              {shop.approval_status}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {shop.address}, {shop.city}, {shop.state} - {shop.pincode} {shop.gstin ? `• GSTIN: ${shop.gstin}` : ''}
          </p>
        </div>

        <button
          onClick={openAddProduct}
          disabled={shop.approval_status !== 'approved'}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Add Indian Grocery Product
        </button>
      </div>

      {shop.approval_status !== 'approved' && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-600 shrink-0" />
          <span>
            Your shop registration is currently <strong>{shop.approval_status}</strong>. Once approved by Admin, your
            products will be live for customers.
          </span>
        </div>
      )}

      {toast && (
        <div className="bg-kirana-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow">
          {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center justify-between gap-2 flex-wrap no-print">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'analytics', label: 'Analytics & Reports', icon: TrendingUp },
            { id: 'khata', label: 'Khata & Tokens', icon: BookOpen },
            { id: 'products', label: `Products (${products.length})`, icon: Package },
            { id: 'inventory', label: 'Inventory & Expiry', icon: Boxes },
            { id: 'orders', label: `Orders (${orders.length})`, icon: ClipboardList },
            { id: 'reports', label: 'Quick Sales', icon: BarChart3 },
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

        {tab !== 'overview' && (
          <button
            type="button"
            onClick={() => setTab('overview')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-kirana-50 hover:text-kirana-800 text-xs font-bold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </button>
        )}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Products', value: stats.total_products, color: 'text-kirana-800' },
              { label: "Today's Orders", value: stats.todays_orders, color: 'text-blue-700' },
              { label: 'Total Sales (₹)', value: formatINR(stats.total_sales), color: 'text-kirana-700' },
              { label: 'Pending Orders', value: stats.pending_orders, color: 'text-saffron-600' },
              { label: 'Low Stock Items', value: stats.low_stock_items, color: 'text-red-600' },
            ].map((card) => (
              <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">{card.label}</div>
                <div className={`text-2xl font-extrabold mt-1 ${card.color}`}>{card.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Low Stock Alerts */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-red-700 mb-3">
                <AlertTriangle className="w-4 h-4" /> Low Stock Alerts
              </div>
              {low_stock_list.length === 0 ? (
                <p className="text-xs text-slate-500">All items are well stocked.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {low_stock_list.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          {item.name_hi} • {item.pack_quantity} {item.unit}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold">
                        Only {item.stock_quantity} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expiring Soon */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-saffron-700 mb-3">
                <Clock className="w-4 h-4" /> Upcoming Expiry Dates (Next 45 Days)
              </div>
              {expiring_list.length === 0 ? (
                <p className="text-xs text-slate-500">No items expiring soon.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {expiring_list.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          Batch: {item.batch_number || 'N/A'} • Stock: {item.stock_quantity}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                        Exp: {formatDateIN(item.expiry_date)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3.5">Product (EN / HI)</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Pack</th>
                <th className="p-3.5">Price (₹)</th>
                <th className="p-3.5">GST</th>
                <th className="p-3.5">Stock</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-stone-50/70">
                  <td className="p-3.5">
                    <div className="font-bold text-slate-900">{p.name}</div>
                    <div className="text-xs text-saffron-700">{p.name_hi} • {p.brand}</div>
                  </td>
                  <td className="p-3.5 text-xs text-slate-600">{p.category_name}</td>
                  <td className="p-3.5 text-xs font-semibold">{p.pack_quantity} {p.unit}</td>
                  <td className="p-3.5 font-bold text-kirana-800">{formatINR(p.price)}</td>
                  <td className="p-3.5 text-xs">{Number(p.gst_rate)}%</td>
                  <td className="p-3.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        p.stock_quantity <= p.low_stock_threshold
                          ? 'bg-red-100 text-red-700'
                          : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {p.stock_quantity}
                    </span>
                  </td>
                  <td className="p-3.5 text-right space-x-1.5">
                    <button
                      onClick={() => openEditProduct(p)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-kirana-50 hover:text-kirana-700"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(p.id)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* INVENTORY TAB */}
      {tab === 'inventory' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3.5">Product</th>
                <th className="p-3.5">Stock Qty</th>
                <th className="p-3.5">Batch No.</th>
                <th className="p-3.5">Expiry Date</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => {
                const edit = invEdits[p.id] || {};
                const curStock = edit.stock_quantity !== undefined ? edit.stock_quantity : p.stock_quantity;
                const curBatch = edit.batch_number !== undefined ? edit.batch_number : p.batch_number || '';
                const curExp =
                  edit.expiry_date !== undefined
                    ? edit.expiry_date
                    : p.expiry_date
                      ? String(p.expiry_date).slice(0, 10)
                      : '';
                return (
                  <tr key={p.id}>
                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.pack_quantity} {p.unit}</div>
                    </td>
                    <td className="p-3.5">
                      <input
                        type="number"
                        min={0}
                        value={curStock}
                        onChange={(e) =>
                          setInvEdits({ ...invEdits, [p.id]: { ...edit, stock_quantity: Number(e.target.value) } })
                        }
                        className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold"
                      />
                    </td>
                    <td className="p-3.5">
                      <input
                        value={curBatch}
                        onChange={(e) =>
                          setInvEdits({ ...invEdits, [p.id]: { ...edit, batch_number: e.target.value } })
                        }
                        placeholder="BATCH-01"
                        className="w-28 px-2 py-1 rounded-lg border border-slate-300 text-xs"
                      />
                    </td>
                    <td className="p-3.5">
                      <input
                        type="date"
                        value={curExp}
                        onChange={(e) =>
                          setInvEdits({ ...invEdits, [p.id]: { ...edit, expiry_date: e.target.value } })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-300 text-xs"
                      />
                    </td>
                    <td className="p-3.5">
                      {p.stock_quantity <= p.low_stock_threshold ? (
                        <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                          Low Stock
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-kirana-700 bg-kirana-50 px-2 py-0.5 rounded-full">
                          Healthy
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => handleQuickInventorySave(p)}
                        className="px-3 py-1.5 rounded-lg bg-kirana-700 text-white text-xs font-bold hover:bg-kirana-800"
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              No orders received yet.
            </div>
          ) : (
            orders.map((ord) => {
              const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
              return (
                <div key={ord.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-slate-900">{ord.order_number}</span>
                      <span className="text-xs text-slate-500 ml-2">Date: {formatDateIN(ord.created_at)}</span>
                      <span className="text-xs font-bold text-saffron-700 ml-2 uppercase">
                        {ord.delivery_type === 'pickup' ? 'Store Pickup' : 'Home Delivery'}
                      </span>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badge}`}>
                      {meta.label}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 bg-stone-50 p-3 rounded-xl flex flex-wrap justify-between gap-2">
                    <div>
                      <strong>Customer:</strong> {ord.customer_name} (+91 {ord.customer_mobile})
                      <br />
                      <strong>Address:</strong> {ord.delivery_address}, {ord.delivery_city}, {ord.delivery_state} —{' '}
                      <strong>PIN: {ord.delivery_pincode}</strong>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-base text-kirana-900">{formatINR(ord.total_amount)}</div>
                      <div className="uppercase">{ord.payment_method} • {ord.payment_status}</div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-700 space-y-1">
                    {(ord.items || []).map((it) => (
                      <div key={it.id} className="flex justify-between">
                        <span>
                          {it.product_name} ({it.pack_label}) × {it.quantity}
                        </span>
                        <span className="font-semibold">{formatINR(it.line_total)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => openInvoice(ord.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-kirana-50 text-kirana-800 border border-kirana-200 text-xs font-bold"
                    >
                      <FileText className="w-3.5 h-3.5" /> Generate GST Bill
                    </button>

                    <div className="flex flex-wrap gap-2">
                      {ord.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleOrderStatus(ord.id, 'confirmed')}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-kirana-700 text-white text-xs font-bold hover:bg-kirana-800"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Accept &amp; Deduct Stock
                          </button>
                          <button
                            onClick={() => handleOrderStatus(ord.id, 'rejected')}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {['confirmed', 'packed', 'out_for_delivery', 'ready_for_pickup'].includes(ord.status) && (
                        <select
                          value={ord.status}
                          onChange={(e) => handleOrderStatus(ord.id, e.target.value)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="packed">Packed</option>
                          {ord.delivery_type === 'pickup' ? (
                            <option value="ready_for_pickup">Ready for Store Pickup</option>
                          ) : (
                            <option value="out_for_delivery">Out for Delivery</option>
                          )}
                          <option value="delivered">Delivered</option>
                        </select>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SALES REPORTS TAB */}
      {tab === 'reports' && reports && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Daily Sales (Today)', value: formatINR(reports.summary.daily_sales) },
              { label: 'Weekly Sales (7 Days)', value: formatINR(reports.summary.weekly_sales) },
              { label: 'Monthly Sales (30 Days)', value: formatINR(reports.summary.monthly_sales) },
              { label: 'Total Revenue (All Time)', value: formatINR(reports.summary.total_revenue) },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">{s.label}</div>
                <div className="text-2xl font-extrabold text-kirana-800 mt-1">{s.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4">Recent Sales Trend (₹)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reports.daily_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date_label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val) => formatINR(val)} />
                    <Bar dataKey="revenue" fill="#15803d" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4">Best-Selling Indian Grocery Products</h3>
              <div className="divide-y divide-slate-100 text-sm">
                {reports.best_sellers.map((bs, i) => (
                  <div key={bs.product_id || i} className="py-2.5 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {i + 1}. {bs.product_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {bs.product_name_hi} • {bs.pack_label}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-kirana-800">{formatINR(bs.revenue)}</div>
                      <div className="text-xs text-slate-500">{bs.units_sold} units sold</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULL ANALYTICS & EXPORTS TAB */}
      {tab === 'analytics' && (
        <ErrorBoundary title="Analytics Section Error">
          <ShopkeeperAnalyticsSection orders={orders} />
        </ErrorBoundary>
      )}

      {/* CUSTOMER KHATA & LOYALTY TOKENS TAB */}
      {tab === 'khata' && <ShopkeeperKhataSection />}

      {/* ADD / EDIT PRODUCT MODAL */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8"
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingId ? 'Edit Grocery Product' : 'Add New Indian Grocery Product'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Product Name (English) *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Toor Dal"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Product Name (Hindi)</label>
                <input
                  value={form.name_hi}
                  onChange={(e) => setForm({ ...form, name_hi: e.target.value })}
                  placeholder="उदा. अरहर दाल"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
                <select
                  required
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.name_hi})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Brand</label>
                <input
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder="e.g. Tata Sampann, Fortune"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Selling Price (₹) *</label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">MRP (₹)</label>
                <input
                  type="number"
                  step="0.5"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Pack Quantity &amp; Unit *</label>
                <div className="flex gap-2">
                  <input
                    required
                    value={form.pack_quantity}
                    onChange={(e) => setForm({ ...form, pack_quantity: e.target.value })}
                    placeholder="500"
                    className="w-1/2 px-3 py-2 rounded-xl border border-slate-300"
                  />
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-1/2 px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    {INDIAN_UNITS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">GST Rate (%)</label>
                <select
                  value={form.gst_rate}
                  onChange={(e) => setForm({ ...form, gst_rate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="0">0% (Exempt)</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Stock Quantity *</label>
                <input
                  type="number"
                  required
                  value={form.stock_quantity}
                  onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Batch Number</label>
                <input
                  value={form.batch_number}
                  onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
                  placeholder="BATCH-2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={form.expiry_date}
                  onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Upload Product Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="w-full text-xs py-1.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-kirana-700 text-white text-xs font-bold hover:bg-kirana-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingId ? 'Update Product' : 'Add Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedInvoice && (
        <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      )}

      <FeedbackModal
        open={Boolean(deleteTargetId)}
        type="confirm"
        title="Delete Product?"
        message="Are you sure you want to remove this product from your store catalog?"
        confirmText={deleting ? 'Deleting...' : 'Yes, Delete'}
        cancelText="Cancel"
        loading={deleting}
        onConfirm={confirmDeleteProduct}
        onClose={() => !deleting && setDeleteTargetId(null)}
      />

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
