import { qtyOf, setQty, addWeighed, parseQty, scaleFill, formatWeight } from './cart.js';
import { formatPrice } from './format.js';
import { actions, getCart, getProduct, openProduct, setCart, sheet, toast } from './app.js';

const product = el => getProduct(Number(el.dataset.id));
const step = (el, d) => {
  const p = product(el);
  setCart(setQty(getCart(), p, Math.max(0, qtyOf(getCart(), p.id) + d)));
};

Object.assign(actions, {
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
