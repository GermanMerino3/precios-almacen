export const normalize = s =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function buildIndex(products, sectionName) {
  return products.map(p => ({
    p,
    name: normalize(p.name),
    hay: normalize(`${p.name} ${p.tags} ${sectionName(p.section)}`),
  }));
}

// "galletas" busca "galleta", "pilas" busca "pila".
const singular = t => (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t);

export function search(index, query, limit = 60) {
  const tokens = normalize(query).split(' ').filter(Boolean).map(singular);
  if (!tokens.length) return [];
  const first = tokens[0];
  const hits = [];
  for (const e of index) {
    if (!tokens.every(t => e.hay.includes(t))) continue;
    const score = e.name.startsWith(first) ? 0 : e.name.split(' ').some(w => w.startsWith(first)) ? 1 : 2;
    hits.push({ e, score });
  }
  hits.sort((a, b) => a.score - b.score || a.e.name.localeCompare(b.e.name, 'es'));
  return hits.slice(0, limit).map(h => h.e.p);
}
