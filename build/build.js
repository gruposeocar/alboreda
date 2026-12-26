#!/usr/bin/env node
/* Alboreda — generador de páginas estáticas para SEO.
   Uso:  node build/build.js
   Lee assets/data.js y build/config.json y escribe:
   - /{pisos|casas|locales|terrenos|garajes}-en-{venta|alquiler}/[provincia-x/|ciudad/[barrio/]][pagina-n/]
   - /inmueble/{slug}/            fichas
   - /agentes/ y /agentes/{slug}/  directorio y perfiles
   - /inmobiliaria/ y /inmobiliaria/{ciudad}/  oficinas y páginas locales
   - cabecera/pie/robots/canonical de las páginas raíz, sitemaps y robots.txt */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
global.window = {};
require(path.join(ROOT, 'assets', 'data.js'));
const D = global.window.ALBOREDA;
const SITE = CFG.site.replace(/\/$/, '');
const HOY = '2026-12-03';
const NOINDEX = 'noindex, nofollow, noarchive';
function robots(indexable) { return !CFG.indexable ? NOINDEX : indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow'; }

// ---------------- utilidades ----------------
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => Math.round(n).toLocaleString('es-ES') + ' €';
const num = n => Number(n).toLocaleString('es-ES');
// [ciudad, slug, provincia] para el buscador del navegador (portada y landings)
const ciudadesJS = () => D.ciudades.map(c => [c.ciudad, c.slug, c.provincia]);
const slug = D.slugify;
const img = (id, w) => D.img(id, w);
const srcset = id => `${img(id, 480)} 480w, ${img(id, 960)} 960w`;
// Nada de AVIF: el CRM solo guarda webp, y como responde 200 a cualquier ruta
// que no existe, el navegador se quedaba con el AVIF, recibía una página HTML
// en lugar de una imagen y no enseñaba ni una sola foto.
// <picture> con AVIF delante: ~30% menos de bytes en los navegadores que lo soportan
function picture(id, attrs, sizes, w, h) {
  return `<picture><img ${attrs} src="${img(id, 480)}" srcset="${srcset(id)}" sizes="${sizes}" width="${w}" height="${h}"></picture>`;
}
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const plural = (n, s, p) => n === 1 ? s : p;
function antiguedad(fecha) {
  const d = Math.round((new Date(HOY) - new Date(fecha)) / 86400000);
  if (d <= 1) return 'hoy';
  if (d < 14) return 'hace ' + d + ' días';
  if (d < 60) return 'hace ' + Math.round(d / 7) + ' semanas';
  return 'hace ' + Math.round(d / 30) + ' meses';
}
function stars(v) { const f = Math.round(v); return '★★★★★'.slice(0, f) + '☆☆☆☆☆'.slice(0, 5 - f); }
const AG = {}; D.agentes.forEach(a => { AG[a.id] = a; });
const DEL = {}; D.delegaciones.forEach(d => { DEL[d.id] = d; });
const DEL_DE_CIUDAD = {}; D.delegaciones.forEach(d => (d.atiende || d.ciudades).forEach(c => { DEL_DE_CIUDAD[c] = d; }));
// Delegación de un inmueble. No todos están a nombre de una persona: algunos van
// a nombre de la propia agencia, así que se cae a la delegación de la ciudad.
const delDe = p => DEL[AG[p.agente]?.delegacion] || DEL_DE_CIUDAD[p.ciudad] || D.delegaciones[0];
const CIUDAD = {}; D.ciudades.forEach(c => { CIUDAD[c.ciudad] = c; });
// Oficina = nombre de la delegación (/inmobiliaria/ferrolterra/); página local = ciudad (/inmobiliaria/naron/)
const ofiUrl = d => '/inmobiliaria/' + slug(d.nombre.replace(' · Sede central', '')) + '/';
const cityUrl = c => {
  const d = DEL_DE_CIUDAD[c];
  if (!d) return '/inmobiliaria/' + slug(c) + '/';
  return slug(c) === ofiUrl(d).split('/')[2] ? ofiUrl(d) : '/inmobiliaria/' + slug(c) + '/';
};
const disp = D.inmuebles.filter(p => p.estado === 'Disponible');
// Los tipos que de verdad hay publicados ahora mismo, para no ofrecer en los
// buscadores tipologías con cero anuncios.
const TIPOS_EN_CARTERA = new Set(disp.map(p => p.tipo));
const written = [];
const sitemap = { paginas: [], zonas: [], inmuebles: [], agentes: [] };

function write(urlPath, html) {
  const file = path.join(ROOT, urlPath.replace(/^\//, ''), urlPath.endsWith('/') ? 'index.html' : '');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  written.push(urlPath);
}
function rmrf(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); }
function delNombre(d) { return d.nombre.replace(' · Sede central', ''); }
// Las delegaciones no tienen oficina de cara al público: ni dirección ni mapa.
// El teléfono y el horario son los mismos para todas (build/config.json).
function delMarca(d) { return 'Alboreda Inmobiliaria ' + delNombre(d); }
const TEL = CFG.telefono || '', HORARIO_TXT = CFG.horario || '';

// ---------------- categorías ----------------
const OPS = { venta: { slug: 'en-venta', txt: 'en venta' }, alquiler: { slug: 'en-alquiler', txt: 'en alquiler' } };
const CATS = [
  { key: 'pisos', tipos: ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft'], sing: 'piso', pl: 'pisos', Pl: 'Pisos', core: true, ops: ['venta', 'alquiler'] },
  { key: 'casas', tipos: ['Casa', 'Casa adosada', 'Chalet', 'Villa de lujo', 'Casa rural'], sing: 'casa', pl: 'casas', Pl: 'Casas', core: true, ops: ['venta', 'alquiler'] },
  { key: 'oficinas', tipos: ['Oficina'], sing: 'oficina', pl: 'oficinas', Pl: 'Oficinas', ops: ['venta', 'alquiler'] },
  { key: 'locales', tipos: ['Local', 'Nave'], sing: 'local', pl: 'locales y naves', Pl: 'Locales o naves', ops: ['venta', 'alquiler'] },
  { key: 'terrenos', tipos: ['Solar', 'Terreno urbano', 'Terreno rústico'], sing: 'terreno', pl: 'terrenos', Pl: 'Terrenos', ops: ['venta', 'alquiler'] },
  { key: 'garajes', tipos: ['Garaje'], sing: 'garaje', pl: 'garajes', Pl: 'Garajes', ops: ['venta', 'alquiler'] },
  { key: 'trasteros', tipos: ['Trastero'], sing: 'trastero', pl: 'trasteros', Pl: 'Trasteros', ops: ['venta', 'alquiler'] },
  { key: 'edificios', tipos: ['Edificio', 'Hotel', 'Hostal'], sing: 'edificio', pl: 'edificios', Pl: 'Edificios', ops: ['venta'] }
];
// Si Inmovilla estrena un tipo que no está en la tabla, cae en «casas» antes
// que tumbar la generación entera de la web.
const catDeTipo = t => CATS.find(c => c.tipos.includes(t)) || CATS[1];
const base = (cat, op) => `/${cat.key}-${OPS[op].slug}/`;
const nombreL = (cat, op, lugar) => `${cat.Pl} ${OPS[op].txt} en ${lugar}`;
const provSlug = p => 'provincia-' + slug(p);
const provCiudades = {}; D.ciudades.forEach(c => { (provCiudades[c.provincia] = provCiudades[c.provincia] || []).push(c); });
const provConPagina = p => provCiudades[p].length >= 2;

// Plan de páginas de zona: clave -> lista
const ZONAS = new Map();
function zkey(cat, op, ciudad, zona) { return [cat.key, op, ciudad || '', zona || ''].join('|'); }
CATS.forEach(cat => cat.ops.forEach(op => {
  const all = disp.filter(p => esOp(p, op) && cat.tipos.includes(p.tipo));
  D.ciudades.forEach(c => {
    const l = all.filter(p => p.ciudad === c.ciudad);
    // sin anuncios no se genera la página: nada de páginas vacías
    if (l.length >= (CFG.minimoGenerar || 1)) ZONAS.set(zkey(cat, op, c.ciudad), l);
    const porZona = {}; l.forEach(p => { (porZona[p.zona] = porZona[p.zona] || []).push(p); });
    Object.keys(porZona).forEach(z => { if (porZona[z].length >= CFG.minimoBarrio) ZONAS.set(zkey(cat, op, c.ciudad, z), porZona[z]); });
  });
}));
const urlCiudad = (cat, op, ciudad) => ZONAS.has(zkey(cat, op, ciudad)) ? base(cat, op) + slug(ciudad) + '/' : null;
const urlBarrio = (cat, op, ciudad, zona) => ZONAS.has(zkey(cat, op, ciudad, zona)) ? base(cat, op) + slug(ciudad) + '/' + slug(zona) + '/' : null;
const countCiudad = (cat, op, ciudad) => (ZONAS.get(zkey(cat, op, ciudad)) || []).length;

// ---------------- componentes HTML ----------------
const LOGO = '';
function header(active) {
  // El menu de arriba es para lo que viene a hacer la gente: comprar, alquilar
  // o vender. Las delegaciones siguen teniendo su pagina y su sitio en el pie,
  // pero no se llevan un cuarto de la barra.
  const links = [['/comprar/', 'Comprar', 'comprar'], ['/alquilar/', 'Alquilar', 'alquilar'], ['/vender.html', 'Vender', 'vender']];
  return '<header class="site"><div class="wrap"><a class="logo" href="/">' + LOGO + '<span>Alboreda</span></a>' +
    '<nav class="main" aria-label="Principal">' + links.map(l => `<a href="${l[0]}"${l[2] === active ? ' class="on" aria-current="page"' : ''}>${l[1]}</a>`).join('') + '</nav>' +
    '<div class="head-cta"><a class="link" href="/favoritos.html">♡ Favoritos</a><a class="btn sm alerta-cta" href="/alertas.html"><span class="pulso" aria-hidden="true"></span>Crear alerta</a><a class="btn sm ghost" href="/vender.html">Valora tu casa</a></div>' +
    '<button class="burger" aria-label="Menú">☰</button></div></header>';
}
// Lo que una persona llama «vivienda». Los portadas de comprar y alquilar
// enseñan solo esto: quien busca local, garaje o terreno lo pide en el buscador,
// pero a quien busca casa no se le puede llenar la portada de bajos comerciales.
const VIVIENDA = /^(piso|casa|chalet|apartamento|[áa]tico|d[úu]plex|estudio|loft|bungalow|villa|casa adosada|casa rural|casa pareada|[áa]tico d[úu]plex|villa de lujo|masia|caser[íi]o|finca r[úu]stica con casa)/i;
const esVivienda = p => VIVIENDA.test(String(p.tipo || '').trim());

function footer() {
  const top = (cat, op) => D.ciudades.map(c => ({ c, n: countCiudad(cat, op, c.ciudad) })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 8)
    .map(x => `<a href="${urlCiudad(cat, op, x.c.ciudad)}">${esc(cat.Pl)} ${OPS[op].txt} en ${esc(x.c.ciudad)}</a>`).join('');
  const P = CATS[0], C = CATS[1];
  return '<footer class="site"><div class="wrap">' +
    '<div class="cols seo-cols"><div><h4>Pisos en venta</h4>' + top(P, 'venta') + '</div><div><h4>Pisos en alquiler</h4>' + top(P, 'alquiler') + '</div><div><h4>Casas en venta</h4>' + top(C, 'venta') + '</div>' +
    '<div><h4>Inmobiliarias</h4>' + D.delegaciones.slice(0, 8).map(d => `<a href="${cityUrl(d.ciudad)}">Inmobiliaria en ${esc(d.ciudad)}</a>`).join('') + '<a href="/inmobiliaria/">Todas las oficinas →</a></div></div>' +
    '<div class="cols"><div><a class="logo" href="/" style="color:#fff">' + LOGO + '<span>Alboreda</span></a><p style="margin-top:14px;max-width:320px">Donde empieza tu casa. Compramos, vendemos y alquilamos vivienda en toda España, con delegaciones propias y la misma forma de trabajar en todas ellas.</p></div>' +
    '<div><h4>Compradores</h4><a href="/pisos-en-venta/">Pisos en venta</a><a href="/casas-en-venta/">Casas en venta</a><a href="/pisos-en-alquiler/">Pisos en alquiler</a><a href="/locales-en-venta/">Locales y oficinas</a><a href="/inmuebles.html">Buscador avanzado</a><a href="/precio-vivienda/">Precio de la vivienda</a><a href="/alertas.html">Crear una alerta</a></div>' +
    '<div><h4>Propietarios y agentes</h4><a href="/vender.html">Vender con Alboreda</a><a href="/vender.html#valoracion">Valoración gratuita</a><a href="/agentes/">Encuentra tu agente</a><a href="/unete.html">Únete como agente</a></div>' +
    '<div><h4>Alboreda</h4><a href="/guias/">Guías</a><a href="/inmobiliaria/">Oficinas y delegaciones</a><a href="/favoritos.html">Mis favoritos</a><a href="https://alborcollection.com/">Albor Collection · propiedades singulares</a><a href="/sitemap.xml">Mapa del sitio</a></div></div>' +
    '<div class="legal"><span>© 2026 Alboreda · Grupo Seocar, S.L. · NIF B70592050 · Praza das Atochas 10, 15001 A Coruña</span>' +
    '<span><a href="/aviso-legal/">Aviso legal</a> · <a href="/privacidad/">Privacidad</a> · <a href="/cookies/">Cookies</a></span></div></div></footer>';
}
function av(a, cls) { return `<span class="av ${cls || ''}" style="background:${a.color}">${esc(a.iniciales)}${a.verificado ? '<i class="ver" title="Agente verificado">✓</i>' : ''}</span>`; }
// La superficie que cuenta no es la misma en todos los tipos: en un solar o un
// terreno lo que se vende es la parcela, y los metros construidos vienen vacíos.
// Cogerlos sin mirar dejaba «0 m²» en la ficha y, al dividir el precio entre
// cero, un «∞ €/m²» en el precio por metro.
const esSuelo = p => /^(Solar|Terreno )/.test(p.tipo);
// Inmovilla manda «Ninguno» cuando no tiene el dato de conservación: 45 de los
// 199 inmuebles vienen así, y publicarlo tal cual no dice nada a nadie.
const conservacionTxt = p => /^(ninguno|no indicado|sin especificar)$/i.test(String(p.conservacion || '').trim()) ? '' : String(p.conservacion || '').trim();
const supDe = p => (esSuelo(p) ? (p.mParcela || p.m2) : (p.m2 || p.mParcela)) || null;
const supEtiqueta = p => esSuelo(p) ? 'Superficie parcela' : 'Construidos';
const precioM2 = p => { const s = supDe(p); return s && p.precio ? p.precio / s : null; };
function feats(p) {
  const f = [];
  if (p.hab) f.push(`<span>${p.hab} hab.</span>`);
  if (p.banos) f.push(`<span>${p.banos} baño${p.banos > 1 ? 's' : ''}</span>`);
  const sup = supDe(p);
  if (sup) f.push(`<span>${num(sup)} m²</span>`);
  if (!esSuelo(p) && p.mParcela) f.push(`<span>parcela de ${num(p.mParcela)} m²</span>`);
  // Planta, exterior y ascensor en una sola línea, como en los portales: «2ª
  // planta exterior con ascensor» se lee de un vistazo. El ascensor decide si
  // alguien entra a ver un tercero o pasa de largo, así que se dice aquí y no
  // solo dentro de la ficha; en una planta alta, que no lo haya también es
  // información. Interior no se dice nunca: el CRM solo marca los exteriores,
  // así que la ausencia de la marca no significa que dé a un patio.
  if (p.planta != null) {
    const partes = [p.planta === 0 ? 'Bajo' : p.planta + 'ª planta'];
    if (p.exterior) partes.push('exterior');
    if (p.ascensor) partes.push('con ascensor');
    else if (p.planta >= 2) partes.push('sin ascensor');
    f.push(`<span>${partes.join(' ')}</span>`);
  } else {
    if (p.exterior) f.push('<span>Exterior</span>');
    if (p.ascensor) f.push('<span>Ascensor</span>');
  }
  if (p.garaje) f.push('<span>Garaje incluido</span>');
  const pm2 = esOp(p, 'venta') && p.tipo !== 'Garaje' ? precioM2(p) : null;
  if (pm2) f.push(`<span>${eur(pm2)}/m²</span>`);
  return f.join('');
}
/* Las bandas de la esquina de la foto. El CRM dice cuál toca; aquí solo se
   pinta. Van cruzadas sobre la esquina para que se vean de un vistazo en un
   listado de veinte fotos. */
const TXT_BANDA = {
  novedad: 'Novedad', exclusiva: 'Exclusiva', reservado: 'Reservado',
  vendido: 'Vendido', alquilado: 'Alquilado', traspasado: 'Traspasado'
};
function banda(p) {
  if (!p.banda) return '';
  return `<span class="banda b-${p.banda}">${TXT_BANDA[p.banda] || ''}</span>`;
}
function badges(p) {
  const b = [];
  if (p.video) b.push('<span class="tag dark vid">▶ Vídeo</span>');
  return b.join('');
}
// Un inmueble puede estar en venta y en alquiler a la vez: entra en los
// listados de las dos, y en cada uno enseña el precio que toca.
function esOp(p, op) { return (p.ops || [p.op]).includes(op); }
const precioVenta = p => eur(p.precio);
const precioRenta = p => eur(p.precioAlquiler || p.precio) + '<small>/mes</small>';
function precioTxt(p, op) {
  const ops = p.ops || [p.op];
  if (op && ops.includes(op)) return op === 'alquiler' ? precioRenta(p) : precioVenta(p);
  // Sin contexto —en la ficha— salen los dos, que es lo que hay que ver.
  if (ops.length > 1) return precioVenta(p) + '<span class="o-sep">o</span>' + precioRenta(p);
  return ops[0] === 'alquiler' ? precioRenta(p) : precioVenta(p);
}
// La referencia, bien visible: es lo que dice la gente por teléfono.
const refTag = p => `<span class="ref-tag">Ref. ${esc(p.ref)}</span>`;
// El título viene del CRM con una operación dentro («Local en venta en…»).
// Si el inmueble está en las dos, en cada listado se dice la que toca, y en la
// ficha las dos: si no, el de alquiler aparecía anunciado como venta.
function tituloPara(p, op) {
  const ops = p.ops || [p.op];
  if (ops.length < 2) return p.titulo;
  const cual = op === 'alquiler' ? 'en alquiler' : op === 'venta' ? 'en venta' : 'en venta y alquiler';
  return /\ben (venta|alquiler)\b/i.test(p.titulo)
    ? p.titulo.replace(/\ben (venta|alquiler)\b/i, cual)
    : p.titulo;
}
const altTxt = (p, i) => `${p.tipo} ${OPS[p.op].txt} en ${p.zona}, ${p.ciudad}${i ? ' – foto ' + (i + 1) : ''}`;
const favBtn = p => `<button class="fav" data-ref="${p.ref}" data-precio="${p.precio}" aria-label="Guardar en favoritos">♡</button>`;
// Cuántas fotos hay y si hay vídeo: las dos cosas se miran antes de entrar.
const fotoCount = p => p.fotos.length > 1 ? `<span class="tag dark count">📷 ${p.fotos.length}</span>` : '';
const vidTag = p => p.video ? '<span class="tag dark vid">▶ Vídeo</span>' : '';
// Las dos primeras frases del anuncio, que es lo que enseñan los portales en el
// listado. Cuando el CRM traiga el resumen escrito con IA se usa ese.
const extracto = p => esc(p.resumen || p.descripcion.slice(0, 2).join(' '));
function pcard(p, op) {
  const d = delDe(p);
  return `<article class="pcard">${favBtn(p)}<a href="${p.url}" class="ph">${picture(p.fotos[0], `loading="lazy" decoding="async" alt="${esc(altTxt(p))}"`, '(max-width:600px) 100vw, 300px', 480, 360)}<div class="badges">${badges(p)}${vidTag(p)}</div>${banda(p)}${refTag(p)}${fotoCount(p)}</a>` +
    `<div class="bd"><div class="price">${precioTxt(p, op)}${p.bajada ? `<span class="drop">↓ ${eur(p.bajada)}</span>` : ''}</div><h3><a href="${p.url}">${esc(tituloPara(p, op))}</a></h3><div class="feats">${feats(p)}</div>` +
    `<p class="ex">${extracto(p)}</p>` +
    `<div class="agent-mini"><div><a href="${ofiUrl(d)}"><b>${esc(delMarca(d))}</b></a></div></div></div></article>`;
}
function lcard(p, eager, op) {
  const d = delDe(p);
  return `<article class="lcard">${favBtn(p)}<a href="${p.url}" class="ph">${picture(p.fotos[0], `${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" alt="${esc(altTxt(p))}"`, '(max-width:900px) 100vw, 330px', 480, 360)}<div class="badges">${badges(p)}${vidTag(p)}</div>${banda(p)}${refTag(p)}${fotoCount(p)}</a>` +
    `<div class="bd"><div class="price">${precioTxt(p, op)}${p.bajada ? `<span class="drop">↓ ${eur(p.bajada)}</span>` : ''}</div><h3><a href="${p.url}">${esc(tituloPara(p, op))}</a></h3><div class="feats">${feats(p)}</div>` +
    `<p class="ex">${extracto(p)}</p>` +
    `<div class="foot"><div class="agent-mini" style="border:0;padding:0;margin:0"><div><a href="${ofiUrl(d)}"><b>${esc(delMarca(d))}</b></a></div></div><a class="btn sm ghost" href="${p.url}#contacto">Contactar</a></div></div></article>`;
}
function acard(a) {
  const d = DEL[a.delegacion];
  return `<a class="acard" href="${a.url}"><div class="top">${av(a, 'lg')}<div><h3>${esc(a.nombre + ' ' + a.apellidos)}</h3><div class="role">${esc(a.nivel)} · ${esc(a.ciudad)}</div>` +
    `</div></div>` +
    (a.especialidades?.length ? `<div class="chips">${a.especialidades.map(e => `<span class="chip">${esc(e)}</span>`).join('')}</div>` : '') +
    // Sin el recuento de cartera: a quien busca casa no le dice nada cuántos
    // inmuebles lleva un agente, y comparar a unos con otros por ese número
    // tampoco ayuda a elegir.
    '' +
    `<div class="small muted">${esc(delMarca(d))}</div></a>`;
}
function crumbsHTML(items) {
  return '<nav class="crumbs" aria-label="Migas de pan">' + items.map((it, i) => i < items.length - 1 ? `<a href="${it[1]}">${esc(it[0])}</a>` : `<span aria-current="page">${esc(it[0])}</span>`).join(' › ') + '</nav>';
}
function crumbsLD(items) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: SITE + (it[1] || '') })) };
}
function faqHTML(faq) { return faq.length ? '<div class="faq">' + faq.map((f, i) => `<details${i ? '' : ' open'}><summary>${esc(f[0])}</summary><p>${f[1]}</p></details>`).join('') + '</div>' : ''; }
function faqLD(faq) { return faq.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1].replace(/<[^>]+>/g, '') } })) } : null; }
const ORG = { '@context': 'https://schema.org', '@type': 'Organization', '@id': SITE + '/#organizacion', name: 'Alboreda', legalName: 'Grupo Seocar, S.L.', url: SITE + '/', logo: SITE + '/marca/alboreda-logo-tinta-600.png', address: { '@type': 'PostalAddress', streetAddress: 'Praza das Atochas 10, bajo', postalCode: '15001', addressLocality: 'A Coruña', addressRegion: 'Galicia', addressCountry: 'ES' }, email: 'contacto@alboreda.com' };

