import { resolveMediaUrl } from '../api/client';

const CATEGORY_THEMES = {
  'food-grains-atta': { bg: '#fef3c7', accent: '#d97706', secondary: '#92400e', tag: 'GRAINS & ATTA', shape: 'sack' },
  'pulses-dal': { bg: '#ffedd5', accent: '#ea580c', secondary: '#9a3412', tag: 'PULSES & DAL', shape: 'bowl' },
  'oil-ghee': { bg: '#fef9c3', accent: '#ca8a04', secondary: '#854d0e', tag: 'OIL & GHEE', shape: 'bottle' },
  'spices-masala': { bg: '#fee2e2', accent: '#dc2626', secondary: '#991b1b', tag: 'SPICES & MASALA', shape: 'box' },
  'sugar-essentials': { bg: '#e0f2fe', accent: '#0284c7', secondary: '#075985', tag: 'ESSENTIALS', shape: 'pouch' },
  'dry-fruits': { bg: '#fce7f3', accent: '#be185d', secondary: '#831843', tag: 'DRY FRUITS', shape: 'pouch' },
  'dairy-packaged': { bg: '#dbeafe', accent: '#2563eb', secondary: '#1e40af', tag: 'DAIRY & PACKS', shape: 'carton' },
  'household-necessities': { bg: '#dcfce7', accent: '#15803d', secondary: '#14532d', tag: 'HOUSEHOLD', shape: 'bottle' },
  'fresh-vegetables': { bg: '#ecfccb', accent: '#4d7c0f', secondary: '#365314', tag: 'FRESH SABZI', shape: 'basket' },
  'govt-ration-pds': { bg: '#fff7ed', accent: '#15803d', secondary: '#ea580c', tag: 'GOVT PDS RATION', shape: 'sack' },
};

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const getProductImageSrc = (product) => {
  if (product?.image_url) {
    return resolveMediaUrl(product.image_url);
  }
  const theme = CATEGORY_THEMES[product?.category_slug] || CATEGORY_THEMES['food-grains-atta'];
  const title = escapeXml((product?.name || 'Kirana Item').slice(0, 22));
  const hindi = escapeXml((product?.name_hi || '').slice(0, 22));
  const brand = escapeXml((product?.brand || 'KIRANA').toUpperCase().slice(0, 16));
  const pack = escapeXml(`${product?.pack_quantity || '1'} ${product?.unit || 'kg'}`);
  const isPds = product?.is_pds_item === 1 || product?.is_pds_item === true;

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="320" height="220">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${theme.bg}"/>
        <stop offset="100%" stop-color="#ffffff"/>
      </linearGradient>
    </defs>
    <rect width="320" height="220" fill="url(#g)" rx="12"/>
    <circle cx="275" cy="40" r="55" fill="${theme.accent}" fill-opacity="0.10"/>
    <circle cx="40" cy="195" r="50" fill="${theme.secondary}" fill-opacity="0.08"/>
    <rect x="85" y="34" width="150" height="148" rx="18" fill="#ffffff" stroke="${theme.accent}" stroke-width="2.5"/>
    <rect x="85" y="34" width="150" height="36" rx="16" fill="${theme.accent}"/>
    <rect x="85" y="54" width="150" height="16" fill="${theme.accent}"/>
    <text x="160" y="57" text-anchor="middle" fill="#ffffff" font-family="system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="0.8">${brand}</text>
    <circle cx="160" cy="108" r="24" fill="${theme.bg}" stroke="${theme.accent}" stroke-opacity="0.4" stroke-width="1.5"/>
    <text x="160" y="114" text-anchor="middle" fill="${theme.secondary}" font-family="system-ui, sans-serif" font-size="13" font-weight="800">${pack}</text>
    <text x="160" y="150" text-anchor="middle" fill="#1e293b" font-family="system-ui, sans-serif" font-size="12" font-weight="700">${title}</text>
    <text x="160" y="168" text-anchor="middle" fill="${theme.secondary}" font-family="system-ui, sans-serif" font-size="12" font-weight="600">${hindi}</text>
    ${isPds ? `<rect x="14" y="14" width="96" height="22" rx="11" fill="#ea580c"/><text x="62" y="29" text-anchor="middle" fill="#fff" font-family="system-ui, sans-serif" font-size="10" font-weight="700">PDS RATION</text>` : ''}
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};
