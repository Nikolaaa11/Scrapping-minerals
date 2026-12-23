// Entrega la parte privada solo con la clave. El contenido va cifrado en seguro/datos.enc; la llave y la clave viven en Vercel.
const { createHash, createHmac, createDecipheriv, timingSafeEqual } = require('crypto');
const { readFileSync } = require('fs');
const { join } = require('path');
const { gunzipSync } = require('zlib');
const sha = (s) => createHash('sha256').update(s).digest(), limpia = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);
const intentos = new Map(); let datos;
function abre(llave) {
  if (datos) return datos;
  const b = readFileSync(join(process.cwd(), 'seguro', 'datos.enc')), d = createDecipheriv('aes-256-gcm', llave, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return datos = JSON.parse(gunzipSync(Buffer.concat([d.update(b.subarray(28)), d.final()])));
}
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const fin = (c, o) => { res.statusCode = c; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); };
  const clave = limpia(process.env.CLAVE), llave = Buffer.from(process.env.LLAVE || '', 'hex');
  if (!clave || llave.length !== 32) return fin(500, { error: 'config' });
  const pase = createHmac('sha256', llave).update('pase:' + clave).digest('hex'), cookie = (v, s) => res.setHeader('Set-Cookie', `pase=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${s}`);
  if (req.method === 'DELETE') { cookie('', 0); return fin(200, {}); }
  if (req.method === 'POST') {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0], ya = Date.now(), f = (intentos.get(ip) || []).filter((x) => ya - x < 9e5);
    if (f.length >= 10) return fin(429, { error: 'espera' });
    let k; try { k = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}).k; } catch (e) { k = ''; }
    if (!timingSafeEqual(sha(limpia(k)), sha(clave))) { intentos.set(ip, [...f, ya]); return fin(401, { error: 'clave' }); }
    cookie(pase, 2592000);
  } else if (!timingSafeEqual(sha((/(?:^|; )pase=([a-f0-9]{64})/.exec(req.headers.cookie || '') || [])[1] || ''), sha(pase))) return fin(401, { error: 'entrar' });
  let d; try { d = abre(llave); } catch (e) { console.error(e.message); return fin(500, { error: 'datos' }); }
  const id = new URL(req.url, 'http://x').searchParams.get('doc');
  if (id) {
    const x = d.docs.find((o) => o.id === id); if (!x) return fin(404, { error: 'doc' });
    res.setHeader('Content-Type', 'application/octet-stream'); res.setHeader('Content-Disposition', `attachment; filename="${x.archivo}"`); return res.end(Buffer.from(x.b64, 'base64'));
  }
  return fin(200, { contactos: d.contactos, plan: d.plan, docs: d.docs.map(({ b64, ...o }) => o) });
};
