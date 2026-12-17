import { project } from './project.js';
import { setupMediaCarousel } from './carousel.js';
import { mountGallery } from './gallery.js';
import { mountResults } from './results.js';

const byId = id => document.getElementById(id);
if (project.title) {
  byId('paper-subtitle').textContent = project.title;
  document.title = `DGSfM | ${project.title}`;
}
if (project.venue) byId('venue').textContent = project.venue;
if (project.award) {
  byId('award').hidden = false;
  byId('award-text').textContent = project.award;
}
for (const author of project.authors) {
  const element = document.createElement(author.url ? 'a' : 'span');
  element.textContent = author.name;
  if (author.url) { element.href = author.url; element.target = '_blank'; element.rel = 'noopener'; }
  if (author.affiliation) {
    const sup = document.createElement('sup');
    sup.textContent = author.affiliation;
    element.append(sup);
  }
  byId('authors').append(element);
}
if (project.affiliations) {
  byId('affiliations').hidden = false;
  byId('affiliations').textContent = project.affiliations;
}
// Paper goes before the in-page 3D viewer link that is already in the HTML, Code after it.
function resourceLink(label, url) {
  if (!url) return [];
  const link = document.createElement('a');
  link.className = 'button';
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = label;
  return [link];
}
byId('resource-links').prepend(...resourceLink('Paper', project.paperUrl));
byId('resource-links').append(...resourceLink('Code', project.codeUrl));
if (project.abstract) {
  byId('abstract').textContent = project.abstract;
}
if (project.bibtex) {
  byId('citation-box').hidden = false;
  byId('bibtex').textContent = project.bibtex.trim();
  byId('copy-citation').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(project.bibtex.trim());
      byId('copy-status').textContent = 'Citation copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(byId('bibtex'));
      const selection = window.getSelection();
      selection.removeAllRanges(); selection.addRange(range);
      byId('copy-status').textContent = 'Citation selected. Press Ctrl+C or ⌘C to copy.';
    }
  });
}

for (const media of project.media) {
  const figure = document.createElement('figure');
  figure.className = 'media-card';
  if (media.src) {
    const element = document.createElement(media.type === 'video' ? 'video' : 'img');
    element.src = media.src;
    if (media.type === 'video') {
      element.controls = true; element.muted = true; element.loop = true;
      element.playsInline = true; element.preload = 'none';
      element.setAttribute('aria-label', media.title);
      if (media.poster) element.poster = media.poster;
    } else { element.alt = media.caption || media.title; element.loading = 'lazy'; }
    element.addEventListener('error', () => {
      const message = document.createElement('p');
      message.className = 'muted'; message.textContent = 'This media could not be loaded.';
      element.replaceWith(message);
    }, { once: true });
    figure.append(element);
  } else {
    const placeholder = document.createElement('div');
    placeholder.className = 'media-placeholder';
    placeholder.innerHTML = '<span class="play-symbol" aria-hidden="true">▷</span><p>Reconstruction video coming soon</p>';
    figure.append(placeholder);
  }
  const caption = document.createElement('figcaption');
  const title = document.createElement('h3'); title.textContent = media.title;
  const description = document.createElement('p'); description.textContent = media.caption;
  caption.append(title, description); figure.append(caption);
  byId('media-gallery').append(figure);
}
setupMediaCarousel();
mountResults(byId('result-table'));
mountGallery(byId('gallery-grid')).catch(error => {
  console.error(error);
  const message = document.createElement('p');
  message.className = 'qual-caption';
  message.textContent = 'The qualitative comparison could not be loaded.';
  byId('gallery-grid').replaceChildren(message);
});

// Keep the viewer on the same asset revision as the page entry point.
// This avoids loading old toolbar bindings after the HTML controls change.
try {
  const { createViewer } = await import(`./viewer.js${new URL(import.meta.url).search}`);
  await createViewer(project.scenes);
} catch (error) {
  console.error(error);
  byId('viewer-message').hidden = false;
  byId('viewer-message').textContent = error.code === 'WEBGL_UNAVAILABLE'
    ? 'This browser could not start WebGL 2. Open the forwarded website in your local Chrome, Edge, or Firefox browser with graphics acceleration enabled, then reload.'
    : `The 3D viewer could not start: ${error.message || String(error)}. Try a hard refresh (Ctrl+Shift+R or Cmd+Shift+R).`;
  document.querySelectorAll('.viewer-toolbar button, .viewer-toolbar input, .viewer-toolbar select, #point-file, #camera-file, #show-cameras, #camera-size').forEach(el => el.disabled = true);
}
