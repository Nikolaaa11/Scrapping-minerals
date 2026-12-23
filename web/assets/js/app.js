(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, document.documentElement.lang === 'en' ? ',' : '.');
  const plano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Los datos y el seguimiento guardan siempre el valor en español; t() traduce solo lo que se muestra
  const EN = document.documentElement.lang === 'en' ? window.TEXTOS_EN : null, LOC = EN ? 'en-US' : 'es-CL';
  const t = (s, ...v) => { let r = s; if (EN) { r = EN[s]; if (r === undefined) { console.error('Sin traducción:', s); r = s; } } return v.reduce((a, x, i) => a.replace(`{${i}}`, () => x), r); };
  const nombre = (s) => (EN && s.nombre_en) || s.nombre;
  const NIV = [
    { t: 'Sin contacto todavía', c: '#b9bdc4' }, { t: 'Web o teléfono', c: '#f3b889' },
    { t: 'Otro correo de la empresa', c: '#e88a45' }, { t: 'Área comercial o proveedores', c: '#c05402' }];
  const SIMB = { Cobre: 'Cu', Plata: 'Ag', Zinc: 'Zn', Plomo: 'Pb', Molibdeno: 'Mo', Litio: 'Li', 'Estaño': 'Sn', Aluminio: 'Al', Antimonio: 'Sb', 'Níquel': 'Ni', Fosfato: 'P', Boro: 'B', Grafito: 'C', Tungsteno: 'W', Manganeso: 'Mn', Barita: 'Ba', Indio: 'In', Cobalto: 'Co', Bismuto: 'Bi', Potasio: 'K', Fluorita: 'F', Tantalio: 'Ta', Niobio: 'Nb', Silicio: 'Si', Feldespato: 'Fsp', Magnesio: 'Mg', Titanio: 'Ti', Circonio: 'Zr', Cadmio: 'Cd', Cromo: 'Cr', 'Tierras raras': 'TR', Renio: 'Re', 'Arsénico': 'As', Uranio: 'U', Vanadio: 'V', Estroncio: 'Sr', Selenio: 'Se' };
  const LISTAS = { U: 'EE. UU.', E: 'UE', I: 'India' };
  const ESTADOS = ['Sin contactar', 'Contactada', 'Respondió', 'Reunión', 'Propuesta', 'Descartada'];
  const AREAS = { general: 'General', proveedores: 'Proveedores', comercial: 'Comercial', inversionistas: 'Inversionistas', comunidad: 'Comunidad', pagos: 'Solo pagos y facturas' };
  const PREC = { sitio: 'Coordenada del sitio', 'sitio aproximado': 'Coordenada aproximada (USGS)', localidad: 'Localidad cercana', 'región': 'Solo la región' };
  let seg = {}; try { seg = JSON.parse(localStorage.getItem('mincrit-seguimiento') || '{}'); } catch (e) { /* sin almacenamiento */ }
  const guardaSeg = () => { try { localStorage.setItem('mincrit-seguimiento', JSON.stringify(seg)); return true; } catch (e) { return false; } };

  Promise.all(['data/app.json', 'data/paises.json'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); }))).then(iniciar)
    .catch((e) => { console.error(e); $('#lede').textContent = t('No se pudieron cargar los datos. Recarga la página para intentarlo de nuevo.'); });

  function iniciar([d, paises]) {
    const E = new Map(d.empresas.map((e) => [e.id, e]));
    d.sitios.forEach((s) => { s.e = E.get(s.empresa); s.niv = s.e ? s.e.nivel : 0; s.busca = plano([s.nombre, s.nombre_en, ...(EN ? [s.pais, ...s.minerales].map((x) => t(x)) : []), s.e && s.e.nombre, s.lugar, s.region, s.pais, s.minerales.join(' ')].join(' ')); });
    const con = d.empresas.filter((e) => e.nivel > 0), correo = d.empresas.filter((e) => e.canales.some((c) => c.tipo === 'correo'));
    const nPais = new Set(d.sitios.map((s) => s.pais)).size;
    $('#lede').textContent = t('{0} minas y plantas en {1} países, con la empresa que las opera. Ya encontramos un canal de contacto para {2} empresas.', fmt(d.sitios.length), nPais, fmt(con.length));
    $('#cifras').innerHTML = [['Empresas', d.empresas.length], ['Sitios', d.sitios.length], ['Minerales', new Set(d.sitios.flatMap((s) => s.minerales)).size], ['Con correo', correo.length]].map(([a, b]) => `<div><dt>${t(a)}</dt><dd>${fmt(b)}</dd></div>`).join('');

    // ---------- atlas de portada
    (function () {
      const k = 9, X = (l) => (l + 118) * k, Y = (l) => { const m = (a) => Math.log(Math.tan(Math.PI / 4 + a * Math.PI / 360)) * 180 / Math.PI; return (m(33) - m(l)) * k; };
      const camino = (p) => p.map((r) => 'M' + r.map((c) => X(c[0]).toFixed(1) + ' ' + Y(c[1]).toFixed(1)).join('L') + 'Z').join('');
      const g = paises.map((p) => `<path class="pais" d="${(p.g === 'Polygon' ? [p.c] : p.c).map(camino).join('')}"/>`).join('');
      const pts = d.sitios.filter((s) => s.lat !== null).sort((a, b) => a.niv - b.niv).map((s) => `<circle cx="${X(s.lon).toFixed(1)}" cy="${Y(s.lat).toFixed(1)}" r="4.2" fill="${NIV[s.niv].c}"/>`).join('');
      $('#atlas').innerHTML = `<svg viewBox="0 0 ${84 * k} ${Y(-56)}" role="img" aria-label="${t('Mapa de Latinoamérica con los sitios mineros, más oscuros cuanto más directo es el contacto')}">${g}${pts}</svg><figcaption class="legend">${[3, 2, 1, 0].map((i) => `<span><i class="swatch" style="background:${NIV[i].c}"></i>${t(NIV[i].t)}</span>`).join('')}</figcaption>`;
    })();
    $('#leyenda').innerHTML = [3, 2, 1, 0].map((i) => `<span><i class="swatch" style="background:${NIV[i].c}"></i>${t(NIV[i].t)}</span>`).join('') + `<span>${t('Punto hueco: ubicación solo por localidad o región')}</span>`;

    // ---------- filtros
    const F = { q: '', pais: '', min: new Set(), lista: '', tipo: '', niv: '', seg: '' };
    const opciones = (sel, xs) => xs.forEach((x) => sel.add(new Option(t(x), x)));
    opciones($('#f-pais'), [...new Set(d.sitios.map((s) => s.pais))].sort((a, b) => t(a).localeCompare(t(b), LOC)));
    opciones($('#f-seg'), ESTADOS);
    const cuenta = {}; d.sitios.forEach((s) => s.minerales.forEach((m) => { cuenta[m] = (cuenta[m] || 0) + 1; }));
    const mins = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]);
    opciones($('#f-min'), [...mins].sort((a, b) => t(a).localeCompare(t(b), LOC)));
    const enLista = (m) => !F.lista || d.criticos[m].includes(F.lista);
    const estado = (e) => (seg[e.id] && seg[e.id].estado) || ESTADOS[0];
    const pasa = (s) => (!F.pais || s.pais === F.pais) && (!F.tipo || s.tipo === F.tipo) && s.minerales.some((m) => enLista(m) && (!F.min.size || F.min.has(m)))
      && (F.niv === '' || (F.niv === '0' ? s.niv === 0 : F.niv === '2' ? !!s.e && s.e.canales.some((c) => c.tipo === 'correo') : s.niv >= +F.niv))
      && (!F.seg || (s.e && estado(s.e) === F.seg)) && plano(F.q).split(/\s+/).every((w) => s.busca.includes(w));

    function elementos() {
      $('#elementos').innerHTML = mins.filter(enLista).map((m) => `<button type="button" class="elemento" aria-pressed="${F.min.has(m)}" data-m="${esc(m)}"><b>${SIMB[m]}</b><span>${esc(t(m))}</span><i>${cuenta[m]}</i></button>`).join('');
      $('#min-limpiar').hidden = !F.min.size;
    }
    $('#elementos').addEventListener('click', (ev) => { const b = ev.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; if (F.min.has(m)) F.min.delete(m); else F.min.add(m); $('#f-min').value = F.min.size === 1 ? [...F.min][0] : ''; b.setAttribute('aria-pressed', F.min.has(m)); $('#min-limpiar').hidden = !F.min.size; aplicar(true); });
    $('#min-limpiar').addEventListener('click', () => { F.min.clear(); $('#f-min').value = ''; elementos(); aplicar(true); });
    $('#f-lista').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; F.lista = b.dataset.v; document.querySelectorAll('#f-lista button').forEach((x) => x.setAttribute('aria-checked', x === b)); [...F.min].forEach((m) => { if (!enLista(m)) F.min.delete(m); }); elementos(); aplicar(true); });
    [['#f-q', 'q', 'input'], ['#f-pais', 'pais', 'change'], ['#f-tipo', 'tipo', 'change'], ['#f-niv', 'niv', 'change'], ['#f-seg', 'seg', 'change']].forEach(([s, k, ev]) => $(s).addEventListener(ev, (x) => { F[k] = x.target.value.trim(); aplicar(k !== 'q'); }));
    $('#f-min').addEventListener('change', (ev) => { F.min.clear(); if (ev.target.value) F.min.add(ev.target.value); elementos(); aplicar(true); });
    $('#filtros').addEventListener('submit', (ev) => ev.preventDefault());
    $('#filtros').addEventListener('reset', () => { Object.assign(F, { q: '', pais: '', tipo: '', niv: '', seg: '', lista: '' }); F.min.clear(); document.querySelectorAll('#f-lista button').forEach((b) => b.setAttribute('aria-checked', b.dataset.v === '')); elementos(); aplicar(true); });

    // ---------- filtro en la dirección, para compartir la vista
    const url = new URLSearchParams(location.search), PARAM = { pais: '#f-pais', tipo: '#f-tipo', q: '#f-q' };
    Object.entries(PARAM).forEach(([k, s]) => { const v = url.get(k); if (!v) return; $(s).value = v; F[k] = $(s).value; });
    (url.get('mineral') || '').split(',').forEach((m) => { if (cuenta[m]) F.min.add(m); });
    $('#f-min').value = F.min.size === 1 ? [...F.min][0] : '';
    function direccion() {
      const p = new URLSearchParams(); if (F.min.size) p.set('mineral', [...F.min].join(',')); Object.keys(PARAM).forEach((k) => { if (F[k]) p.set(k, F[k]); });
      const q = p.toString().replace(/%2C/g, ',');
      try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* el navegador limita los cambios seguidos */ }
    }
    document.addEventListener('filtrar-minerales', (ev) => { $('#filtros').reset(); ev.detail.forEach((x) => { const m = mins.find((k) => SIMB[k] === x); if (m) F.min.add(m); }); $('#f-min').value = F.min.size === 1 ? [...F.min][0] : ''; elementos(); aplicar(true); });
    document.dispatchEvent(new CustomEvent('minerales-listos', { detail: mins.map((m) => SIMB[m]) }));

    // ---------- mapa
    let map = null, listo = false, sel = [], emp = [], tope = 40;
    const fc = (xs) => ({ type: 'FeatureCollection', features: xs.filter((s) => s.lat !== null).map((s) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { id: s.id, niv: s.niv, vago: s.precision === 'región' || s.precision === 'localidad' ? 1 : 0 } })) });
    const byId = new Map(d.sitios.map((s) => [s.id, s]));
    try {
      const color = ['match', ['get', 'niv'], 3, NIV[3].c, 2, NIV[2].c, 1, NIV[1].c, NIV[0].c];
      const oscuro = ['match', ['get', 'niv'], 1, '#a06a3c', 0, '#7c828c', color];
      map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/positron', center: [-66, -17], zoom: 2.7, minZoom: 1.8, maxZoom: 15, attributionControl: { compact: true }, cooperativeGestures: matchMedia('(pointer: coarse)').matches });
      window.__mapa = map;
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.on('load', () => {
        map.addSource('s', { type: 'geojson', data: fc(sel) }); map.addSource('activo', { type: 'geojson', data: fc([]) });
        map.addLayer({ id: 's', type: 'circle', source: 's', layout: { 'circle-sort-key': ['get', 'niv'] }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 3.4, 6, 6, 11, 10], 'circle-color': ['case', ['==', ['get', 'vago'], 1], '#ffffff', color], 'circle-stroke-width': ['case', ['==', ['get', 'vago'], 1], 2, 1], 'circle-stroke-color': ['case', ['==', ['get', 'vago'], 1], oscuro, ['match', ['get', 'niv'], 0, '#7c828c', 1, '#a06a3c', '#ffffff']] } });
        map.addLayer({ id: 'activo', type: 'circle', source: 'activo', paint: { 'circle-radius': 14, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 2.5, 'circle-stroke-color': '#16181d' } });
        const cerca = (p) => [...new Set(map.queryRenderedFeatures([[p.x - 4, p.y - 4], [p.x + 4, p.y + 4]], { layers: ['s'] }).map((f) => f.properties.id))].map((i) => byId.get(i));
        map.on('click', (ev) => { const xs = cerca(ev.point); if (xs.length === 1) abrir(xs[0]); else if (xs.length) varios(xs); });
        const tip = $('#tooltip');
        map.on('mousemove', 's', (ev) => { map.getCanvas().style.cursor = 'pointer'; const xs = cerca(ev.point); if (!xs.length) return; tip.innerHTML = xs.length > 1 ? `<b>${t('{0} sitios aquí', xs.length)}</b>` : `<b>${esc(nombre(xs[0]))}</b><br>${esc(xs[0].e ? xs[0].e.nombre : t('Operador no publicado'))}`; tip.hidden = false; tip.style.left = Math.min(ev.originalEvent.clientX + 14, innerWidth - 290) + 'px'; tip.style.top = ev.originalEvent.clientY + 14 + 'px'; });
        map.on('mouseleave', 's', () => { map.getCanvas().style.cursor = ''; tip.hidden = true; });
        listo = true; aplicar(!!(F.min.size || F.pais || F.q || F.tipo));
      });
    } catch (e) { console.error(e); $('#map').innerHTML = `<p class="vacio">${t('Este navegador no puede mostrar el mapa. La tabla de abajo tiene las mismas empresas.')}</p>`; }

    function aplicar(encuadrar) {
      sel = d.sitios.filter(pasa); const n = {}; sel.forEach((s) => { if (s.e) n[s.e.id] = (n[s.e.id] || 0) + 1; });
      emp = Object.keys(n).map((i) => E.get(i)).sort((a, b) => b.nivel - a.nivel || n[b.id] - n[a.id] || a.nombre.localeCompare(b.nombre, LOC)); emp.n = n; tope = 40;
      $('#conteo').textContent = t('{0} sitios, {1} empresas', fmt(sel.length), fmt(emp.length)).replace(/^1 (sitio|site)s\b/, '1 $1').replace(/ 1 empresas$/, ' 1 empresa').replace(/ 1 companies$/, ' 1 company');
      if (listo) {
        map.getSource('s').setData(fc(sel));
        const p = sel.filter((s) => s.lat !== null);
        if (encuadrar && p.length) { const b = new maplibregl.LngLatBounds(); p.forEach((s) => b.extend([s.lon, s.lat])); map.fitBounds(b, { padding: 50, maxZoom: 8, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700 }); }
      }
      tabla(); direccion();
    }
    const mejor = (e) => { const c = e.canales.find((x) => x.tipo !== 'direccion'); return c ? canal(c) : e.sitio ? `<a href="${esc(e.sitio)}" target="_blank" rel="noopener">${esc(host(e.sitio))}</a>` : `<span style="color:var(--ink-3)">${t(e.ex ? 'Ya no opera' : e.buscado ? 'No encontrado' : 'Por investigar')}</span>`; };
    const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
    const canal = (c) => c.tipo === 'correo' ? `<a class="v" href="mailto:${esc(c.valor)}">${esc(c.valor)}</a>` : c.tipo === 'telefono' ? `<a class="v" href="tel:${esc(c.valor.replace(/[^\d+]/g, ''))}">${esc(c.valor)}</a>` : c.tipo === 'formulario' ? `<a class="v" href="${esc(c.valor)}" target="_blank" rel="noopener">${t('Formulario de contacto')}</a>` : `<span class="v">${esc(c.valor)}</span>`;
    function tabla() {
      $('#filas').innerHTML = emp.slice(0, tope).map((e) => `<tr data-e="${esc(e.id)}"><td><button type="button">${esc(e.nombre)}</button></td><td>${esc(t(e.pais))}</td><td>${esc(e.minerales.slice(0, 4).map((m) => t(m)).join(', '))}${e.minerales.length > 4 ? t(' y {0} más', e.minerales.length - 4) : ''}</td><td>${emp.n[e.id]}</td><td>${mejor(e)}</td></tr>`).join('') || `<tr><td colspan="5" class="vacio">${t('Ninguna empresa coincide. Quita un filtro o busca otro nombre.')}</td></tr>`;
      $('#mas').hidden = emp.length <= tope;
    }
    $('#mas').addEventListener('click', () => { tope += 80; tabla(); });
    $('#filas').addEventListener('click', (ev) => { if (ev.target.closest('a')) return; const r = ev.target.closest('[data-e]'); if (!r) return; const xs = sel.filter((s) => s.empresa === r.dataset.e); abrir(xs[0]); if (innerWidth >= 1080) $('#map').scrollIntoView({ block: 'center' }); });

    // ---------- ficha
    const ficha = $('#ficha');
    const vacia = () => { ficha.innerHTML = `<div class="ficha__empty"><p>${t('Selecciona un sitio en el mapa o una empresa en la tabla.')}</p><p class="ficha__hint">${t('Los puntos más oscuros tienen un contacto más directo.')}</p></div>`; };
    function varios(xs) {
      ficha.innerHTML = `<h3>${t('{0} sitios en este punto', xs.length)}</h3><ul class="lista">${xs.map((s) => `<li><button type="button" data-s="${esc(s.id)}">${esc(nombre(s))}<small>${esc(s.e ? s.e.nombre : t('Operador no publicado'))}</small></button></li>`).join('')}</ul>`; ficha.scrollTop = 0;
    }
    const num = (x) => x === null ? null : x.toLocaleString(LOC, { maximumFractionDigits: 1 });
    const dueno = (n) => { if (n === 'Private entity (generic)') return t('Privados sin identificar'); if (n === 'Persona natural') return t(n); const g = !EN && /^Government of (?:the )?(.+)$/.exec(n); return g ? 'Estado de ' + ({ Brazil: 'Brasil', 'Dominican Republic': 'República Dominicana' }[g[1]] || g[1]) : n; };
    const UNI = { 'Metric tons': 't', 'Thousand metric tons': 'mil t', Kilograms: 'kg', 'Million metric tons': 'millones de t' };
    function abrir(s) {
      const e = s.e; const otros = e ? d.sitios.filter((x) => x.empresa === e.id && x !== s) : [];
      if (listo) { map.getSource('activo').setData(fc([s])); if (s.lat !== null) map.easeTo({ center: [s.lon, s.lat], zoom: Math.max(map.getZoom(), 5), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600 }); }
      const caps = s.productos.filter((p) => p.capacidad);
      ficha.innerHTML = `<h3>${esc(nombre(s))}</h3><p class="oficial">${esc([t(s.tipo), s.region, t(s.pais)].filter(Boolean).join(', '))}</p>
        <div class="tags">${s.minerales.map((m) => `<span class="tag" title="${t('Lista:')} ${[...d.criticos[m]].map((l) => t(LISTAS[l])).join(', ')}">${esc(t(m))}</span>`).join('')}</div>
        ${e ? `<div class="kv"><h4>${t('Empresa operadora')}</h4><strong>${esc(e.nombre)}</strong>${e.sitio ? `<br><a href="${esc(e.sitio)}" target="_blank" rel="noopener">${esc(host(e.sitio))}</a>` : ''}</div>
        ${e.nota ? `<p class="sinc">${esc((EN && e.nota_en) || e.nota)} <a href="${esc(e.nota_fuente)}" target="_blank" rel="noopener">${t('Fuente')}</a></p>` : ''}
        <div class="kv" style="margin-bottom:8px"><h4>${t('Contacto')}</h4></div>
        ${e.canales.length ? `<ul class="canales">${e.canales.map((c, i) => `<li>${canal(c)}${c.tipo === 'correo' || c.tipo === 'telefono' ? `<button class="copiar" type="button" data-c="${i}">${t('Copiar')}</button>` : ''}<span class="m">${t(AREAS[c.area] || 'General')}, <a href="${esc(c.fuente)}" target="_blank" rel="noopener">${c.oficial ? t('página de la empresa') : t('página de terceros:') + ' ' + esc(host(c.fuente))}</a></span></li>`).join('')}</ul>` : `<p class="sinc">${t(e.ex ? 'Esta empresa ya no opera el sitio o está en liquidación, por eso no mostramos sus canales.' : e.sitio ? 'Encontramos su sitio web, pero ningún correo ni teléfono con fuente.' : e.buscado ? 'Buscamos y no encontramos un canal con fuente confiable.' : 'Todavía no buscamos el contacto de esta empresa.')}</p>`}` : `<p class="sinc">${t('La fuente no publica el nombre del operador.')}</p>`}
        <div class="kv"><h4>${t('Sitio')}</h4><dl><dt>${t('Lugar')}</dt><dd>${esc(s.lugar || t('Sin dato'))}</dd><dt>${t('Ubicación')}</dt><dd>${esc(t(PREC[s.precision] || 'Sin dato'))}</dd><dt>${t('Estado')}</dt><dd>${esc(t(s.estado))}</dd>${s.proceso ? `<dt>${t('Proceso ANM')}</dt><dd>${esc(s.proceso)}</dd>` : ''}${s.duenos.length ? `<dt>${t('Propiedad')}</dt><dd>${s.duenos.map((o) => esc(dueno(o.nombre)) + (o.pct !== null ? ` ${num(o.pct)}${EN ? '' : ' '}%` : '')).join('<br>')}</dd>` : ''}${caps.length ? `<dt>${t('Capacidad anual')}</dt><dd>${caps.map((p) => `${esc(t(p.mineral))}: ${num(p.capacidad)} ${esc(UNI[p.unidad] || p.unidad)}${p.compartida ? t(' (compartida)') : ''}`).join('<br>')}</dd>` : ''}<dt>${t('Fuente')}</dt><dd><a href="${esc(s.fuente)}" target="_blank" rel="noopener">${t(s.anio === 2025 ? 'ANM Brasil, 2025' : s.anio === 2024 ? 'USGS, edición 2024' : 'USGS, datos de 2014')}</a></dd></dl></div>
        ${e ? `<div class="kv"><h4>${t('Tu seguimiento')}</h4><div class="seg"><label>${t('Etapa')}<select id="sg-e">${ESTADOS.map((x) => `<option value="${x}"${x === estado(e) ? ' selected' : ''}>${t(x)}</option>`).join('')}</select></label><label>${t('Notas')}<textarea id="sg-n" rows="3">${esc((seg[e.id] || {}).nota || '')}</textarea></label></div></div>` : ''}
        ${otros.length ? `<div class="kv"><h4>${t('Otros sitios de la empresa')}</h4><ul class="lista">${otros.slice(0, 12).map((x) => `<li><button type="button" data-s="${esc(x.id)}">${esc(nombre(x))}<small>${esc(x.minerales.map((m) => t(m)).join(', '))}</small></button></li>`).join('')}</ul></div>` : ''}`;
      ficha.scrollTop = 0; ficha.focus({ preventScroll: true });
      if (innerWidth < 1080) ficha.scrollIntoView({ block: 'start' });
      if (!e) return;
      const g = () => { seg[e.id] = { estado: $('#sg-e').value, nota: $('#sg-n').value }; guardaSeg(); };
      $('#sg-e').addEventListener('change', g); $('#sg-n').addEventListener('input', g);
      ficha.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => navigator.clipboard.writeText(e.canales[+b.dataset.c].valor).then(() => { b.textContent = t('Copiado'); }, () => { b.textContent = t('No se pudo'); })));
    }
    ficha.addEventListener('click', (ev) => { const b = ev.target.closest('[data-s]'); if (b) abrir(byId.get(b.dataset.s)); });

    $('#exportar').addEventListener('click', () => {
      const q = (v) => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      const de = (e, t) => e.canales.filter((c) => c.tipo === t).map((c) => c.valor).join('; ');
      const f = [EN ? ['company', 'country', 'minerals', 'sites', 'website', 'emails', 'phones', 'stage', 'notes'] : ['empresa', 'pais', 'minerales', 'sitios', 'web', 'correos', 'telefonos', 'estado', 'notas']].concat(emp.map((e) => [e.nombre, t(e.pais), e.minerales.map((m) => t(m)).join('; '), emp.n[e.id], e.sitio, de(e, 'correo'), de(e, 'telefono'), t(estado(e)), (seg[e.id] || {}).nota]));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + f.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = EN ? 'mining_selection.csv' : 'seleccion_mineras.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });

    // ---------- cobertura
    const filas = [...new Set(d.sitios.map((s) => s.pais))].map((p) => { const es = d.empresas.filter((e) => e.pais === p); return [p, d.sitios.filter((s) => s.pais === p).length, es.length, es.filter((e) => e.buscado).length, es.filter((e) => e.nivel).length, es.filter((e) => e.canales.some((c) => c.tipo === 'correo')).length]; }).sort((a, b) => b[1] - a[1]);
    filas.push(['Total', ...[1, 2, 3, 4, 5].map((i) => filas.reduce((a, r) => a + r[i], 0))]);
    $('#cob').innerHTML = filas.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'num' : ''}">${r[0] === 'Total' ? `<b>${i ? fmt(c) : t(c)}</b>` : i ? fmt(c) : esc(t(c))}</td>`).join('')}</tr>`).join('');
    $('#precision').innerHTML = [...Object.keys(PREC), null].map((p) => [t(PREC[p] || 'Sin ubicación'), d.sitios.filter((s) => s.precision === p).length]).filter((x) => x[1]).map(([a, b]) => `<li><span>${a}</span><b>${fmt(b)}</b></li>`).join('');
    const viejo = d.sitios.filter((s) => s.anio === 2014).length, sinB = d.empresas.filter((e) => !e.buscado).length;
    $('#falta').innerHTML = [t('{0} empresas, casi todas de Brasil, aún sin búsqueda de contacto.', fmt(sinB)), t('{0} sitios vienen de datos de 2014 y pueden haber cambiado de dueño o cerrado.', fmt(viejo)), t('Los catastros mineros de Chile, Bolivia, Perú y Argentina no están incluidos.'), t('Los proyectos en exploración, incluidos muchos de litio, no están incluidos.')].map((x) => `<li>${x}</li>`).join('');
    $('#fuentes').innerHTML = [['USGS, Minerals Yearbook 2024, volumen III: tabla de instalaciones', 'https://www.sciencebase.gov/catalog/item/6a8490171ba49b3133cd8055'], ['USGS, Mineral facilities of Latin America and the Caribbean (datos de 2013 a 2015)', 'https://www.sciencebase.gov/catalog/item/5809354ee4b0f497e78f3f02'], ['Agência Nacional de Mineração de Brasil: minas de minerales críticos 2025', 'https://geo.anm.gov.br/arcgis/rest/services/PEM_Minas_MinCriticos2025_v1/MapServer/0'], ['Lista de minerales críticos de EE. UU., 2025', 'https://www.govinfo.gov/content/pkg/FR-2025-11-07/html/2025-19813.htm'], ['Materias primas críticas de la Unión Europea', 'https://single-market-economy.ec.europa.eu/sectors/raw-materials/areas-specific-interest/critical-raw-materials_en'], ['Minerales críticos de India, informe de 2023', 'https://mines.gov.in/admin/download/649d4212cceb01688027666.pdf'], ['Localidades: GeoNames (CC BY 4.0)', 'https://www.geonames.org/'], ['Límites: Natural Earth', 'https://www.naturalearthdata.com/']].map(([x, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${t(x)}</a></li>`).join('');
    $('#pie').textContent = t('Datos al {0}. Los límites del mapa son referenciales. Verifica cada contacto antes de usarlo.', new Date(d.corte + 'T12:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' }));
    document.querySelectorAll('.idioma a').forEach((a) => a.addEventListener('click', () => { a.search = location.search; if (location.hash) a.hash = location.hash; }));
    vacia(); elementos(); aplicar(false);
  }
})();
