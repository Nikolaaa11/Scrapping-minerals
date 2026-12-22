"""Une USGS (2024 y 2016) y ANM Brasil en web/data/sitios.json. No inventa: lo que falta queda en null."""
import hashlib, csv, json, re, sys, unicodedata, collections, math
from pathlib import Path
R = Path(__file__).resolve().parent.parent
F = R / 'fuentes'
U24 = 'https://www.sciencebase.gov/catalog/item/6a8490171ba49b3133cd8055'
U16 = 'https://www.sciencebase.gov/catalog/item/5809354ee4b0f497e78f3f02'
ANM = 'https://geo.anm.gov.br/arcgis/rest/services/PEM_Minas_MinCriticos2025_v1/MapServer/0'

# mineral -> listas que lo incluyen: U = EE. UU. 2025, E = UE 2023, I = India 2023
CRIT = {'Cobre':'UEI','Plata':'U','Zinc':'U','Plomo':'U','Molibdeno':'I','Litio':'UEI','Estaño':'UI','Aluminio':'UE',
 'Antimonio':'UEI','Níquel':'UEI','Fosfato':'UEI','Boro':'UE','Grafito':'UEI','Tungsteno':'UEI','Manganeso':'UE','Barita':'UE',
 'Indio':'UI','Cobalto':'UEI','Bismuto':'UEI','Potasio':'UI','Fluorita':'UE','Tantalio':'UEI','Niobio':'UEI','Silicio':'UEI',
 'Feldespato':'E','Magnesio':'UE','Titanio':'UEI','Circonio':'UI','Cadmio':'I','Cromo':'U','Tierras raras':'UEI','Renio':'UI',
 'Arsénico':'UE','Uranio':'U','Vanadio':'UEI','Estroncio':'EI','Selenio':'I'}
EN = {'copper':'Cobre','silver':'Plata','zinc':'Zinc','lead':'Plomo','molybdenum':'Molibdeno','lithium':'Litio','tin':'Estaño',
 'bauxite':'Aluminio','aluminum':'Aluminio','alumina':'Aluminio','antimony':'Antimonio','nickel':'Níquel','phosphate rock':'Fosfato',
 'phosphate':'Fosfato','phosphatic materials':'Fosfato','boron':'Boro','graphite':'Grafito','tungsten':'Tungsteno','manganese':'Manganeso',
 'barite':'Barita','indium':'Indio','cobalt':'Cobalto','bismuth':'Bismuto','potash':'Potasio','potassium chloride':'Potasio',
 'fluorspar':'Fluorita','fluorite':'Fluorita','tantalum':'Tantalio','niobium':'Niobio','silicon':'Silicio','feldspar':'Feldespato',
 'magnesium':'Magnesio','titanium':'Titanio','zirconium':'Circonio','cadmium':'Cadmio','chromium':'Cromo','chromite':'Cromo',
 'rare earths':'Tierras raras','rhenium':'Renio','arsenic trioxide':'Arsénico','arsenic':'Arsénico','uranium':'Uranio',
 'vanadium':'Vanadio','celestite':'Estroncio','strontium':'Estroncio','selenium':'Selenio'}
PT = {'Silício':'Silicio','Alumínio':'Aluminio','Estanho':'Estaño','Manganês':'Manganeso','Fosfato':'Fosfato','Cobre':'Cobre',
 'Nióbio':'Niobio','Tântalo':'Tantalio','Potássio':'Potasio','Lítio':'Litio','Grafita':'Grafito','Níquel':'Níquel','Tungstênio':'Tungsteno',
 'Cromo':'Cromo','Titânio':'Titanio','Terras-Raras':'Tierras raras','Vanádio':'Vanadio','Molibdênio':'Molibdeno'}
PAIS = {'Argentina':'Argentina','Bolivia':'Bolivia','Brazil':'Brasil','Chile':'Chile','Colombia':'Colombia','Cuba':'Cuba','Ecuador':'Ecuador',
 'Guyana':'Guyana','Mexico':'México','Peru':'Perú','Suriname':'Surinam','Venezuela':'Venezuela','Guatemala':'Guatemala','Honduras':'Honduras',
 'Nicaragua':'Nicaragua','Panama':'Panamá','Uruguay':'Uruguay','Paraguay':'Paraguay','Dominican Republic':'República Dominicana',
 'Jamaica':'Jamaica','Costa Rica':'Costa Rica','El Salvador':'El Salvador','French Guiana':'Guayana Francesa'}
