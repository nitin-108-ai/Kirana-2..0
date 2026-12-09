import React, { useState } from 'react';
import { QrCode, CheckCircle2, Smartphone, X } from 'lucide-react';
import { formatINR } from '../utils/format';

export default function UpiPaymentModal({ amount, onSuccess, onClose }) {
  const [upiId, setUpiId] = useState('customer@okaxis');
  const [selectedApp, setSelectedApp] = useState('Google Pay');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const handlePay = () => {
    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upiId.trim())) {
      setError('Enter a valid UPI ID (e.g. rahul@okaxis or 9876543210@ybl)');
      return;
    }
    setError('');
    setProcessing(true);
    setTimeout(() => {
      const txnRef = `UPI${Date.now().toString().slice(-8)}${Math.floor(100 + Math.random() * 900)}`;
      setProcessing(false);
      onSuccess({ upi_id: upiId.trim(), upi_transaction_ref: txnRef });
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-kirana-800 to-saffron-600 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5" />
            <h3 className="font-bold">BHIM UPI Payment Gateway</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="text-center bg-kirana-50 border border-kirana-200 rounded-xl p-4">
            <div className="text-xs font-semibold text-kirana-700 uppercase">Payable Amount</div>
            <div className="text-3xl font-extrabold text-kirana-900 mt-1">{formatINR(amount)}</div>
            <div className="text-xs text-slate-500 mt-1">Merchant: Kirana 2.0 (Verified UPI)</div>
          </div>

          <div className="flex flex-col items-center">
            <div className="p-4 border-2 border-dashed border-kirana-300 rounded-xl bg-white">
              <QrCode className="w-28 h-28 text-kirana-900" />
            </div>
            <span className="text-xs text-slate-500 mt-2">Scan QR with any UPI App or enter your UPI ID below</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {['Google Pay', 'PhonePe', 'Paytm UPI'].map((app) => (
              <button
                type="button"
                key={app}
                onClick={() => setSelectedApp(app)}
                className={`py-2 px-2 rounded-lg text-xs font-bold border transition ${
                  selectedApp === app
                    ? 'border-kirana-600 bg-kirana-50 text-kirana-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {app}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Your UPI ID (VPA)</label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="yourname@upi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 focus:border-kirana-600 outline-none text-sm"
            />
            {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={handlePay}
            className="w-full py-3 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow transition disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            {processing ? `Verifying with ${selectedApp}...` : `Verify & Pay ${formatINR(amount)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
