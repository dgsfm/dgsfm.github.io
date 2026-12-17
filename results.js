// Table 1 of the paper, split into one tab per matching front-end. Edit the numbers here; the best, second and third
// values of each column are found per group, as in the paper.
import { el } from './dom.js';

const OURS = 'DGSfM', NO_DOPPELGANGERS = 'DGSfM†';
const METRICS = { ETH3D: ['AUC@1°', 'AUC@3°', 'AUC@5°'], IMC2021: ['AUC@3°', 'AUC@5°', 'AUC@10°'] };

// Rows: method, type, [feature, matching,] then the six values in the order of METRICS. null: not reported.
const TABS = [
  { label: 'SIFT+NN', groups: [{ rows: [
    ['COLMAP', 'I', 31.58, 45.65, 49.18, 27.56, 37.10, 48.55],
    ['GLOMAP', 'G', 41.22, 56.56, 60.58, 33.79, 44.48, 57.38],
    ['InstantSfM', 'G', 18.95, 33.27, 39.11, null, null, null],
    [NO_DOPPELGANGERS, 'D+G', 38.88, 61.67, 70.12, 35.55, 48.29, 64.87],
  ] }] },
  { label: 'ALIKED+LightGlue', groups: [{ rows: [
    ['COLMAP', 'I', 35.50, 53.77, 58.68, 38.89, 50.83, 64.40],
    ['GLOMAP', 'G', 36.23, 50.97, 55.21, 41.31, 53.56, 67.37],
    [NO_DOPPELGANGERS, 'D+G', 37.19, 59.43, 66.96, 43.43, 56.45, 71.54],
  ] }] },
  { label: 'LoMa', groups: [
    { title: 'LoMa-B', rows: [
      ['COLMAP', 'I', 43.45, 61.66, 66.32, 42.40, 54.27, 67.36],
      ['GLOMAP', 'G', 43.74, 60.19, 64.84, 45.91, 58.29, 71.81],
      ['InstantSfM', 'G', 23.44, 34.64, 36.78, null, null, null],
      [NO_DOPPELGANGERS, 'D+G', 46.87, 71.92, 78.78, 46.62, 60.84, 73.80],
      [OURS, 'D+G', 51.60, 78.25, 85.43, 46.59, 59.91, 75.59],
    ] },
    { title: 'LoMa-G', rows: [
      ['COLMAP', 'I', 48.19, 65.61, 71.12, 44.58, 56.18, 68.73],
      ['GLOMAP', 'G', 46.01, 61.70, 66.37, 46.75, 59.32, 72.36],
      ['InstantSfM', 'G', 29.72, 38.83, 42.75, null, null, null],
      [NO_DOPPELGANGERS, 'D+G', 49.01, 72.97, 79.31, 46.75, 60.16, 74.75],
      [OURS, 'D+G', 53.58, 79.11, 86.04, 47.74, 61.12, 75.65],
    ] },
  ] },
  { label: 'RoMa (Deep)', frontEnd: true, groups: [
    { title: 'Feature refinement and dense matching', rows: [
      ['MP-SfM', 'D+I', 'SuperPoint', 'RoMa v1', 5.64, 22.44, 34.16, 19.43, 29.13, 40.87],
      ['PixSfM', 'I+R', 'Feature-metric refinement of SIFT', null, 26.94, 39.01, 42.19, 25.54, 34.80, 46.73],
      ['MASt3R-SfM', 'D+G', 'MASt3R', 'MASt3R', 27.05, 45.84, 52.61, 31.77, 46.36, 64.37],
      ['DF-SfM', 'I+R', 'RoMa v1', 'RoMa v1', 59.12, 75.59, 79.53, 47.43, 59.84, 73.19],
      ['Dense-SfM', 'I+R', 'RoMa v1', 'RoMa v1', 60.92, 78.41, 82.63, 48.48, 60.79, 73.90],
      ['MV-RoMa', 'I+R', 'RoMa v1', 'RoMa v1', null, null, null, 51.31, 62.92, 75.92],
      [OURS, 'D+G', 'RoMa v1', 'RoMa v1', 61.00, 82.63, 88.33, 50.66, 63.03, 76.30],
    ] },
    { title: 'Feed-forward reconstruction', rows: [
      ['VGGT', 'F', '–', '–', 0.65, 8.37, 17.76, 41.15, 55.52, 71.73],
      ['Pi3', 'F', '–', '–', 14.31, 38.63, 51.25, 43.34, 57.57, 73.35],
      ['DepthAnything3', 'F', '–', '–', 15.53, 46.27, 58.63, 44.15, 58.54, 74.21],
      ['VGGT+BA', 'F', 'ALIKED+SP', 'VGGSfM', 18.23, 38.49, 46.98, 44.96, 58.08, 73.52],
      ['Pi3+BA', 'F', 'SIFT+Deep', 'VGGSfM+Deep', 32.84, 58.51, 68.19, 55.30, 66.43, 78.67],
      ['VGGSfM', 'F+G', 'SP+SIFT', 'Deep', 28.09, 44.41, 49.91, 45.23, 58.89, 73.92],
      [`${OURS} (best)`, 'D+G', 'RoMa v1', 'RoMa v1', 61.00, 82.63, 88.33, 50.66, 63.03, 76.30],
    ] },
  ] },
];
const RANKS = ['best', 'second', 'third'];

