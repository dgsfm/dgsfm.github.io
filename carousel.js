// Native scrolling keeps touch and trackpad navigation available without a library.
export function setupMediaCarousel() {
  const carousel = document.getElementById('media-carousel');
  const track = document.getElementById('media-gallery');
  const slides = [...track.children];
  const previous = document.getElementById('media-previous');
  const next = document.getElementById('media-next');
  const indicators = document.getElementById('media-indicators');
  const status = document.getElementById('media-position');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let scrollFrame;

  carousel.hidden = slides.length === 0;
  document.getElementById('media-controls').hidden = slides.length < 2;
  if (!slides.length) return;

  const slideLeft = index => slides[index].offsetLeft - slides[0].offsetLeft;
  function goTo(index, behavior = reducedMotion.matches ? 'instant' : 'smooth') {
    index = Math.max(0, Math.min(slides.length - 1, index));
    track.scrollTo({ left: slideLeft(index), behavior });
  }
  const dots = slides.map((slide, index) => {
    slide.id = `media-slide-${index + 1}`;
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', 'slide');
    slide.setAttribute('aria-label', `${index + 1} of ${slides.length}`);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'carousel-dot';
    button.setAttribute('aria-label', `Show slide ${index + 1}: ${slide.querySelector('h3').textContent}`);
    button.setAttribute('aria-controls', slide.id);
    button.addEventListener('click', () => goTo(index));
    indicators.append(button);
    return button;
  });
  function update(index) {
    active = index;
    previous.disabled = active === 0;
    next.disabled = active === slides.length - 1;
    status.textContent = `${active + 1} / ${slides.length}`;
    slides.forEach((slide, i) => {
      slide.inert = i !== active;
      dots[i].setAttribute('aria-current', String(i === active));
      if (i !== active) slide.querySelectorAll('video').forEach(video => video.pause());
    });
  }
  previous.addEventListener('click', () => goTo(active - 1));
  next.addEventListener('click', () => goTo(active + 1));
  track.addEventListener('keydown', event => {
    // Preserve the native keyboard controls when focus is on a video.
    if (event.target !== track) return;
    const target = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: slides.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    goTo(target);
  });
  track.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;
      let nearest = 0;
      slides.forEach((slide, index) => {
        if (Math.abs(slideLeft(index) - track.scrollLeft) < Math.abs(slideLeft(nearest) - track.scrollLeft)) nearest = index;
      });
      if (nearest !== active) update(nearest);
    });
  }, { passive: true });
  new ResizeObserver(() => goTo(active, 'instant')).observe(track);
  update(0);
}
