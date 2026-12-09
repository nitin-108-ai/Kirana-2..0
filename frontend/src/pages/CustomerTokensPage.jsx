import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, ShieldCheck, Lock, ArrowUpRight, ArrowDownRight, BookOpen } from 'lucide-react';
import api from '../api/client';
import { formatDateTimeIN, formatINR } from '../utils/format';
import BackButton from '../components/BackButton';

export default function CustomerTokensPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/loyalty/summary')
      .then((res) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="max-w-5xl mx-auto p-8 text-center text-slate-500">Loading loyalty tokens...</div>;
  }

  const summary = data?.summary || {};
  const transactions = data?.transactions || [];
  const progressPct = Math.min(100, Math.round(((summary.token_balance || 0) / (summary.token_threshold || 500)) * 100));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <BackButton fallbackTo="/profile" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Loyalty Tokens</h1>
          <p className="text-xs text-slate-500 mt-1">
            Earn 1 loyalty token for every ₹5 spent on eligible Kirana &amp; Ration orders. Reach 500 tokens to unlock ₹300 Khata credit — using Khata credit deducts 1 token per ₹1 of credit used (up to 300 tokens).
          </p>
        </div>
        <Link
          to="/khata"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow-sm"
        >
          <BookOpen className="w-4 h-4" /> Open My Khata
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Available Tokens</div>
          <div className="text-3xl font-extrabold text-saffron-600 mt-1 flex items-center gap-2">
            <Coins className="w-7 h-7" /> {summary.token_balance || 0}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Tokens Earned</div>
          <div className="text-3xl font-extrabold text-kirana-700 mt-1">{summary.total_tokens_earned || 0}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Tokens Redeemed</div>
          <div className="text-3xl font-extrabold text-slate-800 mt-1">{summary.total_tokens_redeemed || 0}</div>
        </div>
      </div>

      {/* Credit Eligibility Progress Card */}
      <div
        className={`rounded-2xl border p-6 shadow-sm space-y-3 ${
          summary.is_credit_eligible
            ? 'bg-kirana-50 border-kirana-200'
            : 'bg-saffron-50 border-saffron-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {summary.is_credit_eligible ? (
              <ShieldCheck className="w-6 h-6 text-kirana-700" />
            ) : (
              <Lock className="w-6 h-6 text-saffron-600" />
            )}
            <h2 className="font-extrabold text-base text-slate-900">
              {summary.is_credit_eligible
                ? '₹300 Khata Credit Facility Unlocked!'
                : `Earn ${summary.tokens_needed_for_credit} More Tokens to Unlock ₹300 Credit`}
            </h2>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-800">
            {summary.token_balance || 0} / {summary.token_threshold || 500} Tokens
          </span>
        </div>

        <div className="w-full h-3 bg-white rounded-full overflow-hidden border border-slate-200">
          <div
            className={`h-full transition-all duration-500 ${
              summary.is_credit_eligible ? 'bg-kirana-600' : 'bg-saffron-500'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <p className="text-xs text-slate-700">
          {summary.is_credit_eligible
            ? `You are eligible to purchase up to ${formatINR(summary.credit_limit)} worth of groceries on credit. Available credit balance: ${formatINR(summary.available_credit)}.`
            : 'Keep shopping at Kirana 2.0 to cross 500 loyalty tokens and unlock instant ₹300 digital Khata / Udhari credit.'}
        </p>
      </div>

      {/* Token Transaction History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-extrabold text-slate-900">Token Transaction History</h3>
          <span className="text-xs text-slate-500">{transactions.length} records</span>
        </div>

        {transactions.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            No token transactions yet. Place your first order to start earning loyalty tokens!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3.5">Date &amp; Time</th>
                  <th className="p-3.5">Description</th>
                  <th className="p-3.5">Type</th>
                  <th className="p-3.5 text-right">Tokens</th>
                  <th className="p-3.5 text-right">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((t) => {
                  const isPositive = t.type === 'earned' || t.type === 'adjusted';
                  return (
                    <tr key={t.id} className="hover:bg-stone-50/70">
                      <td className="p-3.5 text-xs text-slate-600 whitespace-nowrap">{formatDateTimeIN(t.created_at)}</td>
                      <td className="p-3.5 text-xs sm:text-sm font-medium text-slate-900">{t.description}</td>
                      <td className="p-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                            isPositive ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {t.type}
                        </span>
                      </td>
                      <td className={`p-3.5 text-right font-extrabold ${isPositive ? 'text-kirana-700' : 'text-red-600'}`}>
                        {isPositive ? `+${t.tokens}` : `-${t.tokens}`}
                      </td>
                      <td className="p-3.5 text-right font-bold text-slate-800">{t.balance_after}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
