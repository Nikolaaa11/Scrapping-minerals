"""Cruza sitios y contactos, comprueba los contactos y escribe lo que lee la web y las descargas."""
import csv, json, re, sys, collections
from pathlib import Path
from urllib.parse import urlparse
from xml.sax.saxutils import escape
from datos import CRIT, R, norm
C = collections.Counter
base = json.load(open(R/'web/data/sitios.json', encoding='utf8')); sitios = base['sitios']
contactos = {}
for f in sorted((R/'fuentes/contactos').glob('*.json')):
    for x in json.load(open(f, encoding='utf8')): contactos[x['empresa']] = x
AREA = ('proveedores','comercial'); url = lambda u: isinstance(u,str) and urlparse(u).scheme in ('http','https') and bool(urlparse(u).netloc)
LIBRE = {'gmail.com','hotmail.com','yahoo.com','outlook.com','live.com','yahoo.es','yahoo.com.br'}
T = json.load(open(R/'scripts/en.json', encoding='utf8'))  # textos en inglés
fuera = []
# Empresas que ya vendieron, cerraron o perdieron el sitio: sus canales no sirven para llegar a quien lo opera hoy
EX = {'BO-himalaya','CL-glencore','AR-glencore','CL-franke','CL-toqui','MX-fortuna-mining','MX-golden-minerals','PE-southern-peaks-mining-lp','HN-american-pacific-honduras','PE-doe-run-peru-r-l'}
# Buzones que solo reciben facturas o reclamos
BUZON = {'891101163@factureinbox.co','quejascgn@gmail.com'}
# Correos de proveedores que solo atienden pagos, facturas o garantías
PAGOS = re.compile(r'pago|payment|factura|proveedores\.rwl|proveedores\.chile@kinross|administracion\.proveedores|mesadeservicios|a_analitica|centraldeatendimento', re.I)
def nota(n):
    if not n: return None
    n = re.sub(r'\s*\(ver [A-Z]{2}-[\w-]+\)', '', n)
    n = re.sub(r'; misma empresa que AR-ssr-mining|; para la fundición ver AR-ar-zinc', '', n)
    return ' '.join(f for f in re.split(r'(?<=\.) ', n) if 'lista de entrada' not in f and 'resultados leídos' not in f)
def limpia(c, k):
    ok = []
    for x in c.get('canales') or []:
        v = str(x.get('valor') or '').strip(); t = x.get('tipo'); m = None
        if not v or not url(x.get('fuente')): m = 'sin fuente'
        elif t == 'correo':
            v = v.lower()
            if not re.fullmatch(r'[\w.+-]+@[\w-]+(\.[\w-]+)+', v): m = 'correo inválido'
            elif v.split('@')[1] in LIBRE and not x.get('oficial'): m = 'correo gratuito sin fuente oficial'
        elif t == 'telefono':
            if re.match(r'\d{10}-\d{7}', v): v = v[:10]
            v = v.split(' / ')[0].strip()
        if t == 'correo' and v in BUZON: m = 'buzón de facturas o reclamos'
        if t == 'telefono' and not 7 <= len(re.sub(r'\D','',v)) <= 16: m = 'teléfono inválido'
        if t == 'formulario' and not url(v): m = 'formulario sin enlace'
        if t not in ('correo','telefono','formulario','direccion'): m = 'tipo desconocido'
        if m: fuera.append((k, t, v, m)); continue
        d = dict(tipo=t, area='pagos' if t == 'correo' and PAGOS.search(v) else x.get('area') or 'general', valor=v, fuente=x['fuente'], oficial=bool(x.get('oficial')))
        if not any(o['tipo']==t and o['valor']==v for o in ok): ok.append(d)
    orden = lambda c: (c['tipo']=='direccion', c['area'] not in AREA, c['area'] in ('pagos','comunidad','inversionistas'), ['correo','telefono','formulario','direccion'].index(c['tipo']), not c['oficial'])
    return sorted(ok, key=orden)
