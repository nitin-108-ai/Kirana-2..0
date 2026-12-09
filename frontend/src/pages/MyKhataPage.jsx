import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Printer,
  Download,
  CreditCard,
  ShieldCheck,
  Lock,
  Receipt,
  Coins,
  Loader2,
} from 'lucide-react';
import api from '../api/client';
import { formatINR, formatDateIN, formatDateTimeIN } from '../utils/format';
import {
  downloadKhataStatementPdf,
  downloadPaymentReceiptPdf,
  triggerPrint,
} from '../utils/printPdf';
import BackButton from '../components/BackButton';
import FeedbackModal from '../components/FeedbackModal';

export default function MyKhataPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('upi');
  const [payNotes, setPayNotes] = useState('');
  const [paying, setPaying] = useState(false);
  const [payRef, setPayRef] = useState('');
  const [modal, setModal] = useState({ open: false, type: 'success', title: '', message: '' });

  const loadKhata = () => {
    setLoading(true);
    api
      .get('/loyalty/khata')
      .then((res) => setData(res.data))
      .catch((err) => {
        setModal({
          open: true,
          type: 'error',
          title: 'Failed to Load Khata',
          message: err.response?.data?.message || 'Could not load your Khata account.',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadKhata();
  }, []);

  const openPayDialog = () => {
    const due = Number(data?.summary?.outstanding_amount || 0);
    setPayAmount(due > 0 ? due.toFixed(2) : '');
    setPayMode('upi');
    setPayNotes('');
    setPayRef(`KHPAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`);
    setShowPayModal(true);
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    const amt = Number(payAmount);
    const due = Number(data?.summary?.outstanding_amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      return setModal({ open: true, type: 'error', title: 'Invalid Amount', message: 'Enter an amount greater than ₹0.' });
    }
    if (amt > due) {
      return setModal({
        open: true,
        type: 'error',
        title: 'Amount Exceeds Due',
        message: `You cannot pay more than your outstanding balance of ${formatINR(due)}.`,
      });
    }

    setPaying(true);
    try {
      await api.post('/loyalty/khata/pay', {
        amount: amt,
        payment_mode: payMode,
        notes: payNotes || 'Online Khata settlement',
        payment_ref: payRef,
      });
      setShowPayModal(false);
      loadKhata();
      setModal({
        open: true,
        type: 'success',
        title: 'Payment Recorded',
        message: `Your Khata payment of ${formatINR(amt)} has been recorded and your balance is updated.`,
      });
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Payment Failed',
        message: err.response?.data?.message || 'Unable to process Khata payment.',
      });
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <div className="max-w-6xl mx-auto p-8 text-center text-slate-500">Loading your Digital Khata...</div>;
  }

  const summary = data?.summary || {};
  const transactions = data?.transactions || [];
  const payments = data?.payments || [];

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
            <Printer className="w-4 h-4" /> Print Statement
          </button>
          <button
            type="button"
            onClick={() => downloadKhataStatementPdf(data)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow-sm"
          >
            <Download className="w-4 h-4" /> Download Khata PDF
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print-only border-b border-slate-300 pb-3 mb-4">
        <h2 className="text-xl font-extrabold">Kirana 2.0 — My Khata Statement</h2>
        <p className="text-xs text-slate-600">
          Customer: {data?.customer?.full_name} (+91 {data?.customer?.mobile}) | Date: {formatDateIN(new Date())}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-kirana-700" /> My Khata — Digital Udhari Account
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Live digital udhari ledger synchronized with your shopkeeper. Unlock ₹300 credit at 500 loyalty tokens.
          </p>
        </div>
        {Number(summary.outstanding_amount || 0) > 0 && (
          <button
            type="button"
            onClick={openPayDialog}
            className="no-print flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white text-xs font-bold shadow-sm"
          >
            <CreditCard className="w-4 h-4" /> Pay Udhari ({formatINR(summary.outstanding_amount)})
          </button>
        )}
      </div>

      {/* Eligibility Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
          summary.is_credit_eligible
            ? 'bg-kirana-50 border-kirana-200 text-kirana-900'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm font-bold">
          {summary.is_credit_eligible ? (
            <ShieldCheck className="w-5 h-5 text-kirana-700 shrink-0" />
          ) : (
            <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          )}
          <span>
            {summary.is_credit_eligible
              ? `Credit Facility Active (${summary.token_balance} tokens) — You can purchase up to ₹300 on credit.`
              : `Credit Locked (${summary.token_balance} / 500 tokens) — Earn ${summary.tokens_needed_for_credit} more tokens to unlock ₹300 credit.`}
          </span>
        </div>
        <Link to="/tokens" className="no-print text-xs font-bold underline flex items-center gap-1">
          <Coins className="w-3.5 h-3.5" /> View Tokens
        </Link>
      </div>

      {/* 4 Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Credit Limit</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatINR(summary.credit_limit)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Outstanding Udhari</div>
          <div className="text-2xl font-extrabold text-red-600 mt-1">{formatINR(summary.outstanding_amount)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Amount Paid</div>
          <div className="text-2xl font-extrabold text-kirana-700 mt-1">{formatINR(summary.total_paid)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Available Credit Balance</div>
          <div className="text-2xl font-extrabold text-blue-700 mt-1">{formatINR(summary.available_credit)}</div>
        </div>
      </div>

      {/* Complete Credit Transaction History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-extrabold text-slate-900">Complete Udhari &amp; Payment History</h2>
          <span className="text-xs text-slate-500">{transactions.length} transactions</span>
        </div>

        {transactions.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            No credit or payment transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Ref #</th>
                  <th className="p-3.5">Description</th>
                  <th className="p-3.5">Type</th>
                  <th className="p-3.5 text-right">Amount</th>
                  <th className="p-3.5 text-right">Balance</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right no-print">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-stone-50/70">
                    <td className="p-3.5 text-xs text-slate-600 whitespace-nowrap">{formatDateTimeIN(t.created_at)}</td>
                    <td className="p-3.5 text-xs font-mono font-bold text-slate-800">{t.transaction_ref}</td>
                    <td className="p-3.5 text-xs sm:text-sm text-slate-800">
                      {t.description}
                      {t.shop_name && <div className="text-[11px] text-slate-400">{t.shop_name}</div>}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                          t.type === 'debit'
                            ? 'bg-red-100 text-red-700'
                            : t.type === 'payment'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {t.type === 'debit' ? 'Purchase' : t.type}
                      </span>
                    </td>
                    <td className={`p-3.5 text-right font-extrabold ${t.type === 'debit' ? 'text-red-600' : 'text-kirana-700'}`}>
                      {t.type === 'debit' ? `+${formatINR(t.amount)}` : `-${formatINR(t.amount)}`}
                    </td>
                    <td className="p-3.5 text-right font-bold text-slate-900">{formatINR(t.balance_after)}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          t.status === 'completed'
                            ? 'bg-kirana-100 text-kirana-800'
                            : t.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right no-print">
                      {t.type === 'payment' && (
                        <button
                          type="button"
                          onClick={() => downloadPaymentReceiptPdf(t, data.customer, t.shop_name)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-kirana-50 text-kirana-800 border border-kirana-200 hover:bg-kirana-100 text-xs font-bold"
                        >
                          <Receipt className="w-3.5 h-3.5" /> PDF
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Receipts Summary */}
      {payments.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden no-print">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-extrabold text-slate-900">Recorded Payment Receipts</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {payments.map((p) => (
              <div key={p.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-bold text-slate-900">
                    {formatINR(p.amount)} <span className="text-xs font-semibold uppercase text-kirana-700">({p.payment_mode})</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Ref: {p.payment_ref} • Paid on {formatDateTimeIN(p.payment_date)} {p.notes ? `• ${p.notes}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadPaymentReceiptPdf(p, data.customer, p.shop_name)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-kirana-50 text-kirana-800 border border-kirana-200 hover:bg-kirana-100 text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" /> Payment Receipt PDF
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pay Udhari Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 no-print">
          <form onSubmit={handlePaySubmit} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-900">Pay Khata Udhari Balance</h3>
            <div className="bg-stone-50 rounded-xl p-3 text-xs flex justify-between">
              <span className="text-slate-600">Current Outstanding Due:</span>
              <span className="font-extrabold text-red-600">{formatINR(summary.outstanding_amount)}</span>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Amount to Pay (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                max={summary.outstanding_amount}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
              <select
                value={payMode}
                onChange={(e) => setPayMode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                <option value="online">Online (Card / NetBanking)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Notes (Optional)</label>
              <input
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="e.g. Monthly Khata settlement"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={paying}
                onClick={() => setShowPayModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paying}
                className="px-5 py-2 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {paying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{paying ? 'Processing...' : 'Confirm Payment'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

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
