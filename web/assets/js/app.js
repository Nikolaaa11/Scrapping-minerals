(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const plano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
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
    .catch((e) => { console.error(e); $('#lede').textContent = 'No se pudieron cargar los datos. Recarga la página para intentarlo de nuevo.'; });

  function iniciar([d, paises]) {
    const E = new Map(d.empresas.map((e) => [e.id, e]));
    d.sitios.forEach((s) => { s.e = E.get(s.empresa); s.niv = s.e ? s.e.nivel : 0; s.busca = plano([s.nombre, s.e && s.e.nombre, s.lugar, s.region, s.pais, s.minerales.join(' ')].join(' ')); });
    const con = d.empresas.filter((e) => e.nivel > 0), correo = d.empresas.filter((e) => e.canales.some((c) => c.tipo === 'correo'));
    const nPais = new Set(d.sitios.map((s) => s.pais)).size;
    $('#lede').textContent = `${fmt(d.sitios.length)} minas y plantas en ${nPais} países, con la empresa que las opera. Ya encontramos un canal de contacto para ${fmt(con.length)} empresas.`;
    $('#cifras').innerHTML = [['Empresas', d.empresas.length], ['Sitios', d.sitios.length], ['Minerales', new Set(d.sitios.flatMap((s) => s.minerales)).size], ['Con correo', correo.length]].map(([a, b]) => `<div><dt>${a}</dt><dd>${fmt(b)}</dd></div>`).join('');

    // ---------- atlas de portada
    (function () {
      const k = 9, X = (l) => (l + 118) * k, Y = (l) => { const m = (a) => Math.log(Math.tan(Math.PI / 4 + a * Math.PI / 360)) * 180 / Math.PI; return (m(33) - m(l)) * k; };
      const camino = (p) => p.map((r) => 'M' + r.map((c) => X(c[0]).toFixed(1) + ' ' + Y(c[1]).toFixed(1)).join('L') + 'Z').join('');
      const g = paises.map((p) => `<path class="pais" d="${(p.g === 'Polygon' ? [p.c] : p.c).map(camino).join('')}"/>`).join('');
      const pts = d.sitios.filter((s) => s.lat !== null).sort((a, b) => a.niv - b.niv).map((s) => `<circle cx="${X(s.lon).toFixed(1)}" cy="${Y(s.lat).toFixed(1)}" r="4.2" fill="${NIV[s.niv].c}"/>`).join('');
      $('#atlas').innerHTML = `<svg viewBox="0 0 ${84 * k} ${Y(-56)}" role="img" aria-label="Mapa de Latinoamérica con los sitios mineros, más oscuros cuanto más directo es el contacto">${g}${pts}</svg><figcaption class="legend">${[3, 2, 1, 0].map((i) => `<span><i class="swatch" style="background:${NIV[i].c}"></i>${NIV[i].t}</span>`).join('')}</figcaption>`;
    })();
    $('#leyenda').innerHTML = [3, 2, 1, 0].map((i) => `<span><i class="swatch" style="background:${NIV[i].c}"></i>${NIV[i].t}</span>`).join('') + '<span>Punto hueco: ubicación solo por localidad o región</span>';

    // ---------- filtros
    const F = { q: '', pais: '', min: new Set(), lista: '', tipo: '', niv: '', seg: '' };
    const opciones = (sel, xs) => xs.forEach((x) => sel.add(new Option(x, x)));
    opciones($('#f-pais'), [...new Set(d.sitios.map((s) => s.pais))].sort((a, b) => a.localeCompare(b, 'es')));
    opciones($('#f-seg'), ESTADOS);
    const cuenta = {}; d.sitios.forEach((s) => s.minerales.forEach((m) => { cuenta[m] = (cuenta[m] || 0) + 1; }));
    const mins = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]);
    opciones($('#f-min'), [...mins].sort((a, b) => a.localeCompare(b, 'es')));
    const enLista = (m) => !F.lista || d.criticos[m].includes(F.lista);
    const estado = (e) => (seg[e.id] && seg[e.id].estado) || ESTADOS[0];
    const pasa = (s) => (!F.pais || s.pais === F.pais) && (!F.tipo || s.tipo === F.tipo) && s.minerales.some((m) => enLista(m) && (!F.min.size || F.min.has(m)))
      && (F.niv === '' || (F.niv === '0' ? s.niv === 0 : F.niv === '2' ? !!s.e && s.e.canales.some((c) => c.tipo === 'correo') : s.niv >= +F.niv))
      && (!F.seg || (s.e && estado(s.e) === F.seg)) && plano(F.q).split(/\s+/).every((w) => s.busca.includes(w));

    function elementos() {
      $('#elementos').innerHTML = mins.filter(enLista).map((m) => `<button type="button" class="elemento" aria-pressed="${F.min.has(m)}" data-m="${esc(m)}"><b>${SIMB[m]}</b><span>${esc(m)}</span><i>${cuenta[m]}</i></button>`).join('');
      $('#min-limpiar').hidden = !F.min.size;
    }
    $('#elementos').addEventListener('click', (ev) => { const b = ev.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; if (F.min.has(m)) F.min.delete(m); else F.min.add(m); $('#f-min').value = F.min.size === 1 ? [...F.min][0] : ''; b.setAttribute('aria-pressed', F.min.has(m)); $('#min-limpiar').hidden = !F.min.size; aplicar(true); });
    $('#min-limpiar').addEventListener('click', () => { F.min.clear(); $('#f-min').value = ''; elementos(); aplicar(true); });
    $('#f-lista').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; F.lista = b.dataset.v; document.querySelectorAll('#f-lista button').forEach((x) => x.setAttribute('aria-checked', x === b)); [...F.min].forEach((m) => { if (!enLista(m)) F.min.delete(m); }); elementos(); aplicar(true); });
    [['#f-q', 'q', 'input'], ['#f-pais', 'pais', 'change'], ['#f-tipo', 'tipo', 'change'], ['#f-niv', 'niv', 'change'], ['#f-seg', 'seg', 'change']].forEach(([s, k, ev]) => $(s).addEventListener(ev, (x) => { F[k] = x.target.value.trim(); aplicar(k !== 'q'); }));
    $('#f-min').addEventListener('change', (ev) => { F.min.clear(); if (ev.target.value) F.min.add(ev.target.value); elementos(); aplicar(true); });
    $('#filtros').addEventListener('submit', (ev) => ev.preventDefault());
    $('#filtros').addEventListener('reset', () => { Object.assign(F, { q: '', pais: '', tipo: '', niv: '', seg: '', lista: '' }); F.min.clear(); document.querySelectorAll('#f-lista button').forEach((b) => b.setAttribute('aria-checked', b.dataset.v === '')); elementos(); aplicar(true); });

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
        map.on('mousemove', 's', (ev) => { map.getCanvas().style.cursor = 'pointer'; const xs = cerca(ev.point); if (!xs.length) return; tip.innerHTML = xs.length > 1 ? `<b>${xs.length} sitios aquí</b>` : `<b>${esc(xs[0].nombre)}</b><br>${esc(xs[0].e ? xs[0].e.nombre : 'Operador no publicado')}`; tip.hidden = false; tip.style.left = Math.min(ev.originalEvent.clientX + 14, innerWidth - 290) + 'px'; tip.style.top = ev.originalEvent.clientY + 14 + 'px'; });
        map.on('mouseleave', 's', () => { map.getCanvas().style.cursor = ''; tip.hidden = true; });
        listo = true; aplicar(false);
      });
    } catch (e) { console.error(e); $('#map').innerHTML = '<p class="vacio">Este navegador no puede mostrar el mapa. La tabla de abajo tiene las mismas empresas.</p>'; }

    function aplicar(encuadrar) {
      sel = d.sitios.filter(pasa); const n = {}; sel.forEach((s) => { if (s.e) n[s.e.id] = (n[s.e.id] || 0) + 1; });
      emp = Object.keys(n).map((i) => E.get(i)).sort((a, b) => b.nivel - a.nivel || n[b.id] - n[a.id] || a.nombre.localeCompare(b.nombre, 'es')); emp.n = n; tope = 40;
      $('#conteo').textContent = `${fmt(sel.length)} sitios, ${fmt(emp.length)} empresas`;
      if (listo) {
        map.getSource('s').setData(fc(sel));
        const p = sel.filter((s) => s.lat !== null);
        if (encuadrar && p.length) { const b = new maplibregl.LngLatBounds(); p.forEach((s) => b.extend([s.lon, s.lat])); map.fitBounds(b, { padding: 50, maxZoom: 8, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700 }); }
      }
      tabla();
    }
    const mejor = (e) => { const c = e.canales.find((x) => x.tipo !== 'direccion'); return c ? canal(c) : e.sitio ? `<a href="${esc(e.sitio)}" target="_blank" rel="noopener">${esc(host(e.sitio))}</a>` : `<span style="color:var(--ink-3)">${e.ex ? 'Ya no opera' : e.buscado ? 'No encontrado' : 'Por investigar'}</span>`; };
    const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
    const canal = (c) => c.tipo === 'correo' ? `<a class="v" href="mailto:${esc(c.valor)}">${esc(c.valor)}</a>` : c.tipo === 'telefono' ? `<a class="v" href="tel:${esc(c.valor.replace(/[^\d+]/g, ''))}">${esc(c.valor)}</a>` : c.tipo === 'formulario' ? `<a class="v" href="${esc(c.valor)}" target="_blank" rel="noopener">Formulario de contacto</a>` : `<span class="v">${esc(c.valor)}</span>`;
    function tabla() {
      $('#filas').innerHTML = emp.slice(0, tope).map((e) => `<tr data-e="${esc(e.id)}"><td><button type="button">${esc(e.nombre)}</button></td><td>${esc(e.pais)}</td><td>${esc(e.minerales.slice(0, 4).join(', '))}${e.minerales.length > 4 ? ` y ${e.minerales.length - 4} más` : ''}</td><td>${emp.n[e.id]}</td><td>${mejor(e)}</td></tr>`).join('') || '<tr><td colspan="5" class="vacio">Ninguna empresa coincide. Quita un filtro o busca otro nombre.</td></tr>';
      $('#mas').hidden = emp.length <= tope;
    }
    $('#mas').addEventListener('click', () => { tope += 80; tabla(); });
    $('#filas').addEventListener('click', (ev) => { if (ev.target.closest('a')) return; const r = ev.target.closest('[data-e]'); if (!r) return; const xs = sel.filter((s) => s.empresa === r.dataset.e); abrir(xs[0]); if (innerWidth >= 1080) $('#map').scrollIntoView({ block: 'center' }); });

    // ---------- ficha
    const ficha = $('#ficha');
    const vacia = () => { ficha.innerHTML = '<div class="ficha__empty"><p>Selecciona un sitio en el mapa o una empresa en la tabla.</p><p class="ficha__hint">Los puntos más oscuros tienen un contacto más directo.</p></div>'; };
    function varios(xs) {
      ficha.innerHTML = `<h3>${xs.length} sitios en este punto</h3><ul class="lista">${xs.map((s) => `<li><button type="button" data-s="${esc(s.id)}">${esc(s.nombre)}<small>${esc(s.e ? s.e.nombre : 'Operador no publicado')}</small></button></li>`).join('')}</ul>`; ficha.scrollTop = 0;
    }
    const num = (x) => x === null ? null : x.toLocaleString('es-CL', { maximumFractionDigits: 1 });
    const UNI = { 'Metric tons': 't', 'Thousand metric tons': 'mil t', Kilograms: 'kg', 'Million metric tons': 'millones de t' };
    function abrir(s) {
      const e = s.e; const otros = e ? d.sitios.filter((x) => x.empresa === e.id && x !== s) : [];
      if (listo) { map.getSource('activo').setData(fc([s])); if (s.lat !== null) map.easeTo({ center: [s.lon, s.lat], zoom: Math.max(map.getZoom(), 5), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600 }); }
      const caps = s.productos.filter((p) => p.capacidad);
      ficha.innerHTML = `<h3>${esc(s.nombre)}</h3><p class="oficial">${esc([s.tipo, s.region, s.pais].filter(Boolean).join(', '))}</p>
        <div class="tags">${s.minerales.map((m) => `<span class="tag" title="Lista: ${[...d.criticos[m]].map((l) => LISTAS[l]).join(', ')}">${esc(m)}</span>`).join('')}</div>
        ${e ? `<div class="kv"><h4>Empresa operadora</h4><strong>${esc(e.nombre)}</strong>${e.sitio ? `<br><a href="${esc(e.sitio)}" target="_blank" rel="noopener">${esc(host(e.sitio))}</a>` : ''}</div>
        ${e.nota ? `<p class="sinc">${esc(e.nota)} <a href="${esc(e.nota_fuente)}" target="_blank" rel="noopener">Fuente</a></p>` : ''}
        <div class="kv" style="margin-bottom:8px"><h4>Contacto</h4></div>
        ${e.canales.length ? `<ul class="canales">${e.canales.map((c, i) => `<li>${canal(c)}${c.tipo === 'correo' || c.tipo === 'telefono' ? `<button class="copiar" type="button" data-c="${i}">Copiar</button>` : ''}<span class="m">${AREAS[c.area] || 'General'}, <a href="${esc(c.fuente)}" target="_blank" rel="noopener">${c.oficial ? 'página de la empresa' : 'página de terceros: ' + esc(host(c.fuente))}</a></span></li>`).join('')}</ul>` : `<p class="sinc">${e.ex ? 'Esta empresa ya no opera el sitio o está en liquidación, por eso no mostramos sus canales.' : e.sitio ? 'Encontramos su sitio web, pero ningún correo ni teléfono con fuente.' : e.buscado ? 'Buscamos y no encontramos un canal con fuente confiable.' : 'Todavía no buscamos el contacto de esta empresa.'}</p>`}` : '<p class="sinc">La fuente no publica el nombre del operador.</p>'}
        <div class="kv"><h4>Sitio</h4><dl><dt>Lugar</dt><dd>${esc(s.lugar || 'Sin dato')}</dd><dt>Ubicación</dt><dd>${esc(PREC[s.precision] || 'Sin dato')}</dd><dt>Estado</dt><dd>${esc(s.estado)}</dd>${s.proceso ? `<dt>Proceso ANM</dt><dd>${esc(s.proceso)}</dd>` : ''}${s.duenos.length ? `<dt>Propiedad</dt><dd>${s.duenos.map((o) => esc(o.nombre === 'Private entity (generic)' ? 'Privados sin identificar' : o.nombre) + (o.pct !== null ? ` ${num(o.pct)} %` : '')).join('<br>')}</dd>` : ''}${caps.length ? `<dt>Capacidad anual</dt><dd>${caps.map((p) => `${esc(p.mineral)}: ${num(p.capacidad)} ${esc(UNI[p.unidad] || p.unidad)}${p.compartida ? ' (compartida)' : ''}`).join('<br>')}</dd>` : ''}<dt>Fuente</dt><dd><a href="${esc(s.fuente)}" target="_blank" rel="noopener">${s.anio === 2025 ? 'ANM Brasil, 2025' : s.anio === 2024 ? 'USGS, edición 2024' : 'USGS, datos de 2014'}</a></dd></dl></div>
        ${e ? `<div class="kv"><h4>Tu seguimiento</h4><div class="seg"><label>Estado<select id="sg-e">${ESTADOS.map((x) => `<option${x === estado(e) ? ' selected' : ''}>${x}</option>`).join('')}</select></label><label>Notas<textarea id="sg-n" rows="3">${esc((seg[e.id] || {}).nota || '')}</textarea></label></div></div>` : ''}
        ${otros.length ? `<div class="kv"><h4>Otros sitios de la empresa</h4><ul class="lista">${otros.slice(0, 12).map((x) => `<li><button type="button" data-s="${esc(x.id)}">${esc(x.nombre)}<small>${esc(x.minerales.join(', '))}</small></button></li>`).join('')}</ul></div>` : ''}`;
      ficha.scrollTop = 0; ficha.focus({ preventScroll: true });
      if (innerWidth < 1080) ficha.scrollIntoView({ block: 'start' });
      if (!e) return;
      const g = () => { seg[e.id] = { estado: $('#sg-e').value, nota: $('#sg-n').value }; guardaSeg(); };
      $('#sg-e').addEventListener('change', g); $('#sg-n').addEventListener('input', g);
      ficha.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => navigator.clipboard.writeText(e.canales[+b.dataset.c].valor).then(() => { b.textContent = 'Copiado'; }, () => { b.textContent = 'No se pudo'; })));
    }
    ficha.addEventListener('click', (ev) => { const b = ev.target.closest('[data-s]'); if (b) abrir(byId.get(b.dataset.s)); });

    $('#exportar').addEventListener('click', () => {
      const q = (v) => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      const de = (e, t) => e.canales.filter((c) => c.tipo === t).map((c) => c.valor).join('; ');
      const f = [['empresa', 'pais', 'minerales', 'sitios', 'web', 'correos', 'telefonos', 'estado', 'notas']].concat(emp.map((e) => [e.nombre, e.pais, e.minerales.join('; '), emp.n[e.id], e.sitio, de(e, 'correo'), de(e, 'telefono'), estado(e), (seg[e.id] || {}).nota]));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + f.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'seleccion_mineras.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });

    // ---------- cobertura
    const filas = [...new Set(d.sitios.map((s) => s.pais))].map((p) => { const es = d.empresas.filter((e) => e.pais === p); return [p, d.sitios.filter((s) => s.pais === p).length, es.length, es.filter((e) => e.buscado).length, es.filter((e) => e.nivel).length, es.filter((e) => e.canales.some((c) => c.tipo === 'correo')).length]; }).sort((a, b) => b[1] - a[1]);
    filas.push(['Total', ...[1, 2, 3, 4, 5].map((i) => filas.reduce((a, r) => a + r[i], 0))]);
    $('#cob').innerHTML = filas.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'num' : ''}">${r[0] === 'Total' ? `<b>${i ? fmt(c) : c}</b>` : i ? fmt(c) : esc(c)}</td>`).join('')}</tr>`).join('');
    $('#precision').innerHTML = [...Object.keys(PREC), null].map((p) => [PREC[p] || 'Sin ubicación', d.sitios.filter((s) => s.precision === p).length]).filter((x) => x[1]).map(([a, b]) => `<li><span>${a}</span><b>${fmt(b)}</b></li>`).join('');
    const viejo = d.sitios.filter((s) => s.anio === 2014).length, sinB = d.empresas.filter((e) => !e.buscado).length;
    $('#falta').innerHTML = [`${fmt(sinB)} empresas, casi todas de Brasil, aún sin búsqueda de contacto.`, `${fmt(viejo)} sitios vienen de datos de 2014 y pueden haber cambiado de dueño o cerrado.`, 'Los catastros de Chile, Bolivia y Perú no respondieron a la descarga.', 'Los proyectos en exploración, incluidos muchos de litio, no están incluidos.'].map((x) => `<li>${x}</li>`).join('');
    $('#fuentes').innerHTML = [['USGS, Minerals Yearbook 2024, volumen III: tabla de instalaciones', 'https://www.sciencebase.gov/catalog/item/6a8490171ba49b3133cd8055'], ['USGS, Mineral facilities of Latin America and the Caribbean (datos de 2013 a 2015)', 'https://www.sciencebase.gov/catalog/item/5809354ee4b0f497e78f3f02'], ['Agência Nacional de Mineração de Brasil: minas de minerales críticos 2025', 'https://geo.anm.gov.br/arcgis/rest/services/PEM_Minas_MinCriticos2025_v1/MapServer/0'], ['Lista de minerales críticos de EE. UU., 2025', 'https://www.govinfo.gov/content/pkg/FR-2025-11-07/html/2025-19813.htm'], ['Materias primas críticas de la Unión Europea', 'https://single-market-economy.ec.europa.eu/sectors/raw-materials/areas-specific-interest/critical-raw-materials_en'], ['Minerales críticos de India, informe de 2023', 'https://mines.gov.in/admin/download/649d4212cceb01688027666.pdf'], ['Localidades: GeoNames (CC BY 4.0)', 'https://www.geonames.org/'], ['Límites: Natural Earth', 'https://www.naturalearthdata.com/']].map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${t}</a></li>`).join('');
    $('#pie').textContent = `Datos al ${d.corte}. Los límites del mapa son referenciales. Verifica cada contacto antes de usarlo.`;
    vacia(); elementos(); aplicar(false);
  }
})();
