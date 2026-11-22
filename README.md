# alboreda.com

Web corporativa de Alboreda (Grupo Seocar, S.L.). Una sola página estática, sin dependencias ni build.

## Estructura

- `index.html` — la página entera (HTML, CSS, SVG y datos estructurados en un solo archivo)
- `404.html` — página de error con la misma estética
- `favicon.svg`, `manifest.webmanifest` — iconos y datos para navegador y móvil
- `fuentes/` — Fraunces y Karla alojadas aquí (sin Google Fonts, sin peticiones a terceros)
- `marca/` — logotipo en SVG (texto convertido a curvas) y PNG, en arena, tinta y blanco, el favicon en varios tamaños y `alboreda-og.png`, la imagen que se ve al compartir el enlace

## Cómo se edita

Todo el contenido visible está en `index.html`. Los colores se cambian en el bloque `:root` del `<style>`, al principio del archivo.

## Si cambian los datos

El CIF, la dirección y los datos registrales salen en dos sitios: en el bloque visible del final de `index.html` y en el JSON-LD del `<head>`. Hay que tocar los dos.

## Pendiente

- Dar de alta el buzón `contacto@alboreda.com`
- Actualizar la denominación social cuando se inscriba el cambio de Grupo Seocar, S.L. a Alboreda, S.L. (pie de página)
