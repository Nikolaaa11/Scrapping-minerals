# Minerales críticos de Latinoamérica

Mapa de minas y plantas de minerales críticos en 17 países: quién opera cada sitio, qué produce y cómo contactar a la empresa.

Al 22-12-2026 hay 849 sitios y 449 empresas. Se buscó el contacto de 212 empresas y se encontró al menos un canal para 169; 122 tienen correo.

## Ver en local

```bash
python3 -m http.server 8000 -d web
```

El sitio es HTML, CSS y JavaScript sin compilación. Vercel publica la carpeta `web/`.

## Idiomas

El español está en `/` y el inglés en `/en`. Los textos en inglés viven en `scripts/en.json`. `web/en.html` y `web/assets/js/en.js` se generan: no los edites a mano. Después de cambiar un texto en `web/index.html` o una nota de contacto, actualiza `en.json` y ejecuta `python3 scripts/publicar.py`; el script se detiene si falta una traducción.

## Datos

| Archivo | Contenido |
|---|---|
| `fuentes/usgs_instalaciones_2024_latam.csv` | USGS, instalaciones minerales, edición 2024 |
| `fuentes/usgs_instalaciones_lac_2016.csv` | USGS, instalaciones de Latinoamérica y el Caribe, datos de 2013 a 2015 |
| `fuentes/anm_minas_criticos_2025.geojson` | ANM Brasil, minas de minerales críticos 2025 |
| `fuentes/contactos/*.json` | Canales institucionales por empresa, cada uno con su fuente |

Para rehacer la web después de editar un contacto:

```bash
python3 scripts/publicar.py
```

`scripts/datos.py` rehace los sitios. Necesita además `cities500.json` (GeoNames) y las divisiones de primer nivel de Natural Earth.

## Materiales y ficha

`web/data/materiales.json` tiene 11 familias de materiales en español e inglés. La ficha se arma en el navegador: no se envía ni se guarda nada.

Los filtros quedan en la dirección, por ejemplo `/?mineral=Plomo&pais=Bolivia`, para compartir una vista. Los valores van siempre en español.

## Parte privada

Las pestañas Contactos, Plan y Documentos piden una clave. `api/privado.js` la comprueba y recién entonces entrega `seguro/datos.enc`, cifrado con AES-256-GCM. En Vercel van dos variables: `CLAVE` (la que escribe la persona) y `LLAVE` (64 caracteres hexadecimales). Ninguna está en este repositorio.

## Reglas

- En la parte abierta, solo canales de la empresa. Sin personas, correos nominales ni correos deducidos por patrón.
- Los titulares que son personas naturales se excluyen.
- Un sitio ubicado solo por localidad o región se dibuja como punto hueco.
- Si la empresa vendió o cerró el sitio, sus canales no se muestran.

## Límites

- No están todas las mineras. Faltan los catastros de Chile, Bolivia, Perú y Argentina, la pequeña minería y los proyectos en exploración.
- Los contactos se leyeron en resultados de un buscador, sin abrir cada página ni probarlos.
- 97 sitios vienen de datos de 2014.
- De las listas de minerales críticos se confirmaron en línea los 10 minerales que EE. UU. agregó en 2025 y la lista de India. El resto de la lista de EE. UU. y algunos minerales de la UE falta cotejarlos con el texto oficial.
