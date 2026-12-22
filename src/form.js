import { parsePriceInput } from './format.js';

const PRICE_ERROR = { error: 'Escribe solo el número, por ejemplo 1850.', field: 'price' };

// Valores del formulario de la ficha → producto para save_product, o el error que se muestra.
// onlyPrice: "Guardar precio" envía solo {id, price}, para no pisar cambios hechos en otro teléfono.
export function formToProduct({ name, price, unit, section, tags }, id, { onlyPrice = false } = {}) {
  if (onlyPrice) {
    const n = parsePriceInput(price ?? '');
    return n === null ? PRICE_ERROR : { product: { id, price: n } };
  }
  const cleanName = String(name ?? '').trim();
  if (!cleanName) return { error: 'Escribe el nombre del producto.', field: 'name' };
  const n = parsePriceInput(price ?? '');
  if (n === null) return PRICE_ERROR;
  const product = { name: cleanName, price: n, unit: unit || null, section, tags: String(tags ?? '').trim() };
  return { product: id == null ? product : { id, ...product } };
}
