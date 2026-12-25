/* Alboreda — lógica común.
   La mayoría de páginas llegan ya pintadas desde build/build.js (HTML estático).
   Este script solo añade interactividad: favoritos, menú, formularios demo, galería,
   calculadora, mapas bajo demanda y, en el buscador/directorio/favoritos, el filtrado
   con los datos de assets/data.js (que solo cargan esas páginas). */
(function () {
  'use strict';
  var D = window.ALBOREDA || null;

  // ---------- utilidades ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function eur(n) { return Number(n).toLocaleString('es-ES', { maximumFractionDigits: 0 }) + ' €'; }
  function precioTxt(p) { return eur(p.precio) + (p.op === 'alquiler' ? '<small>/mes</small>' : ''); }
  function soloNum(v) { var n = String(v == null ? '' : v).replace(/[^0-9]/g, ''); return n ? n : ''; }
  function qs() { var o = {}; new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v; }); return o; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function slugify(t) { return norm(t).replace(/ñ/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function stars(v) { var f = Math.round(v); return '★★★★★'.slice(0, f) + '☆☆☆☆☆'.slice(0, 5 - f); }
  function toast(msg) { var t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  var by = {};
  if (D) {
    by.ag = {}; D.agentes.forEach(function (a) { by.ag[a.id] = a; });
    by.del = {}; D.delegaciones.forEach(function (d) { by.del[d.id] = d; });
    by.ref = {}; D.inmuebles.forEach(function (p) { by.ref[p.ref] = p; });
  }
  function img(id, w) { return '/img/' + id + '-' + (w <= 520 ? 480 : w <= 1000 ? 960 : 1600) + '.webp'; }
  function srcset(id) { return img(id, 480) + ' 480w, ' + img(id, 960) + ' 960w'; }
  function delNombre(d) { return d.nombre.replace(' · Sede central', ''); }

  // ---------- favoritos ----------
  // precio que tenía cada favorito la última vez que lo miraste
  function vistos() { try { return JSON.parse(localStorage.getItem('alb_precios') || '{}'); } catch (e) { return {}; } }
  function anota(ref, precio) { if (!ref || !precio) return; var v = vistos(); if (!v[ref]) { v[ref] = precio; try { localStorage.setItem('alb_precios', JSON.stringify(v)); } catch (e) {} } }
  function haBajado(p) { var v = vistos()[p.ref]; return v && p.precio < v ? v - p.precio : 0; }
  function olvidaPrecio(ref) { var v = vistos(); delete v[ref]; try { localStorage.setItem('alb_precios', JSON.stringify(v)); } catch (e) {} }
  function favs() { try { return JSON.parse(localStorage.getItem('alb_favs') || '[]'); } catch (e) { return []; } }
  function toggleFav(ref) { var f = favs(), i = f.indexOf(ref); if (i >= 0) f.splice(i, 1); else f.push(ref); localStorage.setItem('alb_favs', JSON.stringify(f)); return i < 0; }
  function paintFavs() { var f = favs(); $$('.fav[data-ref]').forEach(function (b) { var on = f.indexOf(b.dataset.ref) >= 0; b.classList.toggle('on', on); b.textContent = on ? '♥' : '♡'; }); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.fav'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var on = toggleFav(b.dataset.ref); paintFavs();
    if (on) anota(b.dataset.ref, +b.dataset.precio); else olvidaPrecio(b.dataset.ref);
    toast(on ? 'Guardado en favoritos' : 'Eliminado de favoritos');
  });

  // ---------- tarjetas (solo para páginas dinámicas; mismo marcado que build.js) ----------
  function av(a, cls) { return '<span class="av ' + (cls || '') + '" style="background:' + a.color + '">' + esc(a.iniciales) + (a.verificado ? '<i class="ver" title="Agente verificado">✓</i>' : '') + '</span>'; }
  function esSuelo(p) { return /^(Solar|Terreno )/.test(p.tipo); }
  function supDe(p) { return (esSuelo(p) ? (p.mParcela || p.m2) : (p.m2 || p.mParcela)) || null; }
  function precioM2(p) { var s = supDe(p); return s && p.precio ? p.precio / s : null; }
  function esOpp(p, op) { return (p.ops || [p.op]).indexOf(op) >= 0; }
  // Cuántas fotos hay: se mira antes de entrar.
  function fotoCount(p) { return p.fotos.length > 1 ? '<span class="tag dark count">📷 ' + p.fotos.length + '</span>' : ''; }
  function extracto(p) { return esc(p.resumen || p.descripcion.slice(0, 2).join(' ')); }
  function feats(p) {
    var f = [];
    if (p.hab) f.push('<span>' + p.hab + ' hab.</span>');
    if (p.banos) f.push('<span>' + p.banos + ' baño' + (p.banos > 1 ? 's' : '') + '</span>');
    // Un terreno llega sin metros construidos: p.m2.toLocaleString() tumbaba
    // el buscador entero en cuanto salía uno.
    var sup = supDe(p);
    if (sup) f.push('<span>' + sup.toLocaleString('es-ES') + ' m²</span>');
    if (!esSuelo(p) && p.mParcela) f.push('<span>parcela de ' + p.mParcela.toLocaleString('es-ES') + ' m²</span>');
    if (p.planta != null) {
      var partes = [p.planta === 0 ? 'Bajo' : p.planta + 'ª planta'];
      if (p.exterior) partes.push('exterior');
      if (p.ascensor) partes.push('con ascensor');
      else if (p.planta >= 2) partes.push('sin ascensor');
      f.push('<span>' + partes.join(' ') + '</span>');
    } else {
      if (p.exterior) f.push('<span>Exterior</span>');
      if (p.ascensor) f.push('<span>Ascensor</span>');
    }
    if (p.garaje) f.push('<span>Garaje incluido</span>');
    var pm2 = esOpp(p, 'venta') && p.tipo !== 'Garaje' ? precioM2(p) : null;
    if (pm2) f.push('<span>' + eur(pm2) + '/m²</span>');
    return f.join('');
  }
  // Las bandas cruzadas de la esquina de la foto. Cuál toca lo decide el CRM
  // (novedad los primeros días, reservado mientras lo esté, vendido los días
  // que siga a la vista); aquí solo se pinta.
  var TXT_BANDA = {
    novedad: 'Novedad', exclusiva: 'Exclusiva', reservado: 'Reservado',
    vendido: 'Vendido', alquilado: 'Alquilado', traspasado: 'Traspasado'
  };
  function banda(p) {
    if (!p.banda) return '';
    return '<span class="banda b-' + p.banda + '">' + (TXT_BANDA[p.banda] || '') + '</span>';
  }
  function badges(p) {
    var b = [];
    if (p.video) b.push('<span class="tag dark vid">▶ Vídeo</span>');
    return b.join('');
  }
  function alt(p) { return p.tipo + (p.op === 'venta' ? ' en venta' : ' en alquiler') + ' en ' + p.zona + ', ' + p.ciudad; }
  function favBtn(p) { return '<button class="fav" data-ref="' + p.ref + '" data-precio="' + p.precio + '" aria-label="Guardar en favoritos">♡</button>'; }
  function pcard(p) {
    var d = by.del[by.ag[p.agente].delegacion];
    return '<article class="pcard">' + favBtn(p) + '<a href="' + p.url + '" class="ph"><img loading="lazy" decoding="async" src="' + img(p.fotos[0], 480) + '" srcset="' + srcset(p.fotos[0]) + '" sizes="(max-width:600px) 100vw, 300px" width="480" height="360" alt="' + esc(alt(p)) + '"><div class="badges">' + badges(p) + '</div>' + banda(p) + fotoCount(p) + '</a>' +
      '<div class="bd"><div class="price">' + precioTxt(p) + (p.bajada ? '<span class="drop">↓ ' + eur(p.bajada) + '</span>' : '') + '</div><h3><a href="' + p.url + '">' + esc(p.titulo) + '</a></h3><div class="feats">' + feats(p) + '</div>' +
      '<p class="ex">' + extracto(p) + '</p>' +
      '<div class="agent-mini"><div><a href="' + d.url + '"><b>' + esc(d.marca) + '</b></a></div></div></div></article>';
  }
  function lcard(p) {
    var d = by.del[by.ag[p.agente].delegacion];
    return '<article class="lcard">' + favBtn(p) + '<a href="' + p.url + '" class="ph"><img loading="lazy" decoding="async" src="' + img(p.fotos[0], 480) + '" srcset="' + srcset(p.fotos[0]) + '" sizes="(max-width:900px) 100vw, 330px" width="480" height="360" alt="' + esc(alt(p)) + '"><div class="badges">' + badges(p) + '</div>' + banda(p) + fotoCount(p) + '</a>' +
      '<div class="bd"><div class="price">' + precioTxt(p) + (p.bajada ? '<span class="drop">↓ ' + eur(p.bajada) + '</span>' : '') + '</div><h3><a href="' + p.url + '">' + esc(p.titulo) + '</a></h3><div class="feats">' + feats(p) + '</div>' +
      '<p class="ex">' + extracto(p) + '</p>' +
      '<div class="foot"><div class="agent-mini" style="border:0;padding:0;margin:0"><div><a href="' + d.url + '"><b>' + esc(d.marca) + '</b></a></div></div><a class="btn sm ghost" href="' + p.url + '#contacto">Contactar</a></div></div></article>';
  }
  function acard(a) {
    var d = by.del[a.delegacion];
    return '<a class="acard" href="' + a.url + '"><div class="top">' + av(a, 'lg') + '<div><h3>' + esc(a.nombre + ' ' + a.apellidos) + '</h3><div class="role">' + esc(a.nivel) + ' · ' + esc(a.ciudad) + '</div>' +
      '</div></div>' +
      '<div class="chips">' + a.especialidades.map(function (e) { return '<span class="chip">' + esc(e) + '</span>'; }).join('') + '</div>' +
      '<div class="kpis"><div><b>' + a.activos + '</b><span>en cartera</span></div><div><b>' + a.ventas12m + '</b><span>operaciones 12m</span></div><div><b>' + a.anios + '</b><span>años exp.</span></div></div>' +
      '<div class="small muted">Delegación ' + esc(delNombre(d)) + ' · ' + esc(a.idiomas.join(', ')) + '</div></a>';
  }

  // ---------- formularios demo ----------
  function demoForms() {
    $$('form[data-demo]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = f.dataset.demo || 'Hemos recibido tu información. Un comercial se pondrá en contacto contigo antes de 48 horas.';
        f.innerHTML = '<div class="ok-msg">✓ ' + esc(msg) + '<br><span class="small">(Demostración: no se ha enviado ningún dato.)</span></div>';
      });
    });
  }

  // ---------- mapas (Leaflet se descarga solo cuando hace falta) ----------
  var leafletQ = null;
  function leafletReady(cb) {
    if (window.L) return cb();
    if (!leafletQ) {
      leafletQ = [];
      var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
      var s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      s.onload = function () { leafletQ.forEach(function (f) { f(); }); leafletQ = null; };
      document.head.appendChild(s);
    }
    leafletQ.push(cb);
  }
  function baseMap(el, center, zoom) {
    var m = L.map(el, { scrollWheelZoom: false }).setView(center, zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 }).addTo(m);
    return m;
  }
  function drawMap(el) {
    if (el._done) return; el._done = true;
    var cfg = JSON.parse(el.dataset.map);
    leafletReady(function () {
      el.innerHTML = ''; el.classList.add('on');
      var m = baseMap(el, cfg.center || [40.3, -4], cfg.zoom || 6);
      if (cfg.circle) L.circle(cfg.center, { radius: 350, color: '#f08a3c', fillColor: '#f08a3c', fillOpacity: .2 }).addTo(m);
      if (cfg.marker) L.circleMarker(cfg.center, { radius: 10, color: '#fff', weight: 2, fillColor: '#e2622f', fillOpacity: .95 }).addTo(m);
      if (cfg.markers) {
        var g = L.featureGroup();
        cfg.markers.forEach(function (x) {
          L.circleMarker(x.ll, { radius: x.r || 9, color: '#fff', weight: 2, fillColor: x.sede ? '#e2622f' : '#0d1626', fillOpacity: .9 })
            .bindPopup('<div style="padding:12px"><b>' + esc(x.t) + '</b><br><a style="color:#e2622f" href="' + x.u + '">Ver oficina →</a></div>').addTo(g);
        });
        g.addTo(m); if (cfg.fit) m.fitBounds(g.getBounds().pad(0.15));
      }
    });
  }
  function lazyMaps() {
    var els = $$('[data-map]'); if (!els.length) return;
    els.forEach(function (el) { var b = $('button', el); if (b) b.onclick = function () { drawMap(el); }; });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); drawMap(e.target); } }); }, { rootMargin: '200px' });
      els.forEach(function (el) { io.observe(el); });
    }
  }

  // ---------- galería / lightbox ----------
  function gallery() {
    var g = $('[data-gallery]'), lb = $('#lightbox'); if (!g || !lb) return;
    var fotos = JSON.parse(g.dataset.gallery), cur = 0, im = $('img', lb);
    // Qué se ve en cada foto, si el CRM lo ha etiquetado: se dice al lado del
    // contador, que es donde se mira.
    var caps = g.dataset.caps ? JSON.parse(g.dataset.caps) : [];
    function show(i) {
      cur = (i + fotos.length) % fotos.length; im.src = fotos[cur];
      $('.cnt', lb).textContent = (caps[cur] ? caps[cur] + ' · ' : '') + (cur + 1) + ' / ' + fotos.length;
      lb.classList.add('open');
    }
    g.onclick = function (e) { var t = e.target; if (t.tagName === 'IMG') show(+t.dataset.i); else if (t.closest('.all')) show(0); };
    $('.x', lb).onclick = function () { lb.classList.remove('open'); };
    $('.prev', lb).onclick = function () { show(cur - 1); };
    $('.next', lb).onclick = function () { show(cur + 1); };
    document.addEventListener('keydown', function (e) { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') lb.classList.remove('open'); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
  }

  // ---------- calculadora de hipoteca ----------
  function calcHipoteca() {
    var c = $('[data-calc]'); if (!c) return;
    var precio = +c.dataset.calc, I = function (k) { return $('[data-i="' + k + '"]', c); }, O = function (k) { return $('[data-o="' + k + '"]', c); };
    function calc() {
      var ah = +I('ah').value, n = +I('pl').value * 12, i = +I('ti').value / 100 / 12, P = Math.max(0, precio - ah);
      var cuota = i ? P * i / (1 - Math.pow(1 + i, -n)) : P / n;
      O('ah').textContent = eur(ah); O('pl').textContent = I('pl').value + ' años'; O('ti').textContent = (+I('ti').value).toFixed(2).replace('.', ',') + ' %';
      O('out').textContent = eur(Math.round(cuota)) + '/mes';
      O('gastos').textContent = 'Préstamo ' + eur(P) + ' · Gastos de compra aprox. ' + eur(Math.round(precio * 0.1));
    }
    ['ah', 'pl', 'ti'].forEach(function (k) { I(k).oninput = calc; }); calc();
  }

  // ================= PÁGINAS =================
  var pages = {};

  // ---------- INICIO (HTML ya pintado; el buscador lleva a las URLs limpias) ----------
  var CATS = [['pisos', ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft']], ['casas', ['Casa', 'Casa adosada', 'Chalet', 'Villa de lujo']], ['oficinas', ['Oficina']], ['locales', ['Local', 'Nave']], ['terrenos', ['Solar', 'Terreno urbano', 'Terreno rústico']], ['garajes', ['Garaje']], ['trasteros', ['Trastero']], ['edificios', ['Edificio', 'Hotel', 'Hostal']]];
  // Las secciones que ve el visitante, como en los portales grandes.
  var SECC = [
    ['viviendas', 'Viviendas', ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft', 'Casa', 'Casa adosada', 'Chalet', 'Villa de lujo'], ''],
    ['garajes', 'Garajes', ['Garaje'], 'garajes'],
    ['trasteros', 'Trasteros', ['Trastero'], 'trasteros'],
    ['oficinas', 'Oficinas', ['Oficina'], 'oficinas'],
    ['locales', 'Locales o naves', ['Local', 'Nave'], 'locales'],
    ['terrenos', 'Terrenos', ['Solar', 'Terreno urbano', 'Terreno rústico'], 'terrenos'],
    ['edificios', 'Edificios', ['Edificio', 'Hotel', 'Hostal'], 'edificios']
  ];
  function seccion(k) { for (var i = 0; i < SECC.length; i++) if (SECC[i][0] === k) return SECC[i]; return null; }
  // Árbol de tipos: sección → familia → tipos concretos
  var ARBOL = [
    ['viviendas', 'Viviendas', [
      ['pisos', 'Todos los pisos', ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft']],
      ['casas', 'Todas las casas', ['Casa', 'Casa adosada', 'Chalet', 'Villa de lujo']]
    ]],
    ['garajes', 'Garajes', [['garajes', 'Garajes', ['Garaje']]]],
    ['trasteros', 'Trasteros', [['trasteros', 'Trasteros', ['Trastero']]]],
    ['oficinas', 'Oficinas', [['oficinas', 'Oficinas', ['Oficina']]]],
    ['locales', 'Locales o naves', [['locales', 'Locales o naves', ['Local', 'Nave']]]],
    ['terrenos', 'Terrenos', [['terrenos', 'Terrenos', ['Solar', 'Terreno urbano', 'Terreno rústico']]]],
    ['edificios', 'Edificios', [['edificios', 'Edificios', ['Edificio', 'Hotel', 'Hostal']]]]
  ];
  // Qué tipos concretos representa un valor de filtro ('' = todos)
  function tiposDe(v) {
    if (!v) return null;
    if (v.indexOf('cat:') === 0) {
      var k = v.slice(4), sec = seccion(k);
      if (sec) return sec[2].slice();
      var c = CATS.filter(function (x) { return x[0] === k; })[0];
      return c ? c[1].slice() : null;
    }
    return v.split(',').map(function (t) { return t.trim(); }).filter(Boolean);
  }
  var PLURAL = { 'Piso': 'pisos', 'Apartamento': 'apartamentos', 'Ático': 'áticos', 'Ático dúplex': 'áticos dúplex', 'Dúplex': 'dúplex', 'Tríplex': 'tríplex', 'Estudio': 'estudios', 'Loft': 'lofts',
    'Casa': 'casas', 'Casa adosada': 'casas adosadas', 'Chalet': 'chalets', 'Villa de lujo': 'villas de lujo', 'Hotel': 'hoteles', 'Hostal': 'hostales',
    'Local': 'locales', 'Nave': 'naves', 'Oficina': 'oficinas', 'Solar': 'solares', 'Terreno urbano': 'terrenos urbanos', 'Terreno rústico': 'terrenos rústicos', 'Garaje': 'garajes', 'Trastero': 'trasteros', 'Edificio': 'edificios' };
  // Cómo se llama en un titular lo que hay seleccionado
  function nombreTipos(v, n) {
    var t = tiposDe(v);
    if (!t || !t.length) return 'inmuebles';
    if (t.length === 1) return n === 1 ? t[0].toLowerCase() : (PLURAL[t[0]] || t[0].toLowerCase() + 's');
    for (var i = 0; i < SECC.length; i++) {
      var ts = SECC[i][2];
      if (ts.length === t.length && ts.every(function (x) { return t.indexOf(x) >= 0; })) return SECC[i][1].toLowerCase();
    }
    for (var j = 0; j < CATS.length; j++) {
      var cs = CATS[j][1];
      if (cs.length === t.length && cs.every(function (x) { return t.indexOf(x) >= 0; })) return CATS[j][0];
    }
    return 'inmuebles';
  }
  // Valor de filtro más corto para una lista de tipos
  function valorTipos(lista) {
    if (!lista.length) return '';
    var todos = [];
    ARBOL.forEach(function (s) { s[2].forEach(function (f) { todos = todos.concat(f[2]); }); });
    if (lista.length === todos.length) return '';
    for (var i = 0; i < SECC.length; i++) {
      var t = SECC[i][2];
      if (t.length === lista.length && t.every(function (x) { return lista.indexOf(x) >= 0; })) return 'cat:' + SECC[i][0];
    }
    for (var j = 0; j < CATS.length; j++) {
      var c = CATS[j][1];
      if (c.length === lista.length && c.every(function (x) { return lista.indexOf(x) >= 0; })) return 'cat:' + CATS[j][0];
    }
    return lista.join(',');
  }
  function buscadorCaja() {
    if (!$('.searchbox') || !$('#home-search')) return;
    var act = $('.searchbox .tabs button.on');
    var op = (act && act.dataset.op) || 'venta', C = window.ALB_CIUDADES || [];
    function pestana(b) {
      $$('.searchbox .tabs button').forEach(function (x) { x.classList.remove('on'); });
      if (b) b.classList.add('on');
    }
    $$('.searchbox .tabs button[data-op]').forEach(function (b) {
      b.onclick = function () {
        pestana(b);
        op = b.dataset.op;
        // Comprar o alquilar: siempre los selectores de siempre
        if ($('#home-ia')) $('#home-ia').hidden = true;
        $('#home-search').hidden = false;
      };
    });
    if ($('#ciudades-dl')) $('#ciudades-dl').innerHTML = C.map(function (c) { return '<option value="' + esc(c[0]) + '">'; }).join('');

    // Búsqueda inteligente: una frase en vez de campos
    var btnIA = $('#hs-ia'), formIA = $('#home-ia');
    if (btnIA && formIA) {
      btnIA.onclick = function () {
        pestana(btnIA);
        formIA.hidden = false;
        $('#home-search').hidden = true;
        $('#ia-q').focus();
      };
      formIA.onsubmit = function (e) {
        e.preventDefault();
        var txt = $('#ia-q').value.trim();
        if (!txt) return;
        location.href = '/inmuebles.html?texto=' + encodeURIComponent(txt);
      };
    }
    $('#home-search').onsubmit = function (e) {
      e.preventDefault();
      var q = norm($('#hs-q').value.trim()), t = $('#hs-tipo').value;
      var mn = soloNum($('#hs-min') && $('#hs-min').value), mx = soloNum($('#hs-max') && $('#hs-max').value);
      var esCat = t.indexOf('cat:') === 0;
      var sec = esCat ? seccion(t.slice(4)) : null;
      var city = C.filter(function (c) { return norm(c[0]) === q; })[0];
      var prov = C.filter(function (c) { return norm(c[2]) === q; })[0];

      // Sin precio puesto, y si la sección tiene página propia, vamos a la página
      // (es la que posiciona en Google). Si no, al buscador con la sección aplicada.
      if (!mx && !mn && sec && sec[3]) {
        var base = '/' + sec[3] + '-en-' + op + '/';
        if (!q) { location.href = base; return; }
        if (city) { location.href = base + city[1] + '/'; return; }
        if (prov && C.filter(function (c) { return c[2] === prov[2]; }).length > 1) { location.href = base + 'provincia-' + slugify(prov[2]) + '/'; return; }
      }
      var p = new URLSearchParams({ op: op });
      if (q) p.set('q', $('#hs-q').value.trim());
      if (t) p.set('tipo', t);
      if (mn) p.set('min', mn); if (mx) p.set('max', mx);
      location.href = '/inmuebles.html?' + p.toString();
    };
  };

  // ---------- BUSCADOR AVANZADO (noindex; canonical a la landing limpia) ----------
  pages.search = function () {
    if (!D) return;
    var st = Object.assign({ op: 'venta', q: '', tipo: 'cat:viviendas', min: '', max: '', hab: '', banos: '', m2: '', m2max: '', cons: '', planta: '', energia: '', pub: '', orden: 'recientes', pag: '1', vista: 'lista', extras: '' }, qs());
    var PER = 18, map, layer, poly = null, capaPoly = null, dibujando = false;
    var hoy = new Date();
    function dentro(p, pts) {
      var x = p.lng, y = p.lat, d = false;
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        var xi = pts[i][1], yi = pts[i][0], xj = pts[j][1], yj = pts[j][0];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) d = !d;
      }
      return d;
    }
    var EXTRAS = [['garaje', 'Garaje'], ['ascensor', 'Ascensor'], ['terraza', 'Terraza'], ['piscina', 'Piscina'], ['trastero', 'Trastero'], ['jardin', 'Jardín'], ['aire', 'Aire acondicionado'], ['vistasMar', 'Vistas al mar'], ['exterior', 'Exterior'], ['amueblado', 'Amueblado'], ['mascotas', 'Admite mascotas'], ['calefaccion', 'Calefacción'], ['exclusiva', 'Exclusiva Alboreda'], ['bajada', 'Han bajado de precio'], ['visitaVirtual', 'Visita virtual 3D']];
    var DISP = D.inmuebles.filter(function (p) { return p.estado === 'Disponible'; });

    // ---- árbol de tipos (Viviendas > pisos / casas > tipos) ----
    function hojas(t) { return t.map(function (x) { return '<label class="ar-n3"><input type="checkbox" data-hoja="1" data-t="' + x + '">' + x + '</label>'; }).join(''); }
    $('#f-tipo').innerHTML = ARBOL.map(function (sec) {
      var fams = sec[2].map(function (f) {
        return [f[0], f[1], f[2].filter(function (t) { return D.tipos.indexOf(t) >= 0; })];
      }).filter(function (f) { return f[2].length; });
      if (!fams.length) return '';
      var todos = [];
      fams.forEach(function (f) { todos = todos.concat(f[2]); });
      var sola = fams.length === 1;
      var hoja = sola && todos.length === 1;
      var h = '<div class="ar-sec"><label class="ar-n1"><input type="checkbox"' + (hoja ? ' data-hoja="1"' : '') +
        ' data-t="' + todos.join(',') + '"><b>' + sec[1] + '</b></label>';
      if (hoja) return h + '</div>';
      // una sola familia: los tipos van directamente debajo de la sección
      if (sola) return h + '<div class="ar-hijos">' + hojas(todos) + '</div></div>';
      return h + '<div class="ar-hijos">' + fams.map(function (f) {
        var g = '<div class="ar-fam"><label class="ar-n2"><input type="checkbox"' + (f[2].length === 1 ? ' data-hoja="1"' : '') +
          ' data-t="' + f[2].join(',') + '">' + f[1] + '</label>';
        if (f[2].length > 1) g += '<div class="ar-hijos">' + hojas(f[2]) + '</div>';
        return g + '</div>';
      }).join('') + '</div></div>';
    }).join('');
    $('#f-tipo').onchange = function (e) {
      var c = e.target; if (!c || c.type !== 'checkbox') return;
      var mios = c.dataset.t.split(',');
      // lo que marcas o desmarcas arrastra todo lo que tiene debajo
      $$('#f-tipo input').forEach(function (x) {
        var t = x.dataset.t.split(',');
        if (t.length <= mios.length && t.every(function (v) { return mios.indexOf(v) >= 0; })) x.checked = c.checked;
      });
      var sel = [];
      $$('#f-tipo input[data-hoja]').forEach(function (x) {
        if (x.checked) x.dataset.t.split(',').forEach(function (t) { if (sel.indexOf(t) < 0) sel.push(t); });
      });
      set('tipo', valorTipos(sel));
    };
    $('#f-dl').innerHTML = D.ciudades.map(function (c) { return '<option value="' + esc(c.ciudad) + '">'; }).join('') +
      Array.from(new Set(D.ciudades.map(function (c) { return c.provincia; }))).map(function (p) { return '<option value="' + esc(p) + '">'; }).join('');
    $('#f-extras').innerHTML = EXTRAS.map(function (x) { return '<label><input type="checkbox" value="' + x[0] + '"> ' + x[1] + '</label>'; }).join('');

    function cleanUrl() {
      var tt = tiposDe(st.tipo), cat = 'pisos';
      if (tt && tt.length) for (var i = 0; i < CATS.length; i++) if (CATS[i][1].indexOf(tt[0]) >= 0) { cat = CATS[i][0]; break; }
      var c = D.ciudades.filter(function (x) { return norm(x.ciudad) === norm(st.q); })[0];
      return '/' + cat + '-en-' + st.op + '/' + (c ? c.slug + '/' : '');
    }
    function setCanonical() {
      var l = $('link[rel="canonical"]'); if (!l) { l = document.createElement('link'); l.rel = 'canonical'; document.head.appendChild(l); }
      l.href = location.origin + cleanUrl();
    }
    function pintaArbol() {
      var caja = $('#f-tipo'); if (!caja || !caja.querySelector('input')) return;
      var sel = tiposDe(st.tipo);
      $$('#f-tipo input').forEach(function (x) {
        var t = x.dataset.t.split(',');
        // sin nada seleccionado entran todos los inmuebles: ninguna casilla marcada
        var n = sel ? t.filter(function (v) { return sel.indexOf(v) >= 0; }).length : 0;
        x.checked = n > 0 && n === t.length;
        x.indeterminate = n > 0 && n < t.length;
      });
    }
    function syncUI() {
      $$('#f-op button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.op); });
      $('#f-q').value = st.q; pintaArbol(); $('#f-min').value = st.min; $('#f-max').value = st.max; $('#f-m2').value = st.m2; $('#f-m2max').value = st.m2max;
      $('#f-cons').value = st.cons; $('#f-planta').value = st.planta; $('#f-energia').value = st.energia; $('#f-pub').value = st.pub;
      $$('#f-hab button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.hab); });
      $$('#f-banos button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.banos); });
      var ex = st.extras ? st.extras.split(',') : [];
      $$('#f-extras input').forEach(function (i) { i.checked = ex.indexOf(i.value) >= 0; });
      $('#orden').value = st.orden;
      $$('#vista button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.vista); });
    }
    function filtered() {
      var q = norm(st.q), ex = st.extras ? st.extras.split(',') : [], TSEL = tiposDe(st.tipo);
      var r = DISP.filter(function (p) {
        if (p.op !== st.op) return false;
        if (TSEL && TSEL.indexOf(p.tipo) < 0) return false;
        if (q && norm(p.ciudad + ' ' + p.provincia + ' ' + p.zona + ' ' + p.comunidad + ' ' + p.ref + ' ' + p.titulo).indexOf(q) < 0) return false;
        if (st.min && p.precio < +st.min) return false;
        if (st.max && p.precio > +st.max) return false;
        if (st.hab && p.hab < +st.hab) return false;
        if (st.banos && p.banos < +st.banos) return false;
        if (st.m2 && (supDe(p) || 0) < +st.m2) return false;
        if (st.m2max && (supDe(p) || 0) > +st.m2max) return false;
        // El CRM escribe «Para reformar», «Entrar a vivir» o «Reformar
        // parcialmente», y el desplegable tiene cuatro opciones: se compara por
        // grupos. Antes se comparaba con un campo que no existe y el filtro no
        // devolvía nunca nada.
        if (st.cons) {
          var cons = String(p.conservacion || '').toLowerCase();
          var grupo = st.cons === 'A reformar' ? /reformar/
            : st.cons === 'Obra nueva' ? /obra nueva|^nuevo|estrenar|construcci|proyecto/
            : st.cons === 'Buen estado' ? /buen estado|entrar a vivir|seminuevo/
            : /reformado/;
          if (!grupo.test(cons)) return false;
        }
        if (st.energia && (st.energia === 'ABC' ? 'ABC'.indexOf(p.energia) < 0 : p.energia !== st.energia)) return false;
        if (st.planta) {
          if (p.planta == null) return false;
          if (st.planta === 'bajo' && p.planta !== 0) return false;
          if (st.planta === 'ultima' && !p.ultimaPlanta) return false;
          if (st.planta === 'media' && (p.planta === 0 || p.ultimaPlanta)) return false;
        }
        if (st.pub && (hoy - new Date(p.fecha)) / 86400000 > +st.pub) return false;
        if (poly && !dentro(p, poly)) return false;
        for (var i = 0; i < ex.length; i++) if (!p[ex[i]]) return false;
        return true;
      });
      var s = st.orden;
      r.sort(function (a, b) {
        if (s === 'precio-asc') return a.precio - b.precio;
        if (s === 'precio-desc') return b.precio - a.precio;
        if (s === 'm2') return b.m2 - a.m2;
        if (s === 'eurm2') return a.precio / a.m2 - b.precio / b.m2;
        return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0;
      });
      return r;
    }
    function pushState() {
      var p = new URLSearchParams();
      Object.keys(st).forEach(function (k) { if (st[k] && !(k === 'pag' && st[k] === '1') && !(k === 'orden' && st[k] === 'recientes') && !(k === 'vista' && st[k] === 'lista')) p.set(k, st[k]); });
      history.replaceState(null, '', '?' + p.toString());
      setCanonical();
    }
    function shortPrice(p) { if (p.op === 'alquiler') return eur(p.precio); return p.precio >= 1e6 ? (p.precio / 1e6).toFixed(1).replace('.', ',') + ' M€' : Math.round(p.precio / 1000) + ' mil €'; }
    // ---- dibujar la zona a mano sobre el mapa ----
    function controlesZona() {
      var caja = document.createElement('div');
      caja.className = 'zona-tools';
      caja.innerHTML = '<button type="button" id="z-draw">✏️ Dibujar zona</button><button type="button" id="z-clear" hidden>Quitar zona</button><span id="z-help" hidden>Ve marcando puntos alrededor de la zona y pulsa «Cerrar zona».</span><button type="button" id="z-done" hidden>Cerrar zona</button>';
      $('#map').appendChild(caja);
      var pts = [], linea = null;
      function pinta() {
        if (linea) map.removeLayer(linea);
        if (pts.length > 1) linea = L.polyline(pts, { color: '#2b4dff', weight: 2, dashArray: '5,5' }).addTo(map);
      }
      function salir() {
        dibujando = false; pts = []; if (linea) { map.removeLayer(linea); linea = null; }
        $('#map').classList.remove('dibujando');
        $('#z-draw').hidden = false; $('#z-done').hidden = true; $('#z-help').hidden = true;
        $('#z-clear').hidden = !poly;
      }
      $('#z-draw').onclick = function () {
        dibujando = true; pts = [];
        $('#map').classList.add('dibujando');
        $('#z-draw').hidden = true; $('#z-done').hidden = false; $('#z-help').hidden = false;
      };
      $('#z-done').onclick = function () {
        if (pts.length >= 3) {
          poly = pts.slice();
          if (capaPoly) map.removeLayer(capaPoly);
          capaPoly = L.polygon(poly, { color: '#2b4dff', weight: 2, fillOpacity: .07 }).addTo(map);
          salir(); st.pag = '1'; render();
        } else { salir(); }
      };
      $('#z-clear').onclick = function () {
        poly = null; if (capaPoly) { map.removeLayer(capaPoly); capaPoly = null; }
        $('#z-clear').hidden = true; st.pag = '1'; render();
      };
      map.on('click', function (e) {
        if (!dibujando) return;
        pts.push([e.latlng.lat, e.latlng.lng]); pinta();
      });
    }

    function render() {
      pushState();
      var r = filtered();
      var where = st.q ? ' en ' + st.q : ' en España';
      $('#res-title').textContent = r.length.toLocaleString('es-ES') + ' ' + nombreTipos(st.tipo, r.length) + (st.op === 'alquiler' ? ' en alquiler' : ' en venta') + where;
      if (st.vista === 'mapa') {
        $('#results').style.display = 'none'; $('#pager').style.display = 'none'; $('#map').style.display = 'block';
        leafletReady(function () {
          if (!map) { map = baseMap('map', [40.2, -3.7], 6); controlesZona(); }
          setTimeout(function () { map.invalidateSize(); }, 50);
          if (layer) map.removeLayer(layer);
          layer = L.featureGroup();
          r.slice(0, 400).forEach(function (p) {
            var icon = L.divIcon({ className: '', html: '<div class="price-pin">' + shortPrice(p) + '</div>', iconSize: null });
            L.marker([p.lat, p.lng], { icon: icon }).bindPopup('<a class="pop" href="' + p.url + '"><img src="' + img(p.fotos[0], 480) + '" alt=""><div><b>' + eur(p.precio) + '</b><br>' + esc(p.titulo) + '<div class="feats" style="margin-top:4px">' + feats(p) + '</div></div></a>').addTo(layer);
          });
          layer.addTo(map);
          if (r.length) map.fitBounds(layer.getBounds().pad(0.1), { maxZoom: 13 });
        });
        return;
      }
      $('#results').style.display = ''; $('#pager').style.display = ''; $('#map').style.display = 'none';
      var pages = Math.max(1, Math.ceil(r.length / PER)), pg = Math.min(+st.pag || 1, pages);
      var slice = r.slice((pg - 1) * PER, pg * PER);
      $('#results').innerHTML = slice.length ? slice.map(lcard).join('') : '<div class="empty"><h3>No hay inmuebles con estos filtros</h3><p class="muted">Prueba a ampliar la zona o el precio, o deja que un agente busque por ti.</p><a class="btn" href="/agentes/">Hablar con un agente</a></div>';
      var h = '';
      if (pages > 1) {
        h += '<button ' + (pg === 1 ? 'disabled' : '') + ' data-p="' + (pg - 1) + '">‹</button>';
        for (var i = 1; i <= pages; i++) { if (i === 1 || i === pages || Math.abs(i - pg) <= 2) h += '<button class="' + (i === pg ? 'on' : '') + '" data-p="' + i + '">' + i + '</button>'; else if (Math.abs(i - pg) === 3) h += '<button disabled>…</button>'; }
        h += '<button ' + (pg === pages ? 'disabled' : '') + ' data-p="' + (pg + 1) + '">›</button>';
      }
      $('#pager').innerHTML = h;
      var bot = $('#alerta-fin-btn');
      if (bot) {
        bot.href = urlAlerta();
        bot.textContent = 'Avisadme cuando entren ' + nombreTipos(st.tipo, 2) +
          (st.op === 'alquiler' ? ' en alquiler' : ' en venta') + (st.q ? ' en ' + st.q : ' en toda España');
      }
      paintFavs();
    }
    function set(k, v) { st[k] = v; if (k !== 'pag') st.pag = '1'; syncUI(); render(); }

    $$('#f-op button').forEach(function (b) { b.onclick = function () { st.min = ''; st.max = ''; set('op', b.dataset.v); }; });
    $$('#f-hab button').forEach(function (b) { b.onclick = function () { set('hab', st.hab === b.dataset.v ? '' : b.dataset.v); }; });
    $$('#f-banos button').forEach(function (b) { b.onclick = function () { set('banos', st.banos === b.dataset.v ? '' : b.dataset.v); }; });
    $$('#vista button').forEach(function (b) { b.onclick = function () { set('vista', b.dataset.v); }; });
    var deb; $('#f-q').oninput = function () { clearTimeout(deb); var v = this.value; deb = setTimeout(function () { set('q', v.trim()); }, 250); };
    ['cons', 'planta', 'energia', 'pub'].forEach(function (k) { $('#f-' + k).onchange = function () { set(k, this.value); }; });
    ['min', 'max', 'm2', 'm2max'].forEach(function (k) { $('#f-' + k).onchange = function () { set(k, this.value); }; });
    $('#f-extras').onchange = function () { set('extras', $$('#f-extras input:checked').map(function (i) { return i.value; }).join(',')); };
    $('#orden').onchange = function () { set('orden', this.value); };
    $('#pager').onclick = function (e) { var b = e.target.closest('button[data-p]'); if (!b) return; set('pag', b.dataset.p); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    $('#f-reset').onclick = function () { st = { op: st.op, q: '', tipo: 'cat:viviendas', min: '', max: '', hab: '', banos: '', m2: '', m2max: '', cons: '', planta: '', energia: '', pub: '', orden: 'recientes', pag: '1', vista: st.vista, extras: '' }; syncUI(); render(); };
    $('#f-open').onclick = function () { $('.filters').classList.add('open'); };
    $('#f-close').onclick = function () { $('.filters').classList.remove('open'); };
    function urlAlerta() {
      var par = ['op=' + encodeURIComponent(st.op || 'venta')];
      if (st.tipo) par.push('tipo=' + encodeURIComponent(st.tipo));
      if (st.max) par.push('max=' + encodeURIComponent(st.max));
      if (st.min) par.push('min=' + encodeURIComponent(st.min));
      if (st.hab) par.push('hab=' + encodeURIComponent(st.hab));
      if (st.m2) par.push('m2=' + encodeURIComponent(st.m2));
      if (st.extras) par.push('extras=' + encodeURIComponent(st.extras));
      if (st.q) par.push('ciudad=' + encodeURIComponent(st.q));
      return '/alertas.html?' + par.join('&');
    }
    $('#f-alert').onclick = function () { location.href = urlAlerta(); };

    // ---- buscar escribiendo como se habla (sin IA: reglas) ----
    function interpretar(txt) {
      var t = norm(txt), out = {}, dicho = [];
      function num(s) {
        var n = parseFloat(String(s).replace(/\./g, '').replace(',', '.'));
        if (/mill/.test(s)) n *= 1e6; else if (/\bk\b|mil(?!l)/.test(s)) n *= 1000;
        return Math.round(n);
      }
      // operación
      if (/\balquil|\barrend|de alquiler/.test(t)) out.op = 'alquiler';
      else if (/\bcompr|\bventa|\bvender/.test(t)) out.op = 'venta';
      // tipo
      var TIPOS = [['atico duplex', 'Ático dúplex'], ['atico', 'Ático'], ['triplex', 'Tríplex'], ['duplex', 'Dúplex'], ['estudio', 'Estudio'], ['loft', 'Loft'],
                   ['apartamento', 'Apartamento'], ['chalet', 'Chalet'], ['villa', 'Villa de lujo'], ['adosada', 'Casa adosada'], ['adosado', 'Casa adosada'],
                   ['hotel', 'Hotel'], ['hostal', 'Hostal'], ['edificio', 'Edificio'],
                   ['finca', 'Terreno rústico'], ['casa', 'Casa'], ['piso', 'Piso'], ['local', 'Local'], ['oficina', 'Oficina'],
                   ['solar', 'Solar'], ['terreno rustico', 'Terreno rústico'], ['terreno urbano', 'Terreno urbano'], ['terreno edificable', 'Terreno urbano'],
                   ['terreno', 'cat:terrenos'], ['parcela', 'cat:terrenos'], ['garaje', 'Garaje'], ['plaza de garaje', 'Garaje']];
      var mejorTipo = null, posTipo = 1e9;
      TIPOS.forEach(function (x) {
        var m = t.match(new RegExp('\\b' + x[0]));
        if (m && m.index < posTipo) { posTipo = m.index; mejorTipo = x; }
      });
      if (mejorTipo) { out.tipo = mejorTipo[1]; dicho.push(nombreTipos(mejorTipo[1], 2)); }
      // sitio: primero barrios, luego ciudades y provincias
      var zonas = [];
      DISP.forEach(function (p) { if (zonas.indexOf(p.zona) < 0) zonas.push(p.zona); });
      var sitios = zonas.concat(D.ciudades.map(function (c) { return c.ciudad; }))
        .concat(D.ciudades.map(function (c) { return c.provincia; }));
      var mejor = '';
      sitios.forEach(function (s) {
        if (s && norm(s).length > 2 && t.indexOf(norm(s)) >= 0 && norm(s).length > norm(mejor).length) mejor = s;
      });
      if (mejor) { out.q = mejor; dicho.push('en ' + mejor); }
      // precio
      var mx = t.match(/(?:hasta|menos de|maximo|max|por debajo de|no mas de)\s*([\d.,]+)\s*(mil|millon\w*|k|€|euros)?/);
      if (mx) { out.max = num(mx[1] + ' ' + (mx[2] || '')); dicho.push('hasta ' + eur(out.max)); }
      var mn = t.match(/(?:desde|mas de|minimo|a partir de)\s*([\d.,]+)\s*(mil|millon\w*|k|€|euros)?/);
      if (mn) { out.min = num(mn[1] + ' ' + (mn[2] || '')); dicho.push('desde ' + eur(out.min)); }
      if (!mx && !mn) {
        var solo = t.match(/([\d.,]+)\s*(mil|k|€|euros)/);
        if (solo) { out.max = num(solo[1] + ' ' + solo[2]); dicho.push('hasta ' + eur(out.max)); }
      }
      // habitaciones y metros
      var hb = t.match(/(\d+)\s*(?:\+)?\s*(?:hab|dorm|cuartos|habitaciones|dormitorios)/);
      if (hb) { out.hab = hb[1]; dicho.push(hb[1] + ' habitaciones o más'); }
      var ba = t.match(/(\d+)\s*(?:ba[nñ]os?)/);
      if (ba) { out.banos = ba[1]; dicho.push(ba[1] + ' baños o más'); }
      var me = t.match(/(\d+)\s*(?:m2|m²|metros)/);
      if (me) { out.m2 = me[1]; dicho.push('desde ' + me[1] + ' m²'); }
      // estado
      if (/a reformar|para reformar|reformar/.test(t)) { out.cons = 'A reformar'; dicho.push('a reformar'); }
      else if (/obra nueva|nuevo|nueva construccion/.test(t)) { out.cons = 'Obra nueva'; dicho.push('obra nueva'); }
      else if (/reformad/.test(t)) { out.cons = 'Reformado'; dicho.push('reformado'); }
      // extras
      var EX = [['garaje', 'garaje'], ['ascensor', 'ascensor'], ['terraza', 'terraza'], ['piscina', 'piscina'],
                ['jardin', 'jardín'], ['trastero', 'trastero'], ['amueblado', 'amueblado'], ['mascotas', 'admite mascotas'],
                ['exterior', 'exterior'], ['vistasMar', 'vistas al mar'], ['calefaccion', 'calefacción']];
      var ex = [];
      EX.forEach(function (e) {
        var pal = e[0] === 'vistasMar' ? 'vistas al mar|vista al mar' : e[0] === 'mascotas' ? 'mascota|perro|gato' : e[0] === 'jardin' ? 'jardin' : e[0];
        if (new RegExp(pal).test(t)) { ex.push(e[0]); dicho.push(/^(admite|exterior)/.test(e[1]) ? e[1] : 'con ' + e[1]); }
      });
      if (ex.length) out.extras = ex.join(',');
      if (dicho.length) dicho.unshift((out.op || st.op) === 'alquiler' ? 'en alquiler' : 'en venta');
      return { st: out, dicho: dicho };
    }

    function buscarEnTexto(txt) {
      var r = interpretar(txt), caja = $('#nl-out');
      caja.hidden = false;
      if (!r.dicho.length) {
        caja.innerHTML = '<span class="aviso">No he sabido sacar nada de ahí. Prueba con algo como «piso de 3 habitaciones en Ferrol hasta 150.000 con garaje».</span>';
        return;
      }
      st = Object.assign({ op: st.op, q: '', tipo: '', min: '', max: '', hab: '', banos: '', m2: '', m2max: '',
        cons: '', planta: '', energia: '', pub: '', orden: 'recientes', pag: '1', vista: st.vista, extras: '' }, r.st);
      caja.innerHTML = '<b>He entendido:</b> ' + r.dicho.map(function (d) { return '<span class="nl-chip">' + esc(d) + '</span>'; }).join(' ') +
        ' <span class="aviso">— ajústalo a mano en los filtros si me he colado.</span>';
      syncUI(); render();
      var res = $('#res-title'); if (res) res.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    if ($('#nl-form')) {
      $('#nl-form').onsubmit = function (e) { e.preventDefault(); buscarEnTexto($('#nl-q').value); };
      var t0 = qs().texto;
      if (t0) { $('#nl-q').value = t0; buscarEnTexto(t0); }
    }

    syncUI(); render();
  };

  // ---------- DIRECTORIO AGENTES (/agentes/: tarjetas ya pintadas, filtros con data.js) ----------
  pages.agents = function () {
    if (!D) return;
    var q = qs();
    $('#a-del').innerHTML = '<option value="">Todas las delegaciones</option>' + D.delegaciones.map(function (d) { return '<option value="' + d.id + '">' + esc(delNombre(d)) + '</option>'; }).join('');
    $('#a-esp').innerHTML = '<option value="">Cualquier especialidad</option>' + D.especialidades.map(function (e) { return '<option>' + esc(e) + '</option>'; }).join('');
    if (q.del) $('#a-del').value = q.del;
    if (q.q) $('#a-q').value = q.q;
    function render() {
      var t = norm($('#a-q').value), del = $('#a-del').value, esp = $('#a-esp').value, idi = $('#a-idi').value, ord = $('#a-ord').value;
      var r = D.agentes.filter(function (a) {
        if (del && a.delegacion !== del) return false;
        if (esp && a.especialidades.indexOf(esp) < 0) return false;
        if (idi && a.idiomas.indexOf(idi) < 0) return false;
        if (t && norm(a.nombre + ' ' + a.apellidos + ' ' + a.ciudad + ' ' + by.del[a.delegacion].nombre).indexOf(t) < 0) return false;
        return true;
      });
      r.sort(function (a, b) { return ord === 'exp' ? b.anios - a.anios : ord === 'activos' ? b.activos - a.activos : b.ventas12m - a.ventas12m; });
      $('#a-count').textContent = r.length + ' agentes';
      $('#a-list').innerHTML = r.length ? r.map(acard).join('') : '<div class="empty" style="grid-column:1/-1">No encontramos agentes con esos criterios.</div>';
    }
    $$('#a-filters input, #a-filters select').forEach(function (el) { el.oninput = render; el.onchange = render; });
    if (q.del || q.q) render();
  };

  // ---------- URLs antiguas → URLs limpias ----------
  pages.legacyInmueble = function () { var p = D && by.ref[(qs().ref || '').toUpperCase()]; location.replace(p ? p.url : '/pisos-en-venta/'); };
  pages.legacyAgente = function () {
    var id = qs().id, a = D && D.agentes.filter(function (x) { return x.slug === id || x.id === id; })[0];
    location.replace(a ? a.url : '/agentes/');
  };

  // ---------- FAVORITOS ----------
  pages.favs = function () {
    if (!D) return;
    var cmp = [];   // refs marcadas para comparar
    var FILAS = [
      ['Precio', function (p) { return precioTxt(p); }],
      ['€/m²', function (p) { var v = precioM2(p); return v ? eur(Math.round(v)).replace(' €', '') + ' €/m²' : '—'; }],
      ['Superficie', function (p) { var v = supDe(p); return v ? v.toLocaleString('es-ES') + ' m²' : '—'; }],
      ['Habitaciones', function (p) { return p.hab || '—'; }],
      ['Baños', function (p) { return p.banos || '—'; }],
      ['Planta', function (p) { return p.planta === null || p.planta === undefined ? '—' : (p.ultimaPlanta ? 'Última (' + p.planta + 'ª)' : p.planta === 0 ? 'Bajo' : p.planta + 'ª'); }],
      ['Ascensor', function (p) { return p.ascensor ? 'Sí' : 'No'; }],
      ['Estado', function (p) { return esc(/^(ninguno|no indicado)$/i.test(p.conservacion || '') ? '—' : (p.conservacion || '—')); }],
      ['Energía', function (p) { return esc(p.energia || '—'); }],
      ['Exterior', function (p) { return p.exterior ? 'Sí' : 'No'; }],
      ['Garaje', function (p) { return p.garaje ? 'Sí' : 'No'; }],
      ['Trastero', function (p) { return p.trastero ? 'Sí' : 'No'; }],
      ['Terraza', function (p) { return p.terraza ? 'Sí' : 'No'; }],
      ['Zona', function (p) { return esc(p.zona + ', ' + p.ciudad); }]
    ];
    function tabla(list) {
      var h = '<div class="cmp-wrap"><table class="cmp cmp-tabla"><thead><tr><th></th>' + list.map(function (p) {
        return '<th><a href="' + p.url + '"><span class="cmp-ph" style="background-image:url(' + img(p.fotos[0], 480) + ')"></span>' + esc(p.titulo) + '</a></th>';
      }).join('') + '</tr></thead><tbody>';
      FILAS.forEach(function (f) {
        var vals = list.map(function (p) { return f[1](p); });
        // resaltamos el mejor precio y el mejor €/m²
        var mejor = -1;
        if (f[0] === 'Precio') mejor = list.indexOf(list.slice().sort(function (a, b) { return a.precio - b.precio; })[0]);
        if (f[0] === '€/m²') { var con = list.filter(function (p) { return precioM2(p); }); if (con.length) mejor = list.indexOf(con.slice().sort(function (a, b) { return precioM2(a) - precioM2(b); })[0]); }
        if (f[0] === 'Superficie') mejor = list.indexOf(list.slice().sort(function (a, b) { return b.m2 - a.m2; })[0]);
        h += '<tr><th>' + f[0] + '</th>' + vals.map(function (v, i) { return '<td' + (i === mejor ? ' class="mejor"' : '') + '>' + v + '</td>'; }).join('') + '</tr>';
      });
      return h + '</tbody></table></div>';
    }
    function render() {
      var f = favs(); var list = f.map(function (r) { return by.ref[r]; }).filter(Boolean);
      list.forEach(function (p) { anota(p.ref, p.precio); });
      cmp = cmp.filter(function (r) { return f.indexOf(r) >= 0; });

      // aviso de bajadas desde que los guardaste
      var bajados = list.filter(haBajado);
      var aviso = $('#fav-aviso');
      if (aviso) {
        aviso.innerHTML = bajados.length
          ? '<div class="fav-aviso">↓ <b>' + (bajados.length === 1 ? 'Uno de tus favoritos ha bajado de precio' : bajados.length + ' de tus favoritos han bajado de precio') + '</b>: ' +
            bajados.map(function (p) { return '<a href="' + p.url + '">' + esc(p.titulo.split(' en ')[0]) + '</a> (−' + eur(haBajado(p)) + ')'; }).join(', ') +
            '. <a class="lnk" href="/alertas.html">Que te avisemos por WhatsApp</a></div>'
          : '';
      }

      $('#fav-list').innerHTML = list.length ? list.map(function (p) {
        var b = haBajado(p);
        return '<div class="fav-item">' + pcard(p).replace('<div class="bd">',
          (b ? '<div class="bajo-aviso">Ha bajado ' + eur(b) + ' desde que lo guardaste</div>' : '') + '<div class="bd">') +
          '<label class="cmp-check"><input type="checkbox" value="' + p.ref + '"' + (cmp.indexOf(p.ref) >= 0 ? ' checked' : '') + '> Comparar</label></div>';
      }).join('') : '<div class="empty" style="grid-column:1/-1"><h3>Aún no tienes favoritos</h3><p class="muted">Pulsa ♡ en cualquier inmueble para guardarlo aquí. Luego podrás compararlos y te avisamos si bajan de precio.</p><a class="btn" href="/comprar/">Ver inmuebles en venta</a></div>';

      var caja = $('#fav-cmp');
      if (caja) {
        var sel = cmp.map(function (r) { return by.ref[r]; }).filter(Boolean);
        caja.innerHTML = sel.length >= 2
          ? '<h2>Comparativa</h2><p class="muted">Marcado en azul, lo mejor de cada fila.</p>' + tabla(sel.slice(0, 4))
          : (list.length ? '<p class="muted cmp-pista">Marca dos o más para compararlos uno al lado del otro.</p>' : '');
      }
      paintFavs();
    }
    render();
    document.addEventListener('click', function (e) { if (e.target.closest('.fav')) setTimeout(render, 0); });
    document.addEventListener('change', function (e) {
      var c = e.target.closest('.cmp-check input'); if (!c) return;
      if (c.checked) { if (cmp.length >= 4) { c.checked = false; toast('Se pueden comparar hasta cuatro'); return; } cmp.push(c.value); }
      else cmp.splice(cmp.indexOf(c.value), 1);
      render();
      if (cmp.length === 2) { var t = $('#fav-cmp'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  };

  // ---------- ÚNETE (calculadora) ----------
  pages.join = function () {
    var plan = 'pro';
    var PLANS = { base: { pct: 0.70, cuota: 0 }, pro: { pct: 0.85, cuota: 149 }, top: { pct: 1, cuota: 349, fee: 450 } };
    function calc() {
      var precio = +$('#e-precio').value, ops = +$('#e-ops').value, hon = +$('#e-hon').value / 100;
      var bruto = precio * hon * ops, P = PLANS[plan];
      var neto = plan === 'top' ? bruto - ops * P.fee - P.cuota * 12 : bruto * P.pct - P.cuota * 12;
      var trad = bruto * 0.4;
      $('#e-precio-v').textContent = eur(precio); $('#e-ops-v').textContent = ops + ' operaciones/año'; $('#e-hon-v').textContent = (hon * 100).toFixed(1).replace('.', ',') + ' %';
      $('#e-out').textContent = eur(Math.max(0, Math.round(neto)));
      $('#e-bruto').textContent = 'Honorarios generados: ' + eur(Math.round(bruto));
      $('#e-cmp').textContent = 'En una agencia tradicional (≈40 %): ' + eur(Math.round(trad)) + ' → +' + eur(Math.max(0, Math.round(neto - trad))) + ' con Alboreda';
    }
    $$('#e-plan button').forEach(function (b) { b.onclick = function () { plan = b.dataset.v; $$('#e-plan button').forEach(function (x) { x.classList.toggle('on', x === b); }); calc(); }; });
    ['#e-precio', '#e-ops', '#e-hon'].forEach(function (s) { $(s).oninput = calc; });
    calc();
  };

  // ---------- ALERTAS POR WHATSAPP (/alertas.html) ----------
  var N8N = 'https://n8n.alboreda.com/webhook';
  var AL_TIPOS = [
    ['Piso', 'Piso, ático o dúplex', ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft']],
    ['Casa', 'Casa o chalet', ['Casa', 'Casa adosada', 'Chalet', 'Villa de lujo']],
    ['Local', 'Local u oficina', ['Local', 'Nave', 'Oficina', 'Edificio', 'Hotel', 'Hostal']],
    ['Terreno', 'Terreno, solar o finca', ['Solar', 'Terreno urbano', 'Terreno rústico']],
    ['Garaje', 'Garaje', ['Garaje', 'Trastero']]
  ];

  pages.alertas = function () {
    var q = qs();

    // --- confirmar o darse de baja: llega desde el WhatsApp ---
    if (q.c || q.b) {
      var caja = $('#al-estado'), wrap = $('#al-form-wrap');
      wrap.hidden = true; caja.hidden = false;
      caja.innerHTML = '<div class="empty"><h3>Un momento…</h3><p class="muted">Estamos actualizando tu alerta.</p></div>';
      fetch(N8N + '/alboreda-alerta-estado', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: q.c ? 'confirmar' : 'baja', token: q.c || q.b })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok && q.c) caja.innerHTML = '<div class="empty"><h3>Alerta activada</h3><p class="muted">Ya está. Te escribimos por WhatsApp en cuanto entre algo que encaje con lo que buscas.</p><a class="btn" href="/pisos-en-venta/">Ver inmuebles ahora</a></div>';
        else if (d && d.ok) caja.innerHTML = '<div class="empty"><h3>Te hemos dado de baja</h3><p class="muted">No volverás a recibir avisos. Si cambias de idea, puedes crear una alerta nueva cuando quieras.</p><a class="btn ghost" href="/alertas.html">Crear otra alerta</a></div>';
        else caja.innerHTML = '<div class="empty"><h3>Este enlace ya no sirve</h3><p class="muted">Puede que lo hayas usado antes o que haya caducado.</p><a class="btn" href="/alertas.html">Crear una alerta</a></div>';
      }).catch(function () {
        caja.innerHTML = '<div class="empty"><h3>No hemos podido completarlo</h3><p class="muted">Vuelve a intentarlo en unos minutos o escríbenos y lo hacemos nosotros.</p></div>';
      });
      return;
    }

    if (!D) return;

    // ---- ciudades donde Alboreda trabaja ----
    var ciudadesConDel = {};
    D.delegaciones.forEach(function (d) { (d.ciudades || []).forEach(function (c) { ciudadesConDel[c] = 1; }); });
    var CDS = D.ciudades.filter(function (c) { return ciudadesConDel[c.ciudad]; })
      .sort(function (a, b) { return a.ciudad.localeCompare(b.ciudad, 'es'); });

    var cont = $('#al-busquedas'), tpl = $('#al-tpl');

    function pintaZonas(bq) {
      var c = bq.querySelector('.b-ciudad').value;
      var ciudad = D.ciudades.filter(function (x) { return x.ciudad === c; })[0];
      var caja = bq.querySelector('.b-zonas');
      if (!ciudad || !ciudad.zonas || !ciudad.zonas.length) {
        caja.innerHTML = '<p class="muted small">' + (c ? 'En esta ciudad avisamos de toda la localidad.' : 'Elige primero una ciudad.') + '</p>';
        return;
      }
      caja.innerHTML = ciudad.zonas.slice().sort(function (x, y) { return x.localeCompare(y, 'es'); })
        .map(function (z) { return '<label class="check"><input type="checkbox" value="' + esc(z) + '"> ' + esc(z) + '</label>'; }).join('');
    }

    function renumera() {
      var bqs = $$('#al-busquedas .busqueda');
      bqs.forEach(function (b, i) {
        b.querySelector('.b-num').textContent = 'Búsqueda ' + (i + 1);
        b.querySelector('.b-quitar').hidden = bqs.length < 2;
      });
      $('#al-add').textContent = bqs.length >= 5 ? 'Máximo cinco búsquedas' : '+ Añadir otra búsqueda';
      $('#al-add').disabled = bqs.length >= 5;
    }

    function nuevaBusqueda() {
      var bq = tpl.content.firstElementChild.cloneNode(true);
      bq.querySelector('.b-tipos').innerHTML = AL_TIPOS.map(function (t) {
        return '<label class="check"><input type="checkbox" value="' + t[0] + '"> ' + esc(t[1]) + '</label>';
      }).join('');
      bq.querySelector('.b-ciudad').innerHTML = '<option value="">Elige una ciudad</option>' +
        CDS.map(function (c) { return '<option value="' + esc(c.ciudad) + '">' + esc(c.ciudad) + '</option>'; }).join('');
      bq.querySelector('.b-ciudad').onchange = function () { pintaZonas(bq); };
      bq.querySelector('.b-quitar').onclick = function () { bq.remove(); renumera(); };
      cont.appendChild(bq);
      renumera();
      return bq;
    }

    var primera = nuevaBusqueda();
    $('#al-add').onclick = function () { nuevaBusqueda().scrollIntoView({ behavior: 'smooth', block: 'center' }); };

    // ---- precarga de la primera búsqueda desde la URL (botón «Avísame») ----
    if (q.op === 'alquiler' || q.op === 'venta') primera.querySelector('.b-op').value = q.op;
    if (q.ciudad) primera.querySelector('.b-ciudad').value = q.ciudad;
    pintaZonas(primera);
    if (q.zona) $$('.b-zonas input', primera).forEach(function (i) { if (i.value === q.zona) i.checked = true; });
    if (q.tipo) {
      var pedidos = tiposDe(q.tipo) || [];
      var grupos = AL_TIPOS.filter(function (t) { return t[2].some(function (x) { return pedidos.indexOf(x) >= 0; }); }).map(function (t) { return t[0]; });
      $$('.b-tipos input', primera).forEach(function (i) { if (grupos.indexOf(i.value) >= 0) i.checked = true; });
    }
    if (q.max) primera.querySelector('.b-max').value = q.max;
    if (q.min) primera.querySelector('.b-min').value = q.min;
    if (q.hab) primera.querySelector('.b-hab').value = q.hab;
    if (q.m2) primera.querySelector('.b-m2').value = q.m2;
    if (q.extras) {
      var ex = q.extras.split(',');
      $$('.b-extras input', primera).forEach(function (i) { if (ex.indexOf(i.value) >= 0) i.checked = true; });
    }

    // ---- canales: WhatsApp, email o los dos ----
    function syncCanales() {
      var wa = $('#al-c-wa').checked, mail = $('#al-c-mail').checked;
      $('#al-wrap-tel').hidden = !wa;
      $('#al-wrap-mail').hidden = !mail;
      $('#al-tel').required = wa; $('#al-email').required = mail;
      $('#al-nota').textContent = wa && mail
        ? 'Te escribiremos por WhatsApp y te mandaremos un email para que confirmes que son tuyos. Las alertas no se activan hasta que lo confirmes.'
        : mail ? 'Te mandaremos un email para que confirmes la dirección. Las alertas no se activan hasta que lo confirmes.'
        : 'Te mandaremos un primer WhatsApp para que confirmes que el número es tuyo. Las alertas no se activan hasta que lo confirmes.';
    }
    $('#al-canales').onchange = syncCanales;
    syncCanales();

    // ---- envío ----
    var enviando = false;
    $('#al-form').onsubmit = function (e) {
      e.preventDefault();
      if (enviando) return;
      var aviso = $('#al-aviso');
      var wa = $('#al-c-wa').checked, mail = $('#al-c-mail').checked;
      if (!wa && !mail) { aviso.textContent = 'Elige al menos una forma de avisarte: WhatsApp o email.'; return; }

      var tel = '';
      if (wa) {
        tel = $('#al-tel').value.replace(/[^0-9+]/g, '');
        var soloDig = tel.replace(/\D/g, '');
        if (soloDig.length < 9 || (soloDig.length === 9 && !/^[67]/.test(soloDig))) {
          aviso.textContent = 'Revisa el número de WhatsApp: tiene que ser un móvil (empieza por 6 o 7).';
          $('#al-tel').focus(); return;
        }
      }
      var email = mail ? $('#al-email').value.trim() : '';
      if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) {
        aviso.textContent = 'Revisa el email: parece que falta algo.';
        $('#al-email').focus(); return;
      }

      var busquedas = $$('#al-busquedas .busqueda').map(function (bq) {
        return {
          op: bq.querySelector('.b-op').value,
          tipos: $$('.b-tipos input:checked', bq).map(function (i) { return i.value; }),
          ciudad: bq.querySelector('.b-ciudad').value,
          zonas: $$('.b-zonas input:checked', bq).map(function (i) { return i.value; }),
          precio_min: Number(bq.querySelector('.b-min').value) || 0,
          precio_max: Number(bq.querySelector('.b-max').value) || 0,
          hab_min: Number(bq.querySelector('.b-hab').value) || 0,
          m2_min: Number(bq.querySelector('.b-m2').value) || 0,
          extras: $$('.b-extras input:checked', bq).map(function (i) { return i.value; })
        };
      });
      var sinCiudad = busquedas.filter(function (b) { return !b.ciudad; }).length;
      if (sinCiudad) { aviso.textContent = 'Elige una ciudad en cada búsqueda.'; return; }

      var datos = {
        nombre: $('#al-nombre').value.trim(),
        canales: [wa ? 'whatsapp' : null, mail ? 'email' : null].filter(Boolean),
        telefono: tel,
        email: email,
        busquedas: busquedas,
        origen: location.pathname + location.search,
        consentimiento: true
      };
      // Los campos de la primera búsqueda van también arriba, para el flujo antiguo.
      Object.keys(busquedas[0]).forEach(function (k) { datos[k] = busquedas[0][k]; });

      enviando = true;
      var btn = $('#al-enviar'); var txt = btn.textContent;
      btn.disabled = true; btn.textContent = 'Creando tus alertas…';
      aviso.textContent = '';
      fetch(N8N + '/alboreda-alertas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok) {
          var donde = wa && mail ? 'por WhatsApp al <b>' + esc(tel) + '</b> y por email a <b>' + esc(email) + '</b>'
            : mail ? 'por email a <b>' + esc(email) + '</b>' : 'por WhatsApp al <b>' + esc(tel) + '</b>';
          $('#al-form-wrap').innerHTML = '<div class="empty"><h3>Ya casi está</h3><p class="muted">Te acabamos de escribir ' + donde + '. Ábrelo y pulsa el enlace para activar ' + (busquedas.length > 1 ? 'tus ' + busquedas.length + ' alertas' : 'la alerta') + ': así nos aseguramos de que el contacto es tuyo.</p><p class="muted small">Si no te llega en un par de minutos, revisa que esté bien escrito y vuelve a intentarlo.</p></div>';
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          aviso.textContent = (d && d.error) || 'No hemos podido crear las alertas. Inténtalo de nuevo en unos minutos.';
          btn.disabled = false; btn.textContent = txt; enviando = false;
        }
      }).catch(function () {
        aviso.textContent = 'No hemos podido conectar. Inténtalo de nuevo en unos minutos.';
        btn.disabled = false; btn.textContent = txt; enviando = false;
      });
    };
  };


  // ---------- VALORACIÓN INSTANTÁNEA (vender.html) ----------
  function tasador() {
    if (!$('#tasa-form')) return;
    var P = null;
    fetch('/feed/precios.json').then(function (r) { return r.json(); }).then(function (d) {
      P = d.ciudades;
      var cds = Object.keys(P).sort(function (a, b) { return a.localeCompare(b, 'es'); });
      $('#t-ciudad').innerHTML = cds.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
      if (cds.indexOf('Ferrol') >= 0) $('#t-ciudad').value = 'Ferrol';
      zonas(); calcula();
    }).catch(function () {
      $('#t-out').hidden = false;
      $('#t-out').innerHTML = '<p class="muted">Ahora mismo no podemos calcularlo. Pide la valoración del agente, que es la buena.</p>';
    });

    function zonas() {
      var c = P[$('#t-ciudad').value] || { barrios: {} };
      var zs = Object.keys(c.barrios).sort(function (a, b) { return a.localeCompare(b, 'es'); });
      $('#t-zona').innerHTML = '<option value="">Toda la ciudad</option>' + zs.map(function (z) { return '<option>' + esc(z) + '</option>'; }).join('');
    }
    function calcula() {
      var c = P[$('#t-ciudad').value]; if (!c) return;
      var z = $('#t-zona').value;
      var base = (z && c.barrios[z]) ? c.barrios[z] : c.m2;
      var m2 = Math.max(20, Math.min(1000, Number($('#t-m2').value) || 90));
      var f = Number($('#t-estado').value) * Number($('#t-ascensor').value) * Number($('#t-exterior').value);
      var centro = base * m2 * f;
      var min = Math.round(centro * 0.9 / 1000) * 1000, max = Math.round(centro * 1.1 / 1000) * 1000;
      $('#t-out').hidden = false;
      $('#t-out').innerHTML =
        '<div class="horquilla"><span>' + eur(min) + '</span><i>a</i><span>' + eur(max) + '</span></div>' +
        '<p class="small muted">Sale de ' + base.toLocaleString('es-ES') + ' €/m² ' + (z ? 'en ' + esc(z) : 'en ' + esc($('#t-ciudad').value)) +
        ', los ' + m2 + ' m² que has puesto y el estado que has elegido.</p>' +
        '<p class="small" style="margin:10px 0 0"><b>Esto no es una valoración.</b> Es una cuenta con el precio al que se publica en la zona; no ha visto tu casa, ni la planta, ni las vistas, ni lo que se ha cerrado de verdad en tu calle. Para eso está la de abajo, que la hace una persona y también es gratis.</p>' +
        '<a class="btn" style="margin-top:16px" href="#v-ciudad">Quiero la valoración del agente</a>';
    }
    $('#tasa-form').addEventListener('input', calcula);
    $('#t-ciudad').addEventListener('change', function () { zonas(); calcula(); });
    $('#tasa-form').addEventListener('submit', function (e) { e.preventDefault(); });
  }


  // ---------- PEDIR VISITA (ficha de inmueble) ----------

  // ---------- arranque ----------
  function boot() {
    var page = document.body.dataset.page;
    var bg = $('.burger'); if (bg) bg.onclick = function () { $('header.site').classList.toggle('open'); };
    if (pages[page]) pages[page]();
    buscadorCaja();
    paintFavs(); demoForms(); gallery(); calcHipoteca(); lazyMaps(); tasador();
    // Compartir: en el móvil abre el menú del sistema (WhatsApp y demás) y en
    // el ordenador copia el enlace. El texto lleva la referencia, que es lo que
    // la gente dice al llamar y lo que hace falta para encontrar el inmueble.
    $$('[data-share]').forEach(function (sh) {
      sh.onclick = function () {
        var txt = sh.getAttribute('data-texto') || document.title;
        if (navigator.share) {
          navigator.share({ title: txt, text: txt, url: location.href }).catch(function () {});
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(txt + ' - ' + location.href);
          toast('Enlace copiado');
        } else { toast(location.href); }
      };
    });
    // La referencia se copia de un toque: pasa mucho que la dicten por teléfono.
    $$('[data-copiar]').forEach(function (el) {
      el.style.cursor = 'pointer';
      el.onclick = function () {
        if (navigator.clipboard) navigator.clipboard.writeText(el.getAttribute('data-copiar'));
        toast('Referencia ' + el.getAttribute('data-copiar') + ' copiada');
      };
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* Google Analytics 4 — alboreda.com */
(function(){
  var ID = 'G-VJSPB8CJY9';
  if (window.gtag) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', ID);
})();
