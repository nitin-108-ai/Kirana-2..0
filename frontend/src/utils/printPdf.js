import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateIN, formatDateTimeIN } from './format';

const STORE_DEFAULT_NAME = 'Kirana 2.0';
const STORE_DEFAULT_ADDR = 'Shop 14, Main Bazaar, Malviya Nagar, Jaipur, Rajasthan - 302017';

const fmtRs = (val) => `Rs. ${Number(val || 0).toFixed(2)}`;

export function triggerPrint(mode = 'a4', target = 'page') {
  document.body.setAttribute('data-print-mode', mode);
  if (target === 'modal') {
    document.body.setAttribute('data-print-target', 'modal');
  }
  const cleanup = () => {
    document.body.removeAttribute('data-print-mode');
    document.body.removeAttribute('data-print-target');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  setTimeout(() => {
    window.print();
  }, 80);
}

// 1. Customer Order Invoice / Thermal Receipt PDF (with CGST / SGST / IGST breakdown)
export function downloadInvoicePdf(invoice, format = 'a4') {
  const isThermal = format === 'thermal';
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
  const enriched = items.map((it) => {
    const qty = Number(it.quantity || 0);
    const rate = Number(it.unit_price || 0);
    const total = Number(it.line_total ?? rate * qty);
    const gstRate = Number(it.gst_rate || 0);
    const taxable = gstRate > 0 ? total / (1 + gstRate / 100) : total;
    const gstAmt = total - taxable;
    computedTaxable += taxable;
    computedGst += gstAmt;
    return { ...it, qty, rate, total, gstRate, taxable, gstAmt };
  });

  const subtotal = Number(invoice.subtotal ?? computedTaxable);
  const totalGst =
    invoice.cgst_amount !== undefined || invoice.sgst_amount !== undefined
      ? Number(invoice.cgst_amount || 0) + Number(invoice.sgst_amount || 0)
      : computedGst;
  const cgst = isInterState ? 0 : totalGst / 2;
  const sgst = isInterState ? 0 : totalGst / 2;
  const igst = isInterState ? totalGst : 0;
  const delivery = Number(invoice.delivery_charge || 0);
  const creditUsed = Number(invoice.credit_amount_used || 0);
  const grandTotal = Number(invoice.total_amount ?? subtotal + totalGst + delivery);

  const doc = isThermal
    ? new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 220] })
    : new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const margin = isThermal ? 4 : 14;
  let y = isThermal ? 8 : 15;

  doc.setFontSize(isThermal ? 11 : 16);
  doc.setFont(undefined, 'bold');
  doc.text(invoice.shop_name || STORE_DEFAULT_NAME, margin, y);
  y += isThermal ? 4.5 : 5.5;

  doc.setFontSize(isThermal ? 7.5 : 8.5);
  doc.setFont(undefined, 'normal');
  const shopAddr = invoice.shop_address
    ? `${invoice.shop_address}, ${invoice.shop_city || ''}, ${invoice.shop_state || ''} - ${invoice.shop_pincode || ''}`
    : STORE_DEFAULT_ADDR;
  const addrLines = doc.splitTextToSize(shopAddr, isThermal ? 72 : 182);
  doc.text(addrLines, margin, y);
  y += addrLines.length * (isThermal ? 3.4 : 4);

  if (invoice.shop_phone) {
    doc.text(`Phone: +91 ${invoice.shop_phone}${invoice.shop_gstin ? `  |  GSTIN: ${invoice.shop_gstin}` : ''}`, margin, y);
    y += isThermal ? 3.8 : 4.5;
  } else if (invoice.shop_gstin) {
    doc.text(`GSTIN: ${invoice.shop_gstin}`, margin, y);
    y += isThermal ? 3.8 : 4.5;
  }

  y += 2;
  doc.setFont(undefined, 'bold');
  doc.setFontSize(isThermal ? 9 : 11);
  doc.text(isThermal ? 'CUSTOMER RECEIPT' : 'GST TAX INVOICE / CASH MEMO', margin, y);
  y += isThermal ? 4 : 5.5;

  doc.setFont(undefined, 'normal');
  doc.setFontSize(isThermal ? 7.5 : 8.5);
  doc.text(`Invoice No: ${invoice.invoice_number}   |   Order No: ${invoice.order_number}`, margin, y);
  y += isThermal ? 3.6 : 4.3;
  doc.text(`Date: ${formatDateTimeIN(invoice.created_at)}`, margin, y);
  y += isThermal ? 3.6 : 4.3;
  doc.text(`Customer: ${invoice.customer_name || 'Customer'} (+91 ${invoice.customer_mobile || ''})`, margin, y);
  y += isThermal ? 3.6 : 4.3;
  if (!isThermal) {
    const custAddr =
      invoice.delivery_type === 'pickup'
        ? 'Fulfillment: Self Store Pickup'
        : `Delivery Address: ${invoice.delivery_address || ''}, ${invoice.delivery_city || ''}, ${invoice.delivery_state || ''} - ${invoice.delivery_pincode || ''}`;
    const cLines = doc.splitTextToSize(custAddr, 182);
    doc.text(cLines, margin, y);
    y += cLines.length * 4;
  }
  doc.text(
    `Payment: ${String(invoice.payment_method || '').toUpperCase()} (${invoice.payment_status})  |  Tax Type: ${isInterState ? 'IGST (Inter-State)' : 'CGST + SGST (Intra-State)'}`,
    margin,
    y
  );
  y += isThermal ? 4.5 : 6;

  const head = isThermal
    ? [['Item', 'Qty', 'Rate', 'Amt']]
    : [['#', 'Item Description', 'Pack', 'Qty', 'Rate', 'Taxable', 'GST%', 'GST', 'Total']];

  const body = enriched.map((it, idx) =>
    isThermal
      ? [it.product_name, `${it.qty}`, it.rate.toFixed(2), it.total.toFixed(2)]
      : [
          idx + 1,
          it.product_name,
          it.pack_label,
          it.qty,
          fmtRs(it.rate),
          fmtRs(it.taxable),
          `${it.gstRate}%`,
          fmtRs(it.gstAmt),
          fmtRs(it.total),
        ]
  );

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head,
    body,
    styles: { fontSize: isThermal ? 6.8 : 8, cellPadding: isThermal ? 1.2 : 2.2 },
    headStyles: { fillColor: [21, 128, 61], textColor: 255 },
  });

  let finalY = (doc.lastAutoTable?.finalY || y + 20) + 5;
  doc.setFontSize(isThermal ? 8 : 9);
  doc.text(`Taxable Value (Subtotal): ${fmtRs(subtotal)}`, margin, finalY);
  finalY += 4.2;
  if (isInterState) {
    doc.text(`IGST (Inter-State): ${fmtRs(igst)}`, margin, finalY);
    finalY += 4.2;
  } else {
    doc.text(`CGST: ${fmtRs(cgst)}   |   SGST: ${fmtRs(sgst)}`, margin, finalY);
    finalY += 4.2;
  }
  doc.text(`Delivery Charges: ${delivery > 0 ? fmtRs(delivery) : 'FREE'}`, margin, finalY);
  finalY += 4.8;
  doc.setFont(undefined, 'bold');
  doc.setFontSize(isThermal ? 9.5 : 11);
  doc.text(`Final Payable Amount: ${fmtRs(grandTotal)}`, margin, finalY);
  if (creditUsed > 0) {
    finalY += 4.8;
    doc.setFontSize(isThermal ? 8 : 9);
    doc.setFont(undefined, 'normal');
    doc.text(`Less Khata Credit Applied: -${fmtRs(creditUsed)}   |   Net Paid/Payable: ${fmtRs(Math.max(0, grandTotal - creditUsed))}`, margin, finalY);
  }

  doc.save(`${isThermal ? 'Receipt' : 'GST-Invoice'}-${invoice.invoice_number}.pdf`);
}

