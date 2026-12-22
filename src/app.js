import { fetchProducts } from './api.js';
import { loadCatalog, readCachedProducts, cacheProducts } from './store.js';
import { buildIndex, search } from './search.js';
import { formatPrice, timeAgo } from './format.js';
import { SECTIONS, sectionName } from './sections.js';
import { renderMap } from './map.js';

const $ = s => document.querySelector(s);
export const sheet = document.querySelector('#sheet');
const q = $('#q'), list = $('#list'), lado = $('#lado'), aviso = $('#aviso'), toastEl = $('#toast');

let products = [];
let index = [];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function setProducts(next) {
  products = next;
  index = buildIndex(products, sectionName);
  render();
}
export const getProduct = id => products.find(p => p.id === id);

// Después de guardar o borrar: memoria, caché del teléfono y pantalla quedan iguales a la base.
let lastLocalChange = 0;
export function replaceProduct(saved) {
  lastLocalChange = Date.now();
  setProducts([...products.filter(p => p.id !== saved.id), saved]);
  cacheProducts(localStorage, products);
}
export function removeProduct(id) {
  lastLocalChange = Date.now();
  setProducts(products.filter(p => p.id !== id));
  cacheProducts(localStorage, products);
}

function row(p, showSection) {
  const img = p.image_url ? `<img class="foto-mini" src="${esc(p.image_url)}" alt="" loading="lazy">` : '';
  const where = showSection ? `<small>${esc(sectionName(p.section))}</small>` : '';
  return `<li><button class="fila" data-id="${p.id}">${img}<span class="nombre">${esc(p.name)}${where}</span>` +
    `<span class="precio">${formatPrice(p.price, p.unit)}</span></button></li>`;
}

function renderLado() {
  const counts = Object.fromEntries(SECTIONS.map(s => [s.id, 0]));
  for (const p of products) counts[p.section]++;
  lado.innerHTML = renderMap(null, { interactive: true }) +
    `<ul class="indice">${SECTIONS.map(s =>
      `<li><a href="#sec-${s.id}">${esc(s.name)} <span>${counts[s.id]}</span></a></li>`).join('')}</ul>`;
}

export function render() {
  const query = q.value.trim();
  document.body.classList.toggle('buscando', query !== '');
  if (query) {
    const { items: hits, fuzzy } = search(index, query);
    const count = hits.length === 1 ? '1 producto' : `${hits.length} productos`;
    const resumen = fuzzy ? `No hay productos con «${esc(query)}». Los más parecidos:` : count;
    list.innerHTML = hits.length
      ? `<p class="resumen">${resumen}</p><ul class="lista">${hits.map(p => row(p, true)).join('')}</ul>` +
        (fuzzy ? `<button class="boton agregar" data-act="nuevo" data-name="${esc(query)}">Agregar «${esc(query)}»</button>` : '')
      : `<div class="vacio"><p>No hay productos con «${esc(query)}».</p>` +
        `<button class="boton" data-act="nuevo" data-name="${esc(query)}">Agregar «${esc(query)}»</button></div>`;
    return;
  }
  renderLado();
  list.innerHTML = SECTIONS.map(s => {
    const items = products.filter(p => p.section === s.id).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return `<section class="seccion" id="sec-${s.id}"><h2>${esc(s.name)}</h2>` +
      `<ul class="lista">${items.map(p => row(p, false)).join('')}</ul>` +
      `<button class="boton agregar" data-act="nuevo" data-section="${s.id}">Agregar producto</button></section>`;
  }).join('');
}

// Ficha del producto. El contenido se arma en sheetView y lo reemplazan las vistas de edición.
export function openSheet(html) {
  sheet.innerHTML = `<button class="cerrar" data-act="cerrar" aria-label="Cerrar">×</button>${html}`;
  if (!sheet.open) sheet.showModal();
}

export function sheetView(p) {
  const img = p.image_url ? `<img class="foto" src="${esc(p.image_url)}" alt="Foto de ${esc(p.name)}">` : '';
  return `<h2 id="sheet-titulo">${esc(p.name)}</h2>` +
    `<p class="etiqueta-precio">${formatPrice(p.price, p.unit)}</p>` +
    `<p class="donde">${esc(sectionName(p.section))}</p>` +
    `<p class="cuando">Precio actualizado ${timeAgo(p.updated_at)}</p>${img}` +
    renderMap(p.section, { interactive: false }) +
    `<div class="acciones"><button class="boton primario" data-act="editar" data-id="${p.id}">Cambiar precio</button></div>`;
}

export const openProduct = id => openSheet(sheetView(getProduct(id)));

let toastTimer;
export function toast(text, ms = 2200) {
  toastEl.textContent = text;
  toastEl.classList.add('ver');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('ver'), ms);
}

function showAviso(text, retry) {
  aviso.hidden = !text;
  aviso.innerHTML = text ? esc(text) + (retry ? ' <button class="boton" data-act="reintentar">Reintentar</button>' : '') : '';
}

async function refresh() {
  const started = Date.now();
  try {
    const { products: next, stale } = await loadCatalog({ fetchProducts, storage: localStorage });
    // Una lista pedida antes de un guardado no debe tapar el precio recién guardado.
    if (started < lastLocalChange) return;
    showAviso(stale ? 'Sin conexión. Mostrando los precios guardados.' : '');
    setProducts(next);
  } catch {
    if (!products.length) {
      showAviso('');
      list.innerHTML = '<div class="vacio"><p>No se pudieron cargar los precios. Revisa la conexión.</p>' +
        '<button class="boton primario" data-act="reintentar">Reintentar</button></div>';
    }
  }
}

// Acciones de los botones; las vistas de edición registran las suyas aquí.
export const actions = {
  cerrar: () => sheet.close(),
  reintentar: refresh,
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act], .fila');
  if (!el) {
    // Tocar el fondo oscuro cierra la ficha; tocar su borde interior, no.
    const r = sheet.getBoundingClientRect();
    if (e.target === sheet && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) sheet.close();
    return;
  }
  if (el.classList.contains('fila')) return openProduct(Number(el.dataset.id));
  actions[el.dataset.act]?.(el);
});

$('#buscar').addEventListener('submit', e => { e.preventDefault(); q.blur(); });
q.addEventListener('input', render);
document.addEventListener('keydown', e => {
  if (e.key === '/' && !e.target.closest('input, textarea, select, dialog')) { e.preventDefault(); q.focus(); }
  if (e.key === 'Escape' && e.target === q) { q.value = ''; render(); }
});
// Precios cambiados desde otro teléfono: al volver a la app, al recuperar señal y cada 5 minutos (notebook fijo).
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
addEventListener('online', refresh);
setInterval(() => { if (!document.hidden) refresh(); }, 5 * 60 * 1000);
if (matchMedia('(pointer: fine)').matches) q.focus();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

const cached = readCachedProducts(localStorage);
if (cached) setProducts(cached);
refresh();
