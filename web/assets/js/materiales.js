(function () {
  'use strict';
  const $ = (s) => document.querySelector(s), en = document.documentElement.lang === 'en';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (s, v) => { let r = s; if (en) { r = window.TEXTOS_EN[s]; if (r === undefined) { console.error('Sin traducción:', s); r = s; } } return v === undefined ? r : r.replace('{0}', () => v); };
  const METAL = { Ag: 'Plata', Pb: 'Plomo', Cu: 'Cobre', Zn: 'Zinc', Sn: 'Estaño', Sb: 'Antimonio', Au: 'Oro', W: 'Tungsteno', Ni: 'Níquel', Co: 'Cobalto', Mo: 'Molibdeno', Ta: 'Tantalio', Nb: 'Niobio', Al: 'Aluminio', V: 'Vanadio', Pt: 'Platino', Pd: 'Paladio', Rh: 'Rodio' };
  const CAMPOS = ['Material', 'Proceso que lo genera', 'Laboratorio y fecha del ensaye', 'Plata y oro, g/t', 'Otros metales, %', 'Humedad, %', 'Azufre, arsénico, mercurio, cadmio y cloro', 'Stock hoy, toneladas', 'Producción mensual, toneladas', 'Ubicación y dueño del material', 'Envase y forma de carga', 'Precio o pago esperado', 'Permisos y hoja de seguridad'];
  const ANCHO = [0, 1, 6, 9, 12], lista = (xs) => new Intl.ListFormat(en ? 'en' : 'es', { type: 'disjunction' }).format(xs);
  let enMapa = new Set(), grupos = [], elegido = '';
  $('#mt-campos').innerHTML = CAMPOS.map((c, i) => `<label class="${ANCHO.includes(i) ? 'ancho' : ''}">${t(c)}<input type="text" id="mt-c${i}" autocomplete="off"></label>`).join('');

  function pinta() {
    const metal = $('#mt-metal').value, abiertos = new Set([...document.querySelectorAll('#mt-grupos details[open]')].map((d) => d.dataset.g));
    $('#mt-grupos').innerHTML = grupos.map((g) => [g, g.materiales.filter((x) => !metal || x.m.includes(metal))]).filter(([, xs]) => xs.length).map(([g, xs]) => `<details data-g="${g.id}"${abiertos.has(g.id) ? ' open' : ''}><summary><span>${esc(en ? g.en : g.es)}</span><i>${xs.length === 1 ? t('1 material') : t('{0} materiales', xs.length)}</i></summary><ul>${xs.map((x) => {
      const n = en ? x.en : x.es, minas = x.m.filter((s) => enMapa.has(s));
      return `<li><button type="button" class="mat" data-n="${esc(n)}" aria-pressed="${n === elegido}">${esc(n)}</button>${minas.length ? `<button type="button" class="linkbtn" data-m="${minas.join(',')}" aria-label="${esc(t('Ver en el mapa quién produce {0}', lista(minas.map((s) => t(METAL[s])))))}">${t('Ver minas')}</button>` : ''}</li>`;
    }).join('')}</ul></details>`).join('');
  }
  document.addEventListener('minerales-listos', (ev) => { enMapa = new Set(ev.detail); if (grupos.length) pinta(); });
  $('#mt-metal').addEventListener('change', pinta);
  $('#mt-grupos').addEventListener('click', (ev) => {
    const m = ev.target.closest('[data-m]'), n = ev.target.closest('[data-n]');
    if (m) { location.hash = 'mapa'; window.verVista(); document.dispatchEvent(new CustomEvent('filtrar-minerales', { detail: m.dataset.m.split(',') })); }
    if (n) {
      elegido = n.dataset.n; $('#mt-c0').value = elegido; aviso('');
      document.querySelectorAll('#mt-grupos .mat').forEach((b) => b.setAttribute('aria-pressed', b === n));
      if (innerWidth < 1080) $('#mt-ficha').scrollIntoView();
    }
  });

  const aviso = (s) => { $('#mt-aviso').textContent = s; };
  function texto() {
    if (!$('#mt-c0').value.trim()) { aviso(t('Escribe o elige primero el material.')); $('#mt-c0').focus(); return null; }
    return CAMPOS.map((c, i) => `${t(c)}: ${$('#mt-c' + i).value.trim() || t('Sin completar')}`).join('\n');
  }
  $('#mt-ficha').addEventListener('submit', (ev) => {
    ev.preventDefault(); const x = texto(); if (!x) return; const mal = () => aviso(t('No se pudo copiar. Usa «Descargar ficha».'));
    if (!navigator.clipboard) return mal();
    navigator.clipboard.writeText(x).then(() => aviso(t('Ficha copiada. Ya puedes pegarla en un correo o mensaje.')), mal);
  });
  $('#mt-wa').addEventListener('click', () => { const x = texto(); if (x) window.open('https://wa.me/?text=' + encodeURIComponent(x), '_blank', 'noopener'); });
  $('#mt-txt').addEventListener('click', () => {
    const x = texto(); if (!x) return; const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + x], { type: 'text/plain' })); a.download = en ? 'material_data_sheet.txt' : 'ficha_material.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });

  fetch('data/materiales.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    grupos = d; const hay = new Set(d.flatMap((g) => g.materiales.flatMap((x) => x.m)));
    Object.keys(METAL).filter((s) => hay.has(s)).forEach((s) => $('#mt-metal').add(new Option(t(METAL[s]), s)));
    pinta(); $('#mt-grupos details').open = true;
  }).catch((e) => { console.error(e); $('#mt-grupos').innerHTML = `<p class="vacio">${t('No se pudo cargar la lista de materiales. Recarga la página para intentarlo de nuevo.')}</p>`; });
})();
