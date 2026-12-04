// Brownie – Lagotto Romagnolo · gemeinsames Script für DE & PL
(() => {
  const nav = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ─── Nav-Pill & Fortschrittsbalken beim Scrollen ───
  const progress = document.getElementById('progress');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    nav.classList.toggle('scrolled', window.scrollY > 60);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(window.scrollY / max, 1) : 0})`;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  // ─── Hamburger-Menü ───
  const setMenu = (open) => {
    nav.classList.toggle('menu-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? navToggle.dataset.labelClose : navToggle.dataset.labelOpen);
    document.body.style.overflow = open ? 'hidden' : '';
  };
  navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('menu-open')));
  navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

  // ─── Lightbox ───
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lb-img');
  const lbCaption = document.getElementById('lb-caption');
  const allItems = Array.from(document.querySelectorAll('.g-item'));
  let items = allItems;
  let current = -1;
  let lastFocus = null;

  const show = (i) => {
    current = (i + items.length) % items.length;
    const { full, title } = items[current].dataset;
    lbImg.src = full;
    lbImg.alt = title;
    lbCaption.textContent = title;
  };
  const openLb = (i) => {
    lastFocus = document.activeElement;
    show(i);
    lightbox.hidden = false;
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.getElementById('lb-close').focus();
  };
  const closeLb = () => {
    if (!lightbox.classList.contains('open')) return;
    lightbox.classList.remove('open');
    lightbox.hidden = true;
    lbImg.removeAttribute('src');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  };

  allItems.forEach((item) => item.addEventListener('click', () => {
    items = allItems.filter((el) => !el.hidden);
    openLb(items.indexOf(item));
  }));

  // ─── Galerie-Filter ───
  const chips = document.querySelectorAll('.filter-chip');
  chips.forEach((chip) => chip.addEventListener('click', () => {
    const f = chip.dataset.filter;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    allItems.forEach((el) => {
      const visible = f === 'alle' || el.dataset.cat === f;
      el.hidden = !visible;
      el.classList.remove('pop');
      if (visible && !reduceMotion) { void el.offsetWidth; el.classList.add('pop'); }
    });
  }));
  document.getElementById('lb-close').addEventListener('click', closeLb);
  document.getElementById('lb-prev').addEventListener('click', (e) => { e.stopPropagation(); show(current - 1); });
  document.getElementById('lb-next').addEventListener('click', (e) => { e.stopPropagation(); show(current + 1); });
  lbImg.addEventListener('click', (e) => e.stopPropagation());
  lightbox.addEventListener('click', closeLb);

  // Wischen auf dem Handy
  let touchX = null;
  lightbox.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  lightbox.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeLb(); setMenu(false); return; }
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'Tab') {
      // Fokus innerhalb der Lightbox halten
      const f = Array.from(lightbox.querySelectorAll('button'));
      const idx = f.indexOf(document.activeElement);
      const next = e.shiftKey ? idx - 1 : idx + 1;
      e.preventDefault();
      f[(next + f.length) % f.length].focus();
    }
  });

  // ─── Zähler in der Stats-Leiste ───
  const counters = document.querySelectorAll('[data-count]');
  const runCounter = (el) => {
    const target = Number(el.dataset.count);
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduceMotion) return;
    const start = performance.now(), dur = 1400;
    const step = (now) => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = pre + Math.round(eased * target) + suf;
      if (t < 1) requestAnimationFrame(step);
    };
    el.textContent = pre + '0' + suf;
    requestAnimationFrame(step);
  };

  // ─── Scroll-Reveal ───
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    revealEls.forEach((el) => obs.observe(el));
    const cObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { runCounter(entry.target); cObs.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => cObs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('visible'));
  }
})();
