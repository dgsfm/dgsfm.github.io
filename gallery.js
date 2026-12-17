// Qualitative results grouped by dataset, one block per scene. The panels are cut from the paper's figures by
// scripts/export_gallery.py, which also writes assets/media/gallery.json.
function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

const isOurs = (label) => label.startsWith('DGSfM');

function panel(scene, { label, src, width, height }) {
  if (label === 'images') {
    return el('div', { class: 'qual-context' },
      el('img', { src, width, height, alt: `${scene.name}: input images`, loading: 'lazy' }),
      el('strong', {}, scene.name));
  }
  return el('div', { class: isOurs(label) ? 'qual-cell ours' : 'qual-cell' },
    el('b', {}, label),
    el('div', { class: 'qual-panel' },
      el('img', { src, width, height, alt: `${scene.name}: ${label} reconstruction`, loading: 'lazy' })));
}

export async function mountGallery(root) {
  const response = await fetch('assets/media/gallery.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Could not load the gallery (HTTP ${response.status}).`);
  const { groups } = await response.json();
  const tabs = el('div', { class: 'qual-tabs', role: 'group', 'aria-label': 'Dataset' });
  const body = el('div', { class: 'qual-body' });
  const more = el('button', { class: 'qual-more', type: 'button' });
  const caption = el('p', { class: 'qual-caption' });
  let group = groups[0], expanded = false;

  const build = () => {
    const scenes = expanded ? group.scenes : group.scenes.slice(0, group.shown);
    body.replaceChildren(...scenes.map((scene) => el('div',
      { class: 'qual-grid', 'data-columns': group.columns, role: 'group', 'aria-label': scene.name },
      ...scene.panels.map((entry) => panel(scene, entry)))));
    more.hidden = group.scenes.length <= group.shown;
    more.textContent = expanded ? 'Show fewer scenes' : `Show all ${group.scenes.length} scenes`;
    more.setAttribute('aria-expanded', String(expanded));
    caption.textContent = group.caption;
    [...tabs.children].forEach((tab, i) => tab.setAttribute('aria-pressed', String(groups[i] === group)));
  };
  for (const entry of groups) {
    const tab = el('button', { type: 'button' }, entry.label);
    tab.addEventListener('click', () => { group = entry; expanded = false; build(); });
    tabs.append(tab);
  }
  more.addEventListener('click', () => {
    expanded = !expanded;
    build();
    // Collapsing removes content above the button; bring the gallery back into view.
    if (!expanded) root.scrollIntoView({ block: 'start' });
  });
  build();
  root.replaceChildren(tabs, el('div', { class: 'qual-card' }, body, more), caption);
}
