import { parsePriceInput } from './format.js';

// Carrito para sumar la compra del cliente. Cada línea guarda nombre y precio del momento en que se añadió,
// así el total no cambia si alguien edita o borra el producto durante la venta.
const KEY = 'carrito';
const unitKey = id => `u${id}`;

export const qtyOf = (cart, id) => cart.find(l => l.key === unitKey(id))?.qty ?? 0;

export function setQty(cart, p, qty) {
  const key = unitKey(p.id);
  if (qty <= 0) return cart.filter(l => l.key !== key);
  if (cart.some(l => l.key === key)) return cart.map(l => (l.key === key ? { ...l, qty } : l));
  return [...cart, { key, id: p.id, name: p.name, price: p.price, unit: p.unit ?? null, qty }];
}

export const addWeighed = (cart, p, { grams, amount }, key = `k${Date.now()}`) =>
  [...cart, { key, id: p.id, name: p.name, price: p.price, unit: 'kg', grams, amount }];

export const removeLine = (cart, key) => cart.filter(l => l.key !== key);
export const lineTotal = l => (l.unit === 'kg' ? l.amount : l.price * l.qty);
export const cartTotal = cart => cart.reduce((s, l) => s + lineTotal(l), 0);
export const cartCount = cart => cart.reduce((s, l) => s + (l.unit === 'kg' ? 1 : l.qty), 0);

export function parseQty(text) {
  const s = String(text).trim();
  return /^\d{1,3}$/.test(s) ? Number(s) : null;
}

// Kilos como los marca la pesa: "1,250", "1.25", "0,5" o "2". Devuelve gramos.
export function parseWeightInput(text) {
  const s = String(text).trim();
  if (!/^\d{1,2}([.,]\d{1,3})?$/.test(s)) return null;
  const grams = Math.round(Number(s.replace(',', '.')) * 1000);
  return grams > 0 && grams <= 50000 ? grams : null;
}

export const formatWeight = grams => `${(grams / 1000).toFixed(3).replace('.', ',')} kg`;

// Casillas de la pesa: con una se calcula la otra; con las dos manda el precio de la pesa.
export function scaleFill(pricePerKg, { weight, amount }) {
  const w = String(weight ?? '').trim(), a = String(amount ?? '').trim();
  if (!w && !a) return { error: 'Escribe el peso o el precio que marca la pesa.' };
  const grams = w ? parseWeightInput(w) : null;
  if (w && grams == null) return { error: 'Peso no válido. Ej: 1,250' };
  const money = a ? parsePriceInput(a) : null;
  if (a && !money) return { error: 'Precio no válido.' };
  if (grams && money) return { grams, amount: money };
  if (!(pricePerKg > 0)) return { error: 'Este producto no tiene precio por kilo; escribe el precio de la pesa y el peso.' };
  return grams
    ? { grams, amount: Math.round(pricePerKg * grams / 1000) }
    : { grams: Math.round(money * 1000 / pricePerKg), amount: money };
}

export function readCart(storage) {
  try {
    const c = JSON.parse(storage.getItem(KEY));
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
}

export const saveCart = (storage, cart) => storage.setItem(KEY, JSON.stringify(cart));
