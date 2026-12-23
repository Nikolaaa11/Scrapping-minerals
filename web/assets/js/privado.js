/* Contactos, plan y documentos: el servidor los entrega solo con la clave (api/privado.js) */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s), en = document.documentElement.lang === 'en', L = en ? 'en' : 'es', LOC = en ? 'en-US' : 'es-CL';
  const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';');
  const t = (s, ...v) => { let r = s; if (en) { r = window.TEXTOS_EN[s]; if (r === undefined) { console.error('Sin traducción:', s); r = s; } } return v.reduce((a, y, i) => a.replace(`{${i}}`, () => y), r); };
  const plano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const PRIV = ['contactos', 'plan', 'documentos'], caja = (id) => $(`#${id} [data-priv]`), acceso = $('#acceso');
  let d = null, pidiendo = false;
  const ver = () => { const v = document.querySelector('.vista:not([hidden])').id; if (!PRIV.includes(v) || d) { acceso.hidden = true; return; } if (!pidiendo) mostrarAcceso(v); };
  function mostrarAcceso(v) { caja(v).append(acceso); acceso.hidden = false; $('#ac-k').focus({ preventScroll: true }); }
  async function pedir(k) {
    const r = await fetch('/api/privado', k === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k }) });
    if (r.ok) { d = await r.json(); acceso.hidden = true; document.body.append(acceso); pinta(); return ''; }
    return r.status === 401 ? (k === undefined ? '' : t('La clave no es correcta. Revísala e inténtalo de nuevo.')) : r.status === 429 ? t('Demasiados intentos. Prueba de nuevo en 15 minutos.') : t('No se pudo abrir. Inténtalo de nuevo en un minuto.');
  }
  const prueba = async (k) => { pidiendo = true; let m; try { m = await pedir(k); } catch (e) { console.error(e); m = t('No se pudo abrir. Inténtalo de nuevo en un minuto.'); } pidiendo = false; $('#ac-m').textContent = m; ver(); };
  acceso.addEventListener('submit', (ev) => { ev.preventDefault(); prueba($('#ac-k').value); });
  $('#salir').addEventListener('click', () => fetch('/api/privado', { method: 'DELETE' }).then(() => { location.hash = 'mapa'; location.reload(); }));
  document.addEventListener('vista', ver);

  function pinta() {
    document.body.classList.add('abierto'); $('#salir').hidden = false; $('#ac-k').value = '';
    contactos(); plan(); documentos();
  }

  function contactos() {
    const op = (xs) => [...new Set(xs)].sort((a, b) => t(a).localeCompare(t(b), LOC)).map((v) => `<option value="${x(v)}">${x(t(v))}</option>`).join('');
    caja('contactos').innerHTML = `<form class="filters" id="co-f"><label class="field field--grow"><span class="sr">${t('Buscar')}</span><input type="search" id="co-q" placeholder="${t('Buscar persona, empresa o material')}" autocomplete="off"></label>
      <label class="field"><span class="sr">${t('País')}</span><select id="co-p"><option value="">${t('Todos los países')}</option>${op(d.contactos.map((e) => e.p))}</select></label>
      <label class="field"><span class="sr">${t('Mineral')}</span><select id="co-m"><option value="">${t('Todos los minerales')}</option>${op(d.contactos.flatMap((e) => e.m))}</select></label>
      <label class="field"><span class="sr">${t('Contacto')}</span><select id="co-v"><option value="">${t('Todas las empresas')}</option><option value="d">${t('Con correo directo')}</option><option value="g">${t('Con persona identificada')}</option><option value="1">${t('Prioridad 1 del comprador')}</option><option value="c">${t('Compatibles con la lista')}</option></select></label>
      <button class="linkbtn" type="reset">${t('Limpiar filtros')}</button></form>
      <div class="lista__cab"><p id="co-n" role="status"></p><button class="linkbtn" type="button" id="co-x">${t('Descargar esta selección')}</button></div>
      <ul class="gente" id="co-l"></ul><button class="btn btn--ghost btn--sm mas" type="button" id="co-mas" hidden>${t('Mostrar más empresas')}</button>`;
    d.contactos.forEach((e) => { e.b = plano([e.n, e.p, t(e.p), ...e.m, ...e.m.map((m) => t(m)), e.mes, e.men, ...e.g.flatMap((g) => [g.n, g[L]])].join(' ')); });
    let tope = 30, sel = [];
    const correo = (c) => `<a href="mailto:${x(c)}">${x(c)}</a>`, fono = (f) => `<a href="tel:${x(f.replace(/[^+\d]/g, ''))}">${x(f)}</a>`;
    const lista = () => {
      $('#co-l').innerHTML = sel.slice(0, tope).map((e) => `<li><div class="gente__e"><h3>${/^https?:/.test(e.w) ? `<a href="${x(e.w)}" target="_blank" rel="noopener">${x(e.n)}</a>` : x(e.n)}</h3><p>${x(t(e.p))}${e.m.length ? '. ' + x(e.m.map((m) => t(m)).join(', ')) : ''}</p>${e.pr ? `<p class="gente__m"><b class="pri pri--${e.pr}">${t('Prioridad {0}', e.pr)}</b> ${x(e['m' + L])}</p>` : ''}</div>
        <div class="gente__p">${e.g.map((g) => `<p><strong>${x(g.n)}</strong>${g.v ? ` <em>${t('Por confirmar')}</em>` : ''}<br>${x(g[L])}${g.c ? '<br>' + correo(g.c) : ''}${g.f ? '<br>' + fono(g.f) : ''}</p>`).join('') || `<p class="gente__no">${t('Sin persona identificada')}</p>`}</div>
        <div class="gente__c">${[...e.c.map(correo), ...e.f.map(fono)].map((c) => `<p>${c}</p>`).join('') || `<p class="gente__no">${t('Sin canal general')}</p>`}</div></li>`).join('') || `<li class="vacio">${t('Ninguna empresa coincide. Quita un filtro o busca otro nombre.')}</li>`;
      $('#co-mas').hidden = sel.length <= tope;
    };
    const filtra = () => {
      const q = plano($('#co-q').value).split(/\s+/), p = $('#co-p').value, m = $('#co-m').value, v = $('#co-v').value; tope = 30;
      sel = d.contactos.filter((e) => (!p || e.p === p) && (!m || e.m.includes(m)) && (!v || (v === 'd' ? e.g.some((g) => g.c) : v === 'g' ? e.g.length : v === '1' ? e.pr === 1 : e.pr)) && q.every((w) => e.b.includes(w)));
      $('#co-n').textContent = t('Empresas: {0}. Personas: {1}. Correos directos: {2}.', sel.length, sel.reduce((a, e) => a + e.g.length, 0), sel.reduce((a, e) => a + e.g.filter((g) => g.c).length, 0)); lista();
    };
    $('#co-f').addEventListener('submit', (ev) => ev.preventDefault()); $('#co-f').addEventListener('input', filtra); $('#co-f').addEventListener('reset', () => setTimeout(filtra)); $('#co-mas').addEventListener('click', () => { tope += 60; lista(); });
    $('#co-x').addEventListener('click', () => {
      const c = (v) => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      const f = [['Empresa', 'País', 'Minerales', 'Prioridad', 'Material', 'Persona', 'Cargo', 'Correo directo', 'Teléfono directo', 'Correos de la empresa', 'Teléfonos de la empresa'].map((s) => t(s))];
      sel.forEach((e) => (e.g.length ? e.g : [{}]).forEach((g) => f.push([e.n, t(e.p), e.m.map((m) => t(m)).join('; '), e.pr, e['m' + L], g.n && g.n + (g.v ? ` (${t('Por confirmar')})` : ''), g[L], g.c, g.f, e.c.join('; '), e.f.join('; ')])));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + f.map((r) => r.map(c).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = en ? 'contacts.csv' : 'contactos.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    filtra();
  }

  function plan() {
    const p = d.plan, dia = (s) => Date.parse(s + 'T00:00Z') / 864e5, a = dia('2027-01-01'), pc = (n) => (n / 365 * 100).toFixed(2) + '%';
    const fecha = (s) => new Date(s + 'T12:00Z').toLocaleDateString(LOC, { day: 'numeric', month: 'short', timeZone: 'UTC' }), meses = [...Array(12)].map((_, i) => new Date(Date.UTC(2027, i, 15)).toLocaleDateString(LOC, { month: 'short', timeZone: 'UTC' }));
    caja('plan').innerHTML = `<div class="plan__dos"><section><h3 class="vista__h">${t('Qué buscar primero')}</h3><div class="table-scroll libre"><table class="table"><thead><tr><th scope="col">${t('Material')}</th><th scope="col">${t('Prioridad')}</th><th scope="col">${t('Qué cuidar')}</th></tr></thead><tbody>${p.primero.map((r) => `<tr><td><b>${x(r[L])}</b></td><td><b class="pri pri--${r.p}">${r.p}</b></td><td>${x(r['l' + L])}</td></tr>`).join('')}</tbody></table></div></section>
      <section><h3 class="vista__h">${t('Cómo avanza un lote')}</h3><ol class="pasos">${p.pasos.map((s) => { const i = s[L].indexOf(':'); return `<li><b>${x(s[L].slice(0, i))}</b> ${x(s[L].slice(i + 2, i + 3).toUpperCase() + s[L].slice(i + 3))}</li>`; }).join('')}</ol></section></div>
      <h3 class="vista__h">${t('Qué se puede enviar a India')}</h3><div class="table-scroll libre"><table class="table rutas"><thead><tr><th scope="col">${t('Material')}</th>${p.paises.map((c) => `<th scope="col">${x(c[L])}</th>`).join('')}</tr></thead><tbody>${p.rutas.map((r) => `<tr><td><b>${x(r[L])}</b></td>${r.v.map((v) => `<td><span class="ruta ruta--${v.n}">${x(v[L])}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">${t('Lectura preliminar. Un abogado debe confirmarla antes de embarcar.')}</p>
      <h3 class="vista__h">${t('Calendario 2027')}</h3><div class="gantt" tabindex="0" aria-label="${t('Calendario 2027')}"><div class="gantt__in"><div class="gantt__m"><span></span><div>${meses.map((m) => `<i>${m}</i>`).join('')}</div></div>${p.gantt.map((g) => g.f ? `<h4>${x(g[L])}</h4>` : `<div class="gantt__f"><span>${x(g[L])}</span><div title="${fecha(g.i)}${g.h ? '' : ' – ' + fecha(g.t)}"><i class="${g.h ? 'hito' : ''}" style="left:${pc(dia(g.i) - a)};width:${g.h ? '' : pc(dia(g.t) - dia(g.i) + 1)}"></i></div><small>${fecha(g.i)}${g.h ? '' : ' – ' + fecha(g.t)}</small></div>`).join('')}</div></div>`;
  }

  function documentos() {
    caja('documentos').innerHTML = [[1, 'Para el comprador'], [2, 'Para proveedores'], [3, 'Para la operación']].map(([n, s]) => `<h3 class="vista__h">${t(s)}</h3><ul class="docs">${d.docs.filter((o) => o.g === n).map((o) => `<li><div><strong>${x(o['t' + L])}</strong><p>${x(o['d' + L])}</p></div><a class="btn btn--ghost btn--sm" href="/api/privado?doc=${o.id}" download>${t('Descargar')}<span class="sr"> ${x(o['t' + L])}</span></a></li>`).join('')}</ul>`).join('');
  }

  const k = new URLSearchParams(location.search).get('k');
  if (k) { const u = new URL(location.href); u.searchParams.delete('k'); history.replaceState(null, '', u); }
  prueba(k || undefined);
})();
