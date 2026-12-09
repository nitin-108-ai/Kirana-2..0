import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Minus, ShoppingCart, Store, Landmark } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../utils/format';
import { getProductImageSrc } from '../utils/productArt';

export default function ProductCard({ product }) {
  const { items, addToCart, updateQuantity } = useCart();
  const cartItem = items.find((i) => i.product.id === product.id);
  const inStock = Number(product.stock_quantity) > 0;
  const isPds = product.is_pds_item === 1 || product.shop_type === 'govt_pds_ration';
  const mrp = Number(product.mrp || product.price);
  const price = Number(product.price);
  const discountPct = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden group">
      <Link to={`/product/${product.id}`} className="relative bg-stone-50 aspect-[16/11] overflow-hidden block">
        <img
          src={getProductImageSrc(product)}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {isPds && (
          <span className="absolute top-2.5 left-2.5 bg-saffron-600 text-white text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-0.5 rounded-full shadow-sm">
            Govt PDS Ration
          </span>
        )}
        {discountPct > 0 && (
          <span className="absolute top-2.5 right-2.5 bg-kirana-700 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-sm">
            {discountPct}% OFF
          </span>
        )}
        {!inStock && (
          <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center">
            <span className="bg-white text-red-600 font-bold text-xs px-3 py-1 rounded-full">
              Out of Stock
            </span>
          </div>
        )}
      </Link>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-kirana-700 bg-kirana-50 px-2 py-0.5 rounded-md truncate">
            {product.brand || 'Kirana'}
          </span>
          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
            {product.pack_quantity} {product.unit}
          </span>
        </div>

        <Link to={`/product/${product.id}`} className="hover:text-kirana-700 transition">
          <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-1" title={product.name}>
            {product.name}
          </h3>
        </Link>
        {product.name_hi && (
          <div className="text-xs text-saffron-700 font-medium mb-1.5">{product.name_hi}</div>
        )}

        <p className="text-xs text-slate-500 line-clamp-2 mb-3 flex-1">
          {product.description || 'Quality Indian household essential.'}
        </p>

        <div className="flex items-center gap-1 text-[11px] text-slate-500 mb-3">
          {isPds ? (
            <Landmark className="w-3.5 h-3.5 text-saffron-600 shrink-0" />
          ) : (
            <Store className="w-3.5 h-3.5 text-kirana-600 shrink-0" />
          )}
          <span className="truncate">{product.shop_name}</span>
        </div>

        <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-extrabold text-slate-900">{formatINR(price)}</span>
              {mrp > price && (
                <span className="text-xs text-slate-400 line-through">{formatINR(mrp)}</span>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              {inStock ? (
                <span className={product.stock_quantity <= product.low_stock_threshold ? 'text-saffron-600 font-medium' : 'text-kirana-700'}>
                  In Stock ({product.stock_quantity})
                </span>
              ) : (
                <span className="text-red-600">Out of Stock</span>
              )}
              {Number(product.gst_rate) > 0 && ` • GST ${Number(product.gst_rate)}%`}
            </div>
          </div>

          {inStock ? (
            cartItem ? (
              <div className="flex items-center gap-1 bg-kirana-700 text-white rounded-xl px-1.5 py-1 shadow-sm">
                <button
                  onClick={() => updateQuantity(product.id, cartItem.quantity - 1)}
                  className="p-1 hover:bg-kirana-800 rounded-lg transition"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center text-xs font-bold">{cartItem.quantity}</span>
                <button
                  onClick={() => updateQuantity(product.id, cartItem.quantity + 1)}
                  className="p-1 hover:bg-kirana-800 rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => addToCart(product, 1)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow-sm transition"
              >
                <ShoppingCart className="w-3.5 h-3.5" /> Add
              </button>
            )
          ) : (
            <button
              disabled
              className="px-3 py-2 rounded-xl bg-slate-100 text-slate-400 text-xs font-semibold cursor-not-allowed"
            >
              Sold Out
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
