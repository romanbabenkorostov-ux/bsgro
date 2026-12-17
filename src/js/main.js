/* BSGRO — main.js */
// Архивный гард: скрывает [data-hide-after] после срока, показывает [data-show-after] при наступлении. Идемпотентна.
window.bsgroApplyArchiveGuard = function () {
  var now = Date.now();
  document.querySelectorAll('[data-hide-after]').forEach(function (el) {
    var t = Date.parse(el.getAttribute('data-hide-after'));
    if (!isNaN(t) && now >= t) { el.style.display = 'none'; el.setAttribute('aria-hidden', 'true'); }
  });
  document.querySelectorAll('[data-show-after]').forEach(function (el) {
    var t = Date.parse(el.getAttribute('data-show-after'));
    if (!isNaN(t) && now >= t) { el.style.display = ''; el.hidden = false; }
  });
};
window.bsgroApplyArchiveGuard();

document.addEventListener('DOMContentLoaded', () => {
  // Fade-up on scroll
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.fade-up').forEach(el => obs.observe(el));

  // Active nav link on scroll
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-link[href^="#"]');
  window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(s => { if (window.scrollY >= s.offsetTop - 120) current = s.getAttribute('id'); });
    navLinks.forEach(l => {
      l.classList.remove('active');
      if (l.getAttribute('href') === '#' + current) l.classList.add('active');
    });
  });

  // Close mobile nav on link click
  const navCollapse = document.getElementById('navContent');
  if (navCollapse) {
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        const bsCollapse = bootstrap.Collapse.getInstance(navCollapse);
        if (bsCollapse) bsCollapse.hide();
      });
    });
  }

  // Animate bars on scroll
  const barObs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.querySelectorAll('.bar-fill').forEach(bar => {
          bar.style.width = bar.dataset.width;
        });
        barObs.unobserve(e.target);
      }
    });
  }, { threshold: 0.3 });
  document.querySelectorAll('#margin').forEach(el => barObs.observe(el));
});

document.querySelectorAll('.lang-switch a').forEach(link => {
  link.addEventListener('click', () => {
    link.hash = location.hash;
    try { localStorage.setItem('bsgro.lang', link.hreflang); } catch {}
  });
});