ISO = {'Argentina':'AR','Bolivia':'BO','Brasil':'BR','Chile':'CL','Colombia':'CO','Cuba':'CU','Ecuador':'EC','Guyana':'GY','México':'MX','Perú':'PE',
 'Surinam':'SR','Venezuela':'VE','Guatemala':'GT','Honduras':'HN','Nicaragua':'NI','Panamá':'PA','República Dominicana':'DO','Jamaica':'JM'}
GEN = set('mine mines mina minas minera mining plant planta complex complejo project proyecto smelter refinery unit unidad division operation operations processing metallurgical the de del la el los las and y district deposit salar fundicion concentrator at in near of'.split())
FORMAS = set('sa s a sac saa srl ltda ltd ltda limitada cv c v sab sapi scm spa inc corp corporation co company cia compania companhia empresa minera mineracao mineracion sociedad contractual de del la el do da e y plc nv eireli me spe'.split())

# Titulares que son personas naturales: se guardan como hash para no publicar sus nombres
PERSONAS = {'1eccb1d48fbe5104','5be3f1085a0f55e0','b864989849ccd669','e74ee7123cb4eeed'}
persona = lambda v: hashlib.sha256(norm(v).encode()).hexdigest()[:16] in PERSONAS
ALIAS = {'S.Q.M. Salar S.A.':'SQM Salar S.A.','AR Zinc S.A.':'AR Zinc S.A.','Silver Standard Resources Inc.':'SSR Mining Inc.','Compania Minera Milpo':'Compañía Minera Milpo S.A.A.'}
def norm(s): return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',s or '').encode('ascii','ignore').decode().lower()).strip()
def clave(s, stop): return frozenset(w for w in norm(s).split() if w not in stop and len(w) > 1)
def idemp(pais, s): return ISO.get(pais,'XX') + '-' + ('-'.join(w for w in norm(re.sub(r'\(.*?\)','',s)).split() if w not in FORMAS) or norm(s).replace(' ','-'))
def lee(p, enc): return [{k:(v or '').strip() for k,v in x.items()} for x in csv.DictReader(open(p, encoding=enc))]
def dist(a,b):
    p=math.pi/180; h=.5-math.cos((b[0]-a[0])*p)/2+math.cos(a[0]*p)*math.cos(b[0]*p)*(1-math.cos((b[1]-a[1])*p))/2
    return 12742*math.asin(math.sqrt(h))

