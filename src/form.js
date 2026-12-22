import { parsePriceInput } from './format.js';

// Valores del formulario de la ficha → producto para save_product, o el error que se muestra.
export function formToProduct({ name, price, unit, section, tags }, id) {
  const cleanName = String(name ?? '').trim();
  if (!cleanName) return { error: 'Escribe el nombre del producto.', field: 'name' };
  const n = parsePriceInput(price ?? '');
  if (n === null) return { error: 'Escribe solo el número, por ejemplo 1850.', field: 'price' };
  const product = { name: cleanName, price: n, unit: unit || null, section, tags: String(tags ?? '').trim() };
  return { product: id == null ? product : { id, ...product } };
}
