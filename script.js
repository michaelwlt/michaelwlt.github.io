const menuButton = document.querySelector('.menu-button');
const menuOverlay = document.querySelector('.menu-overlay');
const menuClose = document.querySelector('.menu-close');

function setMenu(open) {
  if (!menuButton || !menuOverlay) return;
  menuOverlay.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) menuClose?.focus();
}

menuButton?.addEventListener('click', () => setMenu(menuOverlay.hidden));
menuClose?.addEventListener('click', () => setMenu(false));
menuOverlay?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMenu(false));
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuOverlay && !menuOverlay.hidden) setMenu(false);
});

// Split selected headings into words for a quiet scroll reveal.
document.querySelectorAll('[data-words]').forEach((heading) => {
  const words = heading.textContent.trim().split(/\s+/);
  heading.setAttribute('aria-label', heading.textContent.trim());
  heading.innerHTML = words
    .map((word, index) => `<span class="word" style="transition-delay:${index * 55}ms" aria-hidden="true">${word}</span>`)
    .join(' ');
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.16, rootMargin: '0px 0px -6% 0px' });

document.querySelectorAll('.reveal, [data-words]').forEach((element) => observer.observe(element));

// FAQ accordion: only one answer open at a time.
const faqButtons = [...document.querySelectorAll('.faq-button')];
faqButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const panel = button.nextElementSibling;
    const willOpen = button.getAttribute('aria-expanded') !== 'true';

    faqButtons.forEach((otherButton) => {
      otherButton.setAttribute('aria-expanded', 'false');
      const otherPanel = otherButton.nextElementSibling;
      if (otherPanel) otherPanel.hidden = true;
    });

    button.setAttribute('aria-expanded', String(willOpen));
    if (panel) panel.hidden = !willOpen;
  });
});

const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();
