import React, { useEffect, useState } from 'react';
import {
  Search,
  Store,
  Landmark,
  SlidersHorizontal,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import api from '../api/client';
import ProductCard from '../components/ProductCard';
import AppDownloadBanner from '../components/AppDownloadBanner';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [shopType, setShopType] = useState('all'); // all | private_kirana | govt_pds_ration
  const [sort, setSort] = useState('');

  useEffect(() => {
    Promise.all([api.get('/products/categories'), api.get('/products/shops')])
      .then(([catRes, shopRes]) => {
        setCategories(catRes.data.categories || []);
        setShops(shopRes.data.shops || []);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (selectedCategory) params.category_id = selectedCategory;
      if (shopType !== 'all') params.shop_type = shopType;
      if (sort) params.sort = sort;

      api
        .get('/products', { params })
        .then((res) => setProducts(res.data.products || []))
        .catch(console.error)
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [search, selectedCategory, shopType, sort]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-kirana-900 via-kirana-800 to-saffron-600 text-white p-6 sm:p-10 shadow-lg">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-saffron-200" />
            <span>Private Kirana Stores + Govt PDS Ration Shops</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Fresh Indian Groceries, Ration &amp; Daily Necessities at Your Doorstep
          </h1>
          <p className="text-green-100 text-sm sm:text-base max-w-2xl">
            Order Atta, Dal, Rice, Spices, Oils, Dairy, Household Essentials, Fresh Sabzi, and Subsidized
            Govt PDS Ration items in Indian Rupees (₹) with GST bills and UPI / COD checkout.
          </p>

          {/* Search Bar */}
          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Atta, आटा, Toor Dal, हल्दी, Mustard Oil, PDS Rice..."
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl text-slate-900 placeholder:text-slate-400 bg-white shadow-md focus:ring-2 focus:ring-saffron-500 outline-none text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShopType('all')}
                className={`px-4 py-3 rounded-2xl text-xs font-bold transition ${
                  shopType === 'all'
                    ? 'bg-saffron-500 text-white shadow'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                All Shops
              </button>
              <button
                onClick={() => setShopType('private_kirana')}
                className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition ${
                  shopType === 'private_kirana'
                    ? 'bg-saffron-500 text-white shadow'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <Store className="w-3.5 h-3.5" /> Kirana
              </button>
              <button
                onClick={() => setShopType('govt_pds_ration')}
                className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition ${
                  shopType === 'govt_pds_ration'
                    ? 'bg-saffron-500 text-white shadow'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" /> Govt PDS
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Verified Shops Strip */}
      {shops.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shops.map((sh) => (
            <div
              key={sh.id}
              className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2.5 rounded-xl ${
                    sh.shop_type === 'govt_pds_ration'
                      ? 'bg-saffron-100 text-saffron-700'
                      : 'bg-kirana-100 text-kirana-700'
                  }`}
                >
                  {sh.shop_type === 'govt_pds_ration' ? (
                    <Landmark className="w-5 h-5" />
                  ) : (
                    <Store className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900 text-sm">{sh.shop_name}</h3>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        sh.shop_type === 'govt_pds_ration'
                          ? 'bg-saffron-100 text-saffron-800'
                          : 'bg-kirana-100 text-kirana-800'
                      }`}
                    >
                      {sh.shop_type === 'govt_pds_ration' ? 'Govt PDS Ration' : 'Private Kirana'}
                    </span>
                  </div>
                  {sh.shop_name_hi && <div className="text-xs text-slate-500">{sh.shop_name_hi}</div>}
                  <div className="text-xs text-slate-500 mt-1">
                    {sh.address}, {sh.city} - {sh.pincode}
                  </div>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-kirana-600 shrink-0 mt-1" title="Verified Shop" />
            </div>
          ))}
        </section>
      )}

      {/* Categories Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">Shop by Indian Grocery Category</h2>
          {selectedCategory && (
            <button
              onClick={() => setSelectedCategory('')}
              className="text-xs font-bold text-saffron-600 hover:underline"
            >
              Clear Filter
            </button>
          )}
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-2">
          <button
            onClick={() => setSelectedCategory('')}
            className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
              selectedCategory === ''
                ? 'bg-kirana-700 text-white border-kirana-700 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:border-kirana-400'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(String(cat.id))}
              className={`shrink-0 px-4 py-2 rounded-xl text-left border transition ${
                String(cat.id) === selectedCategory
                  ? cat.is_pds
                    ? 'bg-saffron-600 text-white border-saffron-600 shadow-sm'
                    : 'bg-kirana-700 text-white border-kirana-700 shadow-sm'
                  : cat.is_pds
                    ? 'bg-saffron-50 text-saffron-800 border-saffron-200 hover:border-saffron-400'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-kirana-400'
              }`}
            >
              <div className="text-xs font-bold leading-tight">{cat.name}</div>
              {cat.name_hi && (
                <div className={`text-[11px] ${String(cat.id) === selectedCategory ? 'text-white/85' : 'text-slate-500'}`}>
                  {cat.name_hi}
                </div>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Product Grid Header & Sort */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {selectedCategory
                ? categories.find((c) => String(c.id) === selectedCategory)?.name || 'Products'
                : shopType === 'govt_pds_ration'
                  ? 'Government PDS Ration Items'
                  : shopType === 'private_kirana'
                    ? 'Private Kirana Store Products'
                    : 'All Daily Necessities & Groceries'}
            </h2>
            <p className="text-xs text-slate-500">{products.length} items available</p>
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-400" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="text-xs font-semibold bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:ring-2 focus:ring-kirana-600 outline-none"
            >
              <option value="">Sort: Recommended</option>
              <option value="price_asc">Price: Low to High (₹)</option>
              <option value="price_desc">Price: High to Low (₹)</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl h-72 border border-slate-100 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <p className="text-slate-600 font-semibold">No products matched your search or filter.</p>
            <button
              onClick={() => {
                setSearch('');
                setSelectedCategory('');
                setShopType('all');
              }}
              className="mt-3 px-4 py-2 rounded-xl bg-kirana-700 text-white text-xs font-bold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Bottom App Download & Share Banner */}
      <AppDownloadBanner />
    </div>
  );
}
