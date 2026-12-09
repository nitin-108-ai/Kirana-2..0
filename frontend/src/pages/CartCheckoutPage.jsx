import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Trash2,
  Plus,
  Minus,
  Truck,
  Store,
  Smartphone,
  Banknote,
  CreditCard,
  ShoppingBag,
  ArrowRight,
  BookOpen,
  AlertTriangle,
  MapPin,
  Coins,
} from 'lucide-react';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatINR, isValidIndianMobile, isValidIndianPincode } from '../utils/format';
import { INDIAN_STATES } from '../utils/constants';
import { getProductImageSrc } from '../utils/productArt';
import UpiPaymentModal from '../components/UpiPaymentModal';
import BackButton from '../components/BackButton';

export default function CartCheckoutPage() {
  const { items, updateQuantity, removeFromCart, clearCart, cartTotal } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rationWarnings = location.state?.rationWarnings || [];

  const [deliveryType, setDeliveryType] = useState('delivery');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [stateName, setStateName] = useState(user?.state || 'Rajasthan');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [notes, setNotes] = useState('');

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [creditSummary, setCreditSummary] = useState(null);
  const [applyPartialCredit, setApplyPartialCredit] = useState(false);

  const [showUpiModal, setShowUpiModal] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  // Unique idempotency key per checkout session to prevent duplicate orders
  const idempotencyKeyRef = useRef(`ORDKEY-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      api.get('/profile/addresses').catch(() => ({ data: { addresses: [] } })),
      api.get('/loyalty/summary').catch(() => ({ data: { summary: null } })),
    ]).then(([addrRes, loyRes]) => {
      const addrs = addrRes.data.addresses || [];
      setSavedAddresses(addrs);
      const def = addrs.find((a) => a.is_default === 1) || addrs[0];
      if (def) {
        setAddress(def.address_line || '');
        setCity(def.city || '');
        setStateName(def.state || 'Rajasthan');
        setPincode(def.pincode || '');
        setMobile(def.mobile || user.mobile || '');
      }
      setCreditSummary(loyRes.data.summary || null);
    });
  }, [user]);

  // Calculate GST breakdown (prices are MRP/retail inclusive of GST)
  let taxableSubtotal = 0;
  let totalGst = 0;
  items.forEach(({ product, quantity }) => {
    const gross = Number(product.price) * quantity;
    const rate = Number(product.gst_rate || 0);
    const base = gross / (1 + rate / 100);
    taxableSubtotal += base;
    totalGst += gross - base;
  });
  const deliveryCharge = deliveryType === 'delivery' && cartTotal > 0 && cartTotal < 500 ? 25 : 0;
  const grandTotal = Number((cartTotal + deliveryCharge).toFixed(2));

  const isCreditEligible = Boolean(creditSummary?.is_credit_eligible);
  const availableCredit = Number(creditSummary?.available_credit || 0);
  const maxCreditUsable = isCreditEligible ? Math.min(300, availableCredit, grandTotal) : 0;
  const canPayFullCredit = isCreditEligible && grandTotal <= Math.min(300, availableCredit);

  const creditApplied =
    paymentMethod === 'credit'
      ? maxCreditUsable
      : applyPartialCredit
        ? maxCreditUsable
        : 0;
  const remainingPayable = Math.max(0, Number((grandTotal - creditApplied).toFixed(2)));
  const estTokens = Math.max(1, Math.floor(grandTotal / 5));
  const estTokensDeducted =
    creditApplied > 0
      ? Math.min(Number(creditSummary?.token_balance || 0), Math.min(300, Math.round(creditApplied)))
      : 0;

  const selectSavedAddress = (addr) => {
    setAddress(addr.address_line);
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
    setMobile(addr.mobile);
  };

  const validateForm = () => {
    if (!user) {
      navigate('/login');
      return false;
    }
    if (!isValidIndianMobile(mobile)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return false;
    }
    if (deliveryType === 'delivery') {
      if (!address.trim() || !city.trim()) {
        setError('Please enter your complete delivery address and city.');
        return false;
      }
      if (!isValidIndianPincode(pincode)) {
        setError('Enter a valid 6-digit Indian PIN code.');
        return false;
      }
    }
    if (paymentMethod === 'credit') {
      if (!isCreditEligible) {
        setError('You need at least 500 loyalty tokens to use Khata Credit.');
        return false;
      }
      if (!canPayFullCredit) {
        setError(
          `Full Khata Credit is allowed only up to ₹300 and within your available credit (${formatINR(availableCredit)}). Select UPI/COD/Online and check "Apply Khata Credit" for partial credit.`
        );
        return false;
      }
    }
    setError('');
    return true;
  };

  const submitOrder = async (paymentExtra = {}) => {
    if (placing) return;
    setPlacing(true);
    setError('');
    try {
      const res = await api.post('/orders', {
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
        delivery_type: deliveryType,
        payment_method: paymentMethod,
        delivery_address: address,
        delivery_city: city,
        delivery_state: stateName,
        delivery_pincode: pincode,
        customer_mobile: mobile,
        notes,
        credit_amount_used: creditApplied,
        idempotency_key: idempotencyKeyRef.current,
        ...paymentExtra,
      });
      clearCart();
      navigate('/order-success', {
        replace: true,
        state: {
          orders: res.data.orders || [],
          totalTokensEarned: res.data.total_tokens_earned || 0,
          totalTokensRedeemed: res.data.total_tokens_redeemed || 0,
        },
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order');
    } finally {
      setPlacing(false);
    }
  };

  const handleCheckout = (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    if (paymentMethod === 'upi' && remainingPayable > 0) {
      setShowUpiModal(true);
    } else {
      submitOrder();
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
        <BackButton fallbackTo="/" />
        <div className="text-center space-y-4 py-8">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-kirana-100 text-kirana-700 flex items-center justify-center">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Your Kirana Cart is Empty</h1>
          <p className="text-sm text-slate-500">
            Browse Indian groceries, pulses, spices, dairy, and PDS ration essentials to add them to your cart.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-kirana-700 text-white font-bold text-sm hover:bg-kirana-800 transition"
          >
            Browse Storefront <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <BackButton fallbackTo="/" label="Continue Shopping" />
      <h1 className="text-2xl font-extrabold text-slate-900">Shopping Cart &amp; Checkout</h1>

      {rationWarnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Some My Ration items had stock adjustments:
          </div>
          {rationWarnings.map((w) => (
            <div key={w.product_id} className="text-xs text-amber-800">
              • <strong>{w.name}</strong>: {w.warning}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Cart Items */}
        <div className="lg:col-span-2 space-y-4">
          {items.map(({ product, quantity }) => (
            <div
              key={product.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-sm"
            >
              <img
                src={getProductImageSrc(product)}
                alt={product.name}
                className="w-24 h-20 rounded-xl object-cover border border-slate-100 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-slate-900 text-sm">{product.name}</div>
                {product.name_hi && <div className="text-xs text-saffron-700">{product.name_hi}</div>}
                <div className="text-xs text-slate-500 mt-0.5">
                  {product.pack_quantity} {product.unit} • {product.shop_name} • GST {Number(product.gst_rate)}%
                </div>
                <div className="text-sm font-extrabold text-kirana-800 mt-1">
                  {formatINR(product.price)} each
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center">
                <div className="flex items-center gap-1 border border-slate-200 rounded-xl px-1.5 py-1">
                  <button
                    type="button"
                    onClick={() => updateQuantity(product.id, quantity - 1)}
                    className="p-1 hover:bg-slate-100 rounded-lg"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center text-xs font-bold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(product.id, quantity + 1)}
                    className="p-1 hover:bg-slate-100 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="w-24 text-right font-extrabold text-slate-900 text-sm">
                  {formatINR(Number(product.price) * quantity)}
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCart(product.id)}
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Delivery, Payment & Bill Summary */}
        <form onSubmit={handleCheckout} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5 h-fit">
          <h2 className="font-extrabold text-lg text-slate-900">Delivery &amp; Payment</h2>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          {/* Delivery vs Store Pickup */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">Fulfillment Option</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeliveryType('delivery')}
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  deliveryType === 'delivery'
                    ? 'border-kirana-700 bg-kirana-50 text-kirana-800'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <Truck className="w-4 h-4" /> Home Delivery
              </button>
              <button
                type="button"
                onClick={() => setDeliveryType('pickup')}
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  deliveryType === 'pickup'
                    ? 'border-kirana-700 bg-kirana-50 text-kirana-800'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <Store className="w-4 h-4" /> Store Pickup
              </button>
            </div>
          </div>

          {/* Saved Addresses Quick Picker */}
          {deliveryType === 'delivery' && savedAddresses.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-kirana-700" /> Saved Addresses
              </div>
              <div className="flex flex-wrap gap-1.5">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => selectSavedAddress(addr)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition ${
                      address === addr.address_line && pincode === addr.pincode
                        ? 'bg-kirana-700 text-white border-kirana-700'
                        : 'bg-stone-50 text-slate-700 border-slate-200 hover:border-kirana-400'
                    }`}
                  >
                    {addr.label} ({addr.pincode})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer Contact & Address */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number (10 digits) *</label>
              <input
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                maxLength={10}
                placeholder="9876543210"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {deliveryType === 'delivery' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Address *</label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Flat / House No., Locality, Landmark"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">PIN Code *</label>
                    <input
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      maxLength={6}
                      placeholder="302021"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">State *</label>
                  <select
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Order Instructions (Optional)</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Call before arriving"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">Payment Method</label>
            <div className="space-y-2">
              {[
                { id: 'upi', label: 'UPI (GPay / PhonePe / Paytm / BHIM)', icon: Smartphone },
                { id: 'cod', label: 'Cash on Delivery (COD)', icon: Banknote },
                { id: 'online', label: 'Online Payment (Card / NetBanking)', icon: CreditCard },
                {
                  id: 'credit',
                  label: canPayFullCredit
                    ? `My Khata Credit / Udhari (Avail: ${formatINR(availableCredit)})`
                    : isCreditEligible
                      ? `My Khata Credit (Max ₹300 / Avail: ${formatINR(availableCredit)})`
                      : `My Khata Credit (Unlocks at 500 tokens — you have ${creditSummary?.token_balance || 0})`,
                  icon: BookOpen,
                  disabled: !canPayFullCredit,
                },
              ].map((pm) => {
                const Icon = pm.icon;
                return (
                  <label
                    key={pm.id}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold transition ${
                      pm.disabled
                        ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                        : paymentMethod === pm.id
                          ? 'border-saffron-500 bg-saffron-50 text-saffron-800 cursor-pointer'
                          : 'border-slate-200 text-slate-700 cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      disabled={pm.disabled}
                      checked={paymentMethod === pm.id}
                      onChange={() => {
                        setPaymentMethod(pm.id);
                        if (pm.id === 'credit') setApplyPartialCredit(false);
                      }}
                      className="accent-saffron-600"
                    />
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{pm.label}</span>
                  </label>
                );
              })}
            </div>

            {/* Partial Khata Credit Checkbox for orders > available credit */}
            {isCreditEligible && availableCredit > 0 && paymentMethod !== 'credit' && (
              <label className="mt-2.5 flex items-center gap-2 p-2.5 rounded-xl bg-kirana-50 border border-kirana-200 text-xs font-bold text-kirana-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyPartialCredit}
                  onChange={(e) => setApplyPartialCredit(e.target.checked)}
                  className="accent-kirana-700"
                />
                <span>
                  Apply {formatINR(maxCreditUsable)} from My Khata Credit (Pay remaining {formatINR(Math.max(0, grandTotal - maxCreditUsable))} via {paymentMethod.toUpperCase()})
                </span>
              </label>
            )}
          </div>

          {/* GST Bill Summary */}
          <div className="border-t border-slate-200 pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Taxable Value</span>
              <span>{formatINR(taxableSubtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>CGST + SGST</span>
              <span>{formatINR(totalGst)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Charge</span>
              <span>{deliveryCharge > 0 ? formatINR(deliveryCharge) : 'FREE'}</span>
            </div>
            {creditApplied > 0 && (
              <div className="flex justify-between text-saffron-700 font-bold">
                <span>My Khata Credit Applied</span>
                <span>-{formatINR(creditApplied)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-kirana-900 border-t border-slate-200 pt-2">
              <span>{creditApplied > 0 ? 'Balance Payable Now' : 'Total Payable'}</span>
              <span>{formatINR(remainingPayable)}</span>
            </div>
            <div className="text-[11px] text-saffron-700 font-semibold flex items-center gap-1 pt-1">
              <Coins className="w-3.5 h-3.5" /> You will earn +{estTokens} Loyalty Tokens on this order
            </div>
            {estTokensDeducted > 0 && (
              <div className="text-[11px] text-red-600 font-semibold flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" /> -{estTokensDeducted} Loyalty Tokens will be deducted for using {formatINR(creditApplied)} Khata credit
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={placing}
            className="w-full py-3.5 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white font-bold text-sm shadow transition disabled:opacity-60"
          >
            {!user
              ? 'Login to Place Order'
              : placing
                ? 'Placing Order...'
                : paymentMethod === 'credit'
                  ? `Place Order on Khata Credit (${formatINR(grandTotal)})`
                  : paymentMethod === 'upi' && remainingPayable > 0
                    ? `Pay via UPI (${formatINR(remainingPayable)})`
                    : `Place Order (${formatINR(remainingPayable)})`}
          </button>
        </form>
      </div>

      {showUpiModal && (
        <UpiPaymentModal
          amount={remainingPayable}
          onClose={() => setShowUpiModal(false)}
          onSuccess={(upiData) => {
            setShowUpiModal(false);
            submitOrder(upiData);
          }}
        />
      )}
    </div>
  );
}
