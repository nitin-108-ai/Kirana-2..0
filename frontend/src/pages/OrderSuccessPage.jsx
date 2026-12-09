import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, ShoppingBag, Package, Coins, FileText } from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/format';
import InvoiceModal from '../components/InvoiceModal';

export default function OrderSuccessPage() {
  const location = useLocation();
  const state = location.state || {};
  const orders = state.orders || [];
  const totalTokensEarned = state.totalTokensEarned || 0;
  const totalTokensRedeemed = state.totalTokensRedeemed || 0;
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const openInvoice = async (orderId) => {
    try {
      const res = await api.get(`/orders/${orderId}/invoice`);
      setSelectedInvoice(res.data.invoice);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-full bg-kirana-100 text-kirana-700 flex items-center justify-center border-2 border-kirana-200">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-slate-900">Order Placed Successfully!</h1>
          <p className="text-sm text-slate-600">
            Thank you for shopping at Kirana 2.0. Your order has been saved and sent to the store.
          </p>
        </div>

        {(totalTokensEarned > 0 || totalTokensRedeemed > 0) && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {totalTokensRedeemed > 0 && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold">
                <Coins className="w-4 h-4 text-amber-600" />
                <span>-{totalTokensRedeemed} Loyalty Tokens deducted for Khata credit</span>
              </div>
            )}
            {totalTokensEarned > 0 && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-saffron-50 border border-saffron-200 text-saffron-800 text-xs font-extrabold">
                <Coins className="w-4 h-4 text-saffron-600" />
                <span>You earned +{totalTokensEarned} Loyalty Tokens on this order!</span>
              </div>
            )}
          </div>
        )}

        {orders.length > 0 && (
          <div className="bg-stone-50 rounded-2xl border border-slate-200 p-4 text-left space-y-3">
            {orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm border-b last:border-b-0 border-slate-200 pb-2.5 last:pb-0">
                <div>
                  <div className="font-extrabold text-slate-900">{o.order_number}</div>
                  <div className="text-xs text-slate-500">
                    Invoice: {o.invoice_number} • Payment: {String(o.payment_method || '').toUpperCase()}
                    {Number(o.credit_amount_used || 0) > 0 && ` • Khata Credit: ${formatINR(o.credit_amount_used)}`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-kirana-800">{formatINR(o.total_amount)}</span>
                  <button
                    type="button"
                    onClick={() => openInvoice(o.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-kirana-200 text-kirana-800 text-xs font-bold hover:bg-kirana-50"
                  >
                    <FileText className="w-3.5 h-3.5" /> Receipt
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Continue Shopping instead of Back button */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-sm font-bold shadow transition"
          >
            <ShoppingBag className="w-4 h-4" /> Continue Shopping
          </Link>
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-bold transition"
          >
            <Package className="w-4 h-4" /> View My Orders
          </Link>
        </div>
      </div>

      {selectedInvoice && (
        <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      )}
    </div>
  );
}
