# alboreda.com

Web de Alboreda, red nacional de agentes inmobiliarios independientes (Grupo Seocar, S.L.). Estática, sin build: se publica tal cual con GitHub Pages.

**Entorno de demostración:** inmuebles, agentes y reseñas son ficticios. Todas las páginas llevan `noindex, nofollow`.

## Estructura

- `index.html` inicio · `inmuebles.html` buscador (lista y mapa) · `inmueble.html?ref=` ficha
- `agentes.html` directorio · `agente.html?id=` perfil · `delegaciones.html` · `unete.html` captación de agentes · `vender.html` · `favoritos.html` · `404.html`
- `assets/data.js` datos de demostración (generados de forma determinista) · `assets/app.js` lógica · `assets/styles.css` estilos
- `crm/` CRM interno de demostración (index, crm.js, crm-data.js, crm.css)
- `marca/`, `fuentes/`, `favicon.svg` identidad corporativa
- `robots.txt` permite rastrear para que los buscadores lean el `noindex`

## Pendiente

- `crm/` CRM de la red (demo: datos en el navegador, acceso por rol). Pasar a `crm.alboreda.com` y conectar a base de datos
- Sustituir `assets/data.js` por los datos reales del CRM cuando exista