function buildTable(tab) {
  const text = tab.frontEnd ? 4 : 2; // number of columns before the values
  const datasets = Object.entries(METRICS);
  const head = el('thead', {},
    el('tr', {},
      ...['Method', 'Type', 'Feature', 'Matching'].slice(0, text).map((name) => el('th', { scope: 'col', rowspan: 2 }, name)),
      ...datasets.map(([name, metrics]) => el('th', { scope: 'colgroup', colspan: metrics.length, class: 'start' }, name))),
    el('tr', {}, ...datasets.flatMap(([, metrics]) => metrics.map((name, i) => el('th', { scope: 'col', class: i ? '' : 'start' }, name)))));
  const bodies = tab.groups.map(({ title, rows }) => {
    const ranked = datasets.flatMap(([, metrics]) => metrics).map((_, column) =>
      [...new Set(rows.map((row) => row[text + column]).filter((value) => value !== null))].sort((a, b) => b - a));
    const body = el('tbody');
    if (title) body.append(el('tr', { class: 'group' }, el('th', { scope: 'rowgroup', colspan: text + ranked.length }, el('span', {}, title))));
    for (const row of rows) {
      const line = el('tr', row[0].startsWith(OURS) ? { class: 'ours' } : {}, el('th', { scope: 'row' }, row[0]), el('td', {}, row[1]));
      if (tab.frontEnd) line.append(...(row[3] === null ? [el('td', { colspan: 2 }, row[2])] : [el('td', {}, row[2]), el('td', {}, row[3])]));
      row.slice(text).forEach((value, column) => {
        const rank = value === null ? undefined : RANKS[ranked[column].indexOf(value)];
        const cell = el('td', { class: column === METRICS.ETH3D.length || column === 0 ? 'value start' : 'value' });
        cell.append(el('span', rank ? { class: rank } : {}, value === null ? '–' : value.toFixed(2)));
        line.append(cell);
      });
      body.append(line);
    }
    return body;
  });
  return el('table', { class: 'result-table' }, head, ...bodies);
}

export function mountResults(root) {
  const tabs = el('div', { class: 'result-tabs', role: 'group', 'aria-label': 'Matching front-end' });
  const scroll = el('div', { class: 'table-scroll', tabindex: 0, role: 'region' });
  const show = (tab) => {
    scroll.replaceChildren(buildTable(tab));
    scroll.scrollLeft = 0;
    scroll.setAttribute('aria-label', `Camera pose accuracy with ${tab.label}`);
    [...tabs.children].forEach((button, i) => button.setAttribute('aria-pressed', String(TABS[i] === tab)));
  };
  for (const tab of TABS) {
    const button = el('button', { type: 'button' }, tab.label);
    button.addEventListener('click', () => show(tab));
    tabs.append(button);
  }
  show(TABS[0]);
  root.replaceChildren(tabs, el('div', { class: 'result-card' },
    el('p', { class: 'scroll-hint' }, 'Swipe the table sideways to see all columns →'), scroll));
}
