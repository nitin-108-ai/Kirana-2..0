export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

export const INDIAN_UNITS = ['kg', 'g', 'litre', 'ml', 'packet', 'piece'];

export const ORDER_STATUS_META = {
  pending: { label: 'Pending Confirmation', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  confirmed: { label: 'Confirmed', badge: 'bg-blue-100 text-blue-800 border-blue-200' },
  packed: { label: 'Packed at Store', badge: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  out_for_delivery: { label: 'Out for Delivery', badge: 'bg-orange-100 text-orange-800 border-orange-200' },
  ready_for_pickup: { label: 'Ready for Store Pickup', badge: 'bg-teal-100 text-teal-800 border-teal-200' },
  delivered: { label: 'Delivered', badge: 'bg-green-100 text-green-800 border-green-200' },
  rejected: { label: 'Rejected', badge: 'bg-red-100 text-red-800 border-red-200' },
  cancelled: { label: 'Cancelled', badge: 'bg-slate-200 text-slate-700 border-slate-300' },
};
