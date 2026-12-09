import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Download, Receipt, FileText, ArrowLeft } from 'lucide-react';
import { formatINR, formatDateTimeIN } from '../utils/format';
import { downloadInvoicePdf, triggerPrint } from '../utils/printPdf';

function computeGstDetails(invoice) {
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const shopState = String(invoice.shop_state || '').trim().toLowerCase();
  const destState = String(
    invoice.delivery_type === 'pickup'
      ? invoice.shop_state || ''
      : invoice.delivery_state || invoice.shop_state || ''
  )
    .trim()
    .toLowerCase();
  const isInterState = Boolean(shopState && destState && shopState !== destState);

  let computedTaxable = 0;
  let computedGst = 0;

  const enrichedItems = items.map((item) => {
    const qty = Number(item.quantity || 0);
    const unitPrice = Number(item.unit_price || 0);
    const lineTotal = Number(item.line_total ?? unitPrice * qty);
    const gstRate = Number(item.gst_rate || 0);
    const taxable = gstRate > 0 ? lineTotal / (1 + gstRate / 100) : lineTotal;
    const gstAmt = lineTotal - taxable;
    computedTaxable += taxable;
    computedGst += gstAmt;
    return {
      ...item,
      qty,
      unitPrice,
      lineTotal,
      gstRate,
      taxable,
      gstAmt,
    };
  });

  const subtotal = Number(invoice.subtotal ?? computedTaxable);
  const totalGst =
    invoice.cgst_amount !== undefined || invoice.sgst_amount !== undefined
      ? Number(invoice.cgst_amount || 0) + Number(invoice.sgst_amount || 0)
      : computedGst;

  const igst = isInterState ? totalGst : 0;
  const cgst = isInterState ? 0 : totalGst / 2;
  const sgst = isInterState ? 0 : totalGst / 2;
  const deliveryCharge = Number(invoice.delivery_charge || 0);
  const creditUsed = Number(invoice.credit_amount_used || 0);
  const grandTotal = Number(invoice.total_amount ?? subtotal + totalGst + deliveryCharge);
  const netCashPayable = Math.max(0, grandTotal - creditUsed);

  return {
    enrichedItems,
    isInterState,
    placeOfSupply:
      invoice.delivery_type === 'pickup'
        ? invoice.shop_state || 'Local Store'
        : invoice.delivery_state || invoice.shop_state || '—',
    subtotal,
    totalGst,
    cgst,
    sgst,
    igst,
    deliveryCharge,
    creditUsed,
    grandTotal,
    netCashPayable,
  };
}