// 2. Customer My Khata Statement & Udhari Transaction History PDF
export function downloadKhataStatementPdf(khataData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { customer, summary, transactions } = khataData;

  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.text(STORE_DEFAULT_NAME, 14, 16);
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.text(STORE_DEFAULT_ADDR, 14, 21);

  doc.setFontSize(13);
  doc.setFont(undefined, 'bold');
  doc.text('MY KHATA - DIGITAL UDHARI STATEMENT', 14, 30);

  doc.setFontSize(9.5);
  doc.setFont(undefined, 'normal');
  doc.text(`Customer: ${customer?.full_name || ''} | Mobile: +91 ${customer?.mobile || ''}`, 14, 36);
  doc.text(`Generated On: ${formatDateTimeIN(new Date())}`, 14, 41);

  autoTable(doc, {
    startY: 46,
    head: [['Credit Limit', 'Outstanding Udhari', 'Total Paid', 'Available Credit', 'Loyalty Tokens']],
    body: [[
      fmtRs(summary?.credit_limit),
      fmtRs(summary?.outstanding_amount),
      fmtRs(summary?.total_paid),
      fmtRs(summary?.available_credit),
      `${summary?.token_balance || 0} tokens`,
    ]],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 9 },
  });

  autoTable(doc, {
    startY: (doc.lastAutoTable?.finalY || 65) + 8,
    head: [['Date', 'Ref #', 'Type', 'Description', 'Amount', 'Balance After', 'Status']],
    body: (transactions || []).map((t) => [
      formatDateIN(t.created_at),
      t.transaction_ref,
      String(t.type).toUpperCase(),
      t.description,
      fmtRs(t.amount),
      fmtRs(t.balance_after),
      String(t.status).toUpperCase(),
    ]),
    headStyles: { fillColor: [234, 88, 12] },
    styles: { fontSize: 8 },
  });

  doc.save(`Khata-Statement-${customer?.mobile || 'customer'}.pdf`);
}

