// Convierte el texto del PDF de precios (pdftotext -layout) en productos y en SQL de carga inicial.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const HEADERS = {
  'Frutas y verduras': 'verduras',
  'Estante 1': 'estante-1',
  'Cooler bebidas coca cola': 'cooler-bebidas',
  'Estante 2': 'estante-2',
  'Estante 3': 'estante-3',
  'Estante 4': 'estante-4',
  'Stand pan ideal': 'pan-ideal',
  'Estante confites': 'confites',
  'Cooler congelados caja': 'congelados',
  'Cooler helados': 'helados',
  'Cooler caja': 'cooler-caja',
  'Perro y gato': 'mascotas',
  'Carbón': 'carbon',
};

// Palabras para quien no conoce la marca.
const TAG_GROUPS = [
  [['Killer'], 'insecticida mata moscas zancudos'],
  [['Arom', 'Poett'], 'desodorante ambiental aromatizante'],
  [['Confort', 'Noble'], 'papel higienico'],
  [['Nova grande', 'Nova 3 rollos'], 'toalla de papel absorbente'],
  [['Soft', 'Fuzol suavizante'], 'suavizante ropa'],
  [['Detergente Bio 2.5kg', 'Omo 800g', 'Omo 400g', 'Ariel'], 'detergente ropa polvo'],
  [['Clorinda grande', 'Clorogel igenix'], 'cloro'],
  [['Lava loza Win', 'Lava loza quix'], 'lavaloza detergente platos'],
  [['Monster', 'Redbull grande', 'Redbull chica', 'Score', 'Rockstar'], 'energetica'],
  [['Gatorade 1L', 'Gatorade 700 ml', 'Powerade'], 'isotonica deportiva'],
  [['Cachantun 600 ml', 'Cachantun 1600 ml', 'Vital 1600 ml'], 'agua mineral'],
  [['Maruchan', 'Mr noodles'], 'fideos instantaneos sopa'],
  [['Lysoform 360 g'], 'desinfectante aerosol'],
  [['Pinguino', 'Manqueque', 'Rayita'], 'queque pastel'],
];
const TAGS = Object.fromEntries(TAG_GROUPS.flatMap(([names, tags]) => names.map(n => [n, tags])));

const PRICE_LINE = /^(.+?)\s+(2 x )?(\d{2,6})( kg)?$/;

export function parsePriceText(text) {
  const products = [];
  const errors = [];
  let section = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\f/g, '').trim();
    if (!line || line === 'Precios') continue;
    if (HEADERS[line]) { section = HEADERS[line]; continue; }
    const m = PRICE_LINE.exec(line);
    if (!m || !section) { errors.push(line); continue; }
    const name = m[1];
    products.push({
      name,
      price: Number(m[3]),
      unit: m[2] ? '2x' : m[4] ? 'kg' : null,
      section,
      tags: TAGS[name] ?? '',
    });
  }
  return { products, errors };
}

const sql = v => (v === null ? 'null' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`);

export function toSeedSql(products) {
  const rows = products.map(p => `(${[p.name, p.price, p.unit, p.section, p.tags].map(sql).join(', ')})`);
  return `delete from products;\ninsert into products (name, price, unit, section, tags) values\n${rows.join(',\n')};\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { products, errors } = parsePriceText(readFileSync(process.argv[2], 'utf8'));
  if (errors.length) {
    console.error('Líneas sin entender:\n' + errors.join('\n'));
    process.exit(1);
  }
  process.stdout.write(toSeedSql(products));
}
