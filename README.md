# alboreda.com

Web de Alboreda, red nacional de agentes inmobiliarios independientes (Grupo Seocar, S.L.). Se publica con GitHub Pages. Las páginas de SEO se generan como HTML estático con un script de Node.

**La cartera es real:** los inmuebles y los agentes salen del CRM (`crm.alboreda.com`), que a su vez los lee cada noche del XML de Inmovilla. Mientras `build/config.json` tenga `"indexable": false`, todas las páginas llevan `noindex`, incluidas las legales.

## De dónde salen los datos

```
Inmovilla ──(XML diario)──▶ CRM de Alboreda ──(feed)──▶ assets/data.js ──▶ las páginas
   4:30 en el VPS              crm.alboreda.com        6:15 en GitHub Actions
```

```
node build/datos-crm.js                 # pide la cartera a CRM_FEED
node build/datos-crm.js cartera.json    # o la lee de un fichero
node build/build.js                     # rehace las páginas
```

`datos-crm.js` escribe `assets/data.js`, que **no se edita a mano**. Lo hace solo cada
madrugada el flujo `.github/workflows/actualizar-cartera.yml`, y solo publica si algo ha
cambiado. Si el CRM contesta con la cartera vacía, el flujo se para y deja la web como
estaba.

Dos cosas que conviene saber:

- **Las fotos las sirve Inmovilla** (`fotos15.apinmo.com`). Mientras dure ese contrato la
  web tira de ahí. El CRM ya guarda sitio para la copia propia de cada foto: cuando se
  descarguen al servidor, se cambia la función `img` de `datos-crm.js` y la web entera
  pasa a servirlas desde casa.
- **De los agentes solo se sabe lo que se sabe:** nombre, delegación y cuántos inmuebles
  llevan. Las reseñas, los idiomas, los años de experiencia y las operaciones cerradas
  eran datos inventados de la demostración y ya no se publican.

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

## La referencia y los dos precios

La referencia sale ahora en la foto de cada anuncio y al lado del título de la
ficha, donde se copia de un toque. Es lo que dice la gente al llamar («llamo
por el AL0123») y antes había que buscarla dentro.

Un inmueble puede estar en venta y en alquiler a la vez, o en alquiler con
opción a compra. En el CRM son las operaciones `ambas` y `opcion_compra`, y de
ahí salen dos campos:

- `ops`: en qué listados entra (`["venta","alquiler"]`).
- `precioAlquiler`: la renta, aparte del precio de venta.

La ficha es una sola —la de venta, que es la que manda— pero aparece en los
listados de las dos operaciones, con su precio en cada uno, y el título se
adapta: «Local en alquiler…» en los de alquiler y «Local en venta y
alquiler…» en la ficha. Las medias y los «desde» de cada listado se calculan
con el precio de esa operación.

El botón de compartir manda el título con la referencia dentro, para que quien
lo reciba por WhatsApp pueda decirla al llamar.

## Campos que la ficha espera del CRM

La ficha pinta cada campo solo si viene con dato, así que el CRM los puede ir
mandando poco a poco. Estos ya los manda y se publican: superficie útil,
parcela, conservación, orientación, gastos de comunidad, consumo y emisiones
del certificado, y el precio por metro.

Estos todavía no vienen, y en cuanto el feed los traiga salen solos:

| Campo del feed | Qué es | Dónde sale |
|---|---|---|
| `plantas_edificio` | plantas que tiene el edificio | Características |
| `agua_caliente` | de qué es (gas natural, eléctrica, butano) | Características |
| `tipo_suelo` | parqué, gres, tarima | Características |
| `emisiones_valor` | kg CO₂/m² año | Certificado energético |
| `video` o `video_youtube` | enlace de YouTube del inmueble | Sección «Vídeo» y etiqueta en el listado |
| `planos` | fotos de los planos, como las demás | Sección «Planos» |
| `fotos_etiquetas` | qué se ve en cada foto, en el orden de `fotos` | `alt` de la galería y pie en el lightbox |
| `resumen` | dos líneas escritas para el listado | Extracto de la tarjeta |

La vía nunca se publica: ni en el título, ni en la tarjeta, ni en la ficha. La
ubicación es parroquia y municipio, y el mapa marca una zona, no un punto.

## Otras páginas

- `inmuebles.html` buscador avanzado con filtros y mapa (`noindex`; canonical a la landing limpia)
- `inmueble.html?ref=`, `agente.html?id=`, `agentes.html`, `delegaciones.html`: redirigen a las URLs nuevas
- `unete.html`, `vender.html`, `favoritos.html`, `404.html`
- `assets/data.js` cartera real, generada (no editar) · `assets/app.js` interactividad · `assets/styles.css`
- `img/` fotos WebP propias (480/960/1600) · `fuentes/` Inter y Fraunces autoalojadas
- `crm/` CRM interno de demostración

## Pendiente

- Pasar el CRM a `crm.alboreda.com` y conectarlo a base de datos
- Sustituir `assets/data.js` por los datos reales del CRM
