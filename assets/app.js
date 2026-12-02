/* Alboreda — lógica común */
(function () {
  'use strict';
  var D = window.ALBOREDA;

  // ---------- utilidades ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function eur(n) { return Number(n).toLocaleString('es-ES', { maximumFractionDigits: 0 }) + ' €'; }
  function precioTxt(p) { return eur(p.precio) + (p.op === 'alquiler' ? '<small>/mes</small>' : ''); }
  function qs() { var o = {}; new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v; }); return o; }
  function agente(id) { return D.agentes.filter(function (a) { return a.id === id; })[0]; }
  function agenteBySlug(s) { return D.agentes.filter(function (a) { return a.slug === s || a.id === s; })[0]; }
  function deleg(id) { return D.delegaciones.filter(function (d) { return d.id === id; })[0]; }
  function inm(ref) { return D.inmuebles.filter(function (p) { return p.ref === ref; })[0]; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function img(id, w) { return D.img(id, w); }
  function stars(v) { var f = Math.round(v); return '★★★★★'.slice(0, f) + '☆☆☆☆☆'.slice(0, 5 - f); }
  function avatar(a, cls) { return '<span class="av ' + (cls || '') + '" style="background:' + a.color + '">' + esc(a.iniciales) + (a.verificado ? '<i class="ver" title="Agente verificado">✓</i>' : '') + '</span>'; }
  function toast(msg) { var t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2600); }

  // favoritos (localStorage)
  function favs() { try { return JSON.parse(localStorage.getItem('alb_favs') || '[]'); } catch (e) { return []; } }
  function toggleFav(ref) { var f = favs(), i = f.indexOf(ref); if (i >= 0) f.splice(i, 1); else f.push(ref); localStorage.setItem('alb_favs', JSON.stringify(f)); return i < 0; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.fav'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var on = toggleFav(b.dataset.ref); b.classList.toggle('on', on); b.textContent = on ? '♥' : '♡';
    toast(on ? 'Guardado en favoritos' : 'Eliminado de favoritos');
  });

  function feats(p) {
    var f = [];
    if (p.hab) f.push('<span>' + p.hab + ' hab.</span>');
    if (p.banos) f.push('<span>' + p.banos + ' baño' + (p.banos > 1 ? 's' : '') + '</span>');
    f.push('<span>' + p.m2.toLocaleString('es-ES') + ' m²</span>');
    if (p.planta != null) f.push('<span>' + (p.planta === 0 ? 'Bajo' : p.planta + 'ª planta') + '</span>');
    if (p.garaje) f.push('<span>Garaje</span>');
    return f.join('');
  }
  function badges(p) {
    var b = [];
    if (p.exclusiva) b.push('<span class="tag dark">Exclusiva</span>');
    if (p.bajada) b.push('<span class="tag green">Ha bajado</span>');
    if (p.visitaVirtual) b.push('<span class="tag blue">Visita 3D</span>');
    if (isNew(p)) b.push('<span class="tag">Nuevo</span>');
    return b.join('');
  }
  function isNew(p) { return p.fecha >= '2026-11-25'; }
  function favBtn(p) { var on = favs().indexOf(p.ref) >= 0; return '<button class="fav' + (on ? ' on' : '') + '" data-ref="' + p.ref + '" aria-label="Guardar">' + (on ? '♥' : '♡') + '</button>'; }

  function pcard(p) {
    var a = agente(p.agente);
    return '<a class="pcard" href="inmueble.html?ref=' + p.ref + '">' + favBtn(p) +
      '<div class="ph"><img loading="lazy" src="' + img(p.fotos[0], 640) + '" alt=""><div class="badges">' + badges(p) + '</div><span class="tag dark count">📷 ' + p.fotos.length + '</span></div>' +
      '<div class="bd"><div class="price">' + precioTxt(p) + (p.bajada ? '<span class="drop">↓ ' + eur(p.bajada) + '</span>' : '') + '</div>' +
      '<h3>' + esc(p.titulo) + '</h3><div class="feats">' + feats(p) + '</div>' +
      '<div class="agent-mini">' + avatar(a, 'xs') + '<div><b>' + esc(a.nombreCompleto) + '</b> <span class="muted">· Agente Alboreda</span></div></div></div></a>';
  }
  function lcard(p) {
    var a = agente(p.agente);
    return '<a class="lcard" href="inmueble.html?ref=' + p.ref + '">' + favBtn(p) +
      '<div class="ph"><img loading="lazy" src="' + img(p.fotos[0], 700) + '" alt=""><div class="badges">' + badges(p) + '</div></div>' +
      '<div class="bd"><div class="price">' + precioTxt(p) + (p.bajada ? '<span class="drop">↓ ' + eur(p.bajada) + '</span>' : '') + '</div>' +
      '<h3>' + esc(p.titulo) + '</h3><div class="feats">' + feats(p) + '</div>' +
      '<p class="ex">' + esc(p.descripcion.slice(0, 2).join(' ')) + '</p>' +
      '<div class="foot"><div class="agent-mini" style="border:0;padding:0;margin:0">' + avatar(a, 'xs') + '<div><b>' + esc(a.nombreCompleto) + '</b><br><span class="muted small">' + esc(deleg(a.delegacion).nombre) + '</span></div></div>' +
      '<span class="btn sm ghost">Contactar</span></div></div></a>';
  }
  function acard(a) {
    var d = deleg(a.delegacion);
    return '<a class="acard" href="agente.html?id=' + a.slug + '"><div class="top">' + avatar(a, 'lg') +
      '<div><h3>' + esc(a.nombre + ' ' + a.apellidos) + '</h3><div class="role">' + esc(a.nivel) + ' · ' + esc(a.ciudad) + '</div>' +
      '<div class="stars">' + stars(a.valoracion) + '<span>' + a.valoracion.toFixed(1) + ' (' + a.resenas + ')</span></div></div></div>' +
      '<div class="chips">' + a.especialidades.map(function (e) { return '<span class="chip">' + esc(e) + '</span>'; }).join('') + '</div>' +
      '<div class="kpis"><div><b>' + a.activos + '</b><span>en venta</span></div><div><b>' + a.ventas12m + '</b><span>operaciones 12m</span></div><div><b>' + a.anios + '</b><span>años exp.</span></div></div>' +
      '<div class="small muted">Delegación ' + esc(d.nombre) + ' · ' + esc(a.idiomas.join(', ')) + '</div></a>';
  }

  // ---------- cabecera y pie ----------
  var LOGO = '<svg class="logo-mark" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#d7a56b" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="42" height="42" stroke-width="2"/><path d="M14 35 24 13l10 22" stroke-width="2.6"/><path d="M8 28h32" stroke-width="2.6"/></g></svg>';
  function header(active) {
    var links = [['inmuebles.html', 'Inmuebles', 'inmuebles'], ['agentes.html', 'Encuentra agente', 'agentes'], ['vender.html', 'Vender', 'vender'], ['delegaciones.html', 'Delegaciones', 'delegaciones'], ['unete.html', 'Únete como agente', 'unete']];
    return '<div class="demo-bar">Entorno de demostración · Inmuebles, agentes y datos ficticios</div>' +
      '<header class="site"><div class="wrap"><a class="logo" href="index.html">' + LOGO + '<span>Alboreda<small>Red de agentes</small></span></a>' +
      '<nav class="main">' + links.map(function (l) { return '<a href="' + l[0] + '"' + (l[2] === active ? ' class="on"' : '') + '>' + l[1] + '</a>'; }).join('') + '</nav>' +
      '<div class="head-cta"><a class="link" href="favoritos.html">♡ Favoritos</a><a class="link" href="https://crm.alboreda.com">Acceso agentes</a><a class="btn sm" href="vender.html">Valora tu casa</a></div>' +
      '<button class="burger" aria-label="Menú">☰</button></div></header>';
  }
  function footer() {
    var dels = D.delegaciones.map(function (d) { return '<a href="delegaciones.html#' + d.id + '">' + esc(d.ciudad) + '</a>'; }).slice(0, 8).join('');
    return '<footer class="site"><div class="wrap"><div class="cols">' +
      '<div><a class="logo" href="index.html" style="color:#fff">' + LOGO + '<span>Alboreda<small>Red de agentes</small></span></a><p style="margin-top:14px;max-width:320px">Red nacional de agentes inmobiliarios independientes. Profesionales con nombre y apellidos, respaldados por una marca, tecnología y formación.</p></div>' +
      '<div><h4>Compradores</h4><a href="inmuebles.html?op=venta">Comprar vivienda</a><a href="inmuebles.html?op=alquiler">Alquilar</a><a href="inmuebles.html?tipo=Local">Locales y oficinas</a><a href="agentes.html">Encuentra tu agente</a><a href="favoritos.html">Mis favoritos</a></div>' +
      '<div><h4>Propietarios y agentes</h4><a href="vender.html">Vender con Alboreda</a><a href="vender.html#valoracion">Valoración gratuita</a><a href="unete.html">Únete como agente</a><a href="unete.html#planes">Planes de comisión</a><a href="https://crm.alboreda.com">Acceso agentes (CRM)</a></div>' +
      '<div><h4>Delegaciones</h4>' + dels + '<a href="delegaciones.html">Ver todas →</a></div>' +
      '</div><div class="legal"><span>© 2026 Alboreda · Grupo Seocar, S.L. · Praza das Atochas 10, 15001 A Coruña</span><span>Aviso legal · Privacidad · Cookies</span></div></div></footer>';
  }

  // ---------- formularios demo ----------
  function demoForms() {
    $$('form[data-demo]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = f.dataset.demo || 'Solicitud enviada. Te contactaremos en menos de 24 horas.';
        f.innerHTML = '<div class="ok-msg">✓ ' + esc(msg) + '<br><span class="small">(Demostración: no se ha enviado ningún dato.)</span></div>';
      });
    });
  }

  // ---------- mapas ----------
  function leafletReady(cb) {
    if (window.L) return cb();
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
    var s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.onload = cb; document.head.appendChild(s);
  }
  function baseMap(el, center, zoom) {
    var m = L.map(el, { scrollWheelZoom: false }).setView(center, zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 }).addTo(m);
    return m;
  }
  function shortPrice(p) { if (p.op === 'alquiler') return eur(p.precio); return p.precio >= 1e6 ? (p.precio / 1e6).toFixed(1).replace('.', ',') + ' M€' : Math.round(p.precio / 1000) + ' mil €'; }

  // ================= PÁGINAS =================
  var pages = {};

  // ---------- INICIO ----------
  pages.home = function () {
    var op = 'venta';
    $$('.searchbox .tabs button').forEach(function (b) { b.onclick = function () { $$('.searchbox .tabs button').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); op = b.dataset.op; }; });
    var dl = $('#ciudades-dl'); dl.innerHTML = D.ciudades.map(function (c) { return '<option value="' + esc(c.ciudad) + '">'; }).join('');
    $('#home-search').onsubmit = function (e) {
      e.preventDefault();
      var p = new URLSearchParams({ op: op });
      var q = $('#hs-q').value.trim(); if (q) p.set('q', q);
      var t = $('#hs-tipo').value; if (t) p.set('tipo', t);
      var mx = $('#hs-max').value; if (mx) p.set('max', mx);
      location.href = 'inmuebles.html?' + p.toString();
    };
    $('#st-inm').textContent = D.inmuebles.length;
    $('#st-ag').textContent = D.agentes.length;
    $('#st-del').textContent = D.delegaciones.length;
    var dest = D.inmuebles.filter(function (p) { return p.exclusiva && p.op === 'venta' && ['Piso', 'Casa', 'Chalet', 'Ático', 'Dúplex'].indexOf(p.tipo) >= 0; }).slice(0, 8);
    $('#destacados').innerHTML = dest.map(pcard).join('');
    var top = D.agentes.slice().sort(function (a, b) { return (b.valoracion * 10 + b.ventas12m) - (a.valoracion * 10 + a.ventas12m); }).slice(0, 4);
    $('#top-agentes').innerHTML = top.map(acard).join('');
    var cities = [['Madrid', '1545324418-cc1a3fa10c00'], ['A Coruña', '1600596542815-ffad4c1539a9'], ['Barcelona', '1460317442991-0ec209397118'], ['Málaga', '1613490493576-7fde63acd811'], ['Ferrol', '1570129477492-45c003edd2be'], ['Valencia', '1574362848149-11496d93a7c7'], ['Vigo', '1564013799919-ab600027ffc6'], ['Bilbao', '1600563438938-a9a27216b4f5']];
    $('#ciudades').innerHTML = cities.map(function (c) {
      var n = D.inmuebles.filter(function (p) { return p.ciudad === c[0]; }).length;
      var na = D.agentes.filter(function (a) { return a.ciudad === c[0]; }).length;
      return '<a class="city" href="inmuebles.html?q=' + encodeURIComponent(c[0]) + '"><img loading="lazy" src="' + img(c[1], 600) + '" alt=""><div><b>' + c[0] + '</b><span>' + n + ' inmuebles · ' + na + ' agentes</span></div></a>';
    }).join('');
  };

  // ---------- BUSCADOR ----------
  pages.search = function () {
    var st = Object.assign({ op: 'venta', q: '', tipo: '', min: '', max: '', hab: '', banos: '', m2: '', orden: 'recientes', pag: '1', vista: 'lista', extras: '' }, qs());
    var PER = 18, map, layer;
    var EXTRAS = [['garaje', 'Garaje'], ['ascensor', 'Ascensor'], ['terraza', 'Terraza'], ['piscina', 'Piscina'], ['trastero', 'Trastero'], ['jardin', 'Jardín'], ['aire', 'Aire acondicionado'], ['vistasMar', 'Vistas al mar'], ['exclusiva', 'Exclusiva Alboreda'], ['bajada', 'Han bajado de precio'], ['visitaVirtual', 'Visita virtual 3D']];

    $('#f-tipo').innerHTML = '<option value="">Todos los tipos</option>' + D.tipos.map(function (t) { return '<option>' + t + '</option>'; }).join('');
    $('#f-dl').innerHTML = D.ciudades.map(function (c) { return '<option value="' + esc(c.ciudad) + '">'; }).join('') + D.delegaciones.map(function (d) { return ''; }).join('') +
      Array.from(new Set(D.ciudades.map(function (c) { return c.provincia; }))).map(function (p) { return '<option value="' + esc(p) + '">'; }).join('');
    $('#f-extras').innerHTML = EXTRAS.map(function (x) { return '<label><input type="checkbox" value="' + x[0] + '"> ' + x[1] + '</label>'; }).join('');

    function syncUI() {
      $$('#f-op button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.op); });
      $('#f-q').value = st.q; $('#f-tipo').value = st.tipo; $('#f-min').value = st.min; $('#f-max').value = st.max; $('#f-m2').value = st.m2;
      $$('#f-hab button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.hab); });
      $$('#f-banos button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.banos); });
      var ex = st.extras ? st.extras.split(',') : [];
      $$('#f-extras input').forEach(function (i) { i.checked = ex.indexOf(i.value) >= 0; });
      $('#orden').value = st.orden;
      $$('#vista button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.vista); });
    }
    function filtered() {
      var q = norm(st.q), ex = st.extras ? st.extras.split(',') : [];
      var r = D.inmuebles.filter(function (p) {
        if (p.op !== st.op) return false;
        if (st.tipo && p.tipo !== st.tipo) return false;
        if (q && norm(p.ciudad + ' ' + p.provincia + ' ' + p.zona + ' ' + p.comunidad + ' ' + p.ref + ' ' + p.titulo).indexOf(q) < 0) return false;
        if (st.min && p.precio < +st.min) return false;
        if (st.max && p.precio > +st.max) return false;
        if (st.hab && p.hab < +st.hab) return false;
        if (st.banos && p.banos < +st.banos) return false;
        if (st.m2 && p.m2 < +st.m2) return false;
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
    }
    function render() {
      pushState();
      var r = filtered();
      var where = st.q ? ' en ' + st.q : ' en España';
      $('#res-title').textContent = r.length.toLocaleString('es-ES') + ' ' + (st.tipo ? st.tipo.toLowerCase() + (r.length === 1 ? '' : 's') : 'inmuebles') + (st.op === 'alquiler' ? ' en alquiler' : ' en venta') + where;
      if (st.vista === 'mapa') {
        $('#results').style.display = 'none'; $('#pager').style.display = 'none'; $('#map').style.display = 'block';
        leafletReady(function () {
          if (!map) { map = baseMap('map', [40.2, -3.7], 6); }
          setTimeout(function () { map.invalidateSize(); }, 50);
          if (layer) map.removeLayer(layer);
          layer = L.featureGroup();
          r.slice(0, 400).forEach(function (p) {
            var icon = L.divIcon({ className: '', html: '<div class="price-pin">' + shortPrice(p) + '</div>', iconSize: null });
            L.marker([p.lat, p.lng], { icon: icon }).bindPopup('<a class="pop" href="inmueble.html?ref=' + p.ref + '"><img src="' + img(p.fotos[0], 400) + '"><div><b>' + eur(p.precio) + '</b><br>' + esc(p.titulo) + '<div class="feats" style="margin-top:4px">' + feats(p) + '</div></div></a>').addTo(layer);
          });
          layer.addTo(map);
          if (r.length) map.fitBounds(layer.getBounds().pad(0.1), { maxZoom: 13 });
        });
        return;
      }
      $('#results').style.display = ''; $('#pager').style.display = ''; $('#map').style.display = 'none';
      var pages = Math.max(1, Math.ceil(r.length / PER)), pg = Math.min(+st.pag || 1, pages);
      var slice = r.slice((pg - 1) * PER, pg * PER);
      $('#results').innerHTML = slice.length ? slice.map(lcard).join('') : '<div class="empty"><h3>No hay inmuebles con estos filtros</h3><p class="muted">Prueba a ampliar la zona o el precio, o deja que un agente busque por ti.</p><a class="btn" href="agentes.html">Hablar con un agente</a></div>';
      var h = '';
      if (pages > 1) {
        h += '<button ' + (pg === 1 ? 'disabled' : '') + ' data-p="' + (pg - 1) + '">‹</button>';
        for (var i = 1; i <= pages; i++) { if (i === 1 || i === pages || Math.abs(i - pg) <= 2) h += '<button class="' + (i === pg ? 'on' : '') + '" data-p="' + i + '">' + i + '</button>'; else if (Math.abs(i - pg) === 3) h += '<button disabled>…</button>'; }
        h += '<button ' + (pg === pages ? 'disabled' : '') + ' data-p="' + (pg + 1) + '">›</button>';
      }
      $('#pager').innerHTML = h;
    }
    function set(k, v) { st[k] = v; if (k !== 'pag') st.pag = '1'; syncUI(); render(); }

    $$('#f-op button').forEach(function (b) { b.onclick = function () { st.min = ''; st.max = ''; set('op', b.dataset.v); }; });
    $$('#f-hab button').forEach(function (b) { b.onclick = function () { set('hab', st.hab === b.dataset.v ? '' : b.dataset.v); }; });
    $$('#f-banos button').forEach(function (b) { b.onclick = function () { set('banos', st.banos === b.dataset.v ? '' : b.dataset.v); }; });
    $$('#vista button').forEach(function (b) { b.onclick = function () { set('vista', b.dataset.v); }; });
    var deb; $('#f-q').oninput = function () { clearTimeout(deb); var v = this.value; deb = setTimeout(function () { set('q', v.trim()); }, 250); };
    $('#f-tipo').onchange = function () { set('tipo', this.value); };
    ['min', 'max', 'm2'].forEach(function (k) { $('#f-' + k).onchange = function () { set(k, this.value); }; });
    $('#f-extras').onchange = function () { set('extras', $$('#f-extras input:checked').map(function (i) { return i.value; }).join(',')); };
    $('#orden').onchange = function () { set('orden', this.value); };
    $('#pager').onclick = function (e) { var b = e.target.closest('button[data-p]'); if (!b) return; set('pag', b.dataset.p); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    $('#f-reset').onclick = function () { st = { op: st.op, q: '', tipo: '', min: '', max: '', hab: '', banos: '', m2: '', orden: 'recientes', pag: '1', vista: st.vista, extras: '' }; syncUI(); render(); };
    $('#f-open').onclick = function () { $('.filters').classList.add('open'); };
    $('#f-close').onclick = function () { $('.filters').classList.remove('open'); };
    $('#f-alert').onclick = function () { toast('Alerta creada: te avisaremos de nuevos inmuebles (demo)'); };
    syncUI(); render();
  };

  // ---------- FICHA ----------
  pages.detail = function () {
    var p = inm(qs().ref) || D.inmuebles[0];
    var a = agente(p.agente), d = deleg(a.delegacion);
    document.title = p.titulo + ' · ' + eur(p.precio) + ' · Alboreda';
    $('#crumbs').innerHTML = '<a href="index.html">Inicio</a> › <a href="inmuebles.html?op=' + p.op + '">' + (p.op === 'venta' ? 'Comprar' : 'Alquilar') + '</a> › <a href="inmuebles.html?op=' + p.op + '&q=' + encodeURIComponent(p.provincia) + '">' + esc(p.provincia) + '</a> › <a href="inmuebles.html?op=' + p.op + '&q=' + encodeURIComponent(p.ciudad) + '">' + esc(p.ciudad) + '</a> › Ref. ' + p.ref;
    $('#gallery').innerHTML = p.fotos.slice(0, 5).map(function (f, i) { return '<img data-i="' + i + '" src="' + img(f, i === 0 ? 1200 : 600) + '" alt="">'; }).join('') + '<button class="btn light sm all">Ver las ' + p.fotos.length + ' fotos</button>';

    var sup = p.tipo === 'Terreno' || p.tipo === 'Finca rústica' ? 'Superficie parcela' : 'Construidos';
    var facts = [[p.m2.toLocaleString('es-ES') + ' m²', sup]];
    if (p.hab) facts.push([p.hab, 'Dormitorios']);
    if (p.banos) facts.push([p.banos, 'Baños']);
    if (p.planta != null) facts.push([p.planta === 0 ? 'Bajo' : p.planta + 'ª', 'Planta']);
    if (p.op === 'venta' && p.tipo !== 'Garaje') facts.push([eur(Math.round(p.precio / p.m2)), '€/m²']);
    if (p.anio) facts.push([p.anio, 'Año construcción']);
    facts = facts.slice(0, 4);

    var extras = [];
    [['ascensor', 'Ascensor'], ['garaje', 'Plaza de garaje'], ['trastero', 'Trastero'], ['terraza', 'Terraza'], ['piscina', 'Piscina'], ['jardin', 'Jardín'], ['aire', 'Aire acondicionado'], ['calefaccion', 'Calefacción'], ['armarios', 'Armarios empotrados'], ['amueblado', 'Amueblado'], ['vistasMar', 'Vistas al mar'], ['visitaVirtual', 'Visita virtual 3D']].forEach(function (x) { if (p[x[0]]) extras.push(x[1]); });
    var basicos = ['Tipo: ' + p.tipo, 'Estado: ' + p.estado, 'Referencia: ' + p.ref];
    if (p.comunidad) basicos.push('Comunidad: ' + p.comunidad + ' €/mes');
    var E = ['A', 'B', 'C', 'D', 'E', 'F', 'G'], EC = ['#1b9e3e', '#55b33b', '#bcd033', '#f5e324', '#f2b21e', '#e8711c', '#d72c1f'];
    var energia = p.energia === '—' ? '<p class="muted">No aplica para este tipo de inmueble.</p>' : p.energia === 'En trámite' ? '<p class="muted">Certificado energético en trámite.</p>' :
      '<div class="energy">' + E.map(function (l, i) { return '<span class="' + (l === p.energia ? 'on' : '') + '" style="background:' + EC[i] + '">' + l + '</span>'; }).join('') + '</div><p class="small muted" style="margin-top:10px">Calificación de consumo de energía: ' + p.energia + '</p>';

    var reviews = D.resenasDe(a.id);
    $('#detail').innerHTML =
      '<div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' + badges(p) + '<span class="tag blue">' + (p.op === 'venta' ? 'En venta' : 'En alquiler') + '</span></div>' +
      '<h1>' + esc(p.titulo) + '</h1><p class="muted" style="margin:0 0 10px">📍 ' + esc(p.zona) + ', ' + esc(p.ciudad) + ' (' + esc(p.provincia) + ')</p>' +
      '<div class="dprice">' + precioTxt(p) + (p.bajada ? ' <span class="tag green" style="vertical-align:middle">Ha bajado ' + eur(p.bajada) + '</span>' : '') + '</div>' +
      '<div class="facts">' + facts.map(function (f) { return '<div><b>' + f[0] + '</b><span>' + f[1] + '</span></div>'; }).join('') + '</div>' +
      '<div class="panel desc"><h2>Descripción</h2>' + p.descripcion.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>' +
      '<div class="panel"><h2>Características</h2><ul class="featlist">' + basicos.concat(extras).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="panel"><h2>Certificado energético</h2>' + energia + '</div>' +
      '<div class="panel"><h2>Ubicación</h2><p class="small muted">Por privacidad del propietario mostramos la zona aproximada. Tu agente te dará la dirección exacta.</p><div id="dmap"></div></div>' +
      (p.op === 'venta' ? '<div class="panel"><h2>Calcula tu hipoteca</h2><div class="calc grid g2"><div><label class="small"><b>Ahorro aportado</b> <span id="c-ah-v"></span></label><input type="range" id="c-ah" min="0" max="' + Math.round(p.precio * 0.6) + '" step="1000" value="' + Math.round(p.precio * 0.2) + '"><label class="small"><b>Plazo</b> <span id="c-pl-v"></span></label><input type="range" id="c-pl" min="10" max="40" value="30"><label class="small"><b>Interés anual</b> <span id="c-ti-v"></span></label><input type="range" id="c-ti" min="1" max="5" step="0.05" value="2.6"></div><div class="out"><span class="small muted">Cuota mensual estimada</span><b id="c-out"></b><span class="small muted" id="c-gastos"></span></div></div></div>' : '') +
      '<div class="panel"><h2>Lo que dicen los clientes de ' + esc(a.nombre) + '</h2>' + reviews.slice(0, 2).map(function (r) { return '<div class="review"><div class="stars">' + stars(r.nota) + '</div><p style="margin:4px 0">' + esc(r.texto) + '</p><span class="small muted">' + esc(r.autor) + '</span></div>'; }).join('') + '<a class="small" style="color:var(--accent-2);font-weight:600" href="agente.html?id=' + a.slug + '">Ver perfil completo →</a></div>' +
      '</div>' +
      '<aside><div class="sticky"><div class="contact-card">' +
      '<div class="who">' + avatar(a, 'lg') + '<div><span class="small muted">Tu agente Alboreda</span><b>' + esc(a.nombre + ' ' + a.apellidos) + '</b><div class="stars">' + stars(a.valoracion) + '<span>' + a.valoracion.toFixed(1) + ' · ' + a.resenas + ' reseñas</span></div><span class="small muted">' + esc(a.nivel) + ' · ' + esc(d.nombre) + '</span></div></div>' +
      '<form class="form" data-demo="Mensaje enviado a ' + esc(a.nombre) + '. Te responderá en breve.">' +
      '<input required placeholder="Nombre"><input required type="email" placeholder="Email"><input placeholder="Teléfono">' +
      '<textarea>Hola ' + esc(a.nombre) + ', me interesa el inmueble ' + p.ref + ' (' + esc(p.titulo) + '). ¿Podemos concertar una visita?</textarea>' +
      '<label class="check"><input type="checkbox" required> Acepto la política de privacidad</label>' +
      '<button class="btn block">Contactar con ' + esc(a.nombre) + '</button></form>' +
      '<div class="grid g2" style="gap:8px;margin-top:10px"><a class="btn ghost sm" href="tel:' + a.tel.replace(/ /g, '') + '">📞 Llamar</a><a class="btn ghost sm" href="#" onclick="return false">💬 WhatsApp</a></div>' +
      '<p class="small muted" style="margin:14px 0 0">Ref. ' + p.ref + ' · Actualizado el ' + new Date(p.fecha).toLocaleDateString('es-ES') + '</p>' +
      '</div><div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost sm fav' + (favs().indexOf(p.ref) >= 0 ? ' on' : '') + '" data-ref="' + p.ref + '" style="position:static;width:48px;height:auto;border-radius:10px;flex:none">' + (favs().indexOf(p.ref) >= 0 ? '♥' : '♡') + '</button><button class="btn ghost sm" style="flex:1" id="share">Compartir</button></div></div></aside>';

    // similares
    var sim = D.inmuebles.filter(function (x) { return x.ref !== p.ref && x.op === p.op && (x.ciudad === p.ciudad || x.provincia === p.provincia) && x.tipo === p.tipo; }).slice(0, 4);
    if (sim.length < 4) sim = sim.concat(D.inmuebles.filter(function (x) { return x.ref !== p.ref && x.op === p.op && x.provincia === p.provincia && sim.indexOf(x) < 0; }).slice(0, 4 - sim.length));
    $('#similares').innerHTML = sim.map(pcard).join('');

    // hipoteca
    if (p.op === 'venta') {
      var calc = function () {
        var ah = +$('#c-ah').value, n = +$('#c-pl').value * 12, i = +$('#c-ti').value / 100 / 12, P = Math.max(0, p.precio - ah);
        var cuota = i ? P * i / (1 - Math.pow(1 + i, -n)) : P / n;
        $('#c-ah-v').textContent = eur(ah); $('#c-pl-v').textContent = $('#c-pl').value + ' años'; $('#c-ti-v').textContent = (+$('#c-ti').value).toFixed(2).replace('.', ',') + ' %';
        $('#c-out').textContent = eur(Math.round(cuota)) + '/mes';
        $('#c-gastos').textContent = 'Préstamo ' + eur(P) + ' · Gastos de compra aprox. ' + eur(Math.round(p.precio * 0.1));
      };
      ['#c-ah', '#c-pl', '#c-ti'].forEach(function (s) { $(s).oninput = calc; }); calc();
    }
    $('#share').onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText(location.href); toast('Enlace copiado'); };

    // mapa
    leafletReady(function () {
      var m = baseMap('dmap', [p.lat, p.lng], 14);
      L.circle([p.lat, p.lng], { radius: 350, color: '#f08a3c', fillColor: '#f08a3c', fillOpacity: .2 }).addTo(m);
    });

    // lightbox
    var lb = $('#lightbox'), cur = 0;
    function show(i) { cur = (i + p.fotos.length) % p.fotos.length; $('#lb-img').src = img(p.fotos[cur], 1600); $('#lb-cnt').textContent = (cur + 1) + ' / ' + p.fotos.length; lb.classList.add('open'); }
    $('#gallery').onclick = function (e) { var t = e.target; if (t.tagName === 'IMG') show(+t.dataset.i); else if (t.closest('.all')) show(0); };
    $('#lb-x').onclick = function () { lb.classList.remove('open'); };
    $('#lb-p').onclick = function () { show(cur - 1); };
    $('#lb-n').onclick = function () { show(cur + 1); };
    document.addEventListener('keydown', function (e) { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') lb.classList.remove('open'); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
  };

  // ---------- DIRECTORIO AGENTES ----------
  pages.agents = function () {
    var q = qs();
    $('#a-del').innerHTML = '<option value="">Todas las delegaciones</option>' + D.delegaciones.map(function (d) { return '<option value="' + d.id + '">' + esc(d.nombre) + '</option>'; }).join('');
    $('#a-esp').innerHTML = '<option value="">Cualquier especialidad</option>' + D.especialidades.map(function (e) { return '<option>' + esc(e) + '</option>'; }).join('');
    if (q.del) $('#a-del').value = q.del;
    if (q.q) $('#a-q').value = q.q;
    function render() {
      var t = norm($('#a-q').value), del = $('#a-del').value, esp = $('#a-esp').value, idi = $('#a-idi').value, ord = $('#a-ord').value;
      var r = D.agentes.filter(function (a) {
        if (del && a.delegacion !== del) return false;
        if (esp && a.especialidades.indexOf(esp) < 0) return false;
        if (idi && a.idiomas.indexOf(idi) < 0) return false;
        if (t && norm(a.nombre + ' ' + a.apellidos + ' ' + a.ciudad + ' ' + deleg(a.delegacion).nombre).indexOf(t) < 0) return false;
        return true;
      });
      r.sort(function (a, b) { return ord === 'ventas' ? b.ventas12m - a.ventas12m : ord === 'exp' ? b.anios - a.anios : ord === 'activos' ? b.activos - a.activos : b.valoracion - a.valoracion || b.resenas - a.resenas; });
      $('#a-count').textContent = r.length + ' agentes';
      $('#a-list').innerHTML = r.length ? r.map(acard).join('') : '<div class="empty" style="grid-column:1/-1">No encontramos agentes con esos criterios.</div>';
    }
    $$('#a-filters input, #a-filters select').forEach(function (el) { el.oninput = render; el.onchange = render; });
    render();
  };

  // ---------- PERFIL AGENTE ----------
  pages.agent = function () {
    var a = agenteBySlug(qs().id) || D.agentes[0], d = deleg(a.delegacion);
    document.title = a.nombre + ' ' + a.apellidos + ' · Agente inmobiliario en ' + a.ciudad + ' · Alboreda';
    var props = D.inmuebles.filter(function (p) { return p.agente === a.id; });
    $('#p-hero').innerHTML = avatar(a, 'xl') + '<div><div class="eyebrow">' + esc(a.nivel) + ' · Agente independiente Alboreda</div><h1>' + esc(a.nombre + ' ' + a.apellidos) + '</h1>' +
      '<div class="meta"><span>📍 ' + esc(a.ciudad) + ' · Delegación ' + esc(d.nombre) + '</span><span class="stars">' + stars(a.valoracion) + '<span style="color:#b5bfcf">' + a.valoracion.toFixed(1) + ' · ' + a.resenas + ' reseñas</span></span>' + (a.verificado ? '<span>✓ Agente verificado (API colegiado)</span>' : '') + '</div></div>' +
      '<div class="actions"><a class="btn" href="#contacto">Contactar</a><a class="btn ghost" style="color:#fff;border-color:rgba(255,255,255,.25)" href="tel:' + a.tel.replace(/ /g, '') + '">📞 ' + a.tel + '</a></div>';
    var revs = D.resenasDe(a.id);
    $('#p-body').innerHTML =
      '<div><div class="facts"><div><b>' + props.length + '</b><span>Inmuebles activos</span></div><div><b>' + a.ventas12m + '</b><span>Operaciones últimos 12 meses</span></div><div><b>' + a.anios + '</b><span>Años de experiencia</span></div><div><b>&lt; 1 h</b><span>Tiempo medio de respuesta</span></div></div>' +
      '<div class="panel"><h2>Sobre ' + esc(a.nombre) + '</h2><p>' + esc(a.bio) + '</p><p class="muted small">En la red Alboreda desde ' + a.alta + '.</p>' +
      '<h4 style="margin:18px 0 8px">Especialidades</h4><div class="chips">' + a.especialidades.map(function (e) { return '<span class="chip">' + esc(e) + '</span>'; }).join('') + '</div>' +
      '<h4 style="margin:18px 0 8px">Idiomas</h4><div class="chips">' + a.idiomas.map(function (e) { return '<span class="chip">' + esc(e) + '</span>'; }).join('') + '</div>' +
      '<h4 style="margin:18px 0 8px">Zonas de trabajo</h4><div class="chips">' + d.ciudades.map(function (e) { return '<span class="chip">' + esc(e) + '</span>'; }).join('') + '</div></div>' +
      '<div class="panel"><h2>Inmuebles de ' + esc(a.nombre) + ' (' + props.length + ')</h2><div class="grid g2" id="p-props"></div></div>' +
      '<div class="panel"><h2>Reseñas verificadas</h2>' + revs.map(function (r) { return '<div class="review"><div class="stars">' + stars(r.nota) + '</div><p style="margin:4px 0">' + esc(r.texto) + '</p><span class="small muted">' + esc(r.autor) + ' · ' + r.fecha + '</span></div>'; }).join('') + '</div></div>' +
      '<aside><div class="sticky contact-card" id="contacto"><h3 style="font-size:18px">Habla con ' + esc(a.nombre) + '</h3><p class="small muted">Compra, venta, alquiler o valoración sin compromiso.</p>' +
      '<form class="form" data-demo="Mensaje enviado a ' + esc(a.nombre) + '."><select><option>Quiero vender</option><option>Quiero comprar</option><option>Quiero alquilar mi inmueble</option><option>Busco alquiler</option><option>Otra consulta</option></select><input required placeholder="Nombre"><input required type="email" placeholder="Email"><input placeholder="Teléfono"><textarea placeholder="Cuéntame qué necesitas"></textarea><label class="check"><input type="checkbox" required> Acepto la política de privacidad</label><button class="btn block">Enviar mensaje</button></form>' +
      '<p class="small muted" style="margin:14px 0 0">✉ ' + esc(a.email) + '<br>🏢 ' + esc(d.direccion) + '</p></div></aside>';
    $('#p-props').innerHTML = props.length ? props.slice(0, 10).map(pcard).join('') : '<p class="muted">Ahora mismo no tiene inmuebles publicados.</p>';
    var otros = D.agentes.filter(function (x) { return x.delegacion === a.delegacion && x.id !== a.id; }).slice(0, 4);
    $('#p-otros').innerHTML = otros.map(acard).join('');
  };

  // ---------- DELEGACIONES ----------
  pages.offices = function () {
    $('#d-list').innerHTML = D.delegaciones.map(function (d) {
      var dir = D.agentes.filter(function (a) { return a.delegacion === d.id; })[0];
      return '<div class="dcard" id="' + d.id + '">' + (d.sede ? '<span class="tag" style="align-self:start">Sede central</span>' : '') + '<h3>' + esc(d.nombre) + '</h3><div class="small muted">' + esc(d.direccion) + '<br>📞 ' + d.tel + '</div>' +
        '<div class="small">Cubre: ' + esc(d.ciudades.join(', ')) + '</div>' +
        '<div class="nums"><div><b>' + d.agentes + '</b>agentes</div><div><b>' + d.inmuebles + '</b>inmuebles</div></div>' +
        '<div class="agent-mini">' + avatar(dir, 'xs') + '<div>Dirige: <b>' + esc(dir.nombreCompleto) + '</b></div></div>' +
        '<div style="display:flex;gap:8px;margin-top:6px"><a class="btn sm" href="agentes.html?del=' + d.id + '">Ver agentes</a><a class="btn sm ghost" href="inmuebles.html?q=' + encodeURIComponent(d.ciudad) + '">Inmuebles</a></div></div>';
    }).join('');
    leafletReady(function () {
      var m = baseMap('delmap', [40.3, -4], 6);
      var g = L.featureGroup();
      D.delegaciones.forEach(function (d) {
        L.circleMarker([d.lat, d.lng], { radius: 8 + d.agentes, color: '#fff', weight: 2, fillColor: d.sede ? '#e2622f' : '#0d1626', fillOpacity: .9 })
          .bindPopup('<div style="padding:12px;font-family:var(--font)"><b>' + esc(d.nombre) + '</b><br>' + d.agentes + ' agentes · ' + d.inmuebles + ' inmuebles<br><a style="color:#e2622f" href="#' + d.id + '">Ver delegación</a></div>').addTo(g);
      });
      g.addTo(m); m.fitBounds(g.getBounds().pad(0.15));
    });
  };

  // ---------- ÚNETE ----------
  pages.join = function () {
    var plan = 'pro';
    var PLANS = { base: { pct: 0.70, cuota: 0, tope: 0 }, pro: { pct: 0.85, cuota: 149, tope: 0 }, top: { pct: 1, cuota: 349, tope: 0, fee: 450 } };
    function calc() {
      var precio = +$('#e-precio').value, ops = +$('#e-ops').value, hon = +$('#e-hon').value / 100;
      var bruto = precio * hon * ops;
      var P = PLANS[plan];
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
    $('#j-del').innerHTML = D.delegaciones.map(function (d) { return '<option>' + esc(d.nombre) + '</option>'; }).join('') + '<option>Otra zona (abrir nueva delegación)</option>';
  };

  // ---------- VENDER ----------
  pages.sell = function () {
    $('#v-ciudad').innerHTML = D.ciudades.map(function (c) { return '<option>' + esc(c.ciudad) + '</option>'; }).join('');
    var top = D.agentes.slice().sort(function (a, b) { return b.ventas12m - a.ventas12m; }).slice(0, 3);
    $('#v-agentes').innerHTML = top.map(acard).join('');
  };

  // ---------- FAVORITOS ----------
  pages.favs = function () {
    function render() {
      var f = favs(); var list = D.inmuebles.filter(function (p) { return f.indexOf(p.ref) >= 0; });
      $('#fav-list').innerHTML = list.length ? list.map(pcard).join('') : '<div class="empty" style="grid-column:1/-1"><h3>Aún no tienes favoritos</h3><p class="muted">Pulsa ♡ en cualquier inmueble para guardarlo aquí.</p><a class="btn" href="inmuebles.html">Explorar inmuebles</a></div>';
    }
    render(); document.addEventListener('click', function (e) { if (e.target.closest('.fav')) setTimeout(render, 0); });
  };

  // ---------- arranque ----------
  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.dataset.page;
    var h = $('#site-header'); if (h) h.outerHTML = header(document.body.dataset.nav || '');
    var f = $('#site-footer'); if (f) f.outerHTML = footer();
    var bg = $('.burger'); if (bg) bg.onclick = function () { $('header.site').classList.toggle('open'); };
    if (pages[page]) pages[page]();
    demoForms();
  });
})();