def carga(raw24, gn_dir, ne1):
    old = [x for x in lee(F/'usgs_instalaciones_lac_2016.csv','latin1') if x['COUNTRY'].strip() in PAIS]
    porpais = collections.defaultdict(list)
    for x in old:
        x['k'] = clave(x['LOCNAME'], GEN); x['pais'] = PAIS[x['COUNTRY'].strip()]; porpais[x['pais']].append(x)
    ciudades = collections.defaultdict(list)
    for c in json.load(open(gn_dir, encoding='utf8')).values():
        p = next((k for k,v in ISO.items() if v == c['countrycode']), None)
        if p: ciudades[(p, norm(c['name']))].append(c)
    adm = {}
    for f in json.load(open(ne1, encoding='utf8'))['features']:
        q = f['properties']
        for n in {q.get('name'), q.get('name_en'), q.get('gn_name'), q.get('name_es')} - {None}:
            adm[(q['iso_a2'], norm(n))] = (q['latitude'], q['longitude'])
    sitios = {}; usados = set()
    for x in raw24:
        pais = PAIS.get(x['Country (Short Form) or Locality']); m = EN.get(x['Level 2 (Commodity)'].lower())
        if x['Level 2 (Commodity)'] == 'Ferroalloys':
            t = norm(' '.join(x[k] for k in ('Level 3 (Type)','Level 4 (Phase)','Level 5 (Form)','Descriptor')))
            m = next((v for k,v in (('nickel','Níquel'),('niobium','Niobio'),('chrom','Cromo'),('mangan','Manganeso'),('silic','Silicio')) if k in t), None)
        if not pais or not m: continue
        s = sitios.setdefault(x['USGS Facility ID'], dict(id=x['USGS Facility ID'], nombre=x['Facility Name'], pais=pais,
            tipo='Mina' if x['Feature Type'].startswith('Mines') else 'Planta', region=x['First-Level Administrative Division Name'] or None,
            lugar=x['Location Description'] or None, operador=x['Major Operating Company'], minerales=[], productos=[], duenos=[],
            estado='Inactiva' if x['Facility Status']=='Inactive' else 'En operación (supuesta por USGS)', anio=2024, fuente=U24, enlaces=[], lat=None, lon=None, precision=None))
        if m not in s['minerales']: s['minerales'].append(m)
        cap = x['Annual Production Capacity']
        s['productos'].append(dict(mineral=m, forma=(x['Descriptor'] or x['Level 5 (Form)'] or x['Level 3 (Type)'] or None),
            capacidad=float(cap) if cap and cap != '-999' else None, unidad=x['Capacity Unit'] if cap != '-999' else None,
            base=x['Commodity Unit'] or None, compartida=x['Shared Capacity'] != x['Global Entry']))
        for i in range(1,9):
            o, h = x[f'Equity Owner {i}'], x[f'Share of Equity Owner {i}']
            if o and not any(d['nombre']==o for d in s['duenos']): s['duenos'].append(dict(nombre=o, pct=float(h) if h not in ('','-999') else None))
        for k in ('Data Source 1','Data Source 2'):
            if x[k].startswith('http') and x[k] not in s['enlaces']: s['enlaces'].append(x[k])
    for s in sitios.values():
        k = clave(s['nombre'], GEN); mejor = None
        for o in porpais[s['pais']]:
            if not k or not o['k'] or not o['DDLAT']: continue
            i = len(k & o['k'])
            if i and (i/len(k | o['k']) >= .6 or (len(k)>1 and k <= o['k']) or (len(o['k'])>1 and o['k'] <= k)):
                j = i/len(k|o['k'])
                if not mejor or j > mejor[0]: mejor = (j,o)
        if mejor:
            o = mejor[1]; usados.add(o['FACID']); s['lat'],s['lon'] = float(o['DDLAT']),float(o['DDLONG'])
            s['precision'] = 'sitio' if o['LOCACC']=='A' else 'sitio aproximado'; continue
        reg = adm.get((ISO.get(s['pais']), norm(s['region'])))
        partes = [re.sub(r'^(city|town|near|municipality|municipio|province|district|canton|commune|salar|mina)( of| de)? ','',p.strip(),flags=re.I) for p in re.split(r'[,;]| and | near | in ', s['lugar'] or '')]
        cand = [c for p in partes if norm(p) != norm(s['region']) for c in ciudades.get((s['pais'],norm(p)),[])]
        if reg: cand = [c for c in cand if dist(reg,(c['latitude'],c['longitude'])) < 450]
        elif len(cand) > 1: cand = []
        if cand:
            c = max(cand, key=lambda c:c['population']); s['lat'],s['lon'],s['precision'] = c['latitude'],c['longitude'],'localidad'
        elif reg: s['lat'],s['lon'],s['precision'] = reg[0],reg[1],'región'
    for x in old:  # sitios que solo aparecen en la edición 2016
        m = EN.get(x['COMMODITY'].lower().strip())
        if not m or x['FACID'] in usados or not x['OPERATOR']: continue
        if norm(x['OPERATOR']) in ('na','private','unknown'): continue
        pos = (float(x['DDLAT']),float(x['DDLONG'])) if x['DDLAT'] else None
        if any(s['pais']==x['pais'] and s['anio']==2024 and (clave(s['nombre'],GEN) & x['k']) for s in sitios.values()): continue
        i = 'H-'+x['pais'][:2].upper()+'-'+'-'.join(sorted(x['k']) or [x['FACID']])
        s = sitios.setdefault(i, dict(id=i, nombre=x['LOCNAME'] or x['OPERATOR'], pais=x['pais'], tipo='Planta' if x['FACTYPE'].upper()=='P' else 'Mina',
            region=x['ADM1'] or None, lugar=x['LOCDESC'] or None, operador=x['OPERATOR'], minerales=[], productos=[], duenos=[], estado='Por revalidar (dato 2014)',
            anio=2014, fuente=U16, enlaces=[], lat=pos and pos[0], lon=pos and pos[1], precision=pos and ('sitio' if x['LOCACC']=='A' else 'sitio aproximado')))
        if m not in s['minerales']: s['minerales'].append(m)
    EMP = re.compile(r'\b(ltda|limitada|sa|s a|eireli|cooperativa|coop\w*|coo\w+|companhia|cia|mineracao|mineradora|spe|industri\w+|empreendimentos|brasil)\b')
    nat = 0; br = {}
    for f in json.load(open(F/'anm_minas_criticos_2025.geojson', encoding='utf8'))['features']:
        q = f['properties']; m = PT.get(q['Substancia'])
        if not m: continue
        if not EMP.search(norm(q['Titular'])) or re.search(r'\bme$',norm(q['Titular'])) and 'ltda' not in norm(q['Titular']): nat += 1; continue
        lon,lat = f['geometry']['coordinates']; i = 'BR-'+re.sub(r'\W','',q['Processo_ANM'])+'-'+norm(q['Nome_Mina']).replace(' ','-')
        s = br.setdefault(i, dict(id=i, nombre=q['Nome_Mina'].title() if q['Nome_Mina'].isupper() else q['Nome_Mina'], pais='Brasil', tipo='Mina', region=q['UF'], lugar=q['Municipio'].title()+', '+q['UF'],
            operador=re.sub(r'\s+',' ',q['Titular']).strip(), minerales=[], productos=[], duenos=[], estado='Con título de explotación (ANM)', anio=2025, fuente=ANM, enlaces=[],
            lat=round(lat,5), lon=round(lon,5), precision='sitio', proceso=q['Processo_ANM'], titulo=q['Documento_Legal']))
        if m not in s['minerales']: s['minerales'].append(m)
    # en Brasil manda ANM para minas; de USGS quedan plantas y minas sin otra a menos de 15 km con el mismo mineral
    out = [s for s in sitios.values() if not (s['pais']=='Brasil' and s['tipo']=='Mina' and (s['lat'] is None or any(set(s['minerales'])&set(b['minerales']) and dist((s['lat'],s['lon']),(b['lat'],b['lon']))<15 for b in br.values())))]
    return out + list(br.values()), nat

