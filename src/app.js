import { fetchProducts } from './api.js';
import { loadCatalog, readCachedProducts, cacheProducts } from './store.js';
import { buildIndex, search } from './search.js';
import { formatPrice, timeAgo } from './format.js';
import { SECTIONS, sectionName } from './sections.js';
import { renderMap } from './map.js';
import { readCart, saveCart, qtyOf } from './cart.js';

const $ = s => document.querySelector(s);
export const sheet = document.querySelector('#sheet');
const q = $('#q'), list = $('#list'), lado = $('#lado'), aviso = $('#aviso'), toastEl = $('#toast');

let products = [];
let index = [];
let cart = readCart(localStorage);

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

// Control del carrito: "+" solo, o "− cantidad +". Los productos por kilo abren la pesa.
export function qtyControl(p, qty = qtyOf(cart, p.id)) {
  const name = esc(p.name);
  if (p.unit === 'kg') return `<span class="ctrl"><button class="paso" data-act="pesar" data-id="${p.id}" aria-label="Pesar ${name} para el carrito">+</button></span>`;
  const mas = `<button class="paso" data-act="mas" data-id="${p.id}" aria-label="Añadir ${name}${p.unit === '2x' ? ' (pack)' : ''}">+</button>`;
  if (!qty) return `<span class="ctrl">${mas}</span>`;
  return `<span class="ctrl"><button class="paso" data-act="menos" data-id="${p.id}" aria-label="Quitar uno de ${name}">−</button>` +
    `<input class="cantidad" data-qty data-id="${p.id}" inputmode="numeric" autocomplete="off" value="${qty}" aria-label="Cantidad de ${name}">` +
    `${p.unit === '2x' ? '<small class="packs">packs</small>' : ''}${mas}</span>`;
}

export const getCart = () => cart;
// Guarda el carrito y cambia solo los controles de los productos cuya cantidad cambió
// (redibujar toda la lista la haría leer completa en voz alta), dejando el foco donde estaba (−, + o la cantidad).
export function setCart(next) {
  const before = cart;
  cart = next;
  saveCart(localStorage, cart);
  const a = document.activeElement;
  const again = a?.closest?.('.ctrl') ? (a.dataset.act ? `[data-act="${a.dataset.act}"]` : '[data-qty]') + `[data-id="${a.dataset.id}"]` : null;
  const where = a && sheet.contains(a) ? sheet : list;
  const changed = new Set([...before, ...cart].map(l => l.id).filter(id => qtyOf(before, id) !== qtyOf(cart, id)));
  for (const id of changed) {
    const p = getProduct(id);
    if (!p) continue;
    for (const c of document.querySelectorAll(`.fila-item[data-id="${id}"] .ctrl, .carrito-ficha[data-id="${id}"] .ctrl`)) c.outerHTML = qtyControl(p);
  }
  document.dispatchEvent(new Event('carrito'));
  if (again && !a.isConnected) (where.querySelector(again) ?? where.querySelector(`[data-act="mas"][data-id="${a.dataset.id}"]`))?.focus();
}

function row(p, showSection) {
  const img = p.image_url ? `<img class="foto-mini" src="${esc(p.image_url)}" alt="" loading="lazy">` : '';
  const where = showSection ? `<small>${esc(sectionName(p.section))}</small>` : '';
  return `<li class="fila-item" data-id="${p.id}"><button class="fila" data-id="${p.id}">${img}<span class="nombre">${esc(p.name)}${where}</span>` +
    `<span class="precio">${formatPrice(p.price, p.unit)}</span></button>${qtyControl(p)}</li>`;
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
    (p.unit === 'kg' ? pesaForm(p) : `<div class="carrito-ficha" data-id="${p.id}">${qtyControl(p)}</div>`) +
    `<p class="donde">${esc(sectionName(p.section))}</p>` +
    `<p class="cuando">Precio actualizado ${timeAgo(p.updated_at)}</p>${img}` +
    renderMap(p.section, { interactive: false }) +
    `<div class="acciones"><button class="boton primario" data-act="editar" data-id="${p.id}">Cambiar precio</button>` +
    `<button class="boton peligro" data-act="borrar-ficha" data-id="${p.id}">Borrar producto</button></div>`;
}

// Casillas de la pesa para productos por kilo: con una se calcula la otra (ver scaleFill).
const pesaForm = p => `<form class="pesa" data-form="pesa" data-id="${p.id}" novalidate>
  <label class="campo"><span>Peso que marca la pesa (kg)</span><input name="weight" inputmode="decimal" autocomplete="off" placeholder="ej: 1,250"></label>
  <label class="campo"><span>Precio que marca la pesa</span><input name="amount" inputmode="numeric" autocomplete="off" placeholder="ej: $2.250"></label>
  <p class="calculo" aria-live="polite"></p>
  <p class="error" role="alert" hidden></p>
  <button class="boton primario">Añadir al carrito</button>
</form>`;

export const openProduct = id => openSheet(sheetView(getProduct(id)));

let toastTimer, toastUndo;
// undo: función que deshace lo avisado; agrega el botón "Deshacer" al aviso.
export function toast(text, ms = 2200, undo = null) {
  toastUndo = undo;
  toastEl.innerHTML = esc(text) + (undo ? ' <button class="deshacer" data-act="deshacer">Deshacer</button>' : '');
  toastEl.classList.add('ver');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.classList.remove('ver'); toastUndo = null; }, ms);
}
function undoToast() {
  const undo = toastUndo;
  toastUndo = null;
  clearTimeout(toastTimer);
  toastEl.classList.remove('ver');
  undo?.();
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
    // Redibujar borraría la cantidad que se está escribiendo; la próxima actualización trae los precios.
    if (document.activeElement?.matches('[data-qty]')) return;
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
  deshacer: undoToast,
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