// 3. Payment Receipt PDF
export function downloadPaymentReceiptPdf(payment, customer, shopName = STORE_DEFAULT_NAME) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.text(shopName, 14, 18);
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.text(STORE_DEFAULT_ADDR, 14, 24);

  doc.setFontSize(13);
  doc.setFont(undefined, 'bold');
  doc.text('KHATA UDHARI PAYMENT RECEIPT', 14, 34);

  autoTable(doc, {
    startY: 40,
    head: [['Field', 'Details']],
    body: [
      ['Payment Reference', payment.payment_ref || payment.transaction_ref || '—'],
      ['Payment Date', formatDateTimeIN(payment.payment_date || payment.created_at)],
      ['Customer Name', customer?.full_name || '—'],
      ['Mobile Number', customer?.mobile ? `+91 ${customer.mobile}` : '—'],
      ['Amount Paid', fmtRs(payment.amount)],
      ['Payment Mode', String(payment.payment_mode || 'UPI/Cash').toUpperCase()],
      ['Notes', payment.notes || payment.description || 'Khata Udhari Payment'],
      ['Status', 'COMPLETED'],
    ],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 9.5 },
  });

  doc.save(`Payment-Receipt-${payment.payment_ref || payment.transaction_ref || Date.now()}.pdf`);
}

// 4. My Ration Grocery List PDF
export function downloadRationListPdf(rationData, customer) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.text(STORE_DEFAULT_NAME, 14, 16);
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.text(STORE_DEFAULT_ADDR, 14, 21);

  doc.setFontSize(13);
  doc.setFont(undefined, 'bold');
  doc.text(rationData?.ration?.name || 'MY RATION - SAVED GROCERY LIST', 14, 30);

  doc.setFontSize(9.5);
  doc.setFont(undefined, 'normal');
  doc.text(`Customer: ${customer?.full_name || ''} | Date: ${formatDateIN(new Date())}`, 14, 36);

  autoTable(doc, {
    startY: 42,
    head: [['#', 'Product', 'Pack', 'Price', 'Qty', 'Total', 'Availability']],
    body: (rationData?.items || []).map((item, idx) => [
      idx + 1,
      item.name,
      `${item.pack_quantity} ${item.unit}`,
      fmtRs(item.price),
      item.quantity,
      fmtRs(item.line_total),
      item.is_available ? 'In Stock' : 'Unavailable',
    ]),
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 8.5 },
  });

  const y = (doc.lastAutoTable?.finalY || 60) + 8;
  doc.setFont(undefined, 'bold');
  doc.setFontSize(11);
  doc.text(`Estimated Ration Total: ${fmtRs(rationData?.total_estimate || 0)}`, 14, y);

  doc.save(`My-Ration-List-${formatDateIN(new Date())}.pdf`);
}