if __name__ == '__main__':
    raw = lee(sys.argv[1],'utf-8-sig'); sitios, nat = carga(raw, sys.argv[2], sys.argv[3])
    # subconjunto regional versionado, para poder regenerar sin el archivo mundial
    reg = [x for x in raw if x['Country (Short Form) or Locality'] in PAIS]
    with open(F/'usgs_instalaciones_2024_latam.csv','w',encoding='utf-8-sig',newline='') as h:
        w = csv.DictWriter(h, reg[0].keys()); w.writeheader(); w.writerows({k: 'Persona natural' if v and persona(v) else v for k,v in x.items()} for x in reg)
    for s in sitios:
        s['duenos'] = [dict(o, nombre='Persona natural') if persona(o['nombre']) else o for o in s['duenos']]
        # USGS ubica la planta de Vallenar en el mar (-50,36); se usa la ciudad
        if s['id'] == 'CHL0087': s['lat'],s['lon'],s['precision'] = -28.575,-70.76,'localidad'
        s['operador'] = ALIAS.get(s['operador'], s['operador'])
        if persona(s['operador']): s['operador'] = ''; nat += 1
        if 'generic' in s['operador'].lower() or not s['operador']: s['operador'] = None
        s['empresa'] = idemp(s['pais'], s['operador']) if s['operador'] else None
    json.dump(dict(sitios=sitios, criticos=CRIT, excluidos_persona_natural=nat), open(R/'web/data/sitios.json','w',encoding='utf8'), ensure_ascii=False, separators=(',',':'))
    C = collections.Counter
    print(len(sitios), 'sitios', len({s['empresa'] for s in sitios}), 'operadores; personas naturales excluidas', nat)
    print(C(s['pais'] for s in sitios)); print(C(s['precision'] for s in sitios)); print(C(s['anio'] for s in sitios)); print(C(m for s in sitios for m in s['minerales']))
