// Secciones del local: verduras primero (su precio cambia a diario), luego el orden del PDF. zone = [x, y, ancho, alto] en el plano (Distribucion de espacio negocio.JPG).
export const SECTIONS = [
  { id: 'verduras', name: 'Frutas y verduras', short: 'Frutas y verduras', zone: [88, 738, 288, 88] },
  { id: 'estante-1', name: 'Estante 1', short: 'Estante 1', zone: [330, 392, 22, 226] },
  { id: 'cooler-bebidas', name: 'Cooler bebidas', short: 'Bebidas', zone: [654, 448, 66, 168] },
  { id: 'estante-2', name: 'Estante 2', short: 'Estante 2', zone: [686, 240, 34, 168] },
  { id: 'estante-3', name: 'Estante 3', short: 'Estante 3', zone: [330, 5, 36, 160] },
  { id: 'estante-4', name: 'Estante 4', short: 'Estante 4', zone: [680, 5, 40, 155] },
  { id: 'pan-ideal', name: 'Stand Pan Ideal', short: 'Pan Ideal', zone: [330, 263, 78, 124] },
  { id: 'confites', name: 'Estante confites', short: 'Confites', zone: [462, 175, 110, 55] },
  { id: 'congelados', name: 'Cooler congelados', short: 'Congelados', zone: [352, 400, 48, 95] },
  { id: 'helados', name: 'Cooler helados', short: 'Helados', zone: [352, 495, 48, 120] },
  { id: 'cooler-caja', name: 'Cooler caja', short: 'Cooler caja', zone: [458, 163, 262, 72], label: [646, 199] },
  { id: 'mascotas', name: 'Perro y gato', short: 'Perro y gato', zone: [650, 645, 72, 140] },
  { id: 'carbon', name: 'Carbón', short: 'Carbón', zone: [218, 626, 156, 54] },
];

// Lugares del local sin precios en la lista: se dibujan en gris para orientarse.
export const OTHER_ZONES = [
  { short: 'Cooler', zone: [368, 5, 38, 155] },
  { short: 'Cooler', zone: [638, 5, 38, 142] },
];

const byId = Object.fromEntries(SECTIONS.map(s => [s.id, s]));
export const sectionName = id => byId[id]?.name ?? id;