def bonito(n):
    if n != n.upper(): return n
    n = re.sub(r'[^\W\d_]+', lambda m: m[0].capitalize(), n)
    n = re.sub(r'\b(De|Do|Da|Dos|Das|E|Del|La|Y|Em)\b', lambda m: m[0].lower(), n)
    return re.sub(r'\bS[ /.]?A\b\.?', 'S.A.', n).replace('Ltda.','Ltda').replace('Ltda','Ltda.').strip()
g = collections.defaultdict(list)
for s in sitios:
    if s['empresa']: g[s['empresa']].append(s)
empresas = {}
for k, v in g.items():
    c = contactos.get(k, {}); can = [] if k in EX else limpia(c, k); web = c.get('sitio') if k not in EX and url(c.get('sitio')) and url(c.get('sitio_fuente')) else None
    util = [x for x in can if x['tipo'] != 'direccion']
    nivel = 3 if any(x['area'] in AREA for x in util) else 2 if any(x['tipo']=='correo' for x in util) else 1 if util or web else 0
    empresas[k] = dict(id=k, nombre=bonito(v[0]['operador']), pais=v[0]['pais'], minerales=[m for m,_ in C(m for s in v for m in s['minerales']).most_common()],
        n=len(v), buscado=k in contactos, nivel=nivel, sitio=web, canales=can,
        ex=k in EX, nota=nota(c.get('nota')) if url(c.get('nota_fuente')) else None, nota_fuente=c.get('nota_fuente') if url(c.get('nota_fuente')) else None)
for e in empresas.values():
    if e['nota']:
        if e['id'] not in T['notas']: sys.exit('en.json: falta traducir la nota de '+e['id'])
        e['nota_en'] = T['notas'][e['id']]
for s in sitios:  # nombres descriptivos en español
    for a,b in ((r'^(.+?) (?:underground |open pit )?mine$','Mina '),(r'^(.+?) plant$','Planta '),(r'^(.+?) smelter$','Fundición '),(r'^(.+?) refinery$','Refinería '),(r'^mines? in (.+)$','Mina en ' if s['nombre'].lower().startswith('mine ') else 'Minas en '),(r'^plant in (.+)$','Planta en '),(r'^refinery in (.+)$','Refinería en '),(r'^smelter in (.+)$','Fundición en ')):
        m = re.match(a, s['nombre'] or '', re.I)
        if m: s['nombre_en'] = s['nombre']; s['nombre'] = b + m[1]; break
json.dump(dict(corte='2026-12-22', criticos=CRIT, empresas=list(empresas.values()), sitios=sitios), open(R/'web/data/app.json','w',encoding='utf8'), ensure_ascii=False, separators=(',',':'))
if len(sys.argv) > 1:  # contornos de Natural Earth
    AM = {'South America','North America'}; q = []
    def r(o): return [r(x) for x in o] if isinstance(o[0], list) else [round(o[0],2), round(o[1],2)]
    for f in json.load(open(sys.argv[1], encoding='utf8'))['features']:
        p = f['properties']
        if p['CONTINENT'] in AM and p['ISO_A2_EH'] not in ('US','CA','GL','PM','BM'): q.append(dict(n=p['NAME_ES'], g=f['geometry']['type'], c=r(f['geometry']['coordinates'])))
    json.dump(q, open(R/'web/data/paises.json','w',encoding='utf8'), ensure_ascii=False, separators=(',',':'))
seguro = lambda v: "'"+v if isinstance(v,str) and v[:1] in '=+-@' else v  # evita fórmulas al abrir en Excel
def tabla(p, cab, filas):
    with open(R/'web/downloads'/p,'w',encoding='utf-8-sig',newline='') as h: w = csv.writer(h); w.writerow(cab); w.writerows([seguro(c) for c in f] for f in filas)
