import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  ShoppingBasket,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  AlertTriangle,
  Printer,
  Download,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/format';
import { getProductImageSrc } from '../utils/productArt';
import { downloadRationListPdf, triggerPrint } from '../utils/printPdf';
import BackButton from '../components/BackButton';
import FeedbackModal from '../components/FeedbackModal';

export default function MyRationPage() {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [rationData, setRationData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [modal, setModal] = useState({ open: false, type: 'success', title: '', message: '' });

  const loadRation = () => {
    setLoading(true);
    api
      .get('/ration')
      .then((res) => setRationData(res.data))
      .catch((err) => {
        setModal({
          open: true,
          type: 'error',
          title: 'Error Loading My Ration',
          message: err.response?.data?.message || 'Unable to load your saved grocery list.',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRation();
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      api
        .get('/products', { params: { search: q } })
        .then((res) => setSearchResults((res.data.products || []).slice(0, 12)))
        .catch(console.error)
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleAddToRation = async (product) => {
    setBusyId(product.id);
    try {
      const res = await api.post('/ration/items', { product_id: product.id, quantity: 1 });
      setRationData(res.data);
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Could Not Add Item',
        message: err.response?.data?.message || 'Failed to add product to My Ration.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateQty = async (item, nextQty) => {
    if (nextQty <= 0) {
      return handleRemoveItem(item.ration_item_id);
    }
    setBusyId(item.ration_item_id);
    try {
      const res = await api.put(`/ration/items/${item.ration_item_id}`, { quantity: nextQty });
      setRationData(res.data);
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Update Failed',
        message: err.response?.data?.message || 'Could not update item quantity.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveItem = async (rationItemId) => {
    setBusyId(rationItemId);
    try {
      const res = await api.delete(`/ration/items/${rationItemId}`);
      setRationData(res.data);
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Remove Failed',
        message: err.response?.data?.message || 'Could not remove product.',
      });
    } finally {
      setBusyId(null);
    }
  };

  // Order My Ration: refresh prices/stock from live API, merge into Cart without deleting saved list, navigate to Checkout
  const handleOrderMyRation = async () => {
    try {
      const res = await api.get('/ration');
      const fresh = res.data;
      setRationData(fresh);

      const availableItems = (fresh.items || []).filter((i) => i.is_available);
      if (availableItems.length === 0) {
        return setModal({
          open: true,
          type: 'warning',
          title: 'No Available Items',
          message: 'All items in your My Ration list are currently out of stock or unavailable.',
        });
      }

      availableItems.forEach((item) => {
        const qtyToAdd = Math.min(item.quantity, item.stock_quantity || item.quantity);
        addToCart(
          {
            id: item.product_id,
            name: item.name,
            name_hi: item.name_hi,
            brand: item.brand,
            price: item.price,
            mrp: item.mrp,
            gst_rate: item.gst_rate,
            pack_quantity: item.pack_quantity,
            unit: item.unit,
            stock_quantity: item.stock_quantity,
            image_url: item.image_url,
            shop_id: item.shop_id,
            shop_name: item.shop_name,
            shop_type: item.shop_type,
            is_pds_item: item.is_pds_item,
          },
          qtyToAdd
        );
      });

      navigate('/cart', {
        state: {
          fromRation: true,
          rationWarnings: fresh.warnings || [],
        },
      });
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Checkout Error',
        message: err.response?.data?.message || 'Failed to add My Ration items to cart.',
      });
    }
  };

  const items = rationData?.items || [];
  const warnings = rationData?.warnings || [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 print-container">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <BackButton fallbackTo="/profile" />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerPrint('a4')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-kirana-50 text-xs font-bold"
          >
            <Printer className="w-4 h-4" /> Print List
          </button>
          <button
            type="button"
            onClick={() => downloadRationListPdf(rationData, user)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-kirana-300 text-kirana-800 hover:bg-kirana-50 text-xs font-bold"
          >
            <Download className="w-4 h-4" /> Download PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShoppingBasket className="w-6 h-6 text-kirana-700" /> My Ration — Saved Grocery List
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Save your regular monthly staples in the database and reorder everything in one click. Your list stays saved after ordering!
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={handleOrderMyRation}
            className="no-print flex items-center gap-2 px-5 py-3 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white text-sm font-extrabold shadow-md transition"
          >
            <ShoppingCart className="w-4 h-4" /> Order My Ration ({formatINR(rationData?.total_estimate || 0)})
          </button>
        )}
      </div>

      {/* Product Catalog Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 no-print">
        <div className="font-extrabold text-sm text-slate-900">Search Product Catalog to Add to My Ration</div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Rice, Atta, Dal, Oil, Spices, Milk, PDS Wheat..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-kirana-600 outline-none"
          />
        </div>

        {searching && (
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching product catalog...
          </div>
        )}

        {!searching && searchQuery.trim() && searchResults.length === 0 && (
          <div className="text-xs text-slate-500">No matching products found for &ldquo;{searchQuery}&rdquo;.</div>
        )}

        {searchResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto pr-1">
            {searchResults.map((prod) => {
              const saved = items.find((i) => i.product_id === prod.id);
              return (
                <div
                  key={prod.id}
                  className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-kirana-300 bg-stone-50/50"
                >
                  <img
                    src={getProductImageSrc(prod)}
                    alt={prod.name}
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{prod.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {prod.pack_quantity} {prod.unit} • <strong className="text-kirana-800">{formatINR(prod.price)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === prod.id}
                    onClick={() => handleAddToRation(prod)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      saved
                        ? 'bg-kirana-100 text-kirana-800 hover:bg-kirana-200'
                        : 'bg-kirana-700 text-white hover:bg-kirana-800'
                    }`}
                  >
                    {saved ? `+1 (${saved.quantity})` : '+ Add'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Availability Warnings */}
      {warnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" /> Stock / Availability Alerts
          </div>
          {warnings.map((w) => (
            <div key={w.product_id} className="text-xs text-amber-800">
              • <strong>{w.name}</strong>: {w.warning}
            </div>
          ))}
        </div>
      )}

      {/* Saved Grocery List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-slate-900">
              {rationData?.ration?.name || 'Saved Grocery List'} ({items.length} items)
            </h2>
            <p className="text-xs text-slate-500">Prices automatically reflect the current product catalog.</p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Estimated Total</div>
            <div className="text-lg font-extrabold text-kirana-800">{formatINR(rationData?.total_estimate || 0)}</div>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-500">Loading your saved ration list...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ShoppingBasket className="w-10 h-10 mx-auto text-slate-300" />
            <p className="font-semibold text-slate-600">Your My Ration list is empty.</p>
            <p className="text-xs text-slate-400">Use the search bar above to add your regular monthly groceries.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div
                key={item.ration_item_id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-stone-50/50"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={getProductImageSrc(item)}
                    alt={item.name}
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm truncate">{item.name}</div>
                    {item.name_hi && <div className="text-xs text-saffron-700">{item.name_hi}</div>}
                    <div className="text-xs text-slate-500">
                      {item.pack_quantity} {item.unit} • {item.shop_name} •{' '}
                      <strong className="text-kirana-800">{formatINR(item.price)}</strong> each
                    </div>
                    {item.warning ? (
                      <div className="text-[11px] font-bold text-red-600 mt-0.5">{item.warning}</div>
                    ) : (
                      <div className="text-[11px] text-kirana-700 flex items-center gap-1 mt-0.5">
                        <CheckCircle2 className="w-3 h-3" /> In Stock ({item.stock_quantity})
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <div className="flex items-center gap-1 border border-slate-200 rounded-xl px-1.5 py-1 bg-white no-print">
                    <button
                      type="button"
                      disabled={busyId === item.ration_item_id}
                      onClick={() => handleUpdateQty(item, item.quantity - 1)}
                      className="p-1 hover:bg-slate-100 rounded-lg"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={busyId === item.ration_item_id}
                      onClick={() => handleUpdateQty(item, item.quantity + 1)}
                      className="p-1 hover:bg-slate-100 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-24 text-right font-extrabold text-slate-900 text-sm">
                    {formatINR(item.line_total)}
                  </div>

                  <button
                    type="button"
                    disabled={busyId === item.ration_item_id}
                    onClick={() => handleRemoveItem(item.ration_item_id)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg no-print"
                    title="Remove from My Ration"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <FeedbackModal
        open={modal.open}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ ...modal, open: false })}
      />
    </div>
  );
}
