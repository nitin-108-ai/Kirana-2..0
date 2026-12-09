import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  ShoppingBag,
  Package,
  Users,
  BookOpen,
  Coins,
  Printer,
  Download,
  FileSpreadsheet,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/format';
import {
  downloadShopkeeperReportPdf,
  exportAnalyticsCsv,
  triggerPrint,
} from '../utils/printPdf';

const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

const PIE_COLORS = ['#15803d', '#ea580c', '#2563eb', '#7c3aed', '#d97706', '#dc2626', '#475569'];

export default function ShopkeeperAnalyticsSection({ orders = [] }) {
  const [preset, setPreset] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = (p = preset, sd = startDate, ed = endDate) => {
    if (p === 'custom' && (!sd || !ed)) return;
    setLoading(true);
    setError('');
    const params = { preset: p };
    if (p === 'custom') {
      params.start_date = sd;
      params.end_date = ed;
    }
    api
      .get('/shopkeeper/analytics', { params })
      .then((res) => setAnalytics(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (preset !== 'custom') {
      fetchAnalytics(preset);
    }
  }, [preset]);

  const handleApplyCustom = (e) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      setError('Please select both Start Date and End Date.');
      return;
    }
    if (startDate > endDate) {
      setError('Start Date cannot be after End Date.');
      return;
    }
    fetchAnalytics('custom', startDate, endDate);
  };

  const filter = analytics?.filter || {};
  const sales = analytics?.sales || {};
  const ord = analytics?.orders || {};
  const prod = analytics?.products || {};
  const cust = analytics?.customers || {};
  const khata = analytics?.khata || {};
  const tokens = analytics?.tokens || {};

  const filteredRevenue = Number(sales.filtered_revenue || 0);
  const validOrders = Number(sales.valid_orders || 0);
  const avgOrderValue = validOrders > 0 ? filteredRevenue / validOrders : 0;

  const statusBreakdown = Array.isArray(ord.status_breakdown) ? ord.status_breakdown : [];
  const countByStatus = (st) =>
    Number(statusBreakdown.find((s) => s.status === st)?.count || 0);

  const orderStatusData = statusBreakdown
    .map((s) => ({
      name: String(s.status || 'unknown').replace(/_/g, ' '),
      value: Number(s.count || 0),
    }))
    .filter((d) => d.value > 0);

  const rangeStartLabel = filter.start_date ? String(filter.start_date).slice(0, 10) : '';
  const rangeEndLabel = filter.end_date ? String(filter.end_date).slice(0, 10) : '';

  const topSelling = Array.isArray(prod.top_selling) ? prod.top_selling : [];
  const leastSelling = Array.isArray(prod.least_selling) ? prod.least_selling : [];
  const lowStock = Array.isArray(prod.low_stock_products) ? prod.low_stock_products : [];
  const categorySales = Array.isArray(prod.category_sales) ? prod.category_sales : [];
  const customerFreq = Array.isArray(cust.order_frequency) ? cust.order_frequency : [];
  const salesTrend = Array.isArray(sales.trend) ? sales.trend : [];

  return (
    <div className="space-y-6 print-container">
      {/* Filter & Export Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  preset === p.id
                    ? 'bg-kirana-700 text-white border-kirana-700 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-kirana-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerPrint('a4')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-stone-50 text-xs font-bold"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            {analytics && (
              <button
                type="button"
                onClick={() => exportAnalyticsCsv(analytics)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-kirana-50 border border-kirana-200 text-kirana-800 hover:bg-kirana-100 text-xs font-bold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV
              </button>
            )}
          </div>
        </div>

        {preset === 'custom' && (
          <form onSubmit={handleApplyCustom} className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">End Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5" /> Apply Range
            </button>
          </form>
        )}

        {/* Shopkeeper Report PDF Downloads */}
        {analytics && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mr-1">
              Download PDF Reports:
            </span>
            {[
              { id: 'daily_sales', label: 'Daily Sales PDF' },
              { id: 'monthly_sales', label: 'Monthly Sales PDF' },
              { id: 'stock', label: 'Stock Report PDF' },
              { id: 'customers', label: 'Customer Report PDF' },
              { id: 'orders', label: 'Order Report PDF' },
              { id: 'khata', label: 'Credit / Udhari PDF' },
            ].map((rep) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => downloadShopkeeperReportPdf(rep.id, analytics, orders)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-50 border border-slate-200 hover:border-kirana-400 hover:bg-kirana-50 text-slate-700 text-xs font-bold transition"
              >
                <Download className="w-3 h-3 text-kirana-700" /> {rep.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Loading real-time store analytics...
        </div>
      ) : !analytics ? null : (
        <>
          {/* 1. SALES ANALYTICS */}
          <div className="space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-kirana-700" /> 1. Sales Analytics
              {rangeStartLabel && rangeEndLabel && (
                <span className="text-xs font-semibold text-slate-500">
                  ({rangeStartLabel} to {rangeEndLabel})
                </span>
              )}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Range Revenue', value: formatINR(filteredRevenue), color: 'text-kirana-800' },
                { label: 'Avg Order Value', value: formatINR(avgOrderValue), color: 'text-slate-900' },
                { label: 'Daily Sales', value: formatINR(sales.daily_sales), color: 'text-saffron-700' },
                { label: 'Weekly Sales', value: formatINR(sales.weekly_sales), color: 'text-blue-700' },
                { label: 'Monthly Sales', value: formatINR(sales.monthly_sales), color: 'text-purple-700' },
                { label: 'Yearly Sales', value: formatINR(sales.yearly_sales), color: 'text-emerald-700' },
              ].map((k) => (
                <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                  <div className={`text-lg font-extrabold mt-1 ${k.color}`}>{k.value}</div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-sm text-slate-900 mb-3">Revenue &amp; Orders Trend</h3>
              {salesTrend.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-slate-400 text-sm">
                  No sales recorded in the selected date range.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={salesTrend}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#15803d" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#15803d" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date_label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val, name) => (name === 'revenue' ? formatINR(val) : val)} />
                      <Area type="monotone" dataKey="revenue" stroke="#15803d" strokeWidth={2.5} fill="url(#revGrad)" name="revenue" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* 2. ORDER ANALYTICS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-saffron-600" /> 2. Order Analytics
              </h2>
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { label: 'Total Orders', value: ord.total_orders || 0, cls: 'bg-slate-50 text-slate-900' },
                  { label: 'Pending / Active', value: ord.pending_orders || 0, cls: 'bg-amber-50 text-amber-800' },
                  { label: 'Confirmed', value: countByStatus('confirmed'), cls: 'bg-blue-50 text-blue-800' },
                  {
                    label: 'Packed / Out',
                    value: countByStatus('packed') + countByStatus('out_for_delivery') + countByStatus('ready_for_pickup'),
                    cls: 'bg-indigo-50 text-indigo-800',
                  },
                  { label: 'Delivered', value: ord.completed_orders || 0, cls: 'bg-green-50 text-green-800' },
                  { label: 'Cancelled', value: ord.cancelled_orders || 0, cls: 'bg-red-50 text-red-700' },
                ].map((o) => (
                  <div key={o.label} className={`rounded-xl p-3 ${o.cls}`}>
                    <div className="text-xl font-extrabold">{o.value}</div>
                    <div className="text-[11px] font-semibold opacity-80">{o.label}</div>
                  </div>
                ))}
              </div>
              {orderStatusData.length > 0 ? (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={orderStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={72} label>
                        {orderStatusData.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-32 flex items-center justify-center text-slate-400 text-sm">
                  No orders in selected date range.
                </div>
              )}
            </div>

            {/* 3. CATEGORY-WISE SALES */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-kirana-700" /> 3. Category-Wise Sales &amp; Stock
              </h2>
              {categorySales.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-slate-400 text-sm">
                  No category sales in selected date range.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categorySales}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="category_name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => formatINR(v)} />
                      <Bar dataKey="revenue" fill="#ea580c" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Top-Selling, Least-Selling & Low Stock */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="font-extrabold text-sm text-slate-900 mb-3">Top-Selling Products</h3>
              {topSelling.length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center">No sales data in this period.</div>
              ) : (
                <div className="space-y-2 text-xs">
                  {topSelling.slice(0, 6).map((p, idx) => (
                    <div key={p.product_id || idx} className="flex justify-between items-center border-b border-slate-100 pb-1.5">
                      <span className="font-semibold text-slate-800 truncate pr-2">
                        {p.product_name || p.name}
                      </span>
                      <span className="font-bold text-kirana-700 shrink-0">
                        {p.units_sold} sold • {formatINR(p.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="font-extrabold text-sm text-slate-900 mb-3">Least-Selling Products</h3>
              {leastSelling.length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center">No products found.</div>
              ) : (
                <div className="space-y-2 text-xs">
                  {leastSelling.slice(0, 6).map((p, idx) => (
                    <div key={p.product_id || idx} className="flex justify-between items-center border-b border-slate-100 pb-1.5">
                      <span className="font-semibold text-slate-800 truncate pr-2">
                        {p.product_name || p.name}
                      </span>
                      <span className="font-bold text-slate-600 shrink-0">
                        {p.units_sold} sold (Stock: {p.stock_quantity})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="font-extrabold text-sm text-red-700 mb-3 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Low Stock Alerts ({lowStock.length})
              </h3>
              {lowStock.length === 0 ? (
                <div className="text-xs text-kirana-700 py-6 text-center font-semibold">All products are well stocked!</div>
              ) : (
                <div className="space-y-2 text-xs">
                  {lowStock.slice(0, 6).map((p) => (
                    <div key={p.id} className="flex justify-between items-center border-b border-slate-100 pb-1.5">
                      <span className="font-semibold text-slate-800 truncate pr-2">{p.name}</span>
                      <span className="font-bold text-red-600 shrink-0">
                        {p.stock_quantity} / {p.low_stock_threshold}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 4. CUSTOMER ANALYTICS */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-700" /> 4. Customer Analytics
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-stone-50 rounded-xl p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Total Customers</div>
                <div className="text-xl font-extrabold text-slate-900">{tokens.total_customers || customerFreq.length || 0}</div>
              </div>
              <div className="bg-stone-50 rounded-xl p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">New Customers (Range)</div>
                <div className="text-xl font-extrabold text-kirana-700">{cust.new_customers || 0}</div>
              </div>
              <div className="bg-stone-50 rounded-xl p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Returning Customers</div>
                <div className="text-xl font-extrabold text-blue-700">{cust.returning_customers || 0}</div>
              </div>
              <div className="bg-stone-50 rounded-xl p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Active Customers (Range)</div>
                <div className="text-xl font-extrabold text-saffron-700">{cust.active_customers || 0}</div>
              </div>
            </div>

            {customerFreq.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="p-2.5">Customer</th>
                      <th className="p-2.5">Mobile</th>
                      <th className="p-2.5 text-right">Orders</th>
                      <th className="p-2.5 text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customerFreq.slice(0, 8).map((c) => (
                      <tr key={c.id}>
                        <td className="p-2.5 font-bold text-slate-900">{c.full_name}</td>
                        <td className="p-2.5 text-slate-600">{c.mobile}</td>
                        <td className="p-2.5 text-right font-bold">{c.orders_count}</td>
                        <td className="p-2.5 text-right font-bold text-kirana-800">{formatINR(c.total_spent)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-xs text-slate-400 text-center py-4">No customer orders in this period.</div>
            )}
          </div>

          {/* 5. CREDIT / UDHARI & 6. LOYALTY TOKEN ANALYTICS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-red-600" /> 5. Credit / Udhari Analytics
              </h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-red-50 rounded-xl p-3">
                  <div className="text-red-700 font-semibold">Total Outstanding Udhari</div>
                  <div className="text-lg font-extrabold text-red-700">{formatINR(khata.total_outstanding)}</div>
                </div>
                <div className="bg-green-50 rounded-xl p-3">
                  <div className="text-green-700 font-semibold">Total Recovered</div>
                  <div className="text-lg font-extrabold text-green-800">{formatINR(khata.total_recovered)}</div>
                </div>
                <div className="bg-stone-50 rounded-xl p-3">
                  <div className="text-slate-600 font-semibold">Pending Credit Dues</div>
                  <div className="text-lg font-extrabold text-slate-900">{formatINR(khata.pending_credit)}</div>
                </div>
                <div className="bg-stone-50 rounded-xl p-3">
                  <div className="text-slate-600 font-semibold">Khata Customers</div>
                  <div className="text-lg font-extrabold text-kirana-700">
                    {(khata.customer_balances || []).length}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Coins className="w-5 h-5 text-saffron-600" /> 6. Loyalty Token Analytics
              </h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-saffron-50 rounded-xl p-3">
                  <div className="text-saffron-700 font-semibold">Total Tokens Issued</div>
                  <div className="text-lg font-extrabold text-saffron-700">{tokens.total_issued || 0}</div>
                </div>
                <div className="bg-kirana-50 rounded-xl p-3">
                  <div className="text-kirana-700 font-semibold">Eligible for ₹300 Credit</div>
                  <div className="text-lg font-extrabold text-kirana-800">
                    {tokens.eligible_customers || 0} customers
                  </div>
                </div>
                <div className="bg-stone-50 rounded-xl p-3">
                  <div className="text-slate-600 font-semibold">Active Token Balance</div>
                  <div className="text-lg font-extrabold text-slate-900">
                    {tokens.total_active_tokens ?? Math.max(0, (tokens.total_issued || 0) - (tokens.total_redeemed || 0))}
                  </div>
                </div>
                <div className="bg-stone-50 rounded-xl p-3">
                  <div className="text-slate-600 font-semibold">Tokens Redeemed</div>
                  <div className="text-lg font-extrabold text-slate-900">{tokens.total_redeemed || 0}</div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
