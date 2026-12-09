export const formatINR = (amount) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

// Always display dates in Indian DD-MM-YYYY format
export const formatDateIN = (dateInput) => {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

export const formatDateTimeIN = (dateInput) => {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${formatDateIN(d)}, ${time}`;
};

export const isValidIndianMobile = (mobile) => /^[6-9]\d{9}$/.test(String(mobile || '').trim());
export const isValidIndianPincode = (pincode) => /^[1-9]\d{5}$/.test(String(pincode || '').trim());
