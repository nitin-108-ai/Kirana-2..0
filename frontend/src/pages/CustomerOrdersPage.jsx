import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, MessageSquareWarning, XCircle, CheckCircle2, Package, Loader2 } from 'lucide-react';
import api from '../api/client';
import { formatINR, formatDateIN } from '../utils/format';
import { ORDER_STATUS_META } from '../utils/constants';
import InvoiceModal from '../components/InvoiceModal';
import BackButton from '../components/BackButton';
import FeedbackModal from '../components/FeedbackModal';

const STEPS_DELIVERY = ['pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered'];
const STEPS_PICKUP = ['pending', 'confirmed', 'packed', 'ready_for_pickup', 'delivered'];

export default function CustomerOrdersPage() {
  const [searchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Complaint / Report modal state
  const [complaintOrder, setComplaintOrder] = useState(null);
  const [complaintForm, setComplaintForm] = useState({ subject: '', description: '' });
  const [complaintErrors, setComplaintErrors] = useState({});
  const [submittingReport, setSubmittingReport] = useState(false);

  // Order cancellation confirmation state
  const [cancelTargetId, setCancelTargetId] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // Custom themed feedback modal (used for Cancel Success/Error & Report Success/Error)
  const [feedback, setFeedback] = useState({ open: false, type: 'success', title: '', message: '' });

  const [banner] = useState(searchParams.get('placed') ? 'Your order has been placed successfully!' : '');

  const loadOrders = () => {
    setLoading(true);
    api
      .get('/orders/my')
      .then((res) => setOrders(res.data.orders || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleOpenInvoice = async (orderId) => {
    try {
      const res = await api.get(`/orders/${orderId}/invoice`);
      setSelectedInvoice(res.data.invoice);
    } catch {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Invoice Unavailable',
        message: 'Failed to load GST invoice. Please try again.',
      });
    }
  };

  const confirmCancelOrder = async () => {
    if (!cancelTargetId || cancelling) return;
    setCancelling(true);
    try {
      await api.patch(`/orders/${cancelTargetId}/cancel`, { reason: 'Cancelled by customer' });
      setCancelTargetId(null);
      loadOrders();
      setFeedback({
        open: true,
        type: 'success',
        title: 'Order Cancelled',
        message: 'Your order has been cancelled successfully!',
      });
    } catch (err) {
      setCancelTargetId(null);
      setFeedback({
        open: true,
        type: 'error',
        title: 'Cancellation Failed',
        message: err.response?.data?.message || 'Unable to cancel this order. Please try again.',
      });
    } finally {
      setCancelling(false);
    }
  };

  const openComplaintModal = (ord) => {
    setComplaintOrder(ord);
    setComplaintForm({ subject: '', description: '' });
    setComplaintErrors({});
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    if (submittingReport) return;

    const errs = {};
    if (!complaintForm.subject.trim()) {
      errs.subject = 'Please enter a subject for your report.';
    } else if (complaintForm.subject.trim().length < 3) {
      errs.subject = 'Subject must be at least 3 characters.';
    }
    if (!complaintForm.description.trim()) {
      errs.description = 'Please describe the issue in detail.';
    } else if (complaintForm.description.trim().length < 5) {
      errs.description = 'Details must be at least 5 characters.';
    }
    if (Object.keys(errs).length > 0) {
      setComplaintErrors(errs);
      return;
    }

    setComplaintErrors({});
    setSubmittingReport(true);
    try {
      await api.post('/complaints', {
        order_id: complaintOrder.id,
        subject: complaintForm.subject.trim(),
        description: complaintForm.description.trim(),
      });
      setComplaintOrder(null);
      setComplaintForm({ subject: '', description: '' });
      setFeedback({
        open: true,
        type: 'success',
        title: 'Report Submitted',
        message: 'Your report has been submitted successfully!',
      });
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Submission Failed',
        message: err.response?.data?.message || 'Failed to submit your report. Please try again.',
      });
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <BackButton fallbackTo="/profile" />

      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Orders &amp; Tracking</h1>
        <p className="text-xs text-slate-500 mt-1">
          Track live order status, print/download GST invoices &amp; thermal receipts in ₹, or report an issue.
        </p>
      </div>

      {banner && (
        <div className="bg-kirana-50 border border-kirana-200 text-kirana-800 px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading your orders...</div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Package className="w-10 h-10 mx-auto text-slate-300" />
          <p className="font-semibold text-slate-600">You haven&apos;t placed any orders yet.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((ord) => {
            const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
            const steps = ord.delivery_type === 'pickup' ? STEPS_PICKUP : STEPS_DELIVERY;
            const activeIdx = steps.indexOf(ord.status);

            return (
              <div key={ord.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-stone-50 px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <span className="text-slate-500">Order #</span>{' '}
                      <span className="font-bold text-slate-900">{ord.order_number}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Date:</span>{' '}
                      <span className="font-semibold text-slate-800">{formatDateIN(ord.created_at)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Shop:</span>{' '}
                      <span className="font-bold text-kirana-800">{ord.shop_name}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Payment:</span>{' '}
                      <span className="font-bold uppercase">{ord.payment_method}</span> ({ord.payment_status})
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badge}`}>
                    {meta.label}
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  {/* Live Order Stepper */}
                  {activeIdx >= 0 && (
                    <div className="grid grid-cols-5 gap-2">
                      {steps.map((st, idx) => (
                        <div key={st} className="text-center">
                          <div
                            className={`h-2 rounded-full mb-1.5 ${
                              idx <= activeIdx ? 'bg-kirana-600' : 'bg-slate-200'
                            }`}
                          />
                          <div
                            className={`text-[10px] sm:text-xs font-semibold capitalize ${
                              idx <= activeIdx ? 'text-kirana-800' : 'text-slate-400'
                            }`}
                          >
                            {st.replace(/_/g, ' ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Order Items */}
                  <div className="divide-y divide-slate-100">
                    {(ord.items || []).map((item) => (
                      <div key={item.id} className="py-2 flex items-center justify-between text-sm">
                        <div>
                          <span className="font-semibold text-slate-900">{item.product_name}</span>
                          {item.product_name_hi && (
                            <span className="text-xs text-slate-500 ml-1.5">({item.product_name_hi})</span>
                          )}
                          <span className="text-xs text-slate-500 ml-2">
                            {item.pack_label} × {item.quantity}
                          </span>
                        </div>
                        <div className="font-bold text-slate-800">{formatINR(item.line_total)}</div>
                      </div>
                    ))}
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <div className="text-xs text-slate-600">
                      <span className="font-bold text-slate-900 text-base mr-2">
                        Total: {formatINR(ord.total_amount)}
                      </span>
                      <span>
                        ({ord.delivery_type === 'pickup' ? 'Store Pickup' : `Delivery to PIN ${ord.delivery_pincode}`})
                      </span>
                      {Number(ord.credit_amount_used || 0) > 0 && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">
                          Khata Credit: {formatINR(ord.credit_amount_used)}
                        </span>
                      )}
                      {ord.refund_status && ord.refund_status !== 'none' && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                          Refund: {ord.refund_status}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenInvoice(ord.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-kirana-50 text-kirana-800 border border-kirana-200 hover:bg-kirana-100 text-xs font-bold"
                      >
                        <FileText className="w-3.5 h-3.5" /> Receipt / GST Bill
                      </button>

                      <button
                        type="button"
                        onClick={() => openComplaintModal(ord)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-saffron-50 text-saffron-700 border border-saffron-200 hover:bg-saffron-100 text-xs font-bold"
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" /> Report Issue
                      </button>

                      {['pending', 'confirmed'].includes(ord.status) && (
                        <button
                          type="button"
                          onClick={() => setCancelTargetId(ord.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 text-xs font-bold"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedInvoice && (
        <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      )}

      {/* Report Issue Modal with validation, loading indicator, and double-click prevention */}
      {complaintOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitComplaint}
            noValidate
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="bg-gradient-to-r from-kirana-800 to-saffron-600 px-5 py-3.5 text-white">
              <h3 className="font-extrabold text-base">
                Report Issue — {complaintOrder.order_number}
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
                <input
                  value={complaintForm.subject}
                  onChange={(e) => {
                    setComplaintForm({ ...complaintForm, subject: e.target.value });
                    setComplaintErrors({ ...complaintErrors, subject: '' });
                  }}
                  placeholder="e.g. Damaged pack / Late delivery / Wrong weight"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-kirana-600 ${
                    complaintErrors.subject ? 'border-red-400 bg-red-50/40' : 'border-slate-300'
                  }`}
                />
                {complaintErrors.subject && (
                  <p className="text-xs text-red-600 font-semibold mt-1">{complaintErrors.subject}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Details *</label>
                <textarea
                  rows={3}
                  value={complaintForm.description}
                  onChange={(e) => {
                    setComplaintForm({ ...complaintForm, description: e.target.value });
                    setComplaintErrors({ ...complaintErrors, description: '' });
                  }}
                  placeholder="Describe your issue clearly..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-kirana-600 ${
                    complaintErrors.description ? 'border-red-400 bg-red-50/40' : 'border-slate-300'
                  }`}
                />
                {complaintErrors.description && (
                  <p className="text-xs text-red-600 font-semibold mt-1">{complaintErrors.description}</p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submittingReport}
                  onClick={() => setComplaintOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-5 py-2 rounded-xl bg-saffron-600 text-white text-xs font-bold hover:bg-saffron-700 inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {submittingReport && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{submittingReport ? 'Submitting...' : 'Submit Report'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Custom Order Cancellation Confirmation Modal */}
      <FeedbackModal
        open={Boolean(cancelTargetId)}
        type="confirm"
        title="Cancel This Order?"
        message="Are you sure you want to cancel this order? Any loyalty tokens earned or Khata credit used on this order will be automatically reversed."
        confirmText={cancelling ? 'Cancelling...' : 'Yes, Cancel Order'}
        cancelText="Keep Order"
        loading={cancelling}
        onConfirm={confirmCancelOrder}
        onClose={() => !cancelling && setCancelTargetId(null)}
      />

      {/* Custom Success / Error Feedback Modal */}
      <FeedbackModal
        open={feedback.open}
        type={feedback.type}
        title={feedback.title}
        message={feedback.message}
        confirmText="OK"
        onClose={() => setFeedback({ ...feedback, open: false })}
      />
    </div>
  );
}