pri = lambda e,t: next((c for c in e['canales'] if c['tipo']==t), {})
nom = lambda s: empresas[s['empresa']]['nombre'] if s['empresa'] else ''
geo = [s for s in sitios if s['lat'] is not None]
def descargas(en):
    v = (lambda x: x and T['valores'][x]) if en else (lambda x: x)
    ms = lambda o: '; '.join(v(m) for m in o['minerales']); ns = lambda s: s.get('nombre_en') or s['nombre'] if en else s['nombre']
    base, emp, sit = ('critical_minerals_','companies','sites') if en else ('minerales_criticos_','empresas','sitios')
    tabla(f'{base}{emp}.csv', 'company country minerals sites contact_level website email email_department email_source phone phone_source form address note note_source'.split() if en else 'empresa pais minerales sitios nivel_contacto web correo correo_area correo_fuente telefono telefono_fuente formulario direccion nota nota_fuente'.split(),
      [[e['nombre'],v(e['pais']),ms(e),e['n'],v(['sin contacto','web o teléfono','correo general','canal de área'][e['nivel']]),e['sitio'],pri(e,'correo').get('valor'),v(pri(e,'correo').get('area')),pri(e,'correo').get('fuente'),pri(e,'telefono').get('valor'),pri(e,'telefono').get('fuente'),pri(e,'formulario').get('valor'),pri(e,'direccion').get('valor'),e.get('nota_en') if en else e['nota'],e['nota_fuente']] for e in sorted(empresas.values(), key=lambda e:(v(e['pais']),e['nombre']))])
    cab = 'id site type country region place operator minerals status lat lon accuracy data_year source'.split() if en else 'id sitio tipo pais region lugar operador minerales estado lat lon precision anio_dato fuente'.split()
    tabla(f'{base}{sit}.csv', cab, [[s['id'],ns(s),v(s['tipo']),v(s['pais']),s['region'],s['lugar'],nom(s),ms(s),v(s['estado']),s['lat'],s['lon'],v(s['precision']),s['anio'],s['fuente']] for s in sitios])
    ks = 'site type country operator minerals accuracy year source'.split() if en else 'sitio tipo pais operador minerales precision anio fuente'.split()
    json.dump(dict(type='FeatureCollection', features=[dict(type='Feature', geometry=dict(type='Point',coordinates=[s['lon'],s['lat']]), properties=dict(zip(ks,[ns(s),v(s['tipo']),v(s['pais']),nom(s),ms(s),v(s['precision']),s['anio'],s['fuente']]))) for s in geo]), open(R/f'web/downloads/{base}{sit}.geojson','w',encoding='utf8'), ensure_ascii=False)
    k = f'<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>{"Critical minerals of Latin America" if en else "Minerales críticos de Latinoamérica"}</name>'
    for p in sorted({s['pais'] for s in geo}, key=v):
        k += f'<Folder><name>{v(p)}</name>' + ''.join(f"<Placemark><name>{escape(ns(s) or '')}</name><description>{escape(nom(s)+'. '+ms(s)+('. Location: ' if en else '. Ubicación: ')+v(s['precision']))}</description><Point><coordinates>{s['lon']},{s['lat']}</coordinates></Point></Placemark>" for s in geo if s['pais']==p) + '</Folder>'
    open(R/f'web/downloads/{base}{sit}.kml','w',encoding='utf8').write(k+'</Document></kml>')
descargas(False); descargas(True)
# página en inglés: index.html con los textos de en.json; se detiene si alguno ya no coincide
h = open(R/'web/index.html', encoding='utf8').read()
for a,b in T['html']:
    if a not in h: sys.exit('en.json: este texto ya no está en index.html: '+a)
    h = h.replace(a, b)
h = h.replace('  <script src="assets/js/app.js">', '  <script src="assets/js/en.js"></script>\n  <script src="assets/js/app.js">')
open(R/'web/en.html','w',encoding='utf8').write(h)
open(R/'web/assets/js/en.js','w',encoding='utf8').write('/* Generado por scripts/publicar.py desde scripts/en.json */\nwindow.TEXTOS_EN = '+json.dumps({**T['valores'],**T['interfaz']}, ensure_ascii=False, indent=1)+';\n')
huer = set(contactos) - set(empresas)
print(len(empresas),'empresas', C(e['nivel'] for e in empresas.values()), 'buscadas', sum(e['buscado'] for e in empresas.values()), 'huérfanas', huer)
for x in fuera: print('descartado', x)
