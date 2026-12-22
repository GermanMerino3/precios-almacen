import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

// Las claves nuevas de Supabase (sb_publishable_…) no son JWT y no van como Bearer; las antiguas (eyJ…) sí.
export const authHeaders = key =>
  key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key };
const headers = (extra = {}) => ({ ...authHeaders(SUPABASE_ANON_KEY), ...extra });
const TIMEOUT = 15000; // con señal débil, mejor avisar "sin conexión" que dejar esperando

// Errores: 'offline' (no hubo respuesta), 'bad-pin' (código incorrecto), 'locked' (bloqueado por intentos), 'server'.
async function call(path, init = {}) {
  let res;
  try {
    res = await fetch(SUPABASE_URL + path, { ...init, headers: headers(init.headers), signal: AbortSignal.timeout(TIMEOUT) });
  } catch {
    throw new Error('offline');
  }
  if (res.ok) return res.status === 204 ? null : res.json();
  const body = await res.json().catch(() => ({}));
  if (res.status === 429) throw new Error('locked');
  throw new Error(res.status === 401 || body?.code === '28P01' ? 'bad-pin' : 'server');
}

const rpc = (fn, args) =>
  call(`/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) });

export const fetchProducts = () => call('/rest/v1/products?select=*&order=section,name');
export const saveProduct = (pin, p) => rpc('save_product', { pin, p });
export const deleteProduct = async (pin, id) => { await rpc('delete_product', { pin, product_id: id }); };

export async function uploadPhoto(blob) {
  const path = `p/${crypto.randomUUID()}.jpg`;
  await call(`/storage/v1/object/fotos/${path}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  return `${SUPABASE_URL}/storage/v1/object/public/fotos/${path}`;
}