function page(o) {
  const ld = (o.ld || []).filter(Boolean).map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n');
  const ogImg = o.ogImage ? SITE + o.ogImage : SITE + '/marca/alboreda-og.png';
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<meta name="robots" content="${o.robots}">
${o.canonical === false ? '' : `<link rel="canonical" href="${SITE}${o.canonical || o.path}">`}
${o.prev ? `<link rel="prev" href="${SITE}${o.prev}">` : ''}${o.next ? `<link rel="next" href="${SITE}${o.next}">` : ''}
<meta name="theme-color" content="#0b1220">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">
<link rel="icon" href="/marca/favicon-32.png?v=2" sizes="32x32">
<link rel="apple-touch-icon" href="/marca/apple-touch-icon.png?v=2">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:type" content="${o.ogType || 'website'}">
<meta property="og:site_name" content="Alboreda">
<meta property="og:locale" content="es_ES">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${SITE}${o.canonical || o.path}">
<meta property="og:image" content="${ogImg}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fuentes/inter-var-latin.woff2" as="font" type="font/woff2" crossorigin>
${o.preload ? `<link rel="preload" as="image" href="${o.preload}" fetchpriority="high">` : ''}
${cssTag()}
<script src="/assets/app.js" defer></script>
${ld}
</head>
<body data-page="${o.pageType || 'static'}">
${o.pageType === 'landing' ? `<script>window.ALB_CIUDADES=${JSON.stringify(ciudadesJS())};</script>` : ''}
${header(o.nav || '')}
${o.body}
${footer()}
</body>
</html>
`;
}

// Buscador de la portada, reutilizado en las landings con el tipo, la operación
// y el lugar ya puestos. Las zonas se bajan al pie: arriba van los anuncios y el
// filtro, como en los portales (Diego, 04/12/2026).
const PRECIOS = { venta: [100000, 150000, 200000, 300000, 500000, 1000000], alquiler: [500, 700, 900, 1200, 1800, 3000] };
const TIPO_DE_CAT = { pisos: 'Piso', casas: 'Casa', locales: 'Local', garajes: 'Garaje' };
function buscadorHTML(cat, op, c, level) {
  const lugar = level === 'hub' ? '' : level === 'prov' ? c.provincia : c.ciudad;
  const tipoSel = TIPO_DE_CAT[cat.key] || '';
  const ops = [['venta', 'Comprar'], ['alquiler', 'Alquilar']];
  const SECCIONES = [
    ['viviendas', 'Viviendas', ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft', 'Casa', 'Casa adosada', 'Chalet', 'Villa de lujo']],
    ['locales', 'Locales o naves', ['Local', 'Nave']],
    ['oficinas', 'Oficinas', ['Oficina']],
    ['terrenos', 'Terrenos', ['Solar', 'Terreno urbano', 'Terreno rústico']],
    ['garajes', 'Garajes', ['Garaje']],
    ['trasteros', 'Trasteros', ['Trastero']],
    ['edificios', 'Edificios', ['Edificio', 'Hotel', 'Hostal']]
  ];
  const secActual = (SECCIONES.find(s => s[2].includes(tipoSel)) || SECCIONES.find(s => s[2].some(t => cat.tipos.includes(t))) || SECCIONES[0])[0];
  // Oficinas, trasteros y edificios salían en el desplegable sin tener ni un
  // inmueble publicado: quien los elegía se encontraba un listado vacío. Solo
  // se ofrece lo que hay en cartera (y la sección en la que se está, siempre).
  const CON_CARTERA = SECCIONES.filter(sec => sec[0] === secActual || sec[2].some(t => TIPOS_EN_CARTERA.has(t)));
  return `<div class="searchbox landing-search">
<div class="tabs">${ops.map(([o, t]) => `<button class="${o === op ? 'on' : ''}" data-op="${o}">${t}</button>`).join('')}<a class="btn sm ghost" style="margin-left:auto" href="/inmuebles.html?op=${op}&amp;tipo=${tipoSel ? encodeURIComponent(tipoSel) : 'cat:' + secActual}" rel="nofollow">Más filtros y mapa</a></div>
<form id="home-search">
<div class="field"><label>Dónde</label><input id="hs-q" list="ciudades-dl" placeholder="Ciudad, provincia o barrio" value="${esc(lugar)}"><datalist id="ciudades-dl"></datalist></div>
<div class="field"><label>Qué buscas</label><select id="hs-tipo">${CON_CARTERA.map(s =>
    `<option value="cat:${s[0]}"${s[0] === secActual ? ' selected' : ''}>${s[1]}</option>`).join('')}</select></div>
<div class="field"><label>Precio desde</label><input id="hs-min" type="text" inputmode="numeric" placeholder="${op === 'alquiler' ? '400 €' : '50.000 €'}"></div>
<div class="field"><label>Precio hasta</label><input id="hs-max" type="text" inputmode="numeric" placeholder="${op === 'alquiler' ? '900 €' : '250.000 €'}"></div>
<button class="btn" style="padding:0 28px">Buscar</button>
</form></div>`;
}

// ---------------- textos locales ----------------
const CITY_INFO = {
  'ferrol': 'Ferrol, en el norte de la provincia de A Coruña, combina el casco histórico de A Magdalena —con su trazado ilustrado en cuadrícula— con barrios residenciales como Caranza o Esteiro y la zona marinera de Canido. La cercanía de la ría, el puerto y los astilleros marcan una demanda estable tanto de compra como de alquiler.',
  'naron': 'Narón, pegado a Ferrol y unido a él sin solución de continuidad, es el municipio de la comarca que más ha crecido en las últimas décadas. Barrios como O Alto, Piñeiros o Santa Cecilia concentran vivienda más reciente, con garaje y ascensor, mientras que en Xuvia y O Val abundan las casas con finca.',
  'pontedeume': 'Pontedeume, en la desembocadura del río Eume y a las puertas de las Fragas do Eume, conserva un casco antiguo medieval de calles estrechas junto a urbanizaciones más recientes. Es una de las villas más buscadas de Ferrolterra para primera y segunda residencia.',
  'a-coruna': 'A Coruña reúne algunos de los barrios con más demanda de Galicia: el Ensanche y la Ciudad Vieja en el centro, Riazor y Los Rosales junto al mar, y zonas como Matogrande u Os Mallos con vivienda más asequible y bien comunicada.',
  'santiago-de-compostela': 'Santiago de Compostela combina un casco histórico patrimonio de la humanidad con barrios como el Ensanche, Conxo o Santa Marta, muy demandados por familias, profesores y estudiantes. El alquiler tiene mucha rotación por la universidad.',
  'vigo': 'Vigo es la mayor ciudad de Galicia. El Centro y el Areal concentran la vivienda más cotizada, mientras que Bouzas, Teis o Navia ofrecen más metros por el mismo precio, y Samil atrae a quien busca vivir cerca de la playa.',
  'lugo': 'Lugo, ciudad amurallada, ofrece uno de los precios por metro cuadrado más contenidos entre las capitales gallegas. El centro intramuros y A Residencia son las zonas con más movimiento.'
};
function introCiudad(c, cat, op, list) {
  if (CITY_INFO[slug(c.ciudad)]) return CITY_INFO[slug(c.ciudad)];
  const zs = [...new Set(list.map(p => p.zona))].slice(0, 4);
  return `${c.ciudad} (${c.provincia}) es una de las zonas en las que trabaja la delegación ${delNombre(DEL_DE_CIUDAD[c.ciudad])} de Alboreda.` + (zs.length ? ` Ahora mismo hay ${cat.pl} ${OPS[op].txt} en barrios como ${zs.join(', ').replace(/, ([^,]*)$/, ' y $1')}.` : '');
}

function statsDe(list, op) {
  // El precio que cuenta es el de la operación del listado: en «pisos en
  // alquiler» no puede colarse el precio de venta de uno que está en las dos.
  const pre = p => op === 'alquiler' ? (p.precioAlquiler || p.precio) : p.precio;
  // La superficie que cuenta según el tipo, que en terrenos es la parcela: con
  // los construidos a secas, las tablas de los listados de suelo daban
  // «Superficie media 0 m²» y «0 €/m²».
  const sups = list.map(supDe).filter(Boolean);
  const ppm = list.map(p => { const sp = supDe(p); return sp ? pre(p) / sp : null; }).filter(Boolean);
  return { n: list.length, medio: avg(list.map(pre)), min: list.length ? Math.min(...list.map(pre)) : 0, max: list.length ? Math.max(...list.map(pre)) : 0, ppm: avg(ppm), m2: avg(sups), garaje: list.filter(p => p.garaje).length, ascensor: list.filter(p => p.ascensor).length, terraza: list.filter(p => p.terraza).length };
}
const ppmTxt = (v, op) => op === 'alquiler' ? v.toFixed(1).replace('.', ',') + ' €/m² al mes' : num(Math.round(v)) + ' €/m²';

// ---------------- páginas de zona ----------------
function landingPages(cat, op, level, c, zona, list, crumbs) {
  const lugar = level === 'hub' ? 'España' : level === 'prov' ? 'la provincia de ' + c.provincia : level === 'barrio' ? `${zona}, ${c.ciudad}` : c.ciudad;
  const lugarCorto = level === 'barrio' ? zona + ' (' + c.ciudad + ')' : level === 'prov' ? c.provincia : level === 'hub' ? 'España' : c.ciudad;
  const h1 = nombreL(cat, op, lugar);
  const rootPath = level === 'hub' ? base(cat, op) : level === 'prov' ? base(cat, op) + provSlug(c.provincia) + '/' : level === 'ciudad' ? base(cat, op) + slug(c.ciudad) + '/' : base(cat, op) + slug(c.ciudad) + '/' + slug(zona) + '/';
  const sorted = list.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  const pages = Math.max(1, Math.ceil(sorted.length / CFG.porPagina));
  const S = statsDe(list, op);
  const del = c ? DEL_DE_CIUDAD[c.ciudad] : null;
  const indexable = list.length >= CFG.minimoIndexable;
  // zona con poco stock: se genera, pero no entra en el índice y se ofrece la zona de arriba
  const arriba = level === 'barrio' ? [[`${cat.Pl} ${OPS[op].txt} en ${c.ciudad}`, urlCiudad(cat, op, c.ciudad)]]
    : level === 'ciudad' ? [[`${cat.Pl} ${OPS[op].txt} en ${c.provincia}`, provConPagina(c.provincia) ? base(cat, op) + provSlug(c.provincia) + '/' : null], [`${cat.Pl} ${OPS[op].txt} en toda España`, base(cat, op)]]
    : level === 'prov' ? [[`${cat.Pl} ${OPS[op].txt} en toda España`, base(cat, op)]] : [];
  const pocoStock = !indexable && list.length ? `<p class="aviso-pocos">Por ahora solo tenemos ${list.length} ${plural(list.length, 'anuncio', 'anuncios')} de ${esc(cat.pl)} ${OPS[op].txt} en ${esc(lugarCorto)}. ` +
    arriba.filter(x => x[1]).map(x => `<a href="${x[1]}">${esc(x[0])}</a>`).join(' · ') + '</p>' : '';

  // enlaces de navegación entre tipos (misma ciudad)
  const otrasBusquedas = level === 'ciudad' || level === 'barrio' ? CATS.flatMap(k => k.ops.map(o => [k, o])).map(([k, o]) => {
    const u = level === 'barrio' ? (urlBarrio(k, o, c.ciudad, zona) || urlCiudad(k, o, c.ciudad)) : urlCiudad(k, o, c.ciudad);
    if (!u || (k === cat && o === op)) return '';
    return `<a href="${u}">${k.Pl} ${OPS[o].txt}</a>`;
  }).filter(Boolean).join('') : '';
  const cajaBusquedas = otrasBusquedas
    ? `<section class="related busquedas"><div><h3>Otras búsquedas en ${esc(lugarCorto)}</h3>${otrasBusquedas}</div></section>` : '';
  // barrios
  let barriosNav = '';
  if (level === 'ciudad') {
    const porZ = {}; list.forEach(p => { porZ[p.zona] = (porZ[p.zona] || 0) + 1; });
    const zs = Object.keys(porZ).sort((a, b) => porZ[b] - porZ[a]);
    if (zs.length) barriosNav = '<p class="small muted" style="margin:10px 0 0">Por barrio: ' + zs.map(z => { const u = urlBarrio(cat, op, c.ciudad, z); return u ? `<a class="lnk" href="${u}">${esc(z)}</a> (${porZ[z]})` : `${esc(z)} (${porZ[z]})`; }).join(' · ') + '</p>';
  }
  if (level === 'hub' || level === 'prov') {
    const cs = (level === 'hub' ? D.ciudades : provCiudades[c.provincia]).map(x => ({ x, n: countCiudad(cat, op, x.ciudad) })).filter(o => o.n && urlCiudad(cat, op, o.x.ciudad));
    const byCom = {}; cs.forEach(o => { (byCom[level === 'hub' ? o.x.comunidad : o.x.provincia] = byCom[level === 'hub' ? o.x.comunidad : o.x.provincia] || []).push(o); });
    barriosNav = '<div class="geo-index">' + Object.keys(byCom).map(k => `<div><h4>${esc(k)}${level === 'hub' && provConPagina(byCom[k][0].x.provincia) && byCom[k].every(o => o.x.provincia === byCom[k][0].x.provincia) ? '' : ''}</h4>` + byCom[k].map(o => `<a href="${urlCiudad(cat, op, o.x.ciudad)}">${esc(cat.Pl)} ${OPS[op].txt} en ${esc(o.x.ciudad)} <span>${o.n}</span></a>`).join('') + '</div>').join('') + '</div>';
    if (level === 'hub') {
      const provs = Object.keys(provCiudades).filter(provConPagina).filter(pv => disp.some(p => p.provincia === pv && esOp(p, op) && cat.tipos.includes(p.tipo)));
      if (provs.length) barriosNav += '<p class="small muted">Por provincia: ' + provs.map(pv => `<a class="lnk" href="${base(cat, op) + provSlug(pv)}/">${esc(pv)}</a>`).join(' · ') + '</p>';
    }
  }

  // contenido local
  let contenido = '';
  const faq = [];
  if (level !== 'hub') {
    const zonasTop = (() => { const z = {}; list.forEach(p => { (z[p.zona] = z[p.zona] || []).push(p); }); return Object.keys(z).map(k => ({ z: k, l: z[k] })).sort((a, b) => b.l.length - a.l.length); })();
    const dist = [1, 2, 3, 4].map(h => list.filter(p => h === 4 ? p.hab >= 4 : p.hab === h).length);
    if (S.n) {
      faq.push([`¿Cuánto cuesta ${cat.key === 'locales' ? 'un local' : 'un ' + cat.sing} ${OPS[op].txt} en ${lugarCorto}?`, `El precio medio de los ${cat.pl} ${OPS[op].txt} que anuncian los agentes Alboreda en ${esc(lugarCorto)} es de <b>${eur(S.medio)}${op === 'alquiler' ? ' al mes' : ''}</b> (${ppmTxt(S.ppm, op)}). Hay opciones desde ${eur(S.min)} hasta ${eur(S.max)}.`]);
      if (level !== 'barrio' && zonasTop.length > 1) faq.push([`¿En qué zonas de ${lugarCorto} hay más ${cat.pl} ${OPS[op].txt}?`, 'Ahora mismo, ' + zonasTop.slice(0, 3).map(z => `<b>${esc(z.z)}</b> (${z.l.length})`).join(', ') + '. La zona con el metro cuadrado más asequible es ' + esc(zonasTop.slice().filter(z => z.l.length > 0).sort((a, b) => avg(a.l.map(p => p.precio / p.m2)) - avg(b.l.map(p => p.precio / p.m2)))[0].z) + '.']);
      if (cat.core) faq.push([`¿Cuántos tienen garaje o ascensor?`, `De los ${S.n} anuncios, ${S.garaje} incluyen plaza de garaje, ${S.ascensor} tienen ascensor y ${S.terraza} cuentan con terraza.`]);
    }
    if (del) faq.push([`¿Qué inmobiliaria puede ayudarme en ${c.ciudad}?`, `Los agentes de <a href="${ofiUrl(del)}">Alboreda ${esc(delNombre(del))}</a> (tel. ${del.tel}) trabajan en ${esc(del.ciudades.join(', '))}. Te acompañan en la visita, la negociación, la hipoteca y la notaría.`]);
    contenido = `<section class="seo-block"><div class="grid g2" style="align-items:start"><div><h2>${esc(cat.Pl)} ${OPS[op].txt} en ${esc(lugarCorto)}: el mercado</h2><p>${esc(level === 'prov' ? `En la provincia de ${c.provincia} la red Alboreda trabaja en ${provCiudades[c.provincia].map(x => x.ciudad).join(', ')}.` : introCiudad(c, cat, op, list))}</p>` +
      (S.n ? `<table class="stats"><tbody><tr><th>Anuncios activos</th><td>${S.n}</td></tr><tr><th>Precio medio</th><td>${eur(S.medio)}${op === 'alquiler' ? '/mes' : ''}</td></tr>${S.ppm ? `<tr><th>Precio por m²</th><td>${ppmTxt(S.ppm, op)}</td></tr>` : ''}${S.m2 ? `<tr><th>Superficie media</th><td>${num(Math.round(S.m2))} m²</td></tr>` : ''}` + (cat.core ? `<tr><th>Por dormitorios</th><td>1: ${dist[0]} · 2: ${dist[1]} · 3: ${dist[2]} · 4 o más: ${dist[3]}</td></tr>` : '') + '</tbody></table><p class="small muted">Datos calculados con los anuncios activos de la red Alboreda. Se actualizan cada vez que se regenera la web.</p>' : '') +
      `</div><div><h2>Preguntas frecuentes</h2>${faqHTML(faq)}</div></div></section>`;
  } else {
    contenido = `<section class="seo-block"><h2>${esc(cat.Pl)} ${OPS[op].txt} con Alboreda</h2><p>Todos los ${esc(cat.pl)} de esta página los gestiona un único agente Alboreda: sin anuncios duplicados ni inmuebles ya vendidos. Elige tu ciudad para ver la oferta, los precios medios y los agentes que conocen cada barrio.</p></section>`;
  }

  // aviso por WhatsApp con los filtros de esta página ya puestos
  const alertaBox = (() => {
    const par = ['op=' + encodeURIComponent(op), 'tipo=' + encodeURIComponent(cat.tipos[0])]
      .concat(c ? ['ciudad=' + encodeURIComponent(c.ciudad)] : [])
      .concat(level === 'barrio' && zona ? ['zona=' + encodeURIComponent(zona)] : []);
    const donde = level === 'hub' ? 'en toda España' : 'en ' + esc(lugarCorto);
    return `<section class="alerta-box"><div><h2>¿No has encontrado lo que buscas?</h2>` +
      `<p>Dinos qué buscas y te avisamos en cuanto entre. Te lo mandamos por WhatsApp o por email, normalmente antes de que salga en los portales, y puedes guardar varias búsquedas a la vez.</p></div>` +
      `<a class="btn" href="/alertas.html?${par.join('&amp;')}">Avisadme cuando entren ${esc(cat.pl)} ${OPS[op].txt} ${donde}</a></section>`;
  })();

  // relacionados
  let rel = '';
  if (level === 'ciudad' || level === 'barrio') {
    const cerca = D.ciudades.filter(x => x.ciudad !== c.ciudad && countCiudad(cat, op, x.ciudad) && urlCiudad(cat, op, x.ciudad))
      .sort((a, b) => ((DEL_DE_CIUDAD[b.ciudad] === del) - (DEL_DE_CIUDAD[a.ciudad] === del)) || ((b.provincia === c.provincia) - (a.provincia === c.provincia)) || countCiudad(cat, op, b.ciudad) - countCiudad(cat, op, a.ciudad)).slice(0, 8);
    const otros = CATS.flatMap(k => k.ops.map(o => [k, o])).filter(([k, o]) => !(k === cat && o === op) && countCiudad(k, o, c.ciudad) && urlCiudad(k, o, c.ciudad));
    rel = '<section class="related"><div><h3>Más en ' + esc(c.ciudad) + '</h3>' + otros.map(([k, o]) => `<a href="${urlCiudad(k, o, c.ciudad)}">${k.Pl} ${OPS[o].txt} en ${esc(c.ciudad)} <span>${countCiudad(k, o, c.ciudad)}</span></a>`).join('') + `<a href="${cityUrl(c.ciudad)}">Inmobiliaria en ${esc(c.ciudad)}</a></div>` +
      '<div><h3>Cerca de ' + esc(c.ciudad) + '</h3>' + cerca.map(x => `<a href="${urlCiudad(cat, op, x.ciudad)}">${cat.Pl} ${OPS[op].txt} en ${esc(x.ciudad)} <span>${countCiudad(cat, op, x.ciudad)}</span></a>`).join('') + '</div>' +
      (level === 'barrio' ? `<div><h3>Toda la ciudad</h3><a href="${urlCiudad(cat, op, c.ciudad)}">${cat.Pl} ${OPS[op].txt} en ${esc(c.ciudad)} <span>${countCiudad(cat, op, c.ciudad)}</span></a></div>` : '') + '</section>';
  }
  // Las delegaciones no tienen oficina de cara al público: en su lugar, la zona que cubren.
  const zonaDeDel = d => {
    const otras = (d.ciudades || []).filter(x => x !== c.ciudad);
    return otras.length ? `${c.ciudad} y ${otras.slice(0, 3).join(', ')}` : c.ciudad;
  };
  // caja de la delegación
  let delBox = '';
  if (del) {
    const ags = D.agentes.filter(a => a.delegacion === del.id).sort((a, b) => (b.ciudad === c.ciudad) - (a.ciudad === c.ciudad)).slice(0, 5);
    delBox = `<aside class="del-box"><div><div class="eyebrow">Tu inmobiliaria en ${esc(c.ciudad)}</div><h3>Alboreda ${esc(delNombre(del))}</h3><p class="small muted">${esc(zonaDeDel(del))} · ${del.tel}</p><a class="btn sm" href="${ofiUrl(del)}">Ver oficina y agentes</a></div><div class="avs">${ags.map(a => `<a href="${a.url}" title="${esc(a.nombre + ' ' + a.apellidos)}">${av(a)}</a>`).join('')}</div></aside>`;
  }

  for (let pg = 1; pg <= pages; pg++) {
    const pPath = pg === 1 ? rootPath : rootPath + 'pagina-' + pg + '/';
    const slice = sorted.slice((pg - 1) * CFG.porPagina, pg * CFG.porPagina);
    const sub = S.n ? `${S.n} ${plural(S.n, 'anuncio', 'anuncios')} · desde ${eur(S.min)}${op === 'alquiler' ? '/mes' : ''}${S.n > 1 ? ' · precio medio ' + eur(S.medio) : ''}` : 'Ahora mismo no hay anuncios';
    const listHTML = slice.length ? '<div class="list">' + slice.map((p, i) => lcard(p, pg === 1 && i === 0, op)).join('') + '</div>' :
      `<div class="empty"><h3>No hay ${esc(cat.pl)} ${OPS[op].txt} en ${esc(lugarCorto)} ahora mismo</h3><p class="muted">Los agentes de la zona reciben inmuebles nuevos cada semana. Déjales tu búsqueda y te avisarán antes de que se publiquen.</p><a class="btn" href="${c ? cityUrl(c.ciudad) : '/inmobiliaria/'}">Hablar con un agente</a></div>`;
    let pager = '';
    if (pages > 1) {
      pager = '<nav class="pager" aria-label="Paginación">' + (pg > 1 ? `<a href="${pg === 2 ? rootPath : rootPath + 'pagina-' + (pg - 1) + '/'}">‹</a>` : '');
      for (let i = 1; i <= pages; i++) pager += i === pg ? `<span class="on">${i}</span>` : `<a href="${i === 1 ? rootPath : rootPath + 'pagina-' + i + '/'}">${i}</a>`;
      pager += (pg < pages ? `<a href="${rootPath}pagina-${pg + 1}/">›</a>` : '') + '</nav>';
    }
    const searchQ = new URLSearchParams({ op: op }); if (c && level !== 'hub') searchQ.set('q', level === 'prov' ? c.provincia : c.ciudad); if (cat.tipos.length === 1) searchQ.set('tipo', cat.tipos[0]);
    const body = `<div class="wrap landing">${crumbsHTML(crumbs)}
<div class="land-head"><div><h1>${esc(h1)}${pg > 1 ? ` <span class="muted" style="font-weight:500">· página ${pg}</span>` : ''}</h1><p class="muted">${sub}</p></div><a class="btn ghost sm" href="/inmuebles.html?${searchQ}" rel="nofollow">⚙ Más filtros y mapa</a></div>
${buscadorHTML(cat, op, c, level)}
<div class="land-grid"><main>${pocoStock}${listHTML}${pager}</main><div class="land-side">${delBox}</div></div>
${pg === 1 ? contenido : ''}${alertaBox}${pg === 1 ? barriosNav : ''}${pg === 1 ? cajaBusquedas : ''}${rel}</div>`;
    const ld = [crumbsLD(crumbs), slice.length ? { '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: S.n, itemListElement: slice.map((p, i) => ({ '@type': 'ListItem', position: (pg - 1) * CFG.porPagina + i + 1, url: SITE + p.url, name: p.titulo })) } : null, pg === 1 ? faqLD(faq) : null];
    const title = `${h1}${pg > 1 ? ' · Página ' + pg : ''}${S.n ? ` · ${S.n} ${plural(S.n, 'anuncio', 'anuncios')} desde ${eur(S.min)}` : ''} | Alboreda`;
    const desc = S.n ? `${S.n} ${cat.pl} ${OPS[op].txt} en ${lugarCorto} con Alboreda Inmobiliaria. Precio medio ${eur(S.medio)}${op === 'alquiler' ? '/mes' : ''}, ${ppmTxt(S.ppm, op)}. Fotos, características y visita con tu agente.` : `${h1}: deja tu búsqueda a los agentes Alboreda de la zona y te avisarán de los nuevos inmuebles.`;
    write(pPath, page({ path: pPath, title, desc, robots: robots(indexable), body, ld, nav: op === 'alquiler' ? 'alquilar' : 'comprar', pageType: 'landing', prev: pg > 1 ? (pg === 2 ? rootPath : rootPath + 'pagina-' + (pg - 1) + '/') : null, next: pg < pages ? rootPath + 'pagina-' + (pg + 1) + '/' : null, preload: slice.length ? img(slice[0].fotos[0], 480) : null, ogImage: slice.length ? img(slice[0].fotos[0], 960) : null }));
    if (indexable) sitemap.zonas.push({ loc: pPath, lastmod: sorted.length ? sorted[0].fecha : HOY, prio: level === 'ciudad' ? '0.8' : level === 'barrio' ? '0.6' : '0.7' });
  }
}

function buildLandings() {
  CATS.forEach(cat => cat.ops.forEach(op => {
    const all = disp.filter(p => esOp(p, op) && cat.tipos.includes(p.tipo));
    const b = base(cat, op), hubName = `${cat.Pl} ${OPS[op].txt}`;
    landingPages(cat, op, 'hub', null, null, all, [['Inicio', '/'], [hubName, b]]);
    Object.keys(provCiudades).filter(provConPagina).forEach(pv => {
      const l = all.filter(p => p.provincia === pv);
      if (!l.length && !cat.core) return;
      landingPages(cat, op, 'prov', provCiudades[pv][0], null, l, [['Inicio', '/'], [hubName, b], [pv, b + provSlug(pv) + '/']]);
    });
    D.ciudades.forEach(c => {
      if (!ZONAS.has(zkey(cat, op, c.ciudad))) return;
      const cr = [['Inicio', '/'], [hubName, b]];
      if (provConPagina(c.provincia)) cr.push([c.provincia, b + provSlug(c.provincia) + '/']);
      cr.push([c.ciudad, urlCiudad(cat, op, c.ciudad)]);
      landingPages(cat, op, 'ciudad', c, null, ZONAS.get(zkey(cat, op, c.ciudad)), cr);
      const zs = [...new Set(ZONAS.get(zkey(cat, op, c.ciudad)).map(p => p.zona))];
      zs.forEach(z => { if (urlBarrio(cat, op, c.ciudad, z)) landingPages(cat, op, 'barrio', c, z, ZONAS.get(zkey(cat, op, c.ciudad, z)), cr.concat([[z, urlBarrio(cat, op, c.ciudad, z)]])); });
    });
  }));
}

// ---------------- fichas de inmueble ----------------
function crumbsInmueble(p) {
  const cat = catDeTipo(p.tipo), b = base(cat, p.op), cr = [['Inicio', '/'], [`${cat.Pl} ${OPS[p.op].txt}`, b]];
  if (provConPagina(p.provincia)) cr.push([p.provincia, b + provSlug(p.provincia) + '/']);
  const uc = urlCiudad(cat, p.op, p.ciudad); if (uc) cr.push([p.ciudad, uc]);
  const ub = urlBarrio(cat, p.op, p.ciudad, p.zona); if (ub) cr.push([p.zona, ub]);
  cr.push(['Ref. ' + p.ref, p.url]);
  return cr;
}
function buildFichas() {
  const E = ['A', 'B', 'C', 'D', 'E', 'F', 'G'], EC = ['#1b9e3e', '#55b33b', '#bcd033', '#f5e324', '#f2b21e', '#e8711c', '#d72c1f'];
  D.inmuebles.forEach(p => {
    const a = AG[p.agente] || null, d = delDe(p), cat = catDeTipo(p.tipo);
    /* Cerrado es vendido, alquilado o traspasado: ahí se difuminan las fotos y
       se apaga el formulario. Un reservado no: una reserva se cae más veces de
       las que uno quisiera, y es justo cuando interesa tener a tres personas
       esperando. */
    const cerrado = !!p.cerrado, vendido = cerrado;
    const cr = crumbsInmueble(p);
    const sup = supDe(p);
    let facts = [];
    if (sup) facts.push([num(sup) + ' m²', supEtiqueta(p)]);
    if (p.mUtiles && !esSuelo(p)) facts.push([num(p.mUtiles) + ' m²', 'Útiles']);
    if (p.hab) facts.push([p.hab, 'Dormitorios']);
    if (p.banos) facts.push([p.banos, 'Baños']);
    if (p.planta != null) facts.push([p.planta === 0 ? 'Bajo' : p.planta + 'ª', 'Planta']);
    // El valor ya lleva el símbolo del euro, así que la etiqueta no lo repite:
    // antes salía «774 €€/m²».
    const pm2 = esOp(p, 'venta') && p.tipo !== 'Garaje' ? precioM2(p) : null;
    if (pm2) facts.push([eur(pm2), 'Por m²']);
    if (p.anio) facts.push([p.anio, 'Año construcción']);
    facts = facts.slice(0, 6);
    const extras = [['ascensor', 'Ascensor'], ['garaje', 'Plaza de garaje'], ['trastero', 'Trastero'], ['terraza', 'Terraza'], ['piscina', 'Piscina'], ['jardin', 'Jardín'], ['aire', 'Aire acondicionado'], ['calefaccion', 'Calefacción'], ['armarios', 'Armarios empotrados'], ['amueblado', 'Amueblado'], ['exterior', 'Exterior'], ['ultimaPlanta', 'Última planta'], ['mascotas', 'Admite mascotas'], ['vistasMar', 'Vistas al mar'], ['visitaVirtual', 'Visita virtual 3D']].filter(x => p[x[0]]).map(x => x[1]);
    const basicos = ['Tipo: ' + p.tipo, 'Estado: ' + p.estado.replace('Disponible', '') , 'Referencia: ' + p.ref].filter(x => !/: $/.test(x));
    // El campo del CRM se llama `conservacion`: pidiendo `estadoConservacion`
    // salía «Conservación: —» en todas las fichas, tuvieran el dato o no.
    if (p.estado === 'Disponible' && conservacionTxt(p)) basicos.splice(1, 0, 'Conservación: ' + conservacionTxt(p));
    if (p.mUtiles && !esSuelo(p)) basicos.push('Superficie útil: ' + num(p.mUtiles) + ' m²');
    if (p.mParcela && !esSuelo(p)) basicos.push('Parcela: ' + num(p.mParcela) + ' m²');
    if (p.plantasEdificio) basicos.push('Plantas del edificio: ' + p.plantasEdificio);
    if (p.orientacion && p.orientacion !== '—') basicos.push('Orientación: ' + p.orientacion);
    // Del agua caliente interesa de qué es, no si la hay: una casa sin agua
    // caliente no se anuncia.
    if (p.aguaCaliente) basicos.push('Agua caliente: ' + p.aguaCaliente);
    if (p.suelo) basicos.push('Suelo: ' + p.suelo);
    if (p.anio) basicos.push('Año de construcción: ' + p.anio);
    if (+p.gastosComunidad > 0) basicos.push('Gastos de comunidad: ' + eur(p.gastosComunidad) + '/mes');
    const estancias = [['mSalon', 'Salón'], ['mCocina', 'Cocina'], ['mTerraza', 'Terraza']]
      .filter(x => +p[x[0]] > 0).map(x => x[1] + ' de ' + num(Math.round(+p[x[0]])) + ' m²');
    if (estancias.length) basicos.push('Distribución: ' + estancias.join(', '));
    const energia = p.energia === '—' ? '<p class="muted">No aplica para este tipo de inmueble.</p>' : p.energia === 'En trámite' ? '<p class="muted">Certificado energético en trámite.</p>' :
      '<div class="energy">' + E.map((l, i) => `<span class="${l === p.energia ? 'on' : ''}" style="background:${EC[i]}">${l}</span>`).join('') + `</div><p class="small muted" style="margin-top:10px">Calificación de consumo de energía: ${p.energia}` +
      // El consumo y las emisiones ya venían del CRM y no se pintaban: son los
      // dos números con los que se compara una vivienda con otra.
      (p.energiaValor ? `<br>Consumo: ${num(Math.round(+p.energiaValor))} kWh/m² año` : '') +
      (p.emisiones && p.emisiones !== '—' ? `<br>Emisiones: ${p.emisiones}${p.emisionesValor ? ' · ' + num(Math.round(+p.emisionesValor)) + ' kg CO₂/m² año' : ''}` : '') + '</p>';
    const sim = (() => {
      let s = disp.filter(x => x.ref !== p.ref && esOp(x, p.op) && x.ciudad === p.ciudad && catDeTipo(x.tipo) === cat);
      if (s.length < 4) s = s.concat(disp.filter(x => x.ref !== p.ref && esOp(x, p.op) && x.provincia === p.provincia && !s.includes(x) && catDeTipo(x.tipo) === cat));
      if (s.length < 4) s = s.concat(disp.filter(x => x.ref !== p.ref && esOp(x, p.op) && x.provincia === p.provincia && !s.includes(x)));
      return s.slice(0, 4);
    })();
    const fotosBig = p.fotos.map(f => img(f, 1600));
    // Qué se ve en cada foto («Cocina», «Baño»). Las etiqueta el CRM; mientras
    // no lleguen, el array viene vacío y no se pinta nada de más.
    const caps = p.fotos.map((f, i) => (p.fotosEtiquetas || [])[i] || '');
    const titleSEO = `${p.tipo} ${OPS[p.op].txt} en ${[p.zona, p.ciudad].filter(Boolean).join(', ')}${p.hab ? ' · ' + p.hab + ' dormitorios' : ''}${sup ? ' · ' + num(sup) + ' m²' : ''} · ${eur(p.precio)}${p.op === 'alquiler' ? '/mes' : ''}`;
    const ucity = urlCiudad(cat, p.op, p.ciudad);
    // El vídeo del inmueble llega como enlace de YouTube. Se incrusta sin
    // cookies y solo cuando el enlace es de YouTube de verdad; cualquier otra
    // cosa se deja como enlace, que no vamos a meter un iframe a ciegas.
    const yt = (String(p.video || '').match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([\w-]{11})/) || [])[1] || '';
    const videoHTML = !p.video ? '' : `<section class="panel"><h2>Vídeo</h2>` + (yt
      ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="Vídeo del inmueble ${esc(p.ref)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
      : `<p><a class="btn ghost sm" href="${esc(p.video)}" target="_blank" rel="noopener">Ver el vídeo del inmueble</a></p>`) + `</section>`;
    const planosHTML = !(p.planos && p.planos.length) ? '' : `<section class="panel"><h2>Planos</h2><div class="planos">${p.planos.map((f, i) => `<a href="${img(f, 1600)}" target="_blank" rel="noopener"><img src="${img(f, 960)}" srcset="${srcset(f)}" sizes="(max-width:700px) 100vw, 340px" loading="lazy" decoding="async" width="960" height="640" alt="Plano ${i + 1} del inmueble ${esc(p.ref)}"></a>`).join('')}</div><p class="small muted">Los planos son orientativos y no tienen valor contractual.</p></section>`;
    const body = `<div class="wrap">${crumbsHTML(cr)}
${vendido ? `<div class="sold-banner"><b>Este inmueble ya se ha ${p.estado === 'Vendido' ? 'vendido' : 'alquilado'}.</b> Te mostramos opciones parecidas en ${esc(p.ciudad)}. ${ucity ? `<a href="${ucity}">Ver todos los ${esc(cat.pl)} ${OPS[p.op].txt} en ${esc(p.ciudad)} →</a>` : ''}</div>` : ''}
<div class="gallery${cerrado ? ' cerrada' : ''}"${cerrado ? ` data-cartel="${esc(TXT_BANDA[p.banda] || p.estado)}"` : ''} data-gallery='${esc(JSON.stringify(fotosBig))}'${caps.some(Boolean) ? ` data-caps='${esc(JSON.stringify(caps))}'` : ''}>${p.fotos.slice(0, 5).map((f, i) => `<picture><img data-i="${i}" src="${img(f, i === 0 ? 960 : 480)}" srcset="${srcset(f)}" sizes="${i === 0 ? '(max-width:900px) 100vw, 640px' : '220px'}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="${i === 0 ? 960 : 480}" height="${i === 0 ? 640 : 320}" alt="${esc(altTxt(p, i) + (caps[i] ? ' – ' + caps[i] : ''))}"></picture>`).join('')}<button class="btn light sm all">Ver las ${p.fotos.length} fotos</button></div>
<div class="detail"><div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${vendido ? `<span class="tag dark">${p.estado}</span>` : badges(p)}${(p.ops || [p.op]).map(o => `<span class="tag blue">${o === 'venta' ? 'En venta' : 'En alquiler'}</span>`).join('')}${p.opcionCompra ? '<span class="tag green">Con opción a compra</span>' : ''}</div>
<div class="titulo-ref"><h1>${esc(tituloPara(p))}</h1><span class="ref-grande" data-copiar="${esc(p.ref)}" title="Copiar la referencia">Ref. ${esc(p.ref)}${p.refSC ? ` <small class="ref-sc">(antes ${esc(p.refSC)})</small>` : ''}</span></div>
<p class="muted" style="margin:0 0 10px">📍 ${ub(p)}</p>
<div class="dprice">${precioTxt(p)}${p.bajada && !vendido ? ` <span class="tag green" style="vertical-align:middle">Ha bajado ${eur(p.bajada)}</span>` : ''}</div>
<div class="facts">${facts.map(f => `<div><b>${f[0]}</b><span>${f[1]}</span></div>`).join('')}</div>
<section class="panel desc"><h2>Descripción</h2>${p.descripcion.map(t => `<p>${esc(t)}</p>`).join('')}</section>
<section class="panel"><h2>Características</h2><ul class="featlist">${basicos.concat(extras).map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
${videoHTML}${planosHTML}
<section class="panel"><h2>Certificado energético</h2>${energia}</section>
<section class="panel"><h2>Ubicación</h2><p class="small muted">${[p.zona, p.ciudad].filter(Boolean).map(esc).join(', ')} (${esc(p.provincia)}). Por privacidad del propietario mostramos la zona aproximada; tu agente te dará la dirección exacta.</p><div id="dmap" class="lazy-map" data-map='${JSON.stringify({ center: [p.lat, p.lng], zoom: 14, circle: true })}'><button class="btn ghost sm">Cargar mapa</button></div></section>
${p.op === 'venta' && !vendido ? `<section class="panel"><h2>Calcula tu hipoteca</h2><div class="calc grid g2" data-calc="${p.precio}"><div><label class="small"><b>Ahorro aportado</b> <span data-o="ah"></span></label><input type="range" data-i="ah" min="0" max="${Math.round(p.precio * 0.6)}" step="1000" value="${Math.round(p.precio * 0.2)}"><label class="small"><b>Plazo</b> <span data-o="pl"></span></label><input type="range" data-i="pl" min="10" max="40" value="30"><label class="small"><b>Interés anual</b> <span data-o="ti"></span></label><input type="range" data-i="ti" min="1" max="5" step="0.05" value="2.6"></div><div class="out"><span class="small muted">Cuota mensual estimada</span><b data-o="out"></b><span class="small muted" data-o="gastos"></span></div></div></section>` : ''}
</div>
<aside id="contacto"><div class="sticky"><div class="contact-card${cerrado ? ' apagada' : ''}">
${cerrado ? `<p class="cerrado-aviso"><b>Este inmueble ya no está disponible.</b> ${ucity ? `<a href="${ucity}">Ver ${esc(cat.pl)} ${OPS[p.op].txt} en ${esc(p.ciudad)}</a>` : ''}</p>` : ''}
${a ? `<div class="who">${av(a, 'lg')}<div><span class="small muted">Tu agente</span><a href="${a.url}"><b>${esc(a.nombre + ' ' + a.apellidos)}</b></a><span class="small muted">${esc(a.nivel)} · <a href="${ofiUrl(d)}">${esc(delNombre(d))}</a></span></div></div>` : `<div class="who"><div><span class="small muted">Te atiende</span><a href="${ofiUrl(d)}"><b>${esc(delMarca(d))}</b></a><span class="small muted">${d.tel}</span></div></div>`}
<form class="form"${cerrado ? ' inert aria-hidden="true"' : ''} data-demo="Hemos recibido tu información. Un comercial se pondrá en contacto contigo antes de 48 horas."><input required placeholder="Nombre" aria-label="Nombre"><input required type="email" placeholder="Email" aria-label="Email"><input placeholder="Teléfono" aria-label="Teléfono"><textarea aria-label="Mensaje">Hola${a ? ' ' + esc(a.nombre) : ''}, me interesa el inmueble ${p.ref} (${esc(p.titulo)}). ¿Podemos concertar una visita?</textarea><label class="check"><input type="checkbox" required> He leído la <a href="/privacidad/" target="_blank" rel="noopener">política de privacidad</a> y acepto que Alboreda trate mis datos para responder a mi consulta.</label><button class="btn block">Contactar con ${a ? esc(a.nombre) : esc(delMarca(d))}</button></form>
<div class="grid g2" style="gap:8px;margin-top:10px"><a class="btn ghost sm" href="tel:${(a?.tel || d.tel).replace(/ /g, '')}">📞 Llamar</a><a class="btn wa sm" id="wa-ficha" data-ref="${p.ref}" data-titulo="${esc(p.titulo)}" data-url="${SITE}${p.url}" data-tel="34${TEL.replace(/ /g, '')}" href="https://wa.me/34${TEL.replace(/ /g, '')}?text=${encodeURIComponent('Hola, me interesa el inmueble ' + p.ref + ' (' + p.titulo + '): ' + SITE + p.url)}" target="_blank" rel="noopener">💬 WhatsApp</a></div>
<div class="historial"><span>Ref. ${p.ref}</span><span>Publicado ${antiguedad(p.fecha)}</span>${p.tocado && p.tocado !== p.fecha ? `<span>Actualizado ${antiguedad(p.tocado)}</span>` : ''}${p.bajada ? `<span class="baja">Ha bajado ${eur(p.bajada)} desde que se publicó</span>` : ''}</div></div>
<div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost sm fav" data-ref="${p.ref}" data-precio="${p.precio}" style="position:static;width:48px;border-radius:10px;flex:none">♡</button><button class="btn sm" style="flex:1" data-share data-texto="${esc(p.titulo + ' (Ref. ' + p.ref + ')')}">Compartir este inmueble</button></div>
<p class="small muted" style="margin-top:8px;text-align:center">Al compartirlo se manda la referencia <b>${esc(p.ref)}</b>, que es la que hay que decir al llamar.</p></div></aside></div>
<section><div class="sec-head"><h2>${vendido ? 'Alternativas parecidas' : 'Inmuebles similares'}</h2>${ucity ? `<a class="btn ghost sm" href="${ucity}">Ver ${esc(cat.pl)} ${OPS[p.op].txt} en ${esc(p.ciudad)} →</a>` : ''}</div><div class="grid g4">${sim.map(x => pcard(x, p.op)).join('')}</div></section>
<div style="height:60px"></div></div>
<div class="lightbox" id="lightbox"><button class="x" aria-label="Cerrar">✕</button><button class="prev" aria-label="Anterior">‹</button><img alt=""><button class="next" aria-label="Siguiente">›</button><span class="cnt"></span></div>`;
    const tipoSchema = ({ Piso: 'Apartment', Apartamento: 'Apartment', 'Ático': 'Apartment', 'Ático dúplex': 'Apartment', 'Dúplex': 'Apartment', 'Tríplex': 'Apartment', Estudio: 'Apartment', Loft: 'Apartment', Casa: 'SingleFamilyResidence', 'Casa adosada': 'SingleFamilyResidence', Chalet: 'SingleFamilyResidence', 'Villa de lujo': 'SingleFamilyResidence', Hotel: 'Hotel', Hostal: 'Hotel' })[p.tipo] || 'Place';
    const ld = [crumbsLD(cr), {
      '@context': 'https://schema.org', '@type': 'RealEstateListing', '@id': SITE + p.url + '#anuncio', url: SITE + p.url, name: p.titulo, description: p.descripcion.join(' '), datePosted: p.fecha, image: p.fotos.slice(0, 6).map(f => SITE + img(f, 960)),
      offers: { '@type': 'Offer', price: p.precio, priceCurrency: 'EUR', availability: vendido ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock', businessFunction: p.op === 'venta' ? 'http://purl.org/goodrelations/v1#Sell' : 'http://purl.org/goodrelations/v1#LeaseOut', seller: { '@type': 'RealEstateAgent', '@id': SITE + ofiUrl(d) + '#oficina', name: delMarca(d) } },
      about: Object.assign({ '@type': tipoSchema, address: { '@type': 'PostalAddress', addressLocality: p.ciudad, addressRegion: p.provincia, addressCountry: 'ES' }, geo: { '@type': 'GeoCoordinates', latitude: +p.lat.toFixed(3), longitude: +p.lng.toFixed(3) } },
        // floorSize sólo es válida en Accommodation y sus subtipos (Apartment,
        // SingleFamilyResidence). En locales, naves, garajes, terrenos u hoteles el tipo
        // es Hotel o Place, donde el validador la marca como campo desconocido: ahí la
        // superficie va como additionalProperty, que es válida en cualquier tipo.
        superficieLD(tipoSchema, sup),
        p.hab ? { numberOfRooms: p.hab, numberOfBedrooms: p.hab, numberOfBathroomsTotal: p.banos } : {})
    }];
    write(p.url, page({ path: p.url, title: titleSEO + ' | Alboreda', desc: `${[p.titulo + ':', [sup ? num(sup) + ' m²' : '', p.hab ? p.hab + ' dormitorios' : '', p.banos ? p.banos + ' baños' : ''].filter(Boolean).join(', ')].filter(Boolean).join(' ')}. ${eur(p.precio)}${p.op === 'alquiler' ? '/mes' : ''}. Ref. ${p.ref}. ${a ? 'Visita con ' + a.nombre + ', agente Alboreda' : 'Visítalo con Alboreda'} en ${p.ciudad}.`, robots: robots(!vendido), body, ld, nav: p.op === 'alquiler' ? 'alquilar' : 'comprar', pageType: 'ficha', ogType: 'article', preload: img(p.fotos[0], 960), ogImage: img(p.fotos[0], 960) }));
    if (!vendido) sitemap.inmuebles.push({ loc: p.url, lastmod: p.fecha, prio: '0.6', img: SITE + img(p.fotos[0], 960) });
  });
  // 36 inmuebles vienen sin zona, y pegar zona y ciudad a secas dejaba la coma
  // delante: «, Valdoviño (A Coruña)».
  function ub(p) {
    const cat = catDeTipo(p.tipo); const u = urlBarrio(cat, p.op, p.ciudad, p.zona); const c = urlCiudad(cat, p.op, p.ciudad);
    const partes = [];
    if (p.zona) partes.push(u ? `<a class="lnk" href="${u}">${esc(p.zona)}</a>` : esc(p.zona));
    partes.push(c ? `<a class="lnk" href="${c}">${esc(p.ciudad)}</a>` : esc(p.ciudad));
    return partes.join(', ') + ` (${esc(p.provincia)})`;
  }
}

/* Los inmuebles que ya han cumplido sus días fuera de la web.
   -------------------------------------------------------------------------
   Su ficha deja de publicarse, pero la dirección sigue existiendo en Google y
   en los enlaces que alguien haya guardado. En vez de un 404 se queda una
   redirección al listado de su tipo en su ciudad: la fuerza que tenía esa
   página no se tira y quien llega ve algo parecido a lo que buscaba.

   GitHub Pages no sirve redirecciones de servidor, así que se hace con la
   etiqueta que entienden los navegadores y con el canonical, que es lo que
   mira Google. */
function buildRetirados() {
  const lista = D.retirados || [];
  lista.forEach(r => {
    const cat = catDeTipo(r.tipo);
    const destino = urlCiudad(cat, r.op, r.ciudad) || base(cat, r.op) || '/';
    write(r.url, `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<title>Inmueble ya no disponible · Alboreda</title>
<link rel="canonical" href="${SITE}${destino}">
<meta name="robots" content="noindex, follow">
<meta http-equiv="refresh" content="0; url=${destino}">
<script>location.replace(${JSON.stringify(destino)});</script>
</head><body>
<p>Este inmueble ya no está disponible. Te llevamos a
<a href="${destino}">los ${esc(cat.pl)} ${OPS[r.op].txt} en ${esc(r.ciudad)}</a>.</p>
</body></html>`);
  });
  if (lista.length) console.log(`  ${lista.length} fichas retiradas con redirección`);
}

// ---------------- agentes ----------------
function buildAgentes() {
  // directorio: plantilla agentes.html con tarjetas ya pintadas
  let tpl = fs.readFileSync(path.join(__dirname, 'tpl-agentes.html'), 'utf8');
  const cards = D.agentes.slice().sort((a, b) => b.activos - a.activos).map(acard).join('');
  const bodyMain = tpl.split(/<!--\/header-->|<div id="site-header"><\/div>/)[1].split(/<!--footer-->|<div id="site-footer"><\/div>/)[0]
    .replace('<div class="grid g3" id="a-list"></div>', `<div class="grid g3" id="a-list">${cards}</div>`)
    .replace('<p class="muted" id="a-count" style="margin:0 0 14px"></p>', `<p class="muted" id="a-count" style="margin:0 0 14px">${D.agentes.length} agentes</p>`);
  const porDel = D.delegaciones.map(d => `<div><h4><a href="${ofiUrl(d)}">${esc(delNombre(d))}</a></h4>${D.agentes.filter(a => a.delegacion === d.id).map(a => `<a href="${a.url}">${esc(a.nombre + ' ' + a.apellidos)}</a>`).join('')}</div>`).join('');
  const html = page({ path: '/agentes/', title: 'Nuestros agentes inmobiliarios en España | Alboreda', desc: `${D.agentes.length} agentes inmobiliarios en ${D.delegaciones.length} delegaciones. Busca por ciudad, especialidad o idioma y habla con el que lleva tu zona.`, robots: robots(true), nav: 'agentes', pageType: 'agents',
    body: bodyMain + `<div class="wrap"><section class="related geo-index" style="margin-bottom:50px"><h2 style="grid-column:1/-1">Agentes por delegación</h2>${porDel}</section></div>`, ld: [crumbsLD([['Inicio', '/'], ['Agentes', '/agentes/']])] })
    .replace('<script src="/assets/app.js" defer></script>', '<script src="/assets/data.js" defer></script>\n<script src="/assets/app.js" defer></script>');
  write('/agentes/', html);
  sitemap.paginas.push({ loc: '/agentes/', lastmod: HOY, prio: '0.7' });

  D.agentes.forEach(a => {
    const d = DEL[a.delegacion], props = disp.filter(p => p.agente === a.id);
    const otros = D.agentes.filter(x => x.delegacion === a.delegacion && x.id !== a.id).slice(0, 4);
    const cr = [['Inicio', '/'], ['Agentes', '/agentes/'], [delMarca(d), ofiUrl(d)], [a.nombre + ' ' + a.apellidos, a.url]];
    const body = `<section class="profile-hero"><div class="wrap">${av(a, 'xl')}<div><div class="eyebrow">${esc(a.nivel)} · Agente inmobiliario</div><h1>${esc(a.nombre + ' ' + a.apellidos)}</h1>
<div class="meta"><span>📍 Agente inmobiliario en ${esc(a.ciudad)} · <a href="${ofiUrl(d)}" style="color:#ffb27a">${esc(delNombre(d))}</a></span>${a.verificado ? '<span>✓ Agente verificado</span>' : ''}</div></div>
<div class="actions"><a class="btn" href="#contacto">Contactar</a><a class="btn ghost" style="color:#fff;border-color:rgba(255,255,255,.25)" href="tel:${(a?.tel || d.tel).replace(/ /g, '')}">📞 ${a.tel}</a></div></div></section>
<div class="wrap">${crumbsHTML(cr)}<div class="detail" style="padding-top:8px"><div>
<div class="facts"><div><b>${props.length}</b><span>Inmuebles en cartera</span></div><div><b>${esc(delNombre(d))}</b><span>Delegación</span></div></div>
<section class="panel"><h2>Sobre ${esc(a.nombre)}</h2><p>${esc(a.nombre)} lleva ${props.length === 1 ? 'un inmueble' : props.length + ' inmuebles'} en ${esc(delNombre(d))}. Para hablar con ${esc(a.nombre)} sobre cualquiera de ellos, o sobre una venta o un alquiler en la zona, está el teléfono de la delegación.</p>
<h3 class="h4">Especialidades</h3><div class="chips">${a.especialidades.map(e => `<span class="chip">${esc(e)}</span>`).join('')}</div>
${a.idiomas?.length ? `<h3 class="h4">Idiomas</h3><div class="chips">${a.idiomas.map(e => `<span class="chip">${esc(e)}</span>`).join('')}</div>` : ''}
<h3 class="h4">Zonas de trabajo</h3><div class="chips">${d.ciudades.map(c => `<a class="chip" href="${cityUrl(c)}">${esc(c)}</a>`).join('')}</div></section>
<section class="panel"><h2>Inmuebles de ${esc(a.nombre)} (${props.length})</h2><div class="grid g2">${props.length ? props.map(pcard).join('') : '<p class="muted">Ahora mismo no tiene inmuebles publicados.</p>'}</div></section></div>
<aside><div class="sticky contact-card" id="contacto"><h2 style="font-size:18px;font-family:var(--font)">Habla con ${esc(a.nombre)}</h2><p class="small muted">Compra, venta, alquiler o valoración sin compromiso.</p>
<form class="form" data-demo="Hemos recibido tu información. Un comercial se pondrá en contacto contigo antes de 48 horas."><select aria-label="Motivo"><option>Quiero vender</option><option>Quiero comprar</option><option>Quiero alquilar mi inmueble</option><option>Busco alquiler</option><option>Otra consulta</option></select><input required placeholder="Nombre" aria-label="Nombre"><input required type="email" placeholder="Email" aria-label="Email"><input placeholder="Teléfono" aria-label="Teléfono"><textarea placeholder="Cuéntame qué necesitas" aria-label="Mensaje"></textarea><label class="check"><input type="checkbox" required> He leído la <a href="/privacidad/" target="_blank" rel="noopener">política de privacidad</a> y acepto que Alboreda trate mis datos para responder a mi consulta.</label><button class="btn block">Enviar mensaje</button></form>
<p class="small muted" style="margin:14px 0 0">✉ ${esc(a.email)}<br>📞 <a href="tel:+34${TEL.replace(/ /g, '')}">${TEL}</a><br>🏢 ${esc(delMarca(d))}</p></div></aside></div>
<div class="sec-head"><h2>Otros agentes de ${esc(delMarca(d))}</h2></div><div class="grid g4" style="padding-bottom:60px">${otros.map(acard).join('')}</div></div>`;
    const ld = [crumbsLD(cr), { '@context': 'https://schema.org', '@type': 'Person', '@id': SITE + a.url + '#agente', name: a.nombre + ' ' + a.apellidos, jobTitle: a.nivel, url: SITE + a.url, telephone: a.tel ? '+34 ' + a.tel.replace(/ /g, '') : undefined, worksFor: { '@type': 'RealEstateAgent', '@id': SITE + ofiUrl(d) + '#oficina', name: delMarca(d) }, workLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: a.ciudad, addressCountry: 'ES' } } }];
    write(a.url, page({ path: a.url, title: `${a.nombre} ${a.apellidos} · Agente inmobiliario en ${a.ciudad} | Alboreda`, desc: `${a.nombre} ${a.apellidos}, agente inmobiliario en ${a.ciudad} (${delMarca(d)}). ${props.length} ${props.length === 1 ? 'inmueble' : 'inmuebles'} en cartera en ${delNombre(d)}.`, robots: robots(true), body, ld, nav: 'agentes', pageType: 'static' }));
    sitemap.agentes.push({ loc: a.url, lastmod: HOY, prio: '0.5' });
  });
}

// Superficie construida del inmueble, en la propiedad que admita el tipo de schema.org
// que le corresponde. Devuelve un objeto para pasar a Object.assign.
const TIPOS_CON_FLOORSIZE = ['Apartment', 'SingleFamilyResidence'];
function superficieLD(tipoSchema, m2) {
  if (!m2) return {};
  if (TIPOS_CON_FLOORSIZE.includes(tipoSchema))
    return { floorSize: { '@type': 'QuantitativeValue', value: m2, unitCode: 'MTK' } };
  return { additionalProperty: { '@type': 'PropertyValue', name: 'Superficie construida', value: m2, unitCode: 'MTK', unitText: 'm²' } };
}

// ---------------- inmobiliarias / delegaciones ----------------
const HORARIO = [['Mo,Tu,We,Th,Fr', '10:00', '14:00'], ['Mo,Tu,We,Th,Fr', '16:00', '20:00']];
// Desglosa "Praza das Atochas 10, bajo · 15001 A Coruña" en calle y código postal.
// Google valora la dirección completa en una ficha de negocio local, y el dato ya
// está en data.js: antes se tiraba y sólo se emitía la localidad.
function direccionLD(d) {
  const c = CIUDAD[d.ciudad];
  const base = { '@type': 'PostalAddress', addressLocality: d.ciudad, addressRegion: c.provincia, addressCountry: 'ES' };
  const partes = String(d.direccion || '').split(' · ');
  const calle = (partes[0] || '').trim();
  const cp = (partes[1] || '').match(/^(\d{5})\b/);
  if (calle) base.streetAddress = calle;
  if (cp) base.postalCode = cp[1];
  return base;
}

function oficinaLD(d) {
  const ld = { '@context': 'https://schema.org', '@type': 'RealEstateAgent', '@id': SITE + ofiUrl(d) + '#oficina', name: delMarca(d), url: SITE + ofiUrl(d), image: SITE + '/marca/alboreda-og.png', logo: SITE + '/marca/alboreda-logo-tinta-600.png', telephone: '+34 ' + TEL, priceRange: '€€',
    address: direccionLD(d),
    openingHoursSpecification: HORARIO.map(h => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h[0].split(',').map(x => 'https://schema.org/' + ({ Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday' })[x]), opens: h[1], closes: h[2] })),
    areaServed: d.ciudades.map(x => ({ '@type': 'City', name: x })),
    // El nodo matriz se declara con tipo, nombre y url, no sólo con @id: estas páginas
    // no emiten ORG, así que una referencia suelta se quedaba sin destino y Google no
    // podía resolverla. Mantiene el mismo @id, de modo que sigue consolidando con la portada.
    parentOrganization: { '@type': 'Organization', '@id': SITE + '/#organizacion', name: 'Alboreda', url: SITE + '/' } };
  if (typeof d.lat === 'number' && typeof d.lng === 'number')
    ld.geo = { '@type': 'GeoCoordinates', latitude: +d.lat.toFixed(5), longitude: +d.lng.toFixed(5) };
  return ld;
}
function buildInmobiliarias() {
  const listaY = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a.join('');
  const napHTML = d => `<dl class="nap"><dt>Teléfono</dt><dd><a href="tel:+34${TEL.replace(/ /g, '')}">${TEL}</a></dd><dt>Horario</dt><dd>${esc(HORARIO_TXT)}</dd><dt>Dónde trabajamos</dt><dd>${d.ciudades.map(x => `<a class="lnk" href="${cityUrl(x)}">${esc(x)}</a>`).join(', ')}</dd></dl>`;
  const enlacesCiudad = ciudad => CATS.flatMap(k => k.ops.map(o => [k, o])).filter(([k, o]) => countCiudad(k, o, ciudad) && urlCiudad(k, o, ciudad)).map(([k, o]) => `<a href="${urlCiudad(k, o, ciudad)}">${k.Pl} ${OPS[o].txt} en ${esc(ciudad)} <span>${countCiudad(k, o, ciudad)}</span></a>`).join('');
  const servicios = ciudad => `<section class="panel"><h2>Qué hacemos por ti</h2><div class="grid g2 svc"><div><h3>Vender</h3><p>Valoración con comparables reales, reportaje profesional, difusión en los portales y en nuestra propia cartera de compradores, y un informe semanal de visitas.</p><a class="lnk" href="/vender.html">Vender con Alboreda →</a></div><div><h3>Comprar</h3><p>Un agente que filtra por ti, te enseña todos los inmuebles que encajan con lo que buscas y te acompaña con la hipoteca.</p><a class="lnk" href="${urlCiudad(CATS[0], 'venta', ciudad)}">Pisos en venta en ${esc(ciudad)} →</a></div><div><h3>Alquilar</h3><p>Inquilinos con solvencia comprobada, contrato revisado y entrega de llaves con inventario.</p><a class="lnk" href="${urlCiudad(CATS[0], 'alquiler', ciudad)}">Pisos en alquiler en ${esc(ciudad)} →</a></div><div><h3>Valorar</h3><p>Valoración gratuita en 48 horas, sin compromiso, preparada por un agente que conoce tu calle.</p><a class="lnk" href="/vender.html#valoracion">Pedir valoración →</a></div></div></section>`;
  const contacto = d => `<aside><div class="sticky contact-card"><h2 style="font-size:18px;font-family:var(--font)">Contacta con ${esc(delMarca(d))}</h2><p class="small muted"><a href="tel:+34${TEL.replace(/ /g, '')}">${TEL}</a> · ${esc(HORARIO_TXT)}</p><form class="form" data-demo="Hemos recibido tu información. Un comercial se pondrá en contacto contigo antes de 48 horas."><select aria-label="Motivo"><option>Quiero vender</option><option>Quiero comprar</option><option>Quiero alquilar</option><option>Valoración gratuita</option></select><input required placeholder="Nombre" aria-label="Nombre"><input required placeholder="Teléfono" aria-label="Teléfono"><textarea placeholder="¿En qué podemos ayudarte?" aria-label="Mensaje"></textarea><label class="check"><input type="checkbox" required> He leído la <a href="/privacidad/" target="_blank" rel="noopener">política de privacidad</a> y acepto que Alboreda trate mis datos para responder a mi consulta.</label><button class="btn block">Enviar</button></form></div></aside>`;
  const otrasOficinas = d => `<div><h3>Otras delegaciones</h3>${D.delegaciones.filter(x => x.id !== d.id).map(x => `<a href="${ofiUrl(x)}">${esc(delMarca(x))} <span>${esc(x.ciudad)}</span></a>`).join('')}</div>`;

  // --- páginas de oficina: /inmobiliaria/{nombre-de-la-delegación}/ ---
  D.delegaciones.forEach(d => {
    const ags = D.agentes.filter(a => a.delegacion === d.id).sort((a, b) => b.activos - a.activos);
    const zona = listaY(d.ciudades), pth = ofiUrl(d);
    const props = disp.filter(p => (d.atiende || d.ciudades).includes(p.ciudad)).slice(0, 4);
    const faq = [
      [`¿Cómo contacto con ${delMarca(d)}?`, `Por teléfono en el <a href="tel:+34${TEL.replace(/ /g, '')}">${TEL}</a> o por el formulario de esta página. ${esc(HORARIO_TXT)} Las visitas y las reuniones son siempre con cita previa.`],
      [`¿En qué zonas trabaja ${delMarca(d)}?`, `En ${d.ciudades.map(c => `<a href="${cityUrl(c)}">${esc(c)}</a>`).join(', ')} y sus alrededores.`],
      ['¿Cuánto cobra Alboreda?', 'Nuestros honorarios suelen estar entre el 3 % y el 5 % del precio de venta, y una mensualidad en los alquileres. Antes de empezar te los damos por escrito en el encargo.'],
    ];
    const cr = [['Inicio', '/'], ['Inmobiliarias', '/inmobiliaria/'], [delMarca(d), pth]];
    const body = `<section class="profile-hero"><div class="wrap" style="display:block"><div class="eyebrow">Inmobiliaria en ${esc(zona)}</div><h1>${esc(delMarca(d))}</h1><p style="color:#b5bfcf;max-width:700px;margin:0">${ags.length} agentes inmobiliarios para comprar, vender o alquilar en ${esc(zona)}. Un solo agente responsable de tu operación, de la valoración a la notaría.</p></div></section>
<div class="wrap">${crumbsHTML(cr)}<div class="detail" style="padding-top:8px"><div>
<section class="panel"><h2>Cómo contactar</h2>${napHTML(d)}</section>
<section class="panel"><h2>Zonas en las que trabajamos</h2>${d.ciudades.map(c => `<h3 class="h4"><a class="lnk" href="${cityUrl(c)}">Inmobiliaria en ${esc(c)}</a></h3><div class="related-inline">${enlacesCiudad(c)}</div>`).join('')}${props.length ? `<div class="grid g2" style="margin-top:16px">${props.map(pcard).join('')}</div>` : ''}</section>
${servicios(d.ciudad)}
<section class="panel"><h2>Preguntas frecuentes</h2>${faqHTML(faq)}</section></div>
${contacto(d)}</div>
<div class="sec-head"><h2>El equipo de ${esc(delMarca(d))}</h2><a class="btn ghost sm" href="/agentes/">Todos los agentes →</a></div><div class="grid g3">${ags.map(acard).join('')}</div>
<section class="related" style="margin-top:40px">${otrasOficinas(d)}</section><div style="height:50px"></div></div>`;
    write(pth, page({ path: pth, title: `${delMarca(d)} · Inmobiliaria en ${zona}`, desc: `${delMarca(d)}, inmobiliaria en ${zona}: ${ags.length} agentes para comprar, vender o alquilar. Tel. ${TEL}. Valoración gratuita en 48 h.`, robots: robots(true), body, ld: [crumbsLD(cr), oficinaLD(d), faqLD(faq)], nav: 'inmobiliarias', pageType: 'static' }));
    sitemap.paginas.push({ loc: pth, lastmod: HOY, prio: '0.8' });
  });

  // --- páginas locales: /inmobiliaria/{ciudad}/ (si la ciudad no coincide con el nombre de la oficina) ---
  D.ciudades.forEach(c => {
    const d = DEL_DE_CIUDAD[c.ciudad], pth = cityUrl(c.ciudad);
    if (pth === ofiUrl(d)) return;
    const ags = D.agentes.filter(a => a.delegacion === d.id).sort((a, b) => (b.ciudad === c.ciudad) - (a.ciudad === c.ciudad) || b.activos - a.activos);
    const props = disp.filter(p => p.ciudad === c.ciudad).slice(0, 4);
    const faq = [
      [`¿Qué inmobiliaria hay en ${c.ciudad}?`, `<a href="${ofiUrl(d)}">${esc(delMarca(d))}</a>, con ${ags.length} agentes que trabajan en ${esc(listaY(d.ciudades))}. Teléfono <a href="tel:+34${TEL.replace(/ /g, '')}">${TEL}</a>; atendemos con cita previa.`],
      [`¿Cuánto cobra una inmobiliaria en ${c.ciudad}?`, 'Los honorarios de los agentes Alboreda suelen estar entre el 3 % y el 5 % del precio de venta, y una mensualidad en los alquileres. Antes de empezar te los damos por escrito en el encargo.'],
      [`¿Cuánto vale mi casa en ${c.ciudad}?`, `Un agente de la zona te prepara una <a href="/vender.html#valoracion">valoración gratuita</a> en 48 horas con comparables reales de ${esc(c.ciudad)}. Para orientarte, mira antes <a href="/precio-vivienda/${slug(c.ciudad)}/">el precio del metro cuadrado en ${esc(c.ciudad)}</a>.`],
      [`¿Qué agentes trabajan en ${c.ciudad}?`, ags.slice(0, 4).map(a => `<a href="${a.url}">${esc(a.nombre + ' ' + a.apellidos)}</a>`).join(', ') + ` y el resto del equipo de ${esc(delMarca(d))}.`]
    ];
    const cr = [['Inicio', '/'], ['Inmobiliarias', '/inmobiliaria/'], [delMarca(d), ofiUrl(d)], [c.ciudad, pth]];
    const body = `<section class="profile-hero"><div class="wrap" style="display:block"><div class="eyebrow">${esc(delMarca(d))}</div><h1>Inmobiliaria en ${esc(c.ciudad)}</h1><p style="color:#b5bfcf;max-width:700px;margin:0">${esc(introCiudad(c, CATS[0], 'venta', disp.filter(p => p.ciudad === c.ciudad)))}</p></div></section>
<div class="wrap">${crumbsHTML(cr)}<div class="detail" style="padding-top:8px"><div>
<section class="panel"><h2>Tu oficina para ${esc(c.ciudad)}: ${esc(delMarca(d))}</h2>${napHTML(d)}<p style="margin:14px 0 0"><a class="btn sm" href="${ofiUrl(d)}">Ver la oficina y todo el equipo</a></p></section>
<section class="panel"><h2>Inmuebles en ${esc(c.ciudad)}</h2><div class="related-inline">${enlacesCiudad(c.ciudad)}</div>${props.length ? `<div class="grid g2" style="margin-top:16px">${props.map(pcard).join('')}</div>` : ''}</section>
${servicios(c.ciudad)}
<section class="panel"><h2>Preguntas frecuentes</h2>${faqHTML(faq)}</section></div>
${contacto(d)}</div>
<div class="sec-head"><h2>Agentes inmobiliarios en ${esc(c.ciudad)}</h2><a class="btn ghost sm" href="${ofiUrl(d)}">Equipo de ${esc(delNombre(d))} →</a></div><div class="grid g3">${ags.slice(0, 6).map(acard).join('')}</div>
<section class="related" style="margin-top:40px"><div><h3>También en ${esc(delMarca(d))}</h3><a href="${ofiUrl(d)}">Oficina ${esc(delMarca(d))}</a>${d.ciudades.filter(x => x !== c.ciudad).map(x => `<a href="${cityUrl(x)}">Inmobiliaria en ${esc(x)}</a>`).join('')}</div>${otrasOficinas(d)}</section><div style="height:50px"></div></div>`;
    write(pth, page({ path: pth, title: `Inmobiliaria en ${c.ciudad} · ${delMarca(d)} · ${ags.length} agentes`, desc: `Inmobiliaria en ${c.ciudad}: agentes de ${delMarca(d)} para comprar, vender o alquilar. Tel. ${TEL}. Valoración gratuita en 48 h.`, robots: robots(true), body, ld: [crumbsLD(cr), faqLD(faq)], nav: 'inmobiliarias', pageType: 'static' }));
    sitemap.paginas.push({ loc: pth, lastmod: HOY, prio: '0.7' });
  });

  // --- índice ---
  const cards = D.delegaciones.map(d => {
    const dir = D.agentes.filter(a => a.delegacion === d.id)[0];
    return `<div class="dcard" id="${d.id}"><h3><a href="${ofiUrl(d)}">${esc(delMarca(d))}</a></h3><div class="small muted">📞 <a href="tel:+34${TEL.replace(/ /g, '')}">${TEL}</a></div>` +
      `<div class="small">Inmobiliaria en: ${d.ciudades.map(c => `<a class="lnk" href="${cityUrl(c)}">${esc(c)}</a>`).join(', ')}</div><div class="nums"><div><b>${d.agentes}</b>agentes</div><div><b>${d.inmuebles}</b>inmuebles</div></div>` +
      `</div>`;
  }).join('');
  const markers = D.delegaciones.map(d => ({ ll: [d.lat, d.lng], t: delMarca(d), u: ofiUrl(d), sede: !!d.sede, r: 8 + d.agentes }));
  const body = `<section class="profile-hero"><div class="wrap" style="display:block"><div class="eyebrow">Dónde estamos</div><h1>Delegaciones de Alboreda</h1><p style="color:#b5bfcf;max-width:660px;margin:0">${D.delegaciones.length} delegaciones y ${D.ciudades.length} ciudades con agentes inmobiliarios de Alboreda. Atendemos siempre con cita previa; el agente de tu zona te acompaña de la valoración a la notaría. Director que conoce el mercado local.</p></div></section>
<div class="wrap" style="padding:10px 22px 60px">${crumbsHTML([['Inicio', '/'], ['Inmobiliarias', '/inmobiliaria/']])}<div id="delmap" class="lazy-map" data-map='${esc(JSON.stringify({ fit: true, markers }))}'><button class="btn ghost sm">Cargar mapa</button></div><div class="grid g3" style="margin-top:26px">${cards}</div>
<section class="related" style="margin-top:40px"><div><h3>Inmobiliaria por ciudad</h3><div class="related-inline">${D.ciudades.filter(c => !c.fueraDeZona).map(c => `<a href="${cityUrl(c.ciudad)}">Inmobiliaria en ${esc(c.ciudad)}</a>`).join('')}</div></div></section>
${D.ciudades.some(c => c.fueraDeZona) ? `<section class="related" style="margin-top:28px"><div><h3>Otras zonas donde tenemos inmuebles</h3><p class="muted small" style="margin:-4px 0 10px">Aquí no hay oficina abierta: estos inmuebles los lleva la delegación más cercana.</p><div class="related-inline">${D.ciudades.filter(c => c.fueraDeZona).map(c => `<a href="${cityUrl(c.ciudad)}">Inmuebles en ${esc(c.ciudad)}</a>`).join('')}</div></div></section>` : ''}
<div class="band" style="margin-top:40px"><div><h2>¿No hay oficina en tu zona?</h2><p>Buscamos directores de delegación y agentes fundadores para abrir nuevas zonas.</p></div><div style="text-align:right"><a class="btn" href="/unete.html#solicitud">Abrir una oficina</a></div></div></div>`;
  write('/inmobiliaria/', page({ path: '/inmobiliaria/', title: 'Delegaciones de Alboreda Inmobiliaria en España', desc: `Encuentra tu inmobiliaria Alboreda: ${D.delegaciones.length} delegaciones en ${D.ciudades.length} ciudades para comprar, vender y alquilar.`, robots: robots(true), body, nav: 'inmobiliarias', ld: [crumbsLD([['Inicio', '/'], ['Inmobiliarias', '/inmobiliaria/']])].concat(D.delegaciones.map(d => oficinaLD(d))) }));
  sitemap.paginas.push({ loc: '/inmobiliaria/', lastmod: HOY, prio: '0.8' });
}

// ---------------- páginas raíz ----------------
const ROOT_PAGES = {
  'index.html': { canonical: '/', idx: true, nav: '' },
  'inmuebles.html': { canonical: '/inmuebles.html', idx: false, nav: 'comprar' },
  'inmueble.html': { canonical: false, idx: false, nav: 'comprar', stub: true },
  'agentes.html': { canonical: '/agentes/', idx: false, nav: 'agentes', stub: true },
  'agente.html': { canonical: false, idx: false, nav: 'agentes', stub: true },
  'delegaciones.html': { canonical: '/inmobiliaria/', idx: false, nav: 'inmobiliarias', stub: true },
  'unete.html': { canonical: '/unete.html', idx: true, nav: 'unete' },
  'vender.html': { canonical: '/vender.html', idx: true, nav: 'vender' },
  'alertas.html': { canonical: '/alertas.html', idx: true, nav: 'comprar' },
  'favoritos.html': { canonical: false, idx: false, nav: '' },
  '404.html': { canonical: false, idx: false, nav: '' }
};

// ---------------- precios por zona ----------------
// Lo que cuesta el metro cuadrado en cada ciudad y barrio, calculado con la
// cartera propia. Es oferta, no operaciones cerradas: así se dice en la página.
function mediana(a) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }
function eurM2(list) { return mediana(list.map(p => precioM2(p)).filter(Boolean).map(Math.round)); }

// ---------------- hubs de operación (/comprar/ y /alquilar/) ----------------
function buildHubs() {
  [['venta', 'comprar'], ['alquiler', 'alquilar']].forEach(([op, slugOp]) => {
    const url = '/' + slugOp + '/';
    const total = disp.filter(p => esOp(p, op)).length;
    const cats = CATS.filter(k => k.ops.includes(op)).map(k => {
      const n = disp.filter(p => esOp(p, op) && k.tipos.includes(p.tipo)).length;
      return { k, n };
    }).filter(x => x.n).sort((a, b) => b.n - a.n);
    const tarjetas = '<div class="grid g3 hub-cats">' + cats.map(({ k, n }) =>
      `<a class="hub-cat" href="${base(k, op)}"><b>${k.Pl} ${OPS[op].txt}</b><span>${n} ${plural(n, 'anuncio', 'anuncios')}</span></a>`).join('') + '</div>';

    const ciudades = D.ciudades.map(c => {
      const n = disp.filter(p => esOp(p, op) && p.ciudad === c.ciudad).length;
      const u = CATS.filter(k => k.ops.includes(op)).map(k => urlCiudad(k, op, c.ciudad)).filter(Boolean)[0];
      return { c, n, u };
    }).filter(x => x.n && x.u).sort((a, b) => b.n - a.n).slice(0, 16);
    const zonas = '<div class="geo-index"><div>' +
      ciudades.map(x => `<a href="${x.u}">${esc(x.c.ciudad)} <span>${x.n}</span></a>`).join('') + '</div></div>';

    // últimos inmuebles publicados de esta operación
    // Solo viviendas, y lo recien captado primero.
    const deLaOp = disp.filter(p => esOp(p, op));
    const soloCasas = deLaOp.filter(esVivienda);
    const ultimos = (soloCasas.length >= 4 ? soloCasas : deLaOp)
      .slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 12);
    const listado = ultimos.length
      ? `<div class="sec-head" style="margin-top:34px"><div><h2>Últimos inmuebles ${OPS[op].txt}</h2><p class="muted">Lo que acaba de entrar en nuestras delegaciones.</p></div><a class="btn ghost sm" href="/inmuebles.html?op=${op}">Ver todos</a></div>
<div class="grid g4">${ultimos.map(pcard).join('')}</div>` : '';

    const dels = D.delegaciones.map(d => `<a href="${ofiUrl(d)}">${esc(delNombre(d))}</a>`).join('');
    const faq = op === 'venta' ? [
      ['¿Cuánto cuesta comprar con Alboreda?', 'Al comprador no le cobramos honorarios: nuestros honorarios los paga quien vende. Lo que sí pagas son los gastos propios de la compra (impuestos, notaría, registro y, si la hay, la hipoteca).'],
      ['¿Puedo ver un inmueble el mismo día?', `Depende de la agenda del propietario y del agente, pero lo normal es cerrar la visita en 24 o 48 horas. Escríbenos por el formulario de la ficha o llámanos al <a href="tel:+34${TEL.replace(/ /g, '')}">${TEL}</a>.`],
      ['¿Me ayudáis con la hipoteca?', 'Sí. Tu agente te dice desde el principio qué cuota aproximada te queda y te pone en contacto con el banco o con el intermediario que mejor encaje con tu caso. No cobramos nada por eso.'],
      ['No encuentro nada de lo que busco. ¿Qué hago?', `Crea una <a href="/alertas.html?op=${op}">alerta</a>: nos dices qué buscas y te avisamos en cuanto entra algo que encaje, normalmente antes de que salga en los portales.`]
    ] : [
      ['¿Qué papeles me van a pedir para alquilar?', 'Lo habitual: DNI o NIE, las últimas nóminas o la declaración de la renta si eres autónomo, y el contrato de trabajo. El propietario decide qué garantías pide, y nosotros te lo decimos antes de que visites nada.'],
      ['¿Hay que pagar honorarios por alquilar?', 'Desde la ley de vivienda de 2023, los honorarios de intermediación en el alquiler de vivienda los paga el propietario. Tú pagas la fianza y, si la hay, la garantía adicional que marque el contrato.'],
      ['¿Admitís mascotas?', 'Depende de cada propietario. En el buscador puedes filtrar por «admite mascotas» para ver solo los que sí.'],
      ['No encuentro nada de lo que busco. ¿Qué hago?', `Crea una <a href="/alertas.html?op=${op}">alerta</a>: nos dices qué buscas y te avisamos en cuanto entra algo que encaje, normalmente antes de que salga en los portales.`]
    ];

    const h1 = op === 'venta' ? 'Comprar vivienda, locales, garajes y terrenos' : 'Alquilar vivienda, locales y garajes';
    const intro = op === 'venta'
      ? `Comprar casa no es una operación: es una mudanza, un colegio nuevo, una hipoteca que dura veinte años. Por eso empezamos por lo que de verdad necesitas y no por lo que tenemos en cartera. Ahora mismo tenemos ${total} ${plural(total, 'inmueble', 'inmuebles')} en venta.`
      : `Un alquiler bien hecho es el que no da problemas ni al que entra ni al que deja su casa. Miramos las garantías, explicamos el contrato y acompañamos la entrega. Ahora mismo tenemos ${total} ${plural(total, 'inmueble', 'inmuebles')} en alquiler.`;

    const body = `<div class="wrap landing">${crumbsHTML([['Inicio', '/'], [op === 'venta' ? 'Comprar' : 'Alquilar', null]])}
<div class="land-head"><div><h1>${esc(h1)}</h1><p class="muted">${intro}</p></div></div>
${buscadorHTML({ key: 'hub', tipos: ['Piso'], Pl: 'Inmuebles', pl: 'inmuebles', sing: 'inmueble' }, op, null, 'hub')}
${listado}
<h2 style="margin-top:38px">Qué puedes ${op === 'venta' ? 'comprar' : 'alquilar'}</h2>
${tarjetas}
<h2 style="margin-top:34px">Por ciudad</h2>
${zonas}
<section class="alerta-box"><div><h2>¿No has encontrado lo que buscabas?</h2><p>Seguimos buscándolo por ti. Guardamos tu búsqueda y, en cuanto entre algo que encaje, te lo mandamos por WhatsApp o por email.</p></div><a class="btn" href="/alertas.html?op=${op}">Crear una alerta</a></section>
<section class="panel"><h2>Preguntas frecuentes</h2>${faqHTML(faq)}</section>
<section class="related"><div><h3>Nuestras delegaciones</h3>${dels}</div></section>
</div>`;
    const title = (op === 'venta' ? 'Comprar casa, piso o local' : 'Alquilar piso, casa o local') + ` · ${total} anuncios | Alboreda`;
    const desc = op === 'venta'
      ? `${total} inmuebles en venta con Alboreda Inmobiliaria: pisos, casas, locales, garajes y terrenos en Galicia, Asturias y toda España. Tu agente te acompaña hasta la firma.`
      : `${total} inmuebles en alquiler con Alboreda Inmobiliaria: pisos, casas, locales y garajes. Contratos claros y acompañamiento en la entrega.`;
    write(url, page({ path: url, title, desc, robots: robots(true), body, ld: [crumbsLD([['Inicio', '/'], [op === 'venta' ? 'Comprar' : 'Alquilar', url]]), faqLD(faq)].filter(Boolean), nav: slugOp, pageType: 'hub' }));
    sitemap.paginas.push({ loc: url, lastmod: HOY, prio: '0.9' });
  });
}

function buildPrecios() {
  const ciudades = D.ciudades.filter(c => disp.filter(p => p.ciudad === c.ciudad && esOp(p, 'venta')).length >= 4);
  const fila = c => {
    const v = disp.filter(p => p.ciudad === c.ciudad && esOp(p, 'venta') && ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft', 'Casa', 'Casa adosada', 'Chalet', 'Villa de lujo'].includes(p.tipo));
    return { c, v, m2: eurM2(v) };
  };
  const filas = ciudades.map(fila).filter(f => f.m2).sort((a, b) => b.m2 - a.m2);

  // --- hub ---
  const tablaHub = `<div style="overflow-x:auto"><table class="cmp"><thead><tr><th>Ciudad</th><th>Precio medio</th><th>€/m²</th><th>Inmuebles</th></tr></thead><tbody>` +
    filas.map(f => `<tr><td><a class="lnk" href="/precio-vivienda/${slug(f.c.ciudad)}/">${esc(f.c.ciudad)}</a></td><td>${eur(mediana(f.v.map(p => p.precio)))}</td><td><b>${num(f.m2)} €/m²</b></td><td>${f.v.length}</td></tr>`).join('') +
    `</tbody></table></div>`;
  const bodyHub = `<div class="wrap" style="padding:36px 22px 60px">
${crumbsHTML([['Inicio', '/'], ['Precio de la vivienda', null]])}
<div class="sec-head"><div><h1>Precio de la vivienda por ciudad</h1><p>Lo que cuesta el metro cuadrado en las ${filas.length} ciudades donde trabajamos, calculado con los inmuebles que tenemos en cartera. Se actualiza en cada publicación de la web.</p></div></div>
${tablaHub}
<p class="small muted" style="margin-top:18px">Estos precios son los de los inmuebles a la venta, no los de las operaciones cerradas: el precio final suele quedar por debajo. Si quieres saber cuánto vale tu casa de verdad, <a class="lnk" href="/vender.html#valoracion">pide una valoración gratuita</a>.</p>
</div>`;
  // Esta página se publicaba sin ningún dato estructurado, ni siquiera la miga de pan
  // que ya mostraba en el HTML. Se emite la miga y el listado de ciudades.
  const ldHub = [
    crumbsLD([['Inicio', '/'], ['Precio de la vivienda', '/precio-vivienda/']]),
    { '@context': 'https://schema.org', '@type': 'ItemList', '@id': SITE + '/precio-vivienda/#listado',
      name: 'Precio de la vivienda por ciudad', numberOfItems: filas.length,
      itemListElement: filas.map((f, i) => ({ '@type': 'ListItem', position: i + 1, name: f.c.ciudad, url: SITE + '/precio-vivienda/' + slug(f.c.ciudad) + '/' })) },
  ];
  write('/precio-vivienda/', page({ path: '/precio-vivienda/', title: 'Precio de la vivienda por ciudad | Alboreda', desc: `Precio medio del metro cuadrado en ${filas.length} ciudades de España. Datos de la cartera de Alboreda, actualizados.`, robots: robots(true), body: bodyHub, ld: ldHub, nav: '', pageType: 'static' }));
  sitemap.paginas.push({ loc: '/precio-vivienda/', lastmod: HOY, prio: '0.7' });

  // --- una por ciudad ---
  filas.forEach(f => {
    const c = f.c, u = `/precio-vivienda/${slug(c.ciudad)}/`;
    const alq = disp.filter(p => p.ciudad === c.ciudad && esOp(p, 'alquiler') && p.m2 > 0);
    const zonas = [...new Set(f.v.map(p => p.zona))].map(z => {
      const l = f.v.filter(p => p.zona === z);
      return { z, n: l.length, m2: eurM2(l), med: mediana(l.map(p => p.precio)) };
    }).filter(x => x.n >= CFG.minimoBarrio && x.m2).sort((a, b) => b.m2 - a.m2);

    const tabla = zonas.length ? `<div style="overflow-x:auto"><table class="cmp"><thead><tr><th>Barrio</th><th>€/m²</th><th>Precio medio</th><th>En venta</th></tr></thead><tbody>` +
      zonas.map(x => `<tr><td>${esc(x.z)}</td><td><b>${num(x.m2)} €/m²</b></td><td>${eur(x.med)}</td><td>${x.n}</td></tr>`).join('') + `</tbody></table></div>` :
      '<p class="muted">Todavía no tenemos inmuebles suficientes en cada barrio para dar un precio por zona fiable.</p>';

    const caro = zonas[0], barato = zonas[zonas.length - 1];
    const comparacion = zonas.length > 1 ? `<p>En ${esc(c.ciudad)}, el barrio más caro es <b>${esc(caro.z)}</b>, con ${num(caro.m2)} €/m², y el más asequible <b>${esc(barato.z)}</b>, con ${num(barato.m2)} €/m². La diferencia entre uno y otro es de ${Math.round((caro.m2 / barato.m2 - 1) * 100)} %: un piso de 90 m² cuesta ${eur(Math.round((caro.m2 - barato.m2) * 90))} más en ${esc(caro.z)} que en ${esc(barato.z)}.</p>` : '';

    const faq = [
      [`¿Cuánto cuesta el metro cuadrado en ${c.ciudad}?`, `Ahora mismo, la mediana de nuestra cartera en ${esc(c.ciudad)} está en <b>${num(f.m2)} €/m²</b> en venta${alq.length >= 3 ? `, y el alquiler en ${num(eurM2(alq))} € por metro cuadrado al mes` : ''}.`],
      [`¿Este precio es el que se paga al final?`, `No. Es el precio al que se publican los inmuebles. En una operación normal, el precio de cierre queda algo por debajo, y cuánto depende de la zona y del tiempo que lleve el inmueble publicado.`],
      [`¿Cómo sé lo que vale mi casa en ${c.ciudad}?`, `Un precio por metro cuadrado sirve para orientarse, pero no para poner precio a una vivienda concreta: el estado, la planta, la orientación y la luz cambian mucho el resultado. <a href="/vender.html#valoracion">Pide una valoración gratuita</a> y un agente de la zona la prepara en 48 horas.`]
    ];

    const body = `<div class="wrap" style="padding:36px 22px 60px">
${crumbsHTML([['Inicio', '/'], ['Precio de la vivienda', '/precio-vivienda/'], [c.ciudad, null]])}
<div class="sec-head"><div><h1>Precio de la vivienda en ${esc(c.ciudad)}</h1><p>Qué cuesta el metro cuadrado en ${esc(c.ciudad)} y en cada uno de sus barrios, con los ${f.v.length} inmuebles que tenemos ahora mismo a la venta en la ciudad.</p></div></div>
<div class="hero-stats" style="margin:0 0 26px;gap:34px"><div><b>${num(f.m2)} €/m²</b><span>en venta</span></div><div><b>${eur(mediana(f.v.map(p => p.precio)))}</b><span>precio medio</span></div>${alq.length >= 3 ? `<div><b>${num(eurM2(alq))} €/m²</b><span>en alquiler, al mes</span></div>` : ''}</div>
<section class="panel"><h2>Por barrios</h2>${tabla}${comparacion}</section>
<section class="panel"><h2>Qué hay a la venta en ${esc(c.ciudad)}</h2><p>Puedes ver toda la oferta en <a class="lnk" href="${urlCiudad(CATS[0], 'venta', c.ciudad) || '/pisos-en-venta/'}">pisos en venta en ${esc(c.ciudad)}</a> y en <a class="lnk" href="${urlCiudad(CATS[1], 'venta', c.ciudad) || '/casas-en-venta/'}">casas en venta en ${esc(c.ciudad)}</a>.</p></section>
<section class="panel"><h2>Preguntas frecuentes</h2>${faqHTML(faq)}</section>
<p class="small muted">Datos calculados con la cartera de Alboreda el ${new Date().toLocaleDateString('es-ES')}. Son precios de oferta, no de operaciones cerradas.</p>
</div>`;
    const ld = [ORG, crumbsLD([['Inicio', '/'], ['Precio de la vivienda', '/precio-vivienda/'], [c.ciudad, u]])];
    const f2 = faqLD(faq); if (f2) ld.push(f2);
    write(u, page({ path: u, title: `Precio de la vivienda en ${c.ciudad}: ${num(f.m2)} €/m² | Alboreda`, desc: `El metro cuadrado en ${c.ciudad} está en ${num(f.m2)} € en venta. Precio por barrios y precio medio, con la cartera de Alboreda.`, robots: robots(true), body, ld, nav: '', pageType: 'static' }));
    sitemap.paginas.push({ loc: u, lastmod: HOY, prio: '0.6' });
  });
  // precios por barrio, para la valoración instantánea del navegador
  const feed = {};
  filas.forEach(f => {
    const barrios = {};
    [...new Set(f.v.map(p => p.zona))].forEach(z => {
      const l = f.v.filter(p => p.zona === z);
      if (l.length >= 2 && eurM2(l)) barrios[z] = eurM2(l);
    });
    feed[f.c.ciudad] = { m2: f.m2, barrios };
  });
  const dirF = path.join(ROOT, 'feed');
  if (!fs.existsSync(dirF)) fs.mkdirSync(dirF, { recursive: true });
  fs.writeFileSync(path.join(dirF, 'precios.json'), JSON.stringify({ generado: HOY, ciudades: feed }));
  return filas;
}

function buildRoot() {
  Object.keys(ROOT_PAGES).forEach(f => {
    const cfg = ROOT_PAGES[f], file = path.join(ROOT, f);
    let h = fs.readFileSync(file, 'utf8');
    h = h.replace(/<!--header-->[\s\S]*?<!--\/header-->|<div id="site-header"><\/div>/, '<!--header-->' + header(cfg.nav) + '<!--/header-->');
    h = h.replace(/<!--footer-->[\s\S]*?<!--\/footer-->|<div id="site-footer"><\/div>/, '<!--footer-->' + footer() + '<!--/footer-->');
    h = h.replace(/<!--css-->[\s\S]*?<!--\/css-->|<link rel="stylesheet" href="\/assets\/styles\.css">/, cssTag());
    h = h.replace(/<meta name="googlebot"[^>]*>\n?/, '');
    if (!cfg.stub) h = h.replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${robots(cfg.idx)}">`);
    if (!cfg.stub) h = h.replace(/<link rel="canonical"[^>]*>\n?/, '');
    if (cfg.canonical && !cfg.stub) h = h.replace(/(<meta name="robots"[^>]*>)/, `$1\n<link rel="canonical" href="${SITE}${cfg.canonical}">`);
    if (f === 'unete.html') h = h.replace(/<select id="j-del">[\s\S]*?<\/select>/, '<select id="j-del">' + D.delegaciones.map(d => '<option>' + esc(delNombre(d)) + '</option>').join('') + '<option>Otra zona (abrir nueva delegación)</option></select>');
    if (f === 'vender.html') {
      h = h.replace(/<select id="v-ciudad">[\s\S]*?<\/select>/, '<select id="v-ciudad">' + D.ciudades.map(c => '<option>' + esc(c.ciudad) + '</option>').join('') + '</select>');
      h = h.replace(/<div class="grid" id="v-agentes">[\s\S]*?<\/div><!--\/vag-->|<div class="grid" id="v-agentes"><\/div>/, '<div class="grid" id="v-agentes">' + D.agentes.slice().sort((a, b) => b.activos - a.activos).slice(0, 3).map(acard).join('') + '</div><!--/vag-->');
    }
    const heroImg = (h.match(/--hero-img:url\('([^']+)'\)/) || [])[1];
    if (heroImg) {
      /* El heroe se pinta con image-set(), asi que el navegador usa el AVIF y el
         webp solo es el respaldo. Precargar el webp, como se hacia antes, bajaba
         84 KB que no se llegaban a usar y dejaba sin precargar la imagen que de
         verdad se pinta (que es ademas el elemento del LCP). */
      const heroAvif = heroImg.replace(/\.webp$/, '.avif');
      const hayAvif = fs.existsSync(path.join(ROOT, heroAvif.replace(/^\//, '')));
      const pre = hayAvif
        ? `<link rel="preload" as="image" href="${heroAvif}" type="image/avif" fetchpriority="high">`
        : `<link rel="preload" as="image" href="${heroImg}" type="image/webp" fetchpriority="high">`;
      h = h.replace(/<link rel="preload" as="image"[^>]*>\n?/, '');
      h = h.replace('<!--css-->', `${pre}\n<!--css-->`);

      /* Version de 960 px para moviles: en una pantalla de 400 px de ancho no
         tiene sentido bajar la de 1600 (60 KB en AVIF frente a 28 KB). */
      const peq = heroImg.replace(/-1600\.webp$/, '-960');
      if (peq !== heroImg && fs.existsSync(path.join(ROOT, (peq + '.webp').replace(/^\//, '')))) {
        const setPeq = fs.existsSync(path.join(ROOT, (peq + '.avif').replace(/^\//, '')))
          ? `image-set(url('${peq}.avif') type('image/avif'),url('${peq}.webp') type('image/webp'))`
          : `url('${peq}.webp')`;
        h = h.replace(/(<section class="hero" style="[^"]*)(")/, `$1;--hero-img-s:${setPeq}$2`);
      }
    }
    if (f === 'index.html') {
      const dest = disp.filter(p => p.exclusiva && esOp(p, 'venta') && ['Piso', 'Casa', 'Chalet', 'Ático', 'Dúplex'].includes(p.tipo)).slice(0, 6);
      const top = D.agentes.slice().sort((a, b) => b.activos - a.activos).slice(0, 4);
      /* Las ciudades de la portada.
         Antes era una lista escrita a mano —Madrid, Barcelona, Málaga…— con
         identificadores de fotos de Unsplash que venían de la demostración.
         Dos problemas: las fotos salían rotas, porque esos identificadores ya
         no se resuelven contra nada, y las ciudades eran sitios donde no hay
         ni un inmueble. Ahora salen de la cartera, con una foto de un inmueble
         de verdad de cada ciudad. */
      const cityHTML = D.ciudades
        .map(c => ({ ciudad: c.ciudad, n: countCiudad(CATS[0], 'venta', c.ciudad) }))
        .filter(x => x.n)
        .sort((a, b) => b.n - a.n)
        .slice(0, 8)
        .map(x => {
          // Los mismos inmuebles que se cuentan arriba: pisos en venta de esa
          // ciudad. Si aquí se cogieran todos los tipos saldría «1 piso · 5
          // agentes», que no se sostiene.
          const deAhi = (ZONAS.get(zkey(CATS[0], 'venta', x.ciudad)) || []);
          const conFoto = deAhi.find(p => p.fotos && p.fotos.length);
          const foto = conFoto ? img(conFoto.fotos[0], 480) : '';
          /* Cuántos agentes atienden esa ciudad. Antes se contaban los que
             tienen allí la central de su delegación, y por eso Narón salía con
             «0 agentes» teniendo siete pisos: nadie tiene la central en Narón.
             Lo que importa es quién lleva inmuebles allí, que es quien va a
             coger el teléfono. */
          const ags = new Set(deAhi.map(p => p.agente).filter(Boolean)).size;
          return `<a class="city" href="${urlCiudad(CATS[0], 'venta', x.ciudad)}">` +
            (foto ? `<img loading="lazy" decoding="async" src="${foto}" width="480" height="360" alt="Pisos en venta en ${esc(x.ciudad)}">` : '') +
            `<div><b>Pisos en venta en ${esc(x.ciudad)}</b><span>${x.n} ${x.n === 1 ? 'piso' : 'pisos'}` +
            (ags ? ` · ${ags} ${ags === 1 ? 'agente' : 'agentes'}` : '') +
            `</span></div></a>`;
        }).join('');
      h = h.replace(/<!--destacados-->[\s\S]*?<!--\/destacados-->/, '<!--destacados-->' + dest.map(pcard).join('') + '<!--/destacados-->');
      h = h.replace(/<!--topagentes-->[\s\S]*?<!--\/topagentes-->/, '<!--topagentes-->' + top.map(acard).join('') + '<!--/topagentes-->');
      h = h.replace(/<!--ciudades-->[\s\S]*?<!--\/ciudades-->/, '<!--ciudades-->' + cityHTML + '<!--/ciudades-->');
      h = h.replace(/<!--stats-->[\s\S]*?<!--\/stats-->/, `<!--stats--><div><b>${disp.length}</b><span>inmuebles activos</span></div><div><b>${D.agentes.length}</b><span>agentes</span></div><div><b>${D.delegaciones.length}</b><span>delegaciones</span></div><!--/stats-->`);
      h = h.replace(/<!--jsdata-->[\s\S]*?<!--\/jsdata-->/, `<!--jsdata--><script>window.ALB_CIUDADES=${JSON.stringify(ciudadesJS())};</script><!--/jsdata-->`);
      const ld = [ORG, { '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE + '/#web', url: SITE + '/', name: 'Alboreda', publisher: { '@id': SITE + '/#organizacion' }, inLanguage: 'es-ES' }];
      h = h.replace(/<!--jsonld-->[\s\S]*?<!--\/jsonld-->/, '<!--jsonld-->' + ld.map(x => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('') + '<!--/jsonld-->');
    }
    fs.writeFileSync(file, h);
    if (cfg.idx) sitemap.paginas.push({ loc: cfg.canonical, lastmod: HOY, prio: f === 'index.html' ? '1.0' : '0.6' });
  });
}

// ---------------- sitemaps y robots ----------------
let CRIT = '';
function cssTag() {
  // La hoja va minificada y bloqueando: a 8 KB comprimidos tarda menos que
  // el salto visual que deja un crítico incompleto en 800 páginas distintas.
  return '<!--css--><link rel="stylesheet" href="/assets/styles.css"><!--/css-->';
}
// ---------------- CSS: se minifica en el build ----------------
function minCSS(css) {
  const str = [];
  // apartamos cadenas y url() para no tocarlas
  css = css.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^)]*\)/g, m => { str.push(m); return '\u0000' + (str.length - 1) + '\u0000'; });
  css = css.replace(/\/\*[\s\S]*?\*\//g, '')          // comentarios
    .replace(/\s+/g, ' ')                              // espacios
    .replace(/\s*([{}:;,>~+])\s*/g, '$1')              // alrededor de los símbolos
    .replace(/;}/g, '}')                               // punto y coma sobrante
    .replace(/\breturn\b/g, 'return')
    .replace(/ ?!important/g, '!important')
    .replace(/:(hover|focus|active|first-child|last-child|nth-child|not|is|where|before|after|placeholder|root|visited|disabled|checked|indeterminate|has|any-link|target|empty|only-child|first-of-type|last-of-type|nth-of-type|lang|dir|webkit-[a-z-]+|-moz-[a-z-]+)/g, ':$1')
    .trim();
  // los paréntesis de media y de las funciones piden un espacio antes
  css = css.replace(/@media([^{]*)/g, (m, q) => '@media ' + q.trim());
  return css.replace(/\u0000(\d+)\u0000/g, (m, i) => str[+i]);
}
// Reglas que se ven antes de bajar: van en línea en el <head> para pintar sin esperar a la hoja
const CRITICO = [':root', '*', 'html', 'body', 'a', 'img', 'picture', 'h1', 'h2', 'h3', 'p',
  '.wrap', '.btn', 'header.site', '.logo', 'nav.main', '.burger', '.head-cta',
  '.hero', '.searchbox', '.tabs', '.field', '.land-head', '.crumbs', '.muted', '.lead',
  '.list', '.lcard', '.pcard', '.badges', '.fav', '.alerta-cta', '.ia-form', '.sec-head', '.filters'];
function troceaCSS(css) {
  const out = []; let i = 0;
  while (i < css.length) {
    const ini = css.indexOf('{', i);
    if (ini < 0) break;
    const sel = css.slice(i, ini).trim();
    if (sel.startsWith('@media') || sel.startsWith('@supports')) {
      let n = 1, j = ini + 1;
      while (j < css.length && n) { if (css[j] === '{') n++; else if (css[j] === '}') n--; j++; }
      out.push({ at: sel, hijos: troceaCSS(css.slice(ini + 1, j - 1)) });
      i = j;
    } else {
      const fin = css.indexOf('}', ini);
      out.push({ sel, cuerpo: css.slice(ini + 1, fin) });
      i = fin + 1;
    }
  }
  return out;
}
function esCritico(sel) {
  return sel.split(',').some(s => {
    s = s.trim();
    return CRITICO.some(c => s === c || s.startsWith(c + ' ') || s.startsWith(c + ':') || s.startsWith(c + '.') || s.startsWith(c + '[') || s.startsWith(c + '>'));
  });
}
function pintaCSS(nodos, soloCriticos) {
  return nodos.map(n => {
    if (n.at) {
      const dentro = pintaCSS(n.hijos, soloCriticos);
      return dentro ? n.at + '{' + dentro + '}' : '';
    }
    if (n.sel.startsWith('@font-face') || n.sel.startsWith('@keyframes')) return soloCriticos ? '' : n.sel + '{' + n.cuerpo + '}';
    if (soloCriticos && !esCritico(n.sel)) return '';
    return n.sel + '{' + n.cuerpo + '}';
  }).join('');
}
function buildCSS() {
  const src = fs.readFileSync(path.join(ROOT, 'assets', 'styles.src.css'), 'utf8');
  const out = minCSS(src);
  fs.writeFileSync(path.join(ROOT, 'assets', 'styles.css'), out + '\n');
  CRIT = pintaCSS(troceaCSS(out), true);
  console.log(`CSS ${(src.length / 1024).toFixed(1)} KB → ${(out.length / 1024).toFixed(1)} KB · crítico en línea ${(CRIT.length / 1024).toFixed(1)} KB`);
}

// ---------------- guías (/guias/) ----------------
function md(t) {
  const esc0 = x => x.replace(/&(?![a-z#]+;)/g, '&amp;');
  const linea = x => esc0(x)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![a-zA-Z0-9<"/])_([^_]+)_(?![a-zA-Z0-9])/g, '<em>$1</em>');
  const out = []; let lista = null, tabla = null;
  const cierra = () => { if (lista) { out.push('</' + lista + '>'); lista = null; } if (tabla) { out.push('</tbody></table></div>'); tabla = null; } };
  t.split('\n').forEach(l => {
    const r = l.trim();
    if (!r) { cierra(); return; }
    if (/^### /.test(r)) { cierra(); return out.push('<h3>' + linea(r.slice(4)) + '</h3>'); }
    if (/^## /.test(r)) { cierra(); return out.push('<h2>' + linea(r.slice(3)) + '</h2>'); }
    if (/^> /.test(r)) { cierra(); return out.push('<blockquote>' + linea(r.slice(2)) + '</blockquote>'); }
    if (/^\|/.test(r)) {
      const celdas = r.split('|').slice(1, -1).map(x => x.trim());
      if (celdas.every(x => /^:?-+:?$/.test(x))) return;
      if (!tabla) { out.push('<div style="overflow-x:auto"><table class="cmp"><thead><tr>' + celdas.map(x => '<th>' + linea(x) + '</th>').join('') + '</tr></thead><tbody>'); tabla = 1; return; }
      return out.push('<tr>' + celdas.map(x => '<td>' + linea(x) + '</td>').join('') + '</tr>');
    }
    if (/^[-*] /.test(r)) { if (!lista) { out.push('<ul>'); lista = 'ul'; } return out.push('<li>' + linea(r.slice(2)) + '</li>'); }
    if (/^\d+\. /.test(r)) { if (!lista) { out.push('<ol>'); lista = 'ol'; } return out.push('<li>' + linea(r.replace(/^\d+\. /, '')) + '</li>'); }
    cierra(); out.push('<p>' + linea(r) + '</p>');
  });
  cierra();
  return out.join('\n');
}
function leeGuias() {
  const dir = path.join(__dirname, 'guias');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
    const txt = fs.readFileSync(path.join(dir, f), 'utf8');
    const m = txt.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) return null;
    const meta = {};
    m[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
    return { slug: f.replace(/\.md$/, ''), meta, cuerpo: m[2].trim() };
  }).filter(Boolean).sort((a, b) => (a.meta.fecha < b.meta.fecha ? 1 : -1));
}
function buildGuias() {
  const guias = leeGuias();
  if (!guias.length) return;
  const fecha = f => new Date(f + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const tarjetas = guias.map(g => `<a class="guia-card" href="/guias/${g.slug}/"><span class="small muted">${fecha(g.meta.fecha)}</span><h3>${esc(g.meta.titulo)}</h3><p>${esc(g.meta.resumen)}</p></a>`).join('');
  const bodyHub = `<div class="wrap" style="padding:36px 22px 60px">
${crumbsHTML([['Inicio', '/'], ['Guías', null]])}
<div class="sec-head"><div><h1>Guías para comprar, vender y alquilar</h1><p class="muted">Lo que nuestros agentes explican todos los días, por escrito y sin letra pequeña. Si te queda una duda, pregúntanos: para eso estamos.</p></div></div>
<div class="guias">${tarjetas}</div></div>`;
  write('/guias/', page({
    path: '/guias/', title: 'Guías para comprar, vender y alquilar | Alboreda',
    desc: 'Guías claras sobre comprar, vender y alquilar vivienda en Galicia: gastos, impuestos, papeles, precio de salida y plazos. Escritas por agentes de Alboreda.',
    robots: robots(true), body: bodyHub, nav: '',
    ld: [crumbsLD([['Inicio', '/'], ['Guías', '/guias/']]), { '@context': 'https://schema.org', '@type': 'Blog', '@id': SITE + '/guias/#blog', name: 'Guías de Alboreda', url: SITE + '/guias/', blogPost: guias.map(g => ({ '@type': 'BlogPosting', headline: g.meta.titulo, url: SITE + '/guias/' + g.slug + '/', datePublished: g.meta.fecha })) }]
  }));
  sitemap.paginas.push({ loc: '/guias/', lastmod: guias[0].meta.fecha, prio: '0.7' });

  guias.forEach((g, i) => {
    const url = '/guias/' + g.slug + '/';
    const otras = guias.filter(x => x.slug !== g.slug).slice(0, 3);
    const cr = [['Inicio', '/'], ['Guías', '/guias/'], [g.meta.titulo, null]];
    const body = `<div class="wrap guia" style="padding:30px 22px 60px">
${crumbsHTML(cr)}
<article class="guia-art">
<p class="small muted">Actualizada el ${fecha(g.meta.fecha)}${g.meta.lectura ? ' · ' + esc(g.meta.lectura) + ' de lectura' : ''}</p>
<h1>${esc(g.meta.titulo)}</h1>
<p class="lead">${esc(g.meta.resumen)}</p>
${md(g.cuerpo)}
<p class="small muted" style="margin-top:28px;border-top:1px solid var(--line);padding-top:16px">Esta guía es orientativa y se basa en la normativa vigente cuando se escribió. Antes de firmar nada, confirma tu caso con tu agente, con tu asesoría o con la administración que corresponda.</p>
</article>
<section class="alerta-box"><div><h2>¿Te ayudamos con lo tuyo?</h2><p>Cada caso tiene su letra pequeña. Cuéntanos el tuyo y te lo miramos sin compromiso.</p></div><a class="btn" href="/vender.html">Hablar con un agente</a></section>
${otras.length ? '<section class="related"><div><h3>Otras guías</h3>' + otras.map(x => `<a href="/guias/${x.slug}/">${esc(x.meta.titulo)}</a>`).join('') + '</div></section>' : ''}
</div>`;
    write(url, page({
      path: url, title: g.meta.titulo + ' | Alboreda', desc: g.meta.desc || g.meta.resumen,
      robots: robots(true), body, nav: '', pageType: 'guia',
      ld: [crumbsLD(cr.map((x, j) => j === cr.length - 1 ? [x[0], url] : x)), {
        '@context': 'https://schema.org', '@type': 'Article', headline: g.meta.titulo, description: g.meta.desc || g.meta.resumen,
        datePublished: g.meta.fecha, dateModified: g.meta.fecha, inLanguage: 'es-ES',
        mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + url },
        author: { '@type': 'Organization', name: 'Alboreda', url: SITE + '/' },
        publisher: { '@type': 'Organization', name: 'Alboreda', url: SITE + '/' }
      }]
    }));
    sitemap.paginas.push({ loc: url, lastmod: g.meta.fecha, prio: '0.6' });
  });
  console.log(`Guías: ${guias.length}`);
}

function buildSitemaps() {
  const xml = (items, withImg) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${withImg ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : ''}>\n` +
    items.map(i => `  <url><loc>${SITE}${i.loc}</loc><lastmod>${i.lastmod}</lastmod><priority>${i.prio}</priority>${i.img ? `<image:image><image:loc>${i.img}</image:loc></image:image>` : ''}</url>`).join('\n') + '\n</urlset>\n';
  const files = [['sitemap-paginas.xml', sitemap.paginas], ['sitemap-zonas.xml', sitemap.zonas], ['sitemap-inmuebles.xml', sitemap.inmuebles, true], ['sitemap-agentes.xml', sitemap.agentes]];
  files.forEach(f => fs.writeFileSync(path.join(ROOT, f[0]), xml(f[1], f[2])));
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + files.map(f => `  <sitemap><loc>${SITE}/${f[0]}</loc><lastmod>${HOY}</lastmod></sitemap>`).join('\n') + '\n</sitemapindex>\n');
  fs.writeFileSync(path.join(ROOT, 'robots.txt'), (CFG.indexable ? '' : '# Web en modo demostración: las páginas llevan <meta name="robots" content="noindex">.\n# No se bloquea el rastreo para que los buscadores puedan leer el noindex.\n') +
    'User-agent: *\nDisallow: /crm/\nDisallow: /build/\nDisallow: /feed/\n\nSitemap: ' + SITE + '/sitemap.xml\n');
}

// ---------------- feed de inmuebles para las alertas por WhatsApp ----------------
// Lo lee n8n cada pocos minutos para detectar inmuebles nuevos y avisar a quien
// tenga una alerta que encaje. Solo inmuebles disponibles y solo los datos que
// hacen falta para filtrar y para escribir el mensaje.
function buildFeed() {
  const items = disp.map(p => {
    const d = DEL_DE_CIUDAD[p.ciudad];
    return {
      ref: p.ref,
      op: p.op,
      tipo: p.tipo,
      titulo: p.titulo,
      ciudad: p.ciudad,
      provincia: p.provincia,
      zona: p.zona,
      precio: p.precio,
      m2: p.m2,
      hab: p.hab,
      banos: p.banos,
      garaje: !!p.garaje,
      terraza: !!p.terraza,
      ascensor: !!p.ascensor,
      piscina: !!p.piscina,
      jardin: !!p.jardin,
      amueblado: !!p.amueblado,
      vistasMar: !!p.vistasMar,
      planta: p.planta,
      conservacion: conservacionTxt(p),
      delegacion: d ? delMarca(d) : '',
      url: SITE + p.url,
      foto: SITE + img(p.fotos[0], 960),
      fecha: p.fecha
    };
  }).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  const dir = path.join(ROOT, 'feed');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'inmuebles.json'), JSON.stringify({ generado: new Date().toISOString(), total: items.length, inmuebles: items }, null, 0));
}

// ---------------- páginas legales ----------------
// Aviso legal, privacidad y cookies. Los textos están en build/legal.js, en un
// solo sitio, para que los datos del titular no se repitan por el código.
// Siguen el modo de la web: mientras config.json tenga indexable:false van en
// noindex como el resto, para que no haya ninguna puerta de entrada desde
// Google. La fecha de publicación queda acreditada por el historial del repo.
function buildLegales() {
  const legal = require(path.join(__dirname, 'legal.js'));
  const paginas = [
    ['/aviso-legal/', 'Aviso legal | Alboreda', 'Datos identificativos de Grupo Seocar, S.L., titular de alboreda.com, condiciones de uso e información sobre los inmuebles publicados.', legal.avisoLegal(TEL)],
    ['/privacidad/', 'Política de privacidad | Alboreda', 'Qué datos recoge alboreda.com en sus formularios de contacto, valoración y alertas, para qué se usan, cuánto se guardan y cómo ejercer tus derechos.', legal.privacidad(TEL)],
    ['/cookies/', 'Política de cookies | Alboreda', 'Qué guarda alboreda.com en tu navegador: favoritos y precios de zona, sin analítica ni publicidad. Los mapas solo se cargan si los pides.', legal.cookies()]
  ];
  paginas.forEach(([url, title, desc, body]) => {
    const nombre = title.split(' | ')[0];
    write(url, page({
      path: url, title, desc, robots: robots(true),
      body: `<div class="wrap" style="padding:30px 22px 10px">${crumbsHTML([['Inicio', '/'], [nombre, null]])}</div>` + body,
      nav: '',
      ld: [crumbsLD([['Inicio', '/'], [nombre, url]])]
    }));
    sitemap.paginas.push({ loc: url, lastmod: HOY, prio: '0.3' });
  });
}

// ---------------- ejecución ----------------
const GEN_DIRS = CATS.flatMap(c => c.ops.map(o => `${c.key}-${OPS[o].slug}`)).concat(['inmueble', 'agentes', 'inmobiliaria', 'precio-vivienda']);
GEN_DIRS.forEach(d => rmrf(path.join(ROOT, d)));
buildLandings();
buildFichas();
buildRetirados();
buildAgentes();
buildInmobiliarias();
buildCSS();
buildGuias();
buildLegales();
buildHubs();
buildPrecios();
buildRoot();
buildSitemaps();
buildFeed();
const tot = sitemap.paginas.length + sitemap.zonas.length + sitemap.inmuebles.length + sitemap.agentes.length;
console.log(`Generadas ${written.length} páginas (${tot} indexables si se activa "indexable"). Modo: ${CFG.indexable ? 'INDEXABLE' : 'noindex (demo)'}`);
