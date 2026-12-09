import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, Store, Landmark, ShoppingBasket, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/format';
import { getProductImageSrc } from '../utils/productArt';
import BackButton from '../components/BackButton';
import FeedbackModal from '../components/FeedbackModal';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { items, addToCart, updateQuantity } = useCart();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingRation, setSavingRation] = useState(false);
  const [modal, setModal] = useState({ open: false, type: 'success', title: '', message: '' });

  useEffect(() => {
    setLoading(true);
    api
      .get(`/products/${id}`)
      .then((res) => setProduct(res.data.product))
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSaveToRation = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSavingRation(true);
    try {
      await api.post('/ration/items', { product_id: product.id, quantity: 1 });
      setModal({
        open: true,
        type: 'success',
        title: 'Saved to My Ration',
        message: `${product.name} has been added to your saved My Ration grocery list.`,
      });
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Failed',
        message: err.response?.data?.message || 'Could not save product to My Ration.',
      });
    } finally {
      setSavingRation(false);
    }
  };

  if (loading) {
    return <div className="max-w-5xl mx-auto p-8 text-center text-slate-500">Loading product details...</div>;
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto p-8 space-y-4">
        <BackButton fallbackTo="/" />
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-600">
          Product not found or no longer available.
        </div>
      </div>
    );
  }

  const cartItem = items.find((i) => i.product.id === product.id);
  const inStock = Number(product.stock_quantity) > 0;
  const isPds = product.is_pds_item === 1 || product.shop_type === 'govt_pds_ration';
  const mrp = Number(product.mrp || product.price);
  const price = Number(product.price);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <BackButton fallbackTo="/" label="Back to Products" />

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <div className="bg-stone-50 p-6 flex items-center justify-center">
          <img
            src={getProductImageSrc(product)}
            alt={product.name}
            className="w-full max-h-96 object-cover rounded-2xl shadow-sm"
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-kirana-50 text-kirana-700 border border-kirana-200">
                {product.brand || 'Kirana'}
              </span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {product.pack_quantity} {product.unit}
              </span>
              {isPds && (
                <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-saffron-600 text-white">
                  Govt PDS Ration
                </span>
              )}
            </div>

            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">{product.name}</h1>
              {product.name_hi && <div className="text-base font-semibold text-saffron-700 mt-0.5">{product.name_hi}</div>}
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              {product.description || 'Quality Indian household essential.'}
            </p>

            <div className="flex items-baseline gap-2.5 pt-2">
              <span className="text-3xl font-extrabold text-kirana-900">{formatINR(price)}</span>
              {mrp > price && <span className="text-sm text-slate-400 line-through">{formatINR(mrp)}</span>}
              <span className="text-xs text-slate-500">(Incl. {Number(product.gst_rate)}% GST)</span>
            </div>

            <div className="text-xs flex items-center gap-1.5">
              {inStock ? (
                <span className="text-kirana-700 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> In Stock ({product.stock_quantity} available)
                </span>
              ) : (
                <span className="text-red-600 font-bold">Currently Out of Stock</span>
              )}
            </div>

            <div className="bg-stone-50 rounded-xl p-3.5 border border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                {isPds ? <Landmark className="w-4 h-4 text-saffron-600" /> : <Store className="w-4 h-4 text-kirana-700" />}
                <span>Sold by {product.shop_name}</span>
              </div>
              <div>
                {product.shop_address}, {product.shop_city} - {product.shop_pincode}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
            {inStock ? (
              cartItem ? (
                <div className="flex items-center gap-2 bg-kirana-700 text-white rounded-xl px-3 py-2 shadow-sm">
                  <button
                    type="button"
                    onClick={() => updateQuantity(product.id, cartItem.quantity - 1)}
                    className="p-1 hover:bg-kirana-800 rounded-lg"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center text-sm font-bold">{cartItem.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(product.id, cartItem.quantity + 1)}
                    className="p-1 hover:bg-kirana-800 rounded-lg"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => addToCart(product, 1)}
                  className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-sm font-bold shadow transition"
                >
                  <ShoppingCart className="w-4 h-4" /> Add to Cart
                </button>
              )
            ) : (
              <button disabled className="flex-1 px-5 py-3 rounded-xl bg-slate-100 text-slate-400 text-sm font-bold">
                Sold Out
              </button>
            )}

            {(!user || user.role === 'customer') && (
              <button
                type="button"
                disabled={savingRation}
                onClick={handleSaveToRation}
                className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-saffron-300 bg-saffron-50 text-saffron-700 hover:bg-saffron-100 text-xs font-bold transition"
              >
                <ShoppingBasket className="w-4 h-4" /> Save to My Ration
              </button>
            )}
          </div>
        </div>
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
