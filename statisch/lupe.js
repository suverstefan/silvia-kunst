// Vollbildansicht der Werke mit Pfeiltasten, Wischen und Anfrage per E-Mail
(() => {
  const lupe = document.getElementById('lupe');
  const alle = [...document.querySelectorAll('.ansicht')];
  if (!alle.length || !lupe.showModal) return;
  const buehne = lupe.querySelector('.buehne'), titel = lupe.querySelector('.leiste b'),
        detail = lupe.querySelector('.leiste span'), anfrage = lupe.querySelector('.anfrage');
  let i = 0;
  function zeige(n) {
    i = (n + alle.length) % alle.length;
    const k = alle[i], bilder = [...k.querySelectorAll('img')];
    buehne.style.setProperty('--n', bilder.length);
    buehne.replaceChildren(...bilder.map(b => {
      const g = new Image(b.getAttribute('width'), b.getAttribute('height'));
      g.alt = b.alt; g.src = b.src.replace('-800.', '-1600.');
      return g;
    }));
    titel.textContent = k.dataset.titel; detail.textContent = k.dataset.detail;
    anfrage.href = 'mailto:' + lupe.dataset.mail + '?subject=' + encodeURIComponent('Anfrage zum Bild „' + k.dataset.titel + '“');
  }
  alle.forEach((k, n) => k.addEventListener('click', () => { zeige(n); lupe.showModal(); document.documentElement.style.overflow = 'hidden'; }));
  lupe.querySelectorAll('[data-schritt]').forEach(b => b.addEventListener('click', () => zeige(i + Number(b.dataset.schritt))));
  lupe.querySelector('.zu').addEventListener('click', () => lupe.close());
  buehne.addEventListener('click', e => { if (e.target === buehne) lupe.close(); });
  lupe.addEventListener('close', () => { document.documentElement.style.overflow = ''; alle[i].focus({ preventScroll: true }); alle[i].scrollIntoView({ block: 'nearest' }); });
  lupe.addEventListener('keydown', e => { if (e.key === 'ArrowRight') zeige(i + 1); if (e.key === 'ArrowLeft') zeige(i - 1); });
  let x = null;
  buehne.addEventListener('touchstart', e => { x = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  buehne.addEventListener('touchend', e => { if (x === null) return; const d = e.changedTouches[0].clientX - x; if (Math.abs(d) > 50) zeige(i + (d < 0 ? 1 : -1)); x = null; });
})();
