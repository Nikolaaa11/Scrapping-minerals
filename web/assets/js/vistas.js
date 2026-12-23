/* Cada pestaña es una vista de la misma página: #mapa, #materiales, #datos, #contactos, #plan, #documentos */
(function () {
  'use strict';
  const vistas = [...document.querySelectorAll('.vista')], viejas = { minerales: 'mapa', cobertura: 'datos' };
  let actual = '';
  window.verVista = function () {
    let id = location.hash.slice(1); id = viejas[id] || id; if (!vistas.some((v) => v.id === id)) id = 'mapa';
    if (id === actual) return;
    vistas.forEach((v) => { v.hidden = v.id !== id; });
    document.querySelectorAll('.tabs a').forEach((a) => { if (a.hash === '#' + id) { a.setAttribute('aria-current', 'page'); const n = a.parentElement; n.scrollLeft = a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2; } else a.removeAttribute('aria-current'); });
    actual = id; scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('vista', { detail: id }));
  };
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  addEventListener('hashchange', window.verVista); window.verVista();
})();
