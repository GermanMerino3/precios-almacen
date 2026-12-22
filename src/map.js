import { SECTIONS, OTHER_ZONES } from './sections.js';

function zone({ zone: [x, y, w, h], short, label }, attrs, cls) {
  const [cx, cy] = label ?? [x + w / 2, y + h / 2];
  const rotate = h > w * 1.4 ? ` transform="rotate(-90 ${cx} ${cy})"` : '';
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${attrs}/>` +
    `<text class="${cls}" x="${cx}" y="${cy}"${rotate}>${short}</text>`;
}

export function renderMap(activeId, { interactive }) {
  const parts = [
    '<rect class="muro" x="330" y="5" width="390" height="613"/>',
    '<rect class="muro" x="30" y="620" width="698" height="208"/>',
    '<text class="entrada" x="500" y="612">Entrada</text>',
    '<text class="entrada" x="525" y="818">Entrada</text>',
    ...OTHER_ZONES.map(z => zone(z, 'class="otro"', 'otro-txt')),
  ];
  for (const s of SECTIONS) {
    const on = s.id === activeId;
    const rect = zone(s, `data-section="${s.id}"${on ? ' style="fill:var(--etiqueta)"' : ''} class="zona"`, on ? 'zona-txt activa' : 'zona-txt');
    parts.push(interactive ? `<a href="#sec-${s.id}" aria-label="${s.name}">${rect}</a>` : rect);
  }
  return `<svg class="plano" viewBox="20 0 720 830" role="img" aria-label="Plano del local">${parts.join('')}</svg>`;
}
