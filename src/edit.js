import { saveProduct, deleteProduct, uploadPhoto } from './api.js';
import { resizeImage } from './photo.js';
import { formToProduct } from './form.js';
import { SECTIONS } from './sections.js';
import { actions, esc, getProduct, openProduct, openSheet, replaceProduct, removeProduct, sheet, toast } from './app.js';

const PIN_KEY = 'codigo';
const storedPin = () => localStorage.getItem(PIN_KEY) || '';

const ERRORS = {
  'bad-pin': 'Código incorrecto.',
  locked: 'Demasiados intentos con código incorrecto. Espera 30 minutos.',
  offline: 'No se guardó: sin conexión. Intenta de nuevo.',
  server: 'No se guardó. Intenta de nuevo.',
};

const UNITS = [['', 'Normal'], ['kg', 'Por kilo'], ['2x', '2 por']];
const options = (list, selected) =>
  list.map(([v, label]) => `<option value="${v}"${v === (selected ?? '') ? ' selected' : ''}>${esc(label)}</option>`).join('');

// Un solo formulario para cambiar precio, cambiar todo o agregar. p sin id = producto nuevo.
function formView(p) {
  const nuevo = p.id == null;
  const pin = storedPin();
  const extra = `
    <label class="campo"><span>Tipo de precio</span><select name="unit">${options(UNITS, p.unit)}</select></label>
    <label class="campo"><span>Palabras de búsqueda</span><input name="tags" value="${esc(p.tags)}" autocomplete="off" placeholder="ej: papel higienico"></label>`;
  const datos = `
    <label class="campo"><span>Nombre</span><input name="name" value="${esc(p.name)}" autocomplete="off" required></label>
    <label class="campo"><span>Sección</span><select name="section">${options(SECTIONS.map(s => [s.id, s.name]), p.section)}</select></label>`;
  return `<h2 id="sheet-titulo">${nuevo ? 'Agregar producto' : esc(p.name)}</h2>
  <form data-form="producto" data-id="${p.id ?? ''}" novalidate>
    ${nuevo ? datos : ''}
    <label class="campo"><span>${nuevo ? 'Precio' : 'Precio nuevo'}</span>
      <input name="price" class="grande" inputmode="numeric" autocomplete="off" value="${p.price ?? ''}"></label>
    <label class="campo"${pin ? ' hidden' : ''}><span>Código del local</span>
      <input name="pin" type="password" autocomplete="off" value="${esc(pin)}"></label>
    <p class="error" role="alert" hidden></p>
    <div class="acciones">
      <button class="boton primario"${nuevo ? '' : ' data-solo-precio'}>${nuevo ? 'Agregar producto' : 'Guardar precio'}</button>
      <button type="button" class="boton" data-act="volver" data-id="${p.id ?? ''}">Cancelar</button>
    </div>
    <details class="mas">
      <summary>Más cambios</summary>
      ${nuevo ? extra : datos + extra + `
      <label class="boton foto-boton"><span>${p.image_url ? 'Cambiar foto' : 'Sacar o elegir foto'}</span>
        <input type="file" accept="image/*" class="sr" data-photo></label>
      <div class="acciones">
        <button class="boton primario">Guardar cambios</button>
        <button type="button" class="boton peligro" data-act="borrar" data-id="${p.id}">Borrar producto</button>
      </div>`}
    </details>
  </form>`;
}

function openForm(p) {
  openSheet(formView(p));
  const input = sheet.querySelector(p.id == null && !p.name ? '[name=name]' : '[name=price]');
  input.focus();
  input.select();
}

function showError(form, text, field) {
  const el = form.querySelector('.error');
  el.textContent = text;
  el.hidden = false;
  if (field) form.querySelector(`[name=${field}]`)?.focus();
}

// El código: el guardado en el teléfono, o el que se acaba de escribir. Vacío = hay que pedirlo.
function pinFor(form) {
  const field = form.querySelector('[name=pin]');
  if (field.value) return field.value;
  field.closest('label').hidden = false;
  showError(form, 'Escribe el código del local.', 'pin');
  return '';
}

// ¿Sigue abierto este formulario? Si la persona cerró la ficha mientras esperaba, el resultado va en un aviso.
const stillOpen = form => sheet.open && form.isConnected;