// 5. Shopkeeper Reports PDF (Daily Sales, Monthly Sales, Stock, Customer, Order, Credit/Udhari)
export function downloadShopkeeperReportPdf(reportType, analytics, orders = []) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const shop = analytics?.shop || {};
  doc.setFontSize(15);
  doc.setFont(undefined, 'bold');
  doc.text(shop.shop_name || STORE_DEFAULT_NAME, 14, 15);
  doc.setFontSize(8.5);
  doc.setFont(undefined, 'normal');
  doc.text(
    shop.address ? `${shop.address}, ${shop.city}, ${shop.state} - ${shop.pincode}` : STORE_DEFAULT_ADDR,
    14,
    20
  );
  doc.text(`Generated: ${formatDateTimeIN(new Date())} | Filter: ${analytics?.filter?.preset || 'All'}`, 14, 25);

  const titles = {
    daily_sales: 'DAILY SALES REPORT',
    monthly_sales: 'MONTHLY SALES REPORT',
    stock: 'PRODUCT STOCK & INVENTORY REPORT',
    customers: 'CUSTOMER ANALYTICS REPORT',
    orders: 'ORDERS REPORT',
    khata: 'CREDIT / UDHARI KHATA REPORT',
  };

  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.text(titles[reportType] || 'SHOPKEEPER REPORT', 14, 34);

  if (reportType === 'daily_sales' || reportType === 'monthly_sales') {
    autoTable(doc, {
      startY: 40,
      head: [['Daily Sales', 'Weekly Sales', 'Monthly Sales', 'Yearly Sales', 'Total Revenue']],
      body: [[
        fmtRs(analytics.sales.daily_sales),
        fmtRs(analytics.sales.weekly_sales),
        fmtRs(analytics.sales.monthly_sales),
        fmtRs(analytics.sales.yearly_sales),
        fmtRs(analytics.sales.total_revenue),
      ]],
      headStyles: { fillColor: [21, 128, 61] },
    });
    autoTable(doc, {
      startY: (doc.lastAutoTable?.finalY || 60) + 8,
      head: [['Date', 'Valid Orders', 'Revenue']],
      body: (analytics.sales.trend || []).map((t) => [t.date_label, t.orders_count, fmtRs(t.revenue)]),
      headStyles: { fillColor: [234, 88, 12] },
    });
  } else if (reportType === 'stock') {
    autoTable(doc, {
      startY: 40,
      head: [['Product', 'Pack', 'Price', 'Stock', 'Threshold', 'Batch', 'Expiry']],
      body: (analytics.products.current_stock || []).map((p) => [
        p.name,
        `${p.pack_quantity} ${p.unit}`,
        fmtRs(p.price),
        p.stock_quantity,
        p.low_stock_threshold,
        p.batch_number || '—',
        formatDateIN(p.expiry_date),
      ]),
      headStyles: { fillColor: [21, 128, 61] },
      styles: { fontSize: 8 },
    });
  } else if (reportType === 'customers') {
    autoTable(doc, {
      startY: 40,
      head: [['Customer', 'Mobile', 'Email', 'Orders', 'Total Spent', 'Last Order']],
      body: (analytics.customers.order_frequency || []).map((c) => [
        c.full_name,
        c.mobile,
        c.email,
        c.orders_count,
        fmtRs(c.total_spent),
        formatDateIN(c.last_order_at),
      ]),
      headStyles: { fillColor: [21, 128, 61] },
      styles: { fontSize: 8 },
    });
  } else if (reportType === 'orders') {
    autoTable(doc, {
      startY: 40,
      head: [['Order #', 'Date', 'Customer', 'Payment', 'Status', 'Total']],
      body: (orders || []).map((o) => [
        o.order_number,
        formatDateIN(o.created_at),
        o.customer_name,
        `${String(o.payment_method).toUpperCase()} (${o.payment_status})`,
        String(o.status).replace(/_/g, ' '),
        fmtRs(o.total_amount),
      ]),
      headStyles: { fillColor: [21, 128, 61] },
      styles: { fontSize: 8 },
    });
  } else if (reportType === 'khata') {
    autoTable(doc, {
      startY: 40,
      head: [['Customer', 'Mobile', 'Tokens', 'Eligible', 'Limit', 'Outstanding', 'Paid', 'Available']],
      body: (analytics.khata.customer_balances || []).map((b) => [
        b.full_name,
        b.mobile,
        b.token_balance,
        b.is_credit_eligible ? 'Yes' : 'No',
        fmtRs(b.credit_limit),
        fmtRs(b.outstanding_amount),
        fmtRs(b.total_paid),
        fmtRs(b.available_credit),
      ]),
      headStyles: { fillColor: [234, 88, 12] },
      styles: { fontSize: 8 },
    });
  }

  doc.save(`${reportType}-report-${formatDateIN(new Date())}.pdf`);
}

// 6. Date-wise CSV Export
export function exportAnalyticsCsv(analytics) {
  const rows = [
    ['Date', 'Valid Orders', 'Revenue (INR)'],
    ...(analytics?.sales?.trend || []).map((t) => [t.date_label, t.orders_count, Number(t.revenue).toFixed(2)]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sales-report-${analytics?.filter?.preset || 'export'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
