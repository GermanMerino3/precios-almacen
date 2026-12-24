import { qtyOf, setQty, addWeighed, removeLine, lineTotal, cartTotal, cartCount, parseQty, scaleFill, formatWeight } from './cart.js';
import { formatPrice } from './format.js';
import { actions, esc, getCart, getProduct, openProduct, openSheet, qtyControl, setCart, sheet, toast } from './app.js';

// Si el producto se borró durante la venta, su línea del carrito sigue sirviendo para − y +.
const product = el => getProduct(Number(el.dataset.id)) ?? getCart().find(l => l.id === Number(el.dataset.id));
const step = (el, d) => {
  const p = product(el);
  setCart(setQty(getCart(), p, Math.max(0, qtyOf(getCart(), p.id) + d)));
};

const barra = document.querySelector('#carrito-barra');
const plural = n => (n === 1 ? '1 producto' : `${n} productos`);

function renderBarra() {
  const cart = getCart();
  barra.hidden = !cart.length;
  barra.innerHTML = `<span>Carrito · ${plural(cartCount(cart))}</span><strong>${formatPrice(cartTotal(cart))}</strong>`;
}

// Detalle: una fila por línea, el total y "Nuevo carrito". Las líneas usan el nombre y precio guardados al añadirlas.
function cartView() {
  const cart = getCart();
  const title = '<h2 id="sheet-titulo" data-vista="carrito">Carrito</h2>';
  if (!cart.length) return `${title}<p class="vacio-carrito">El carrito está vacío.</p>`;
  const lines = cart.map(l => {
    const detail = l.unit === 'kg'
      ? `<span class="detalle">${formatWeight(l.grams)}</span>` +
        `<button class="paso quitar" data-act="quitar" data-key="${esc(l.key)}" aria-label="Quitar ${esc(l.name)} ${formatWeight(l.grams)}">×</button>`
      : `<span class="detalle">${formatPrice(l.price, l.unit)}</span>${qtyControl({ id: l.id, name: l.name, unit: l.unit }, l.qty)}`;
    return `<li><span class="nombre">${esc(l.name)}</span>${detail}<span class="subtotal">${formatPrice(lineTotal(l))}</span></li>`;
  }).join('');
  return `${title}<ul class="carrito-lineas">${lines}</ul>` +
    `<p class="carrito-total"><span>Total</span><strong>${formatPrice(cartTotal(cart))}</strong></p>` +
    '<div class="acciones"><button class="boton peligro" data-act="vaciar">Nuevo carrito</button></div>';
}

document.addEventListener('carrito', () => {
  renderBarra();
  if (sheet.open && sheet.querySelector('[data-vista=carrito]')) openSheet(cartView());
});
renderBarra();

Object.assign(actions, {
  carrito: () => openSheet(cartView()),
  quitar: el => setCart(removeLine(getCart(), el.dataset.key)),
  vaciar: () => {
    const before = getCart();
    setCart([]);
    sheet.close();
    toast('Carrito vaciado', 6000, () => setCart(before));
  },
  mas: el => step(el, 1),
  menos: el => step(el, -1),
  pesar: el => {
    openProduct(Number(el.dataset.id));
    sheet.querySelector('[name=weight]')?.focus();
  },
});

// Cantidad escrita a mano: se aplica al confirmar (Enter o salir de la casilla); si no es número, vuelve a la anterior.
document.addEventListener('change', e => {
  const input = e.target.closest('[data-qty]');
  if (!input) return;
  const p = product(input);
  const qty = parseQty(input.value);
  if (qty == null) input.value = qtyOf(getCart(), p.id);
  else setCart(setQty(getCart(), p, qty));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('[data-qty]')) e.target.blur();
});
document.addEventListener('focusin', e => {
  if (e.target.matches('[data-qty]')) e.target.select();
});

// Pesa: muestra el cálculo mientras se escribe.
sheet.addEventListener('input', e => {
  const form = e.target.closest('[data-form=pesa]');
  if (!form) return;
  const r = scaleFill(product(form).price, Object.fromEntries(new FormData(form)));
  form.querySelector('.calculo').textContent = r.error ? '' : `${formatWeight(r.grams)} · ${formatPrice(r.amount)}`;
});

sheet.addEventListener('submit', e => {
  const form = e.target.closest('[data-form=pesa]');
  if (!form) return;
  e.preventDefault();
  const p = product(form);
  const r = scaleFill(p.price, Object.fromEntries(new FormData(form)));
  const error = form.querySelector('.error');
  if (r.error) {
    error.textContent = r.error;
    error.hidden = false;
    return;
  }
  setCart(addWeighed(getCart(), p, r));
  sheet.close();
  toast(`${p.name} añadido: ${formatPrice(r.amount)}`);
});