function onPinError(form, err, what) {
  if (err.message === 'bad-pin') localStorage.removeItem(PIN_KEY);
  if (!stillOpen(form)) return toast(`«${what}»: ${ERRORS[err.message] ?? ERRORS.server}`, 7000);
  if (err.message === 'bad-pin') {
    const field = form.querySelector('[name=pin]');
    field.value = '';
    field.closest('label').hidden = false;
    showError(form, ERRORS['bad-pin'], 'pin');
  } else {
    showError(form, ERRORS[err.message] ?? ERRORS.server);
  }
}

// Mientras espera a la base: botones bloqueados (evita guardar dos veces) y el tocado dice qué pasa.
async function busy(form, el, label, work) {
  const buttons = [...form.querySelectorAll('button, input[type=file]')];
  const prev = el.textContent;
  buttons.forEach(b => { b.disabled = true; });
  el.textContent = label;
  try {
    await work();
  } finally {
    buttons.forEach(b => { b.disabled = false; });
    el.textContent = prev;
  }
}

sheet.addEventListener('change', async e => {
  const input = e.target.closest('[data-photo]');
  const file = input?.files[0];
  if (!file) return;
  const form = input.closest('form');
  const id = Number(form.dataset.id);
  const pin = pinFor(form);
  if (!pin) return;
  await busy(form, input.previousElementSibling, 'Subiendo foto…', async () => {
    try {
      const url = await uploadPhoto(await resizeImage(file));
      const saved = await saveProduct(pin, { id, image_url: url });
      localStorage.setItem(PIN_KEY, pin);
      replaceProduct(saved);
      if (stillOpen(form)) openProduct(id);
      toast('Foto guardada');
    } catch (err) {
      input.value = '';
      onPinError(form, err, 'Foto');
    }
  });
});

sheet.addEventListener('submit', async e => {
  const form = e.target.closest('[data-form=producto]');
  if (!form) return;
  e.preventDefault();
  form.querySelector('.error').hidden = true;
  const id = form.dataset.id ? Number(form.dataset.id) : null;
  const before = id == null ? null : getProduct(id);
  const values = Object.fromEntries(new FormData(form));
  // "Guardar precio" con "Más cambios" cerrado envía solo el precio; si está abierto, se guarda todo lo visible.
  const onlyPrice = e.submitter?.hasAttribute('data-solo-precio') && !form.querySelector('details.mas').open;
  const { product, error, field } = formToProduct({ ...before, ...values }, id, { onlyPrice });
  if (error) return showError(form, error, field);
  const pin = pinFor(form);
  if (!pin) return;
  await busy(form, e.submitter ?? form.querySelector('button'), 'Guardando…', async () => {
    try {
      const saved = await saveProduct(pin, product);
      localStorage.setItem(PIN_KEY, pin);
      replaceProduct(saved);
      if (stillOpen(form)) openProduct(saved.id);
      const samePrice = before && ['name', 'unit', 'section', 'tags'].every(k => (before[k] ?? '') === (saved[k] ?? ''));
      toast(!before ? 'Producto agregado' : onlyPrice || samePrice ? `Precio guardado: ${saved.name}` : 'Cambios guardados');
    } catch (err) {
      onPinError(form, err, before ? `${before.name}` : 'Producto nuevo');
    }
  });
});

Object.assign(actions, {
  editar: el => openForm(getProduct(Number(el.dataset.id))),
  nuevo: el => openForm({ name: el.dataset.name ?? '', section: el.dataset.section ?? SECTIONS[0].id, tags: '', unit: null }),
  // Desde la ficha: abre el formulario con "Más cambios" a la vista y usa el mismo borrar (confirma y pide el código si falta).
  'borrar-ficha': el => {
    openForm(getProduct(Number(el.dataset.id)));
    sheet.querySelector('details.mas').open = true;
    actions.borrar(sheet.querySelector('[data-act=borrar]'));
  },
  volver: el => (el.dataset.id ? openProduct(Number(el.dataset.id)) : sheet.close()),
  borrar: async el => {
    const form = el.closest('form');
    const p = getProduct(Number(el.dataset.id));
    const pin = pinFor(form);
    if (!pin || !confirm(`¿Borrar «${p.name}»? No se puede deshacer.`)) return;
    await busy(form, el, 'Borrando…', async () => {
      try {
        await deleteProduct(pin, p.id);
        localStorage.setItem(PIN_KEY, pin);
        removeProduct(p.id);
        if (stillOpen(form)) sheet.close();
        toast('Producto borrado');
      } catch (err) {
        onPinError(form, err, p.name);
      }
    });
  },
});
