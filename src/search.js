export const normalize = s =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function buildIndex(products, sectionName) {
  return products.map(p => {
    const hay = normalize(`${p.name} ${p.tags} ${sectionName(p.section)}`);
    const name = normalize(p.name);
    return { p, name, hay, flat: hay.replaceAll(' ', ''), words: hay.split(' '), nameWords: name.split(' ').length };
  });
}

// "galletas" busca "galleta", "jabones" busca "jabon", "panes" busca "pan".
const singular = t => (t.length > 4 ? t.replace(/e?s$/, '') : t.length > 3 ? t.replace(/s$/, '') : t);

// Distancia de edición con trasposición ("cocla" ~ "colca" = 1).
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Errores tolerados según el largo: palabras cortas tienen que estar bien escritas.
const allowed = t => (t.length < 4 ? 0 : t.length < 6 ? 1 : 2);

// Qué tan lejos está la palabra buscada de la más parecida del producto (Infinity = no se parece).
function closeness(t, e) {
  if (e.hay.includes(t)) return 0;
  const max = allowed(t);
  if (!max) return Infinity;
  let best = Infinity;
  e.words.forEach((w, i) => {
    // También contra el comienzo de la palabra, para quien todavía está escribiendo ("detergnt").
    const d = Math.min(distance(t, w), w.length > t.length ? distance(t, w.slice(0, t.length)) : Infinity);
    // Parecido en el nombre pesa más que en las palabras de búsqueda o la sección.
    if (d <= max) best = Math.min(best, i < e.nameWords ? d : d + 0.5);
  });
  return best;
}

function rank(hits, first) {
  for (const h of hits) {
    h.pos = h.e.name.startsWith(first) ? 0 : h.e.name.split(' ').some(w => w.startsWith(first)) ? 1 : 2;
  }
  hits.sort((a, b) => a.dist - b.dist || a.pos - b.pos || a.e.name.localeCompare(b.e.name, 'es'));
  return hits;
}

// Primero coincidencias exactas (sin tildes, plural, palabras pegadas); si no hay ninguna, las más parecidas.
export function search(index, query, limit = 60) {
  const tokens = normalize(query).split(' ').filter(Boolean).map(singular);
  if (!tokens.length) return { items: [], fuzzy: false };
  const exact = index
    .filter(e => tokens.every(t => e.hay.includes(t) || e.flat.includes(t)))
    .map(e => ({ e, dist: 0 }));
  let fuzzy = false;
  let hits = exact;
  if (!exact.length) {
    fuzzy = true;
    for (const e of index) {
      let dist = 0;
      for (const t of tokens) {
        dist += closeness(t, e);
        if (dist === Infinity) break;
      }
      if (dist !== Infinity) hits.push({ e, dist });
    }
  }
  return { items: rank(hits, tokens[0]).slice(0, limit).map(h => h.e.p), fuzzy };
}
