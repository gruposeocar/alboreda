# alboreda.com

Web de Alboreda, red nacional de agentes inmobiliarios independientes (Grupo Seocar, S.L.). Se publica con GitHub Pages. Las páginas de SEO se generan como HTML estático con un script de Node.

**Entorno de demostración:** inmuebles, agentes y reseñas son ficticios. Mientras `build/config.json` tenga `"indexable": false`, todas las páginas llevan `noindex`.

## Generar la web

```
node build/build.js
```

Lee `assets/data.js` y `build/config.json` y escribe:

| URL | Qué es |
|---|---|
| `/pisos-en-venta/`, `/casas-en-alquiler/`, `/locales-en-venta/`, `/terrenos-en-venta/`, `/garajes-en-alquiler/`… | Portada de cada tipo y operación |
| `/pisos-en-venta/provincia-a-coruna/` | Provincia (si tiene 2 o más ciudades) |
| `/pisos-en-venta/ferrol/` | Ciudad: anuncios, precios medios, barrios, FAQ, oficina, enlaces relacionados |
| `/pisos-en-venta/ferrol/canido/` | Barrio (con 3 o más anuncios) |
| `…/pagina-2/` | Paginación indexable |
| `/inmueble/{slug}-{ref}/` | Ficha. Los vendidos/alquilados quedan con aviso, `noindex, follow` y alternativas |
| `/agentes/` y `/agentes/{slug}/` | Directorio y perfiles de agente |
| `/inmobiliaria/{oficina}/` (p. ej. `/inmobiliaria/ferrolterra/`) | Página de cada oficina con el nombre de la delegación: dirección, teléfono, horario, mapa, equipo, reseñas, schema `RealEstateAgent`. Es la URL que va en Google Business Profile |
| `/inmobiliaria/{ciudad}/` | «Inmobiliaria en Narón»: página local de cada ciudad, enlazada a su oficina |
| `sitemap.xml` (+ `sitemap-paginas`, `-zonas`, `-inmuebles`, `-agentes`) | Solo URLs indexables |

También reescribe la cabecera, el pie, `robots` y `canonical` de las páginas raíz y pinta la portada.

**Para indexar:** poner `"indexable": true` en `build/config.json`, volver a generar y publicar. Las páginas con menos de `minimoIndexable` anuncios quedan en `noindex, follow`.

## Otras páginas

- `inmuebles.html` buscador avanzado con filtros y mapa (`noindex`; canonical a la landing limpia)
- `inmueble.html?ref=`, `agente.html?id=`, `agentes.html`, `delegaciones.html`: redirigen a las URLs nuevas
- `unete.html`, `vender.html`, `favoritos.html`, `404.html`
- `assets/data.js` datos de demostración · `assets/app.js` interactividad · `assets/styles.css`
- `img/` fotos WebP propias (480/960/1600) · `fuentes/` Inter y Fraunces autoalojadas
- `crm/` CRM interno de demostración

## Pendiente

- Pasar el CRM a `crm.alboreda.com` y conectarlo a base de datos
- Sustituir `assets/data.js` por los datos reales del CRM
