import React, { useEffect, useState } from 'react';
import {
  Search,
  Coins,
  BookOpen,
  IndianRupee,
  Eye,
  ShieldCheck,
  Lock,
  Download,
  Loader2,
  X,
  ArrowLeft,
} from 'lucide-react';
import api from '../api/client';
import { formatINR, formatDateTimeIN } from '../utils/format';
import { downloadKhataStatementPdf, downloadPaymentReceiptPdf } from '../utils/printPdf';
import FeedbackModal from './FeedbackModal';

export default function ShopkeeperKhataSection() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Record Payment modal
  const [payCustomer, setPayCustomer] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('cash');
  const [payNotes, setPayNotes] = useState('');
  const [payRef, setPayRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Ledger Detail modal
  const [ledgerData, setLedgerData] = useState(null);
  const [loadingLedger, setLoadingLedger] = useState(false);

  const [modal, setModal] = useState({ open: false, type: 'success', title: '', message: '' });

  const loadCustomers = () => {
    setLoading(true);
    api
      .get('/shopkeeper/customers-credit')
      .then((res) => setCustomers(res.data.customers || []))
      .catch((err) => {
        setModal({
          open: true,
          type: 'error',
          title: 'Failed to Load Khata Accounts',
          message: err.response?.data?.message || 'Unable to load customer credit balances.',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const openRecordPayment = (cust) => {
    setPayCustomer(cust);
    setPayAmount(Number(cust.outstanding_amount || 0).toFixed(2));
    setPayMode('cash');
    setPayNotes('');
    setPayRef(`SHPPAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payCustomer || submitting) return;
    const amt = Number(payAmount);
    const due = Number(payCustomer.outstanding_amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      return setModal({ open: true, type: 'error', title: 'Invalid Amount', message: 'Payment amount must be greater than ₹0.' });
    }
    if (amt > due) {
      return setModal({
        open: true,
        type: 'error',
        title: 'Exceeds Outstanding Balance',
        message: `Cannot record ${formatINR(amt)} — customer owes ${formatINR(due)}.`,
      });
    }

    setSubmitting(true);
    try {
      await api.post('/shopkeeper/khata/payments', {
        customer_id: payCustomer.customer_id,
        amount: amt,
        payment_mode: payMode,
        notes: payNotes || 'Cash/Store payment received',
        payment_ref: payRef,
      });
      setPayCustomer(null);
      loadCustomers();
      setModal({
        open: true,
        type: 'success',
        title: 'Payment Recorded',
        message: `Recorded ${formatINR(amt)} payment for ${payCustomer.full_name}. Customer Khata balance is now updated.`,
      });
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Payment Error',
        message: err.response?.data?.message || 'Failed to record payment.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openLedger = async (customerId) => {
    setLoadingLedger(true);
    try {
      const res = await api.get(`/shopkeeper/customers-credit/${customerId}`);
      setLedgerData(res.data);
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Error',
        message: err.response?.data?.message || 'Could not load customer ledger.',
      });
    } finally {
      setLoadingLedger(false);
    }
  };

  const filtered = customers.filter(
    (c) =>
      (c.full_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.mobile || '').includes(search)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-kirana-700" /> Customer Khata (Udhari) &amp; Loyalty Tokens
          </h2>
          <p className="text-xs text-slate-500">
            View every customer&apos;s loyalty token balance, ₹300 credit eligibility, outstanding udhari, and record payments.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name or mobile..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-slate-500">Loading customer Khata accounts...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">No customers match your search.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Tokens</th>
                <th className="p-3.5">₹300 Credit</th>
                <th className="p-3.5 text-right">Outstanding</th>
                <th className="p-3.5 text-right">Total Paid</th>
                <th className="p-3.5 text-right">Available Credit</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.customer_id} className="hover:bg-stone-50/70">
                  <td className="p-3.5">
                    <div className="font-bold text-slate-900">{c.full_name}</div>
                    <div className="text-xs text-slate-500">+91 {c.mobile}</div>
                  </td>
                  <td className="p-3.5">
                    <span className="inline-flex items-center gap-1 font-extrabold text-saffron-700">
                      <Coins className="w-3.5 h-3.5" /> {c.token_balance}
                    </span>
                  </td>
                  <td className="p-3.5">
                    {c.is_credit_eligible ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-100 text-green-800 text-xs font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" /> Eligible
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
                        <Lock className="w-3 h-3" /> {c.tokens_needed_for_credit} more
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-right font-extrabold text-red-600">
                    {formatINR(c.outstanding_amount)}
                  </td>
                  <td className="p-3.5 text-right font-bold text-kirana-700">
                    {formatINR(c.total_paid)}
                  </td>
                  <td className="p-3.5 text-right font-bold text-blue-700">
                    {formatINR(c.available_credit)}
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openLedger(c.customer_id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-stone-50 text-xs font-bold"
                      >
                        <Eye className="w-3.5 h-3.5" /> Ledger
                      </button>
                      {Number(c.outstanding_amount || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => openRecordPayment(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold"
                        >
                          <IndianRupee className="w-3.5 h-3.5" /> Record Payment
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Record Payment Modal */}
      {payCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form onSubmit={handleRecordPayment} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-900">Record Customer Khata Payment</h3>
            <div className="bg-stone-50 rounded-xl p-3 text-xs space-y-1">
              <div className="font-bold text-slate-900">{payCustomer.full_name} (+91 {payCustomer.mobile})</div>
              <div className="text-red-600 font-bold">Outstanding Udhari: {formatINR(payCustomer.outstanding_amount)}</div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Amount Received (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                max={payCustomer.outstanding_amount}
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
                <option value="cash">Cash at Counter</option>
                <option value="upi">UPI</option>
                <option value="online">Online / Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
              <input
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="e.g. Received cash at counter"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPayCustomer(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{submitting ? 'Recording...' : 'Save Payment'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customer Ledger Detail Modal */}
      {(ledgerData || loadingLedger) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-8">
            <div className="bg-kirana-800 text-white px-5 py-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setLedgerData(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <h3 className="font-extrabold text-sm">
                  Khata Ledger — {ledgerData?.customer?.full_name || 'Loading...'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {ledgerData && (
                  <button
                    type="button"
                    onClick={() => downloadKhataStatementPdf(ledgerData)}
                    className="flex items-center gap-1 px-3 py-1 rounded-lg bg-white text-kirana-900 text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" /> Statement PDF
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLedgerData(null)}
                  className="p-1 rounded-lg hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {loadingLedger ? (
              <div className="p-10 text-center text-slate-500">Loading ledger...</div>
            ) : (
              <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-stone-50 rounded-xl p-3">
                    <div className="text-slate-500">Tokens</div>
                    <div className="text-base font-extrabold text-saffron-700">{ledgerData.summary.token_balance}</div>
                  </div>
                  <div className="bg-stone-50 rounded-xl p-3">
                    <div className="text-slate-500">Outstanding</div>
                    <div className="text-base font-extrabold text-red-600">{formatINR(ledgerData.summary.outstanding_amount)}</div>
                  </div>
                  <div className="bg-stone-50 rounded-xl p-3">
                    <div className="text-slate-500">Total Paid</div>
                    <div className="text-base font-extrabold text-kirana-700">{formatINR(ledgerData.summary.total_paid)}</div>
                  </div>
                  <div className="bg-stone-50 rounded-xl p-3">
                    <div className="text-slate-500">Available Credit</div>
                    <div className="text-base font-extrabold text-blue-700">{formatINR(ledgerData.summary.available_credit)}</div>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 border-b border-slate-200 text-slate-500 uppercase">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Ref</th>
                        <th className="p-2.5">Description</th>
                        <th className="p-2.5 text-right">Amount</th>
                        <th className="p-2.5 text-right">Balance</th>
                        <th className="p-2.5 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(ledgerData.credit_transactions || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-slate-400">
                            No credit transactions recorded.
                          </td>
                        </tr>
                      ) : (
                        ledgerData.credit_transactions.map((t) => (
                          <tr key={t.id}>
                            <td className="p-2.5 whitespace-nowrap">{formatDateTimeIN(t.created_at)}</td>
                            <td className="p-2.5 font-mono font-bold">{t.transaction_ref}</td>
                            <td className="p-2.5">{t.description}</td>
                            <td className={`p-2.5 text-right font-bold ${t.type === 'debit' ? 'text-red-600' : 'text-kirana-700'}`}>
                              {t.type === 'debit' ? `+${formatINR(t.amount)}` : `-${formatINR(t.amount)}`}
                            </td>
                            <td className="p-2.5 text-right font-bold">{formatINR(t.balance_after)}</td>
                            <td className="p-2.5 text-right">
                              {t.type === 'payment' && (
                                <button
                                  type="button"
                                  onClick={() => downloadPaymentReceiptPdf(t, ledgerData.customer)}
                                  className="text-kirana-700 font-bold hover:underline"
                                >
                                  PDF
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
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
