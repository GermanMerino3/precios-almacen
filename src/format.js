const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
const DAY = 86400000;

export function formatPrice(price, unit) {
  const s = clp.format(price);
  return unit === 'kg' ? `${s} / kg` : unit === '2x' ? `2 × ${s}` : s;
}

// "1.850", "$1850" y " 1850 " son 1850; puntos solo como separador de miles.
export function parsePriceInput(text) {
  const s = String(text).replace(/[\s$]/g, '');
  if (!/^\d{1,7}$/.test(s) && !/^\d{1,3}(\.\d{3}){1,2}$/.test(s)) return null;
  return Number(s.replaceAll('.', ''));
}

export function timeAgo(iso, now = new Date()) {
  const day = d => Math.floor(d.getTime() / DAY);
  const days = day(now) - day(new Date(iso));
  return days < 60 ? rtf.format(-days, 'day') : rtf.format(-Math.round(days / 30), 'month');
}