export default function InvoiceModal({ invoice, onClose }) {
  const [layout, setLayout] = useState('a4'); // 'a4' | 'thermal'

  if (!invoice) return null;

  const isThermal = layout === 'thermal';
  const calc = computeGstDetails(invoice);

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-[2px] flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto print-modal-backdrop">
      <div
        className={`bg-white rounded-2xl w-full shadow-2xl overflow-hidden my-4 sm:my-8 print-container ${
          isThermal ? 'max-w-[340px]' : 'max-w-4xl'
        }`}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-kirana-800 text-white no-print">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <h3 className="font-bold text-xs sm:text-sm truncate">
              {isThermal ? 'Customer Receipt (80mm)' : 'Indian GST Tax Invoice'} — {invoice.invoice_number}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex bg-kirana-900/60 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLayout('a4')}
                className={`px-2.5 py-1 rounded-md font-bold flex items-center gap-1 transition ${
                  !isThermal ? 'bg-white text-kirana-900' : 'text-green-100 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> GST Bill (A4)
              </button>
              <button
                type="button"
                onClick={() => setLayout('thermal')}
                className={`px-2.5 py-1 rounded-md font-bold flex items-center gap-1 transition ${
                  isThermal ? 'bg-white text-kirana-900' : 'text-green-100 hover:text-white'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" /> Receipt (80mm)
              </button>
            </div>
            <button
              type="button"
              onClick={() => triggerPrint(layout, 'modal')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-saffron-500 hover:bg-saffron-600 text-white text-xs font-bold shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={() => downloadInvoicePdf(invoice, layout)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-white/10 rounded-lg"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* THERMAL RECEIPT (80mm) */}
        {isThermal ? (
          <div className="p-4 font-mono text-[11px] leading-snug text-slate-900 space-y-2.5 thermal-receipt-body">
            <div className="text-center border-b border-dashed border-slate-400 pb-2.5 space-y-0.5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-600">
                CUSTOMER RECEIPT
              </div>
              <div className="font-extrabold text-sm text-slate-950">{invoice.shop_name}</div>
              <div className="text-[10px] text-slate-700">
                {invoice.shop_address}, {invoice.shop_city} - {invoice.shop_pincode}
              </div>
              <div className="text-[10px] text-slate-700">Ph: +91 {invoice.shop_phone}</div>
              {invoice.shop_gstin && (
                <div className="text-[10px] font-bold text-slate-900">GSTIN: {invoice.shop_gstin}</div>
              )}
            </div>

            <div className="space-y-0.5 text-[10px] border-b border-dashed border-slate-400 pb-2">
              <div className="flex justify-between gap-2">
                <span>Bill: {invoice.invoice_number}</span>
                <span className="shrink-0">{formatDateTimeIN(invoice.created_at)}</span>
              </div>
              <div>Order: {invoice.order_number}</div>
              <div>
                Cust: {invoice.customer_name} (+91 {invoice.customer_mobile})
              </div>
              <div>
                Mode: {String(invoice.payment_method || '').toUpperCase()} ({invoice.payment_status})
              </div>
            </div>

            <div className="border-b border-dashed border-slate-400 pb-2">
              <table className="w-full text-[10px]">
                <thead>
                  <tr className="border-b border-slate-400 text-left">
                    <th className="pb-1">ITEM</th>
                    <th className="pb-1 text-right">QTY</th>
                    <th className="pb-1 text-right">RATE</th>
                    <th className="pb-1 text-right">AMT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dotted divide-slate-300">
                  {calc.enrichedItems.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="py-1 pr-1">
                        <div className="font-bold">{item.product_name}</div>
                        <div className="text-[9px] text-slate-600">
                          {item.pack_label} • GST {item.gstRate}%
                        </div>
                      </td>
                      <td className="py-1 text-right align-top">{item.qty}</td>
                      <td className="py-1 text-right align-top">{item.unitPrice.toFixed(2)}</td>
                      <td className="py-1 text-right align-top font-bold">{item.lineTotal.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1 text-[10.5px]">
              <div className="flex justify-between">
                <span>Taxable Value:</span>
                <span>{formatINR(calc.subtotal)}</span>
              </div>
              {calc.isInterState ? (
                <div className="flex justify-between">
                  <span>IGST:</span>
                  <span>{formatINR(calc.igst)}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span>CGST:</span>
                    <span>{formatINR(calc.cgst)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST:</span>
                    <span>{formatINR(calc.sgst)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span>Delivery:</span>
                <span>{calc.deliveryCharge > 0 ? formatINR(calc.deliveryCharge) : 'FREE'}</span>
              </div>
              <div className="flex justify-between text-xs font-extrabold border-t border-dashed border-slate-600 pt-1.5">
                <span>GRAND TOTAL:</span>
                <span>{formatINR(calc.grandTotal)}</span>
              </div>
              {calc.creditUsed > 0 && (
                <>
                  <div className="flex justify-between text-[10px]">
                    <span>Khata Credit Applied:</span>
                    <span>-{formatINR(calc.creditUsed)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[11px]">
                    <span>Net Paid/Payable:</span>
                    <span>{formatINR(calc.netCashPayable)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="text-center text-[9.5px] text-slate-600 border-t border-dashed border-slate-400 pt-2">
              Thank you for shopping at Kirana 2.0!
            </div>
          </div>
        ) : (
          /* PROFESSIONAL A4 INDIAN GST TAX INVOICE */
          <div className="p-5 sm:p-8 space-y-5 text-xs sm:text-sm text-slate-800 a4-invoice-body">
            {/* Title Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-kirana-700 pb-4">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-saffron-600">
                  {invoice.shop_type === 'govt_pds_ration'
                    ? 'Government Fair Price Ration Shop (PDS) — Cash Memo'
                    : 'GST Tax Invoice / Cash Memo'}
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-kirana-900 mt-0.5">
                  {invoice.shop_name}
                </h2>
                {invoice.shop_name_hi && (
                  <div className="text-xs font-semibold text-slate-600">{invoice.shop_name_hi}</div>
                )}
              </div>

              <div className="bg-kirana-50 border border-kirana-200 rounded-xl px-4 py-2.5 text-xs space-y-0.5 sm:text-right">
                <div>
                  <span className="text-slate-500">Invoice No: </span>
                  <span className="font-extrabold text-slate-900">{invoice.invoice_number}</span>
                </div>
                <div>
                  <span className="text-slate-500">Order No: </span>
                  <span className="font-bold text-slate-900">{invoice.order_number}</span>
                </div>
                <div>
                  <span className="text-slate-500">Date &amp; Time: </span>
                  <span className="font-semibold text-slate-800">{formatDateTimeIN(invoice.created_at)}</span>
                </div>
              </div>
            </div>

            {/* Two-Column Seller & Customer Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-stone-50 border border-slate-200 rounded-xl p-4 space-y-1 text-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-kirana-700 mb-1">
                  Sold By (Shopkeeper Details)
                </div>
                <div className="font-extrabold text-slate-900 text-sm">{invoice.shop_name}</div>
                <div className="text-slate-600">
                  {invoice.shop_address}, {invoice.shop_city}, {invoice.shop_state} - {invoice.shop_pincode}
                </div>
                <div className="text-slate-600">Phone: +91 {invoice.shop_phone}</div>
                {invoice.shop_gstin && (
                  <div className="font-bold text-slate-800">GSTIN: {invoice.shop_gstin}</div>
                )}
                {invoice.shop_license && (
                  <div className="text-slate-600">License / FSSAI: {invoice.shop_license}</div>
                )}
              </div>

              <div className="bg-stone-50 border border-slate-200 rounded-xl p-4 space-y-1 text-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-saffron-700 mb-1">
                  Billed To (Customer Details)
                </div>
                <div className="font-extrabold text-slate-900 text-sm">{invoice.customer_name}</div>
                <div className="text-slate-600">Mobile: +91 {invoice.customer_mobile}</div>
                <div className="text-slate-600">
                  {invoice.delivery_type === 'pickup'
                    ? 'Self Store Pickup'
                    : `${invoice.delivery_address || ''}, ${invoice.delivery_city || ''}, ${invoice.delivery_state || ''} - ${invoice.delivery_pincode || ''}`}
                </div>
                <div className="text-slate-700 pt-1">
                  <strong>Place of Supply:</strong> {calc.placeOfSupply} ({calc.isInterState ? 'Inter-State / IGST' : 'Intra-State / CGST+SGST'})
                </div>
                <div className="text-slate-700">
                  <strong>Payment:</strong>{' '}
                  <span className="uppercase font-bold">{invoice.payment_method}</span> ({invoice.payment_status})
                  {invoice.upi_transaction_ref && ` • Ref: ${invoice.upi_transaction_ref}`}
                </div>
              </div>
            </div>

            {/* Product Line Items Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-kirana-800 text-white text-[11px] uppercase">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Product Description</th>
                    <th className="py-2.5 px-2">Pack</th>
                    <th className="py-2.5 px-2 text-right">Qty</th>
                    <th className="py-2.5 px-2 text-right">Rate (₹)</th>
                    <th className="py-2.5 px-2 text-right">Taxable (₹)</th>
                    <th className="py-2.5 px-2 text-right">GST %</th>
                    <th className="py-2.5 px-2 text-right">GST (₹)</th>
                    <th className="py-2.5 px-3 text-right">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {calc.enrichedItems.map((item, idx) => (
                    <tr key={item.id || idx} className="hover:bg-stone-50/70">
                      <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{item.product_name}</div>
                        {item.product_name_hi && (
                          <div className="text-[11px] text-slate-500">{item.product_name_hi}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">{item.pack_label}</td>
                      <td className="py-2.5 px-2 text-right font-bold">{item.qty}</td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">{formatINR(item.unitPrice)}</td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">{formatINR(item.taxable)}</td>
                      <td className="py-2.5 px-2 text-right">{item.gstRate}%</td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">{formatINR(item.gstAmt)}</td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-slate-900 whitespace-nowrap">
                        {formatINR(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* GST Tax Summary & Final Payable Box */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start pt-1">
              <div className="bg-stone-50 border border-slate-200 rounded-xl p-4 text-xs space-y-1.5">
                <div className="font-extrabold text-slate-800 uppercase text-[11px]">GST Tax Breakdown</div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxable Amount:</span>
                  <span className="font-semibold">{formatINR(calc.subtotal)}</span>
                </div>
                {calc.isInterState ? (
                  <div className="flex justify-between text-slate-600">
                    <span>IGST (Inter-State):</span>
                    <span className="font-semibold">{formatINR(calc.igst)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>CGST (Central GST):</span>
                      <span className="font-semibold">{formatINR(calc.cgst)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>SGST (State GST):</span>
                      <span className="font-semibold">{formatINR(calc.sgst)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-1.5">
                  <span>Total GST Tax:</span>
                  <span>{formatINR(calc.totalGst)}</span>
                </div>
              </div>

              <div className="bg-kirana-50/70 border border-kirana-200 rounded-xl p-4 text-xs sm:text-sm space-y-1.5">
                <div className="flex justify-between text-slate-700">
                  <span>Taxable Subtotal</span>
                  <span className="font-semibold">{formatINR(calc.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>{calc.isInterState ? 'IGST' : 'CGST + SGST'}</span>
                  <span className="font-semibold">{formatINR(calc.totalGst)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Delivery Charges</span>
                  <span className="font-semibold">
                    {calc.deliveryCharge > 0 ? formatINR(calc.deliveryCharge) : 'FREE'}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-kirana-900 border-t border-kirana-300 pt-2">
                  <span>Final Payable Amount</span>
                  <span>{formatINR(calc.grandTotal)}</span>
                </div>
                {calc.creditUsed > 0 && (
                  <>
                    <div className="flex justify-between text-saffron-700 font-bold text-xs">
                      <span>Less: My Khata Credit Applied</span>
                      <span>-{formatINR(calc.creditUsed)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-slate-900 text-xs">
                      <span>Net Cash / Online Payable</span>
                      <span>{formatINR(calc.netCashPayable)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="text-center text-[11px] text-slate-500 border-t border-slate-200 pt-3">
              This is a computer-generated GST Tax Invoice from Kirana 2.0. Prices are inclusive of applicable GST.
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
