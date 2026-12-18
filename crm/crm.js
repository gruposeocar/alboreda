/* Alboreda CRM — demo funcional (datos en el navegador) */
(function () {
  'use strict';
  var W = window.ALBOREDA, SEED = window.CRM_SEED;
  var KEY = 'alb_crm_db', UKEY = 'alb_crm_user', SKEY = 'alb_crm_scope';
  var HOY = new Date(SEED.hoy), HOYS = SEED.hoy.slice(0, 10), ANIO = HOYS.slice(0, 4);

  // ================= Utilidades =================
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function eur(n) { return Math.round(n || 0).toLocaleString('es-ES') + ' €'; }
  function num(n) { return (n || 0).toLocaleString('es-ES'); }
  function fdate(s) { if (!s) return '—'; var d = new Date(s.length > 10 ? s : s + 'T00:00:00'); return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: s.slice(0, 4) === ANIO ? undefined : 'numeric' }); }
  function fdt(s) { var d = new Date(s); return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) + ' ' + d.toTimeString().slice(0, 5); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function uid(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e4); }
  function img(id, w) { return W.img(id, w || 300); }
  function toast(m) { var t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2400); }
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESES_L = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  // ================= Datos =================
  var DB;
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.version === SEED.version) { DB = s; return; } } catch (e) { }
    DB = JSON.parse(JSON.stringify(SEED)); DB.nuevos = []; save();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast('No se pudo guardar en este navegador'); } }
  function log(tipo, texto, ref) { DB.historial.unshift({ fecha: new Date().toISOString(), usuario: USER.nombre, tipo: tipo, texto: texto, ref: ref || null }); DB.historial = DB.historial.slice(0, 400); }

  var AG_IDX = {}, INM_CACHE = null;
  function agentes() { return W.agentes.concat(DB.altas || []); }
  function ag(id) { if (!AG_IDX[id]) agentes().forEach(function (a) { AG_IDX[a.id] = a; }); return AG_IDX[id]; }
  function del(id) { return W.delegaciones.filter(function (d) { return d.id === id; })[0]; }
  function allInm() {
    if (INM_CACHE) return INM_CACHE;
    INM_CACHE = W.inmuebles.map(function (p) { return Object.assign({}, p, DB.inmuebles[p.ref]); }).concat(DB.nuevos || []);
    return INM_CACHE;
  }
  function inv() { INM_CACHE = null; AG_IDX = {}; }
  function inm(ref) { return allInm().filter(function (p) { return p.ref === ref; })[0]; }
  function setInm(ref, patch) {
    var nu = (DB.nuevos || []).filter(function (p) { return p.ref === ref; })[0];
    if (nu) Object.assign(nu, patch); else DB.inmuebles[ref] = Object.assign(DB.inmuebles[ref] || {}, patch);
    inv(); save();
  }
  function contacto(id) { return DB.contactos.filter(function (c) { return c.id === id; })[0]; }
  function cname(c) { return c ? c.nombre + ' ' + c.apellidos : '—'; }

  // ================= Sesión y alcance =================
  var USER = null;
  function scopeAgentIds() {
    if (!USER) return [];
    if (USER.rol === 'agente') return [USER.agente];
    var sc = localStorage.getItem(SKEY) || '';
    if (USER.rol === 'director') {
      if (sc === 'yo') return [USER.agente];
      return agentes().filter(function (a) { return a.delegacion === USER.delegacion; }).map(function (a) { return a.id; });
    }
    return agentes().filter(function (a) { return !sc || a.delegacion === sc; }).map(function (a) { return a.id; });
  }
  var SCOPE = {};
  function refreshScope() { SCOPE = {}; scopeAgentIds().forEach(function (id) { SCOPE[id] = 1; }); }
  function inScope(agId) { return !!SCOPE[agId]; }
  function isManager() { return USER && USER.rol !== 'agente'; }

  // ================= Cálculos =================
  function shareOf(o, agId) { if (o.captador === agId && o.vendedor === agId) return 1; return (o.captador === agId ? 0.5 : 0) + (o.vendedor === agId ? 0.5 : 0); }
  var PLANES = { base: { n: 'Base', pct: 0.7, cuota: 0, fee: 0 }, pro: { n: 'Pro', pct: 0.85, cuota: 149, fee: 0 }, top: { n: 'Top', pct: 1, cuota: 349, fee: 450 } };
  function planDe(agId) { return DB.planes[agId] || 'base'; }
  function liquidacion(agId, mes) { // mes: 'YYYY-MM' o 'YYYY'
    var ops = DB.operaciones.filter(function (o) { return o.fase === 'Cerrada' && o.fecha.indexOf(mes) === 0 && shareOf(o, agId) > 0; });
    var bruto = 0, n = 0; ops.forEach(function (o) { var s = shareOf(o, agId); bruto += o.honorarios * s; n += s; });
    var P = PLANES[planDe(agId)], meses = mes.length === 4 ? (mes === ANIO ? HOY.getMonth() + 1 : 12) : 1;
    var cuota = P.cuota * meses, fees = P.fee * n;
    var neto = bruto * P.pct - cuota - fees;
    return { ops: ops, n: n, bruto: bruto, pct: P.pct, cuota: cuota, fees: fees, neto: neto, red: bruto - neto, plan: P.n };
  }
  function match(d, p) {
    if (p.estado !== 'Disponible' || p.op !== d.op || p.ciudad !== d.ciudad) return false;
    if (d.tipos.indexOf(p.tipo) < 0) return false;
    if (p.precio > d.precioMax) return false;
    if (d.habMin && p.hab < d.habMin) return false;
    if (d.m2Min && p.m2 < d.m2Min) return false;
    for (var i = 0; i < d.extras.length; i++) if (!p[d.extras[i]]) return false;
    return true;
  }
  function crucesDemanda(d) { return allInm().filter(function (p) { return match(d, p); }); }
  function crucesInm(p) { return DB.demandas.filter(function (d) { return d.estado === 'Activa' && match(d, p); }); }

  // ================= Componentes =================
  function av(a, cls) { if (!a) return ''; return '<span class="av ' + (cls || '') + '" style="background:' + a.color + '" title="' + esc(a.nombre + ' ' + (a.apellidos || '')) + '">' + esc(a.iniciales) + '</span>'; }
  function who(agId) { var a = ag(agId); return a ? '<span class="who">' + av(a, 'sm') + esc(a.nombre + ' ' + a.apellidos.split(' ')[0]) + '</span>' : '<span class="muted">Sin asignar</span>'; }
  var EST_B = { 'Disponible': 'b-ok', 'Reservado': 'b-amber', 'Vendido': 'b-dark', 'Alquilado': 'b-dark', 'Retirado': '', 'Captación': 'b-acc' };
  var LEAD_B = { 'Nuevo': 'b-acc', 'Contactado': 'b-blue', 'Cualificado': 'b-violet', 'Convertido': 'b-ok', 'Descartado': '' };
  var FASE_B = { 'Oferta': 'b-blue', 'Arras': 'b-violet', 'Notaría': 'b-amber', 'Cerrada': 'b-ok' };
  function badge(t, map) { return '<span class="badge ' + ((map || EST_B)[t] || '') + '">' + esc(t) + '</span>'; }
  function precio(p) { return eur(p.precio) + (p.op === 'alquiler' ? '<span class="muted">/mes</span>' : ''); }
  function agentOptions(sel, withAll, allLabel) {
    var ids = scopeAgentIds();
    return (withAll ? '<option value="">' + (allLabel || 'Todos los agentes') + '</option>' : '') + ids.map(function (id) { var a = ag(id); return '<option value="' + id + '"' + (id === sel ? ' selected' : '') + '>' + esc(a.nombre + ' ' + a.apellidos) + '</option>'; }).join('');
  }

  // Tabla genérica con orden y paginación
  function table(el, cfg) {
    var st = { sort: cfg.sort || null, asc: !!cfg.asc, page: 0 };
    var PER = cfg.per || 25;
    function draw() {
      var rows = cfg.rows().slice();
      if (st.sort) { var col = cfg.cols.filter(function (c) { return c.k === st.sort; })[0]; var f = col.v || function (r) { return r[col.k]; }; rows.sort(function (a, b) { var x = f(a), y = f(b); return (x > y ? 1 : x < y ? -1 : 0) * (st.asc ? 1 : -1); }); }
      var pages = Math.max(1, Math.ceil(rows.length / PER)); if (st.page >= pages) st.page = pages - 1;
      var slice = rows.slice(st.page * PER, st.page * PER + PER);
      if (cfg.count) cfg.count(rows.length);
      el.innerHTML = '<div class="tw"><table class="t"><thead><tr>' + cfg.cols.map(function (c) { return '<th' + (c.sortable !== false ? ' data-sort="' + c.k + '"' : '') + ' class="' + (st.sort === c.k ? 'sorted' + (st.asc ? ' asc' : '') : '') + (c.cls ? ' ' + c.cls : '') + '">' + c.t + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (slice.length ? slice.map(function (r) { return '<tr class="' + (cfg.href ? 'click' : '') + '" data-href="' + (cfg.href ? cfg.href(r) : '') + '">' + cfg.cols.map(function (c) { return '<td class="' + (c.cls || '') + '">' + (c.r ? c.r(r) : esc(r[c.k])) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + cfg.cols.length + '"><div class="empty">' + (cfg.empty || 'Sin resultados') + '</div></td></tr>') +
        '</tbody></table></div>' + (pages > 1 ? '<div class="pager"><span class="muted small">Página ' + (st.page + 1) + ' de ' + pages + '</span><button data-p="-1"' + (st.page === 0 ? ' disabled' : '') + '>‹</button><button data-p="1"' + (st.page >= pages - 1 ? ' disabled' : '') + '>›</button></div>' : '');
    }
    el.onclick = function (e) {
      var th = e.target.closest('th[data-sort]'); if (th) { var k = th.dataset.sort; if (st.sort === k) st.asc = !st.asc; else { st.sort = k; st.asc = true; } draw(); return; }
      var pb = e.target.closest('.pager button'); if (pb) { st.page += +pb.dataset.p; draw(); return; }
      if (e.target.closest('a,button,select,input,.check')) return;
      var tr = e.target.closest('tr.click'); if (tr && tr.dataset.href) location.hash = tr.dataset.href;
    };
    draw();
    return { draw: function () { st.page = 0; draw(); }, redraw: draw };
  }

  // Modal
  function modal(title, body, opts) {
    opts = opts || {};
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal' + (opts.wide ? ' wide' : '') + '"><div class="mh"><h3>' + title + '</h3><button data-x>✕</button></div><div class="mb">' + body + '</div>' + (opts.ok !== false ? '<div class="mf"><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>' + (opts.okText || 'Guardar') + '</button></div>' : '') + '</div>';
    document.body.appendChild(bg);
    function close() { bg.remove(); }
    bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('[data-x]')) close(); });
    var ok = $('[data-ok]', bg);
    if (ok) ok.onclick = function () { var form = $('form', bg); if (form && !form.reportValidity()) return; if (opts.onOk && opts.onOk(bg) === false) return; close(); };
    if (opts.onOpen) opts.onOpen(bg);
    var first = $('input,select,textarea', bg); if (first) first.focus();
    return { el: bg, close: close };
  }
  function fval(bg, name) { var el = $('[name="' + name + '"]', bg); if (!el) return null; if (el.type === 'checkbox') return el.checked; return el.value; }

  // ================= Layout =================
  var LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#d7a56b" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="42" height="42" stroke-width="2"/><path d="M14 35 24 13l10 22" stroke-width="2.6"/><path d="M8 28h32" stroke-width="2.6"/></g></svg>';
  function navItems() {
    var leadsNuevos = DB.leads.filter(function (l) { return l.estado === 'Nuevo' && (l.agente ? inScope(l.agente) : isManager()); }).length;
    var tareasPend = DB.tareas.filter(function (t) { return !t.hecha && inScope(t.agente) && t.vence <= HOYS; }).length;
    var items = [
      ['sec', 'Trabajo'],
      ['panel', '◧', 'Panel'],
      ['leads', '✉', 'Leads', leadsNuevos],
      ['agenda', '▦', 'Agenda'],
      ['tareas', '✓', 'Tareas', tareasPend],
      ['sec', 'Cartera'],
      ['inmuebles', '⌂', 'Inmuebles'],
      ['contactos', '☺', 'Contactos'],
      ['demandas', '⇄', 'Demandas y cruces'],
      ['operaciones', '◈', 'Operaciones'],
      ['sec', USER.rol === 'agente' ? 'Mi negocio' : 'Red']
    ];
    if (USER.rol === 'agente') items.push(['agente/' + USER.agente, '☆', 'Mi perfil']);
    else { items.push(['agentes', '☆', 'Agentes']); items.push(['delegaciones', '◎', 'Delegaciones']); }
    items.push(['comisiones', '€', USER.rol === 'agente' ? 'Mis liquidaciones' : 'Comisiones']);
    items.push(['ajustes', '⚙', 'Ajustes']);
    return items;
  }
  function renderShell() {
    var u = USER;
    var scopeSel = '';
    if (u.rol === 'direccion') scopeSel = '<select id="scope" class="btn ghost sm" style="font-weight:500"><option value="">Toda la red</option>' + W.delegaciones.map(function (d) { return '<option value="' + d.id + '">' + esc(d.nombre) + '</option>'; }).join('') + '</select>';
    if (u.rol === 'director') scopeSel = '<select id="scope" class="btn ghost sm" style="font-weight:500"><option value="">Mi delegación</option><option value="yo">Solo mis datos</option></select>';
    document.body.innerHTML = '<div class="app"><aside class="sidebar"><div class="brand">' + LOGO + '<div>Alboreda<small>CRM de la red</small></div></div><nav class="nav" id="nav"></nav>' +
      '<div class="foot">Demo · datos ficticios guardados en este navegador.<br><a href="../">← Ver web pública</a></div></aside>' +
      '<div><header class="top"><button class="burger" id="burger">☰</button><div class="search"><input id="gsearch" placeholder="Buscar inmueble, ref., contacto, teléfono…" autocomplete="off"><div class="sresults" id="sres"></div></div>' +
      '<div class="scope">' + scopeSel + '</div>' +
      '<button class="userbtn" id="userbtn"><span class="av" style="background:' + u.color + '">' + esc(u.iniciales) + '</span><div><b>' + esc(u.nombre) + '</b><span>' + (u.rol === 'direccion' ? 'Dirección de red' : (u.rol === 'director' ? 'Director/a · ' : 'Agente · ') + del(u.delegacion).nombre) + '</span></div></button></header>' +
      '<main class="content" id="content"></main></div></div>';
    var sc = $('#scope'); if (sc) { sc.value = localStorage.getItem(SKEY) || ''; sc.onchange = function () { localStorage.setItem(SKEY, sc.value); refreshScope(); route(); }; }
    $('#burger').onclick = function () { $('.sidebar').classList.toggle('open'); };
    $('#userbtn').onclick = function () {
      modal('Sesión', '<p>Has entrado como <b>' + esc(u.nombre) + '</b>.</p><p class="muted small">En la demo puedes cambiar de usuario para ver qué ve cada rol.</p>', { okText: 'Cerrar sesión', onOk: function () { localStorage.removeItem(UKEY); localStorage.removeItem(SKEY); location.hash = ''; boot(); } });
    };
    globalSearch();
  }
  function renderNav() {
    var cur = (location.hash.slice(2) || 'panel');
    $('#nav').innerHTML = navItems().map(function (i) {
      if (i[0] === 'sec') return '<div class="sec">' + i[1] + '</div>';
      var on = cur === i[0] || cur.split('/')[0] === i[0] || (i[0] === 'inmuebles' && cur.indexOf('inmueble/') === 0) || (i[0] === 'contactos' && cur.indexOf('contacto/') === 0) || (i[0] === 'agentes' && cur.indexOf('agente/') === 0);
      return '<a href="#/' + i[0] + '" class="' + (on ? 'on' : '') + '"><span class="ic">' + i[1] + '</span>' + i[2] + (i[3] ? '<span class="cnt">' + i[3] + '</span>' : '') + '</a>';
    }).join('');
  }
  function globalSearch() {
    var inp = $('#gsearch'), box = $('#sres');
    inp.oninput = function () {
      var q = norm(inp.value.trim()); if (q.length < 2) { box.classList.remove('open'); return; }
      var I = allInm().filter(function (p) { return inScope(p.agente) && norm(p.ref + ' ' + p.titulo).indexOf(q) >= 0; }).slice(0, 6);
      var C = DB.contactos.filter(function (c) { return inScope(c.agente) && norm(c.nombre + ' ' + c.apellidos + ' ' + c.tel.replace(/ /g, '') + ' ' + c.email).indexOf(q.replace(/ /g, '') === q ? q : q) >= 0; }).slice(0, 6);
      var A = isManager() ? agentes().filter(function (a) { return inScope(a.id) && norm(a.nombre + ' ' + a.apellidos).indexOf(q) >= 0; }).slice(0, 4) : [];
      var h = '';
      if (I.length) h += '<div class="grp">Inmuebles</div>' + I.map(function (p) { return '<a href="#/inmueble/' + p.ref + '"><b>' + p.ref + '</b> · ' + esc(p.titulo) + ' <span class="muted">' + eur(p.precio) + '</span></a>'; }).join('');
      if (C.length) h += '<div class="grp">Contactos</div>' + C.map(function (c) { return '<a href="#/contacto/' + c.id + '">' + esc(cname(c)) + ' <span class="muted">· ' + c.tipo + ' · ' + c.tel + '</span></a>'; }).join('');
      if (A.length) h += '<div class="grp">Agentes</div>' + A.map(function (a) { return '<a href="#/agente/' + a.id + '">' + esc(a.nombre + ' ' + a.apellidos) + ' <span class="muted">· ' + esc(del(a.delegacion).nombre) + '</span></a>'; }).join('');
      box.innerHTML = h || '<div class="empty">Sin resultados</div>'; box.classList.add('open');
    };
    box.onclick = function () { box.classList.remove('open'); inp.value = ''; };
    document.addEventListener('click', function (e) { if (!e.target.closest('.search')) box.classList.remove('open'); });
  }

  // ================= Login =================
  function renderLogin() {
    var dirs = DB.usuarios.filter(function (u) { return u.rol === 'director'; });
    var ags = DB.usuarios.filter(function (u) { return u.rol === 'agente'; });
    var dirF = dirs.filter(function (u) { return u.delegacion === 'ferrol'; })[0] || dirs[0];
    var agF = ags.filter(function (u) { return u.delegacion === 'ferrol'; })[0] || ags[0];
    document.body.innerHTML = '<div class="login"><div class="side"><div class="brand" style="padding:0">' + LOGO + '<div>Alboreda<small>CRM de la red</small></div></div>' +
      '<div><h1>Toda tu red inmobiliaria en un solo sitio.</h1><p>Cartera, contactos, demandas y cruces, agenda, operaciones y liquidaciones de comisiones por agente y delegación.</p></div><p class="small" style="position:relative;z-index:1">© 2026 Alboreda · Grupo Seocar, S.L.</p></div>' +
      '<div class="main"><h2>Acceso de demostración</h2><p class="muted">Elige con qué rol entrar. Cada rol ve solo lo que le corresponde.</p>' +
      '<div class="rolepick">' +
      '<button data-u="u-dir"><span class="av lg" style="background:#0d1626">DR</span><div><b>Dirección de red</b><span class="muted small">Ve las 12 delegaciones, todos los agentes y las comisiones de la red.</span></div></button>' +
      '<button data-u="' + dirF.id + '"><span class="av lg" style="background:' + dirF.color + '">' + dirF.iniciales + '</span><div><b>' + esc(dirF.nombre) + '</b><span class="muted small">Director/a de delegación · ' + esc(del(dirF.delegacion).nombre) + '. Ve su delegación.</span></div></button>' +
      '<button data-u="' + agF.id + '"><span class="av lg" style="background:' + agF.color + '">' + agF.iniciales + '</span><div><b>' + esc(agF.nombre) + '</b><span class="muted small">Agente · ' + esc(del(agF.delegacion).nombre) + '. Ve solo su cartera y sus clientes.</span></div></button>' +
      '</div><div class="f"><label>O entra como cualquier usuario de la red</label><select id="anyuser">' +
      '<optgroup label="Directores de delegación">' + dirs.map(function (u) { return '<option value="' + u.id + '">' + esc(u.nombre) + ' — ' + esc(del(u.delegacion).nombre) + '</option>'; }).join('') + '</optgroup>' +
      '<optgroup label="Agentes">' + ags.map(function (u) { return '<option value="' + u.id + '">' + esc(u.nombre) + ' — ' + esc(del(u.delegacion).nombre) + '</option>'; }).join('') + '</optgroup></select><button class="btn dark" id="anygo">Entrar</button></div>' +
      '<p class="demo-note" style="margin-top:22px">Entorno de demostración: los datos son ficticios y se guardan solo en este navegador. En la versión definitiva cada usuario entrará con su email y contraseña.</p></div></div>';
    $$('.rolepick button').forEach(function (b) { b.onclick = function () { login(b.dataset.u); }; });
    $('#anygo').onclick = function () { login($('#anyuser').value); };
  }
  function login(id) { localStorage.setItem(UKEY, id); localStorage.removeItem(SKEY); location.hash = '#/panel'; boot(); }

  // ================= Páginas =================
  var P = {};

  // ---------- PANEL ----------
  P.panel = function (c) {
    var ids = scopeAgentIds();
    var cartera = allInm().filter(function (p) { return inScope(p.agente) && (p.estado === 'Disponible' || p.estado === 'Reservado'); });
    var nuevosLeads = DB.leads.filter(function (l) { return l.estado === 'Nuevo' && (l.agente ? inScope(l.agente) : isManager()); });
    var lunes = addDays(HOYS, -((HOY.getDay() + 6) % 7)), sabado = addDays(lunes, 6);
    var visitasSem = DB.eventos.filter(function (e) { return e.tipo === 'Visita' && inScope(e.agente) && e.fecha >= lunes && e.fecha <= sabado; });
    var ops = DB.operaciones.filter(function (o) { return o.fase === 'Cerrada' && o.fecha.indexOf(ANIO) === 0 && (inScope(o.captador) || inScope(o.vendedor)); });
    var honor = 0; ops.forEach(function (o) { ids.forEach(function (id) { honor += o.honorarios * shareOf(o, id); }); });
    var porMes = MESES.map(function (m, i) { var k = ANIO + '-' + String(i + 1).padStart(2, '0'), s = 0; ops.forEach(function (o) { if (o.fecha.indexOf(k) === 0) ids.forEach(function (id) { s += o.honorarios * shareOf(o, id); }); }); return s; });
    var maxM = Math.max.apply(null, porMes) || 1;
    var enCurso = DB.operaciones.filter(function (o) { return o.fase !== 'Cerrada' && (inScope(o.captador) || inScope(o.vendedor)); });
    var pipe = {}; enCurso.forEach(function (o) { pipe[o.fase] = (pipe[o.fase] || 0) + o.honorarios; });
    var hoyEv = DB.eventos.filter(function (e) { return inScope(e.agente) && e.fecha === HOYS; }).sort(function (a, b) { return a.hora < b.hora ? -1 : 1; });
    var tareas = DB.tareas.filter(function (t) { return inScope(t.agente) && !t.hecha; }).sort(function (a, b) { return a.vence < b.vence ? -1 : 1; }).slice(0, 7);
    var saludo = USER.rol === 'direccion' ? 'Dirección de red' : USER.nombre.split(' ')[0];

    var rank = '';
    if (isManager()) {
      var r = ids.map(function (id) { var l = liquidacion(id, ANIO); return { id: id, v: l.bruto, n: l.n }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 6);
      rank = '<div class="card"><div class="hd"><h3>Ranking de agentes ' + ANIO + '</h3><div class="acts"><a class="btn ghost sm" href="#/comisiones">Comisiones</a></div></div><div class="bd np list rank">' + r.map(function (x, i) { var a = ag(x.id); return '<a class="it" href="#/agente/' + x.id + '"><span class="pos">' + (i + 1) + '</span>' + av(a) + '<div class="m"><b>' + esc(a.nombre + ' ' + a.apellidos) + '</b><span>' + esc(del(a.delegacion).nombre) + ' · ' + num(Math.round(x.n * 10) / 10) + ' operaciones</span></div><b class="mono">' + eur(x.v) + '</b></a>'; }).join('') + '</div></div>';
    } else {
      var misD = DB.demandas.filter(function (d) { return d.agente === USER.agente && d.estado === 'Activa'; });
      var cr = misD.map(function (d) { return { d: d, n: crucesDemanda(d).length }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
      rank = '<div class="card"><div class="hd"><h3>Cruces para tus compradores</h3><div class="acts"><a class="btn ghost sm" href="#/demandas">Ver demandas</a></div></div><div class="bd np list">' + (cr.length ? cr.map(function (x) { var ct = contacto(x.d.contacto); return '<a class="it" href="#/demandas?d=' + x.d.id + '"><div class="m"><b>' + esc(cname(ct)) + '</b><span>' + esc(x.d.tipos.join(', ')) + ' en ' + esc(x.d.ciudad) + ' · hasta ' + eur(x.d.precioMax) + '</span></div><span class="badge b-acc">' + x.n + ' cruces</span></a>'; }).join('') : '<div class="empty">Sin cruces nuevos</div>') + '</div></div>';
    }

    c.innerHTML = '<div class="ph"><div><h1>Hola, ' + esc(saludo) + '</h1><div class="sub">' + new Date(HOYS + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + (ids.length > 1 ? ids.length + ' agentes en tu vista' : 'tu actividad') + '</div></div><div class="acts"><button class="btn ghost" data-new="cita">+ Cita</button><button class="btn" data-new="inm">+ Captación</button></div></div>' +
      '<div class="grid g4" style="margin-bottom:16px">' +
      '<div class="kpi"><a class="lnk" href="#/inmuebles"></a><div class="lb">Cartera activa</div><div class="v">' + num(cartera.length) + '</div><div class="d">' + cartera.filter(function (p) { return p.exclusiva; }).length + ' en exclusiva · ' + cartera.filter(function (p) { return p.estado === 'Reservado'; }).length + ' reservados</div></div>' +
      '<div class="kpi"><a class="lnk" href="#/leads"></a><div class="lb">Leads sin atender</div><div class="v" style="color:' + (nuevosLeads.length ? 'var(--accent-2)' : 'inherit') + '">' + nuevosLeads.length + '</div><div class="d">' + DB.leads.filter(function (l) { return l.agente ? inScope(l.agente) : isManager(); }).length + ' leads en los últimos 21 días</div></div>' +
      '<div class="kpi"><a class="lnk" href="#/agenda"></a><div class="lb">Visitas esta semana</div><div class="v">' + visitasSem.length + '</div><div class="d">' + visitasSem.filter(function (e) { return e.hecho; }).length + ' realizadas</div></div>' +
      '<div class="kpi"><a class="lnk" href="#/comisiones"></a><div class="lb">Honorarios ' + ANIO + '</div><div class="v">' + eur(honor) + '</div><div class="d up">' + num(Math.round(ops.length)) + ' operaciones cerradas · ' + eur(enCurso.reduce(function (s, o) { return s + o.honorarios; }, 0)) + ' en curso</div></div>' +
      '</div>' +
      '<div class="grid g-main" style="margin-bottom:16px"><div class="card"><div class="hd"><h3>Honorarios por mes · ' + ANIO + '</h3></div><div class="bd"><div class="bars">' + porMes.map(function (v, i) { return '<div class="b' + (i === HOY.getMonth() ? ' cur' : '') + '"><em>' + (v ? Math.round(v / 1000) + 'k' : '') + '</em><i style="height:' + Math.round(v / maxM * 100) + '%"></i><span>' + MESES[i] + '</span></div>'; }).join('') + '</div></div></div>' +
      '<div class="card"><div class="hd"><h3>Operaciones en curso</h3><div class="acts"><a class="btn ghost sm" href="#/operaciones">Pipeline</a></div></div><div class="bd funnel">' + ['Oferta', 'Arras', 'Notaría'].map(function (f) { var n = enCurso.filter(function (o) { return o.fase === f; }).length; var mx = Math.max(1, enCurso.length); return '<div class="row"><span>' + f + ' <b>' + n + '</b></span><div class="bar"><i style="width:' + Math.round(n / mx * 100) + '%"></i></div><span class="right mono small">' + Math.round((pipe[f] || 0) / 1000) + 'k €</span></div>'; }).join('') + '<p class="small muted" style="margin:10px 0 0">Honorarios previstos en las operaciones abiertas.</p></div></div></div>' +
      '<div class="grid g3">' +
      '<div class="card"><div class="hd"><h3>Agenda de hoy</h3><div class="acts"><a class="btn ghost sm" href="#/agenda">Semana</a></div></div><div class="bd np list">' + (hoyEv.length ? hoyEv.slice(0, 8).map(function (e) { var p = e.ref && inm(e.ref); return '<a class="it" href="#/agenda"><span class="time">' + e.hora + '</span><div class="m"><b>' + esc(e.titulo) + (p ? ' · ' + p.ref : '') + '</b><span>' + (ids.length > 1 ? esc(ag(e.agente).nombre) + ' · ' : '') + (p ? esc(p.zona + ', ' + p.ciudad) : e.contacto ? esc(cname(contacto(e.contacto))) : '') + '</span></div></a>'; }).join('') : '<div class="empty">Nada programado hoy</div>') + '</div></div>' +
      '<div class="card"><div class="hd"><h3>Tareas pendientes</h3><div class="acts"><a class="btn ghost sm" href="#/tareas">Todas</a></div></div><div class="bd np list" id="ptareas">' + (tareas.length ? tareas.map(tareaItem).join('') : '<div class="empty">Todo al día 🎉</div>') + '</div></div>' +
      rank + '</div>' +
      '<div class="card" style="margin-top:16px"><div class="hd"><h3>Últimos leads</h3><div class="acts"><a class="btn ghost sm" href="#/leads">Bandeja de leads</a></div></div><div class="bd np list">' + DB.leads.filter(function (l) { return l.agente ? inScope(l.agente) : isManager(); }).slice(0, 5).map(function (l) { return '<a class="it" href="#/leads"><div class="m"><b>' + esc(l.nombre) + ' · ' + esc(l.tipo) + (l.ref ? ' ' + l.ref : '') + '</b><span>' + esc(l.mensaje) + '</span></div><span class="small muted nowrap">' + fdt(l.fecha) + '</span>' + badge(l.estado, LEAD_B) + '</a>'; }).join('') + '</div></div>';
    bindTareas(c);
    c.querySelector('[data-new="cita"]').onclick = function () { nuevaCita(); };
    c.querySelector('[data-new="inm"]').onclick = function () { nuevoInmueble(); };
  };
  function tareaItem(t) {
    var p = t.ref && inm(t.ref), late = !t.hecha && t.vence < HOYS;
    return '<div class="it' + (t.hecha ? ' done' : '') + '"><span class="check' + (t.hecha ? ' on' : '') + '" data-t="' + t.id + '">' + (t.hecha ? '✓' : '') + '</span><div class="m"><b>' + esc(t.texto) + '</b><span>' + (p ? '<a href="#/inmueble/' + p.ref + '">' + p.ref + '</a> · ' : '') + (isManager() ? esc(ag(t.agente).nombre) + ' · ' : '') + '<span style="color:' + (late ? 'var(--red)' : 'inherit') + '">vence ' + fdate(t.vence) + '</span></span></div>' + (t.prioridad === 'Alta' ? '<span class="badge b-red">Alta</span>' : '') + '</div>';
  }
  function bindTareas(c, after) {
    c.addEventListener('click', function (e) { var ch = e.target.closest('.check[data-t]'); if (!ch) return; var t = DB.tareas.filter(function (x) { return x.id === ch.dataset.t; })[0]; t.hecha = !t.hecha; save(); var it = ch.closest('.it'); it.outerHTML = tareaItem(t); renderNav(); if (after) after(); });
  }

  // ---------- INMUEBLES ----------
  P.inmuebles = function (c, q) {
    var st = { q: q.q || '', op: q.op || '', estado: q.estado || 'activos', tipo: '', agente: '' };
    c.innerHTML = '<div class="ph"><div><h1>Inmuebles</h1><div class="sub">Cartera de ' + (scopeAgentIds().length > 1 ? 'tu vista' : 'tus captaciones') + '</div></div><div class="acts"><button class="btn ghost" id="exp">Exportar CSV</button><button class="btn" id="nuevo">+ Nuevo inmueble</button></div></div>' +
      '<div class="toolbar"><input type="search" id="fq" placeholder="Ref., zona, ciudad…" value="' + esc(st.q) + '"><select id="fop"><option value="">Venta y alquiler</option><option value="venta">Venta</option><option value="alquiler">Alquiler</option></select>' +
      '<select id="fest"><option value="activos">Activos</option><option value="">Todos los estados</option><option>Disponible</option><option>Reservado</option><option>Vendido</option><option>Alquilado</option><option>Retirado</option></select>' +
      '<select id="ftipo"><option value="">Todos los tipos</option>' + W.tipos.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select>' +
      (scopeAgentIds().length > 1 ? '<select id="fag">' + agentOptions('', true) + '</select>' : '') + '<span class="count" id="cnt"></span></div><div class="card" id="tbl"></div>';
    $('#fop').value = st.op; $('#fest').value = st.estado;
    function rows() {
      var qq = norm(st.q);
      return allInm().filter(function (p) {
        if (!inScope(p.agente)) return false;
        if (st.agente && p.agente !== st.agente) return false;
        if (st.op && p.op !== st.op) return false;
        if (st.tipo && p.tipo !== st.tipo) return false;
        if (st.estado === 'activos' ? (p.estado !== 'Disponible' && p.estado !== 'Reservado') : (st.estado && p.estado !== st.estado)) return false;
        if (qq && norm(p.ref + ' ' + p.titulo + ' ' + p.zona + ' ' + p.ciudad).indexOf(qq) < 0) return false;
        return true;
      });
    }
    var T = table($('#tbl'), {
      rows: rows, sort: 'captado', asc: false, count: function (n) { $('#cnt').textContent = num(n) + ' inmuebles'; }, href: function (p) { return '#/inmueble/' + p.ref; },
      cols: [
        { k: 'foto', t: '', sortable: false, r: function (p) { return '<img class="thumb" loading="lazy" src="' + img(p.fotos[0], 160) + '">'; } },
        { k: 'ref', t: 'Ref.', r: function (p) { return '<b>' + p.ref + '</b>' + (p.exclusiva ? '<br><span class="badge b-acc">Exclusiva</span>' : ''); } },
        { k: 'titulo', t: 'Inmueble', r: function (p) { return '<b>' + esc(p.tipo) + ' · ' + esc(p.zona) + '</b><br><span class="muted small">' + esc(p.ciudad) + ' · ' + (p.hab ? p.hab + ' hab · ' : '') + num(p.m2) + ' m²</span>'; } },
        { k: 'op', t: 'Op.', r: function (p) { return p.op === 'venta' ? 'Venta' : 'Alquiler'; } },
        { k: 'precio', t: 'Precio', cls: 'right nowrap', r: precio },
        { k: 'estado', t: 'Estado', r: function (p) { return badge(p.estado); } },
        { k: 'agente', t: 'Agente', v: function (p) { return ag(p.agente).nombre; }, r: function (p) { return who(p.agente); } },
        { k: 'visitas', t: 'Visitas', cls: 'right' },
        { k: 'captado', t: 'Captado', cls: 'nowrap', r: function (p) { return fdate(p.captado); } }
      ]
    });
    var deb;
    $('#fq').oninput = function () { clearTimeout(deb); var v = this.value; deb = setTimeout(function () { st.q = v; T.draw(); }, 200); };
    $('#fop').onchange = function () { st.op = this.value; T.draw(); };
    $('#fest').onchange = function () { st.estado = this.value; T.draw(); };
    $('#ftipo').onchange = function () { st.tipo = this.value; T.draw(); };
    if ($('#fag')) $('#fag').onchange = function () { st.agente = this.value; T.draw(); };
    $('#nuevo').onclick = function () { nuevoInmueble(); };
    $('#exp').onclick = function () { csv('inmuebles.csv', [['Ref', 'Tipo', 'Operación', 'Zona', 'Ciudad', 'Precio', 'm2', 'Hab', 'Estado', 'Agente', 'Captado']].concat(rows().map(function (p) { return [p.ref, p.tipo, p.op, p.zona, p.ciudad, p.precio, p.m2, p.hab, p.estado, ag(p.agente).nombre + ' ' + ag(p.agente).apellidos, p.captado]; }))); };
  };
  function csv(name, rows) {
    var s = rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + s], { type: 'text/csv' })); a.download = name; a.click();
    toast('Descargado ' + name);
  }

  function inmForm(p) {
    p = p || {};
    var ciudades = W.ciudades.filter(function (c) { return USER.rol === 'direccion' || W.delegaciones.filter(function (d) { return d.id === USER.delegacion; })[0].ciudades.indexOf(c.ciudad) >= 0; });
    return '<form class="f">' +
      '<div class="row r3"><div><label>Operación</label><select name="op"><option value="venta">Venta</option><option value="alquiler">Alquiler</option></select></div><div><label>Tipo</label><select name="tipo">' + W.tipos.map(function (t) { return '<option' + (t === p.tipo ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div><div><label>Agente captador</label><select name="agente">' + agentOptions(p.agente || USER.agente || scopeAgentIds()[0]) + '</select></div></div>' +
      '<div class="row r3"><div><label>Ciudad</label><select name="ciudad">' + ciudades.map(function (c) { return '<option>' + esc(c.ciudad) + '</option>'; }).join('') + '</select></div><div><label>Zona / barrio</label><input name="zona" required></div><div><label>Precio (€)</label><input name="precio" type="number" required min="1"></div></div>' +
      '<div class="row r3"><div><label>Superficie (m²)</label><input name="m2" type="number" required min="1"></div><div><label>Dormitorios</label><input name="hab" type="number" min="0" value="2"></div><div><label>Baños</label><input name="banos" type="number" min="0" value="1"></div></div>' +
      '<div><label>Características</label><div class="cbs">' + [['ascensor', 'Ascensor'], ['garaje', 'Garaje'], ['trastero', 'Trastero'], ['terraza', 'Terraza'], ['piscina', 'Piscina'], ['jardin', 'Jardín'], ['aire', 'Aire acond.'], ['calefaccion', 'Calefacción'], ['exclusiva', 'Encargo en exclusiva']].map(function (x) { return '<label><input type="checkbox" name="' + x[0] + '"> ' + x[1] + '</label>'; }).join('') + '</div></div>' +
      '<div class="row"><div><label>Propietario · nombre</label><input name="pnombre" required></div><div><label>Propietario · teléfono</label><input name="ptel" required></div></div>' +
      '<div class="row"><div><label>Honorarios (%)</label><input name="honorarios" type="number" step="0.5" value="4"></div><div><label>Estado</label><select name="estado"><option>Captación</option><option>Disponible</option></select></div></div>' +
      '<div><label>Descripción</label><textarea name="desc" placeholder="Se publicará en la web cuando el inmueble esté disponible."></textarea></div></form>';
  }
  function nuevoInmueble() {
    modal('Nueva captación', inmForm(), {
      wide: true, okText: 'Crear inmueble', onOk: function (bg) {
        var g = function (n) { return fval(bg, n); };
        var ciudad = W.ciudades.filter(function (c) { return c.ciudad === g('ciudad'); })[0];
        var pn = g('pnombre').trim().split(' ');
        var prop = { id: uid('c'), nombre: pn[0], apellidos: pn.slice(1).join(' ') || '', tel: g('ptel'), email: '', tipo: 'Propietario', agente: g('agente'), origen: 'Captación directa', creado: HOYS, notas: '', etiquetas: [] };
        DB.contactos.unshift(prop);
        var n = DB.nuevos.length + 1, ref = 'AL9' + String(1000 + n);
        var p = {
          ref: ref, op: g('op'), tipo: g('tipo'), ciudad: ciudad.ciudad, provincia: ciudad.provincia, comunidad: ciudad.comunidad, zona: g('zona'), lat: ciudad.lat, lng: ciudad.lng,
          precio: +g('precio'), m2: +g('m2'), hab: +g('hab') || 0, banos: +g('banos') || 0, planta: null, agente: g('agente'), fecha: HOYS, exclusiva: g('exclusiva'), destacado: false, bajada: 0, visitaVirtual: false,
          ascensor: g('ascensor'), garaje: g('garaje'), trastero: g('trastero'), terraza: g('terraza'), piscina: g('piscina'), jardin: g('jardin'), aire: g('aire'), calefaccion: g('calefaccion'),
          estado: g('estado'), energia: 'En trámite', anio: null, comunidad: 0, titulo: g('tipo') + ' en ' + g('zona') + ', ' + ciudad.ciudad,
          fotos: ['1600596542815-ffad4c1539a9'], descripcion: g('desc') ? [g('desc')] : [],
          propietario: prop.id, captado: HOYS, honorarios: +g('honorarios'), honorariosTipo: 'porcentaje', precioMinimo: +g('precio'), publicado: g('estado') === 'Disponible', portales: false, visitas: 0, consultas: 0, llaves: false, notas: ''
        };
        DB.nuevos.unshift(p); log('Inmueble', 'Nueva captación ' + ref, ref); inv(); save();
        toast('Inmueble ' + ref + ' creado'); location.hash = '#/inmueble/' + ref;
      }
    });
  }

  // ---------- FICHA INMUEBLE ----------
  P.inmueble = function (c, q, ref) {
    var p = inm(ref);
    if (!p || !inScope(p.agente)) { c.innerHTML = '<div class="empty card">Inmueble no encontrado o fuera de tu ámbito.</div>'; return; }
    var prop = contacto(p.propietario), cruces = crucesInm(p);
    var evs = DB.eventos.filter(function (e) { return e.ref === p.ref; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    var ops = DB.operaciones.filter(function (o) { return o.ref === p.ref; });
    var tab = q.tab || 'resumen';
    var honTxt = p.honorariosTipo === 'mensualidad' ? '1 mensualidad' : p.honorarios + ' % · ' + eur(p.precio * p.honorarios / 100);
    c.innerHTML = '<div class="ph"><a class="btn ghost sm" href="#/inmuebles">← Inmuebles</a><div><h1>' + esc(p.titulo) + '</h1><div class="sub">Ref. ' + p.ref + ' · ' + esc(p.zona + ', ' + p.ciudad) + ' · captado el ' + fdate(p.captado) + '</div></div>' +
      '<div class="acts"><a class="btn ghost" target="_blank" href="' + (W.inmuebles.filter(function (x) { return x.ref === p.ref; })[0] || {}).url + '">Ver en la web ↗</a><button class="btn ghost" id="b-cita">+ Visita</button><button class="btn ghost" id="b-op">+ Operación</button><button class="btn" id="b-edit">Editar</button></div></div>' +
      '<div class="grid g-main"><div>' +
      '<div class="tabs" id="tabs">' + [['resumen', 'Resumen'], ['cruces', 'Cruces (' + cruces.length + ')'], ['actividad', 'Actividad (' + evs.length + ')'], ['fotos', 'Fotos (' + p.fotos.length + ')'], ['notas', 'Notas']].map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div id="tabc"></div></div>' +
      '<div class="grid" style="align-content:start">' +
      '<div class="card"><div class="bd"><img class="hero-img" src="' + img(p.fotos[0], 700) + '"><div style="display:flex;align-items:center;gap:10px;margin-top:12px"><div style="font-size:24px;font-weight:800">' + precio(p) + '</div><div style="margin-left:auto">' + badge(p.estado) + '</div></div>' +
      '<div class="f" style="margin-top:12px"><label>Cambiar estado</label><select id="estado">' + ['Captación', 'Disponible', 'Reservado', p.op === 'venta' ? 'Vendido' : 'Alquilado', 'Retirado'].map(function (s) { return '<option' + (s === p.estado ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div></div>' +
      '<div class="card"><div class="hd"><h3>Agente</h3></div><div class="bd">' + who(p.agente) + '<p class="small muted" style="margin:8px 0 0">' + esc(del(ag(p.agente).delegacion).nombre) + ' · Plan ' + PLANES[planDe(p.agente)].n + '</p></div></div>' +
      '<div class="card"><div class="hd"><h3>Propietario</h3></div><div class="bd">' + (prop ? '<a href="#/contacto/' + prop.id + '"><b>' + esc(cname(prop)) + '</b></a><br><span class="muted">📞 ' + esc(prop.tel) + (prop.email ? '<br>✉ ' + esc(prop.email) : '') + '</span>' : '—') + '</div></div>' +
      '</div></div>';
    function drawTab(t) {
      tab = t; $$('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
      var h = '';
      if (t === 'resumen') {
        h = '<div class="card"><div class="bd"><dl class="dl">' +
          [['Operación', p.op === 'venta' ? 'Venta' : 'Alquiler'], ['Tipo', p.tipo], ['Superficie', num(p.m2) + ' m²'], ['Dormitorios / baños', (p.hab || 0) + ' / ' + (p.banos || 0)], ['Planta', p.planta == null ? '—' : p.planta === 0 ? 'Bajo' : p.planta + 'ª'], ['Año', p.anio || '—'], ['Estado conservación', p.estado === 'Disponible' ? '—' : '—'], ['Certificado energético', p.energia],
          ['Honorarios', honTxt], ['Precio mínimo propietario', p.op === 'venta' ? eur(p.precioMinimo) : '—'], ['Encargo', p.exclusiva ? 'Exclusiva' : 'Sin exclusiva'], ['Llaves en oficina', p.llaves ? 'Sí' : 'No'],
          ['Publicado en web', p.publicado ? 'Sí' : 'No'], ['Difusión en portales', p.portales ? 'Sí (Idealista, Fotocasa, Habitaclia)' : 'No'], ['Visitas / consultas', p.visitas + ' / ' + p.consultas]].filter(function (x) { return x[0] !== 'Estado conservación'; }).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>' +
          (p.descripcion && p.descripcion.length ? '<h4 style="margin:18px 0 6px">Descripción</h4><p class="muted" style="margin:0">' + esc(p.descripcion.join(' ')) + '</p>' : '') + '</div></div>' +
          (ops.length ? '<div class="card" style="margin-top:16px"><div class="hd"><h3>Operación</h3></div><div class="bd np list">' + ops.map(function (o) { return '<a class="it" href="#/operaciones"><div class="m"><b>' + eur(o.precio) + ' · honorarios ' + eur(o.honorarios) + '</b><span>Comprador: ' + esc(cname(contacto(o.comprador))) + ' · ' + fdate(o.fecha) + '</span></div>' + badge(o.fase, FASE_B) + '</a>'; }).join('') + '</div></div>' : '');
      } else if (t === 'cruces') {
        h = '<div class="card"><div class="hd"><h3>Demandas activas que encajan</h3><div class="acts"><button class="btn sm" id="envall"' + (cruces.length ? '' : ' disabled') + '>Enviar a todos</button></div></div><div class="bd np list">' +
          (cruces.length ? cruces.map(function (d) { var ct = contacto(d.contacto); var sent = d.enviados.indexOf(p.ref) >= 0; return '<div class="it"><div class="m"><b><a href="#/contacto/' + ct.id + '">' + esc(cname(ct)) + '</a></b><span>' + esc(d.tipos.join(', ')) + ' · hasta ' + eur(d.precioMax) + ' · ' + esc(d.financiacion) + ' · agente ' + esc(ag(d.agente).nombre) + '</span></div>' + (sent ? '<span class="badge b-ok">Enviado</span>' : '<button class="btn ghost sm" data-send="' + d.id + '">Enviar</button>') + '</div>'; }).join('') : '<div class="empty">Ninguna demanda activa encaja ahora mismo con este inmueble.</div>') + '</div></div>';
      } else if (t === 'actividad') {
        h = '<div class="card"><div class="bd timeline">' + (evs.length ? evs.map(function (e) { return '<div class="ev"><span class="dot"></span><div><b>' + esc(e.titulo) + '</b> · ' + fdate(e.fecha) + ' ' + e.hora + (e.contacto ? ' · ' + esc(cname(contacto(e.contacto))) : '') + '<br><span class="muted">' + (e.hecho ? (e.resultado ? esc(e.resultado) : 'Realizada') : 'Pendiente') + ' · ' + esc(ag(e.agente).nombre) + '</span></div></div>'; }).join('') : '<div class="empty">Sin actividad registrada</div>') + '</div></div>';
      } else if (t === 'fotos') {
        h = '<div class="card"><div class="bd"><div class="gal">' + p.fotos.map(function (f) { return '<img src="' + img(f, 400) + '">'; }).join('') + '</div><p class="small muted" style="margin:12px 0 0">En la versión definitiva podrás subir y ordenar las fotos desde aquí.</p></div></div>';
      } else {
        h = '<div class="card"><div class="bd f"><textarea id="notas" style="min-height:160px" placeholder="Notas internas: llaves, horario de visitas, observaciones del propietario…">' + esc(p.notas || '') + '</textarea><div><button class="btn" id="savenotas">Guardar notas</button></div></div></div>';
      }
      $('#tabc').innerHTML = h;
      if (t === 'notas') $('#savenotas').onclick = function () { setInm(p.ref, { notas: $('#notas').value }); p.notas = $('#notas').value; toast('Notas guardadas'); };
      if (t === 'cruces') {
        $('#tabc').onclick = function (e) {
          var b = e.target.closest('[data-send]'), all = e.target.closest('#envall');
          var list = all ? cruces : b ? cruces.filter(function (d) { return d.id === b.dataset.send; }) : [];
          if (!list.length) return;
          list.forEach(function (d) { if (d.enviados.indexOf(p.ref) < 0) d.enviados.push(p.ref); });
          log('Cruce', 'Enviado ' + p.ref + ' a ' + list.length + ' demandas', p.ref); save(); toast('Enviado a ' + list.length + ' cliente(s) (demo)'); drawTab('cruces');
        };
      }
    }
    $('#tabs').onclick = function (e) { var b = e.target.closest('button[data-tab]'); if (b) drawTab(b.dataset.tab); };
    drawTab(tab);
    $('#estado').onchange = function () { var v = this.value; setInm(p.ref, { estado: v, publicado: v === 'Disponible' || v === 'Reservado' }); log('Estado', p.ref + ' → ' + v, p.ref); toast('Estado: ' + v); route(); };
    $('#b-cita').onclick = function () { nuevaCita({ ref: p.ref, agente: p.agente, tipo: 'Visita' }); };
    $('#b-op').onclick = function () { nuevaOperacion(p); };
    $('#b-edit').onclick = function () {
      modal('Editar ' + p.ref, '<form class="f"><div class="row"><div><label>Precio (€)</label><input name="precio" type="number" value="' + p.precio + '"></div><div><label>Precio mínimo propietario</label><input name="pmin" type="number" value="' + (p.precioMinimo || '') + '"></div></div>' +
        '<div class="row"><div><label>Honorarios (%)</label><input name="hon" type="number" step="0.5" value="' + p.honorarios + '"></div><div><label>Agente</label><select name="agente">' + agentOptions(p.agente) + '</select></div></div>' +
        '<div class="cbs"><label><input type="checkbox" name="exclusiva"' + (p.exclusiva ? ' checked' : '') + '> Exclusiva</label><label><input type="checkbox" name="publicado"' + (p.publicado ? ' checked' : '') + '> Publicado en web</label><label><input type="checkbox" name="portales"' + (p.portales ? ' checked' : '') + '> Portales</label><label><input type="checkbox" name="llaves"' + (p.llaves ? ' checked' : '') + '> Llaves en oficina</label></div></form>', {
        onOk: function (bg) {
          var np = +fval(bg, 'precio');
          var patch = { precio: np, precioMinimo: +fval(bg, 'pmin'), honorarios: +fval(bg, 'hon'), agente: fval(bg, 'agente'), exclusiva: fval(bg, 'exclusiva'), publicado: fval(bg, 'publicado'), portales: fval(bg, 'portales'), llaves: fval(bg, 'llaves') };
          if (np < p.precio) patch.bajada = p.precio - np;
          setInm(p.ref, patch); log('Inmueble', 'Editado ' + p.ref, p.ref); toast('Cambios guardados'); route();
        }
      });
    };
  };

  // ---------- CONTACTOS ----------
  P.contactos = function (c, q) {
    var st = { q: '', tipo: q.tipo || '', agente: '' };
    c.innerHTML = '<div class="ph"><div><h1>Contactos</h1><div class="sub">Propietarios, compradores, inquilinos e inversores</div></div><div class="acts"><button class="btn" id="nuevo">+ Nuevo contacto</button></div></div>' +
      '<div class="toolbar"><input type="search" id="fq" placeholder="Nombre, teléfono, email…"><select id="ftipo"><option value="">Todos los tipos</option><option>Propietario</option><option>Comprador</option><option>Inquilino</option><option>Inversor</option></select>' + (scopeAgentIds().length > 1 ? '<select id="fag">' + agentOptions('', true) + '</select>' : '') + '<span class="count" id="cnt"></span></div><div class="card" id="tbl"></div>';
    $('#ftipo').value = st.tipo;
    var T = table($('#tbl'), {
      rows: function () { var qq = norm(st.q).replace(/ /g, ''); return DB.contactos.filter(function (x) { return inScope(x.agente) && (!st.tipo || x.tipo === st.tipo) && (!st.agente || x.agente === st.agente) && (!qq || norm(x.nombre + x.apellidos + x.tel + x.email).replace(/ /g, '').indexOf(qq) >= 0); }); },
      sort: 'creado', asc: false, count: function (n) { $('#cnt').textContent = num(n) + ' contactos'; }, href: function (x) { return '#/contacto/' + x.id; },
      cols: [
        { k: 'nombre', t: 'Nombre', v: function (x) { return x.nombre + x.apellidos; }, r: function (x) { return '<b>' + esc(cname(x)) + '</b>'; } },
        { k: 'tipo', t: 'Tipo', r: function (x) { return badge(x.tipo, { Propietario: 'b-acc', Comprador: 'b-blue', Inquilino: 'b-violet', Inversor: 'b-ok' }); } },
        { k: 'tel', t: 'Teléfono', cls: 'nowrap' }, { k: 'email', t: 'Email' }, { k: 'origen', t: 'Origen' },
        { k: 'agente', t: 'Agente', v: function (x) { return ag(x.agente).nombre; }, r: function (x) { return who(x.agente); } },
        { k: 'creado', t: 'Alta', cls: 'nowrap', r: function (x) { return fdate(x.creado); } }
      ]
    });
    var deb; $('#fq').oninput = function () { clearTimeout(deb); var v = this.value; deb = setTimeout(function () { st.q = v; T.draw(); }, 200); };
    $('#ftipo').onchange = function () { st.tipo = this.value; T.draw(); };
    if ($('#fag')) $('#fag').onchange = function () { st.agente = this.value; T.draw(); };
    $('#nuevo').onclick = function () { nuevoContacto(); };
  };
  function nuevoContacto(pre, cb) {
    pre = pre || {};
    modal('Nuevo contacto', '<form class="f"><div class="row"><div><label>Nombre</label><input name="nombre" required value="' + esc(pre.nombre || '') + '"></div><div><label>Apellidos</label><input name="apellidos" value="' + esc(pre.apellidos || '') + '"></div></div>' +
      '<div class="row"><div><label>Teléfono</label><input name="tel" required value="' + esc(pre.tel || '') + '"></div><div><label>Email</label><input name="email" type="email" value="' + esc(pre.email || '') + '"></div></div>' +
      '<div class="row r3"><div><label>Tipo</label><select name="tipo"><option>Comprador</option><option>Propietario</option><option>Inquilino</option><option>Inversor</option></select></div><div><label>Origen</label><select name="origen"><option>Web Alboreda</option><option>Portal</option><option>Teléfono</option><option>Recomendación</option><option>Cartel</option><option>Redes sociales</option></select></div><div><label>Agente</label><select name="agente">' + agentOptions(pre.agente || USER.agente) + '</select></div></div>' +
      '<div><label>Notas</label><textarea name="notas">' + esc(pre.notas || '') + '</textarea></div></form>', {
      onOk: function (bg) {
        var x = { id: uid('c'), nombre: fval(bg, 'nombre'), apellidos: fval(bg, 'apellidos'), tel: fval(bg, 'tel'), email: fval(bg, 'email'), tipo: fval(bg, 'tipo'), origen: fval(bg, 'origen'), agente: fval(bg, 'agente'), creado: HOYS, notas: fval(bg, 'notas'), etiquetas: [] };
        if (pre.tipo) x.tipo = pre.tipo;
        DB.contactos.unshift(x); log('Contacto', 'Nuevo contacto ' + cname(x)); save(); toast('Contacto creado');
        if (cb) cb(x); else location.hash = '#/contacto/' + x.id;
      }, onOpen: function (bg) { if (pre.tipo) $('[name=tipo]', bg).value = pre.tipo; }
    });
  }

  P.contacto = function (c, q, id) {
    var x = contacto(id);
    if (!x || !inScope(x.agente)) { c.innerHTML = '<div class="empty card">Contacto no encontrado o fuera de tu ámbito.</div>'; return; }
    var dems = DB.demandas.filter(function (d) { return d.contacto === x.id; });
    var props = allInm().filter(function (p) { return p.propietario === x.id; });
    var evs = DB.eventos.filter(function (e) { return e.contacto === x.id; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    var ops = DB.operaciones.filter(function (o) { return o.comprador === x.id; });
    c.innerHTML = '<div class="ph"><a class="btn ghost sm" href="#/contactos">← Contactos</a><div><h1>' + esc(cname(x)) + '</h1><div class="sub">' + esc(x.tipo) + ' · alta ' + fdate(x.creado) + ' · origen ' + esc(x.origen) + '</div></div><div class="acts"><a class="btn ghost" href="tel:' + x.tel.replace(/ /g, '') + '">📞 Llamar</a><button class="btn ghost" id="b-cita">+ Cita</button><button class="btn" id="b-dem">+ Demanda</button></div></div>' +
      '<div class="grid g-main"><div class="grid" style="align-content:start">' +
      '<div class="card"><div class="hd"><h3>Demandas (' + dems.length + ')</h3></div><div class="bd np list">' + (dems.length ? dems.map(function (d) { var n = crucesDemanda(d).length; return '<a class="it" href="#/demandas?d=' + d.id + '"><div class="m"><b>' + (d.op === 'venta' ? 'Compra' : 'Alquiler') + ': ' + esc(d.tipos.join(', ')) + ' en ' + esc(d.ciudad) + '</b><span>Hasta ' + eur(d.precioMax) + (d.habMin ? ' · ' + d.habMin + '+ hab.' : '') + (d.m2Min ? ' · ' + d.m2Min + '+ m²' : '') + ' · ' + esc(d.financiacion) + ' · ' + d.enviados.length + ' enviados</span></div>' + badge(d.estado, { Activa: 'b-ok', Pausada: '' }) + ' <span class="badge b-acc">' + n + ' cruces</span></a>'; }).join('') : '<div class="empty">Sin demandas</div>') + '</div></div>' +
      (props.length ? '<div class="card"><div class="hd"><h3>Inmuebles en cartera (' + props.length + ')</h3></div><div class="bd np list">' + props.map(function (p) { return '<a class="it" href="#/inmueble/' + p.ref + '"><img class="thumb" style="width:54px;height:40px;border-radius:6px;object-fit:cover" src="' + img(p.fotos[0], 160) + '"><div class="m"><b>' + p.ref + ' · ' + esc(p.titulo) + '</b><span>' + eur(p.precio) + '</span></div>' + badge(p.estado) + '</a>'; }).join('') + '</div></div>' : '') +
      (ops.length ? '<div class="card"><div class="hd"><h3>Operaciones</h3></div><div class="bd np list">' + ops.map(function (o) { return '<a class="it" href="#/operaciones"><div class="m"><b>' + esc(o.titulo) + '</b><span>' + eur(o.precio) + '</span></div>' + badge(o.fase, FASE_B) + '</a>'; }).join('') + '</div></div>' : '') +
      '<div class="card"><div class="hd"><h3>Actividad</h3></div><div class="bd timeline">' + (evs.length ? evs.map(function (e) { var p = e.ref && inm(e.ref); return '<div class="ev"><span class="dot"></span><div><b>' + esc(e.titulo) + '</b> · ' + fdate(e.fecha) + ' ' + e.hora + (p ? ' · <a href="#/inmueble/' + p.ref + '">' + p.ref + '</a>' : '') + '<br><span class="muted">' + (e.hecho ? esc(e.resultado || 'Realizada') : 'Pendiente') + '</span></div></div>'; }).join('') : '<div class="empty">Sin actividad</div>') + '</div></div>' +
      '</div><div class="grid" style="align-content:start"><div class="card"><div class="hd"><h3>Datos</h3><div class="acts"><button class="btn ghost sm" id="b-edit">Editar</button></div></div><div class="bd"><dl class="dl"><dt>Teléfono</dt><dd>' + esc(x.tel) + '</dd><dt>Email</dt><dd>' + esc(x.email || '—') + '</dd><dt>Tipo</dt><dd>' + esc(x.tipo) + '</dd><dt>Agente</dt><dd>' + who(x.agente) + '</dd></dl></div></div>' +
      '<div class="card"><div class="hd"><h3>Notas</h3></div><div class="bd f"><textarea id="notas">' + esc(x.notas || '') + '</textarea><div><button class="btn sm" id="savenotas">Guardar</button></div></div></div>' +
      '<div class="card"><div class="bd small muted">Protección de datos: consentimiento registrado el ' + fdate(x.creado) + ' · origen ' + esc(x.origen) + '.</div></div></div></div>';
    $('#savenotas').onclick = function () { x.notas = $('#notas').value; save(); toast('Notas guardadas'); };
    $('#b-dem').onclick = function () { nuevaDemanda(x); };
    $('#b-cita').onclick = function () { nuevaCita({ contacto: x.id, agente: x.agente }); };
    $('#b-edit').onclick = function () {
      modal('Editar contacto', '<form class="f"><div class="row"><div><label>Nombre</label><input name="nombre" value="' + esc(x.nombre) + '"></div><div><label>Apellidos</label><input name="apellidos" value="' + esc(x.apellidos) + '"></div></div><div class="row"><div><label>Teléfono</label><input name="tel" value="' + esc(x.tel) + '"></div><div><label>Email</label><input name="email" value="' + esc(x.email) + '"></div></div><div class="row"><div><label>Tipo</label><select name="tipo">' + ['Propietario', 'Comprador', 'Inquilino', 'Inversor'].map(function (t) { return '<option' + (t === x.tipo ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div><div><label>Agente</label><select name="agente">' + agentOptions(x.agente) + '</select></div></div></form>', {
        onOk: function (bg) { ['nombre', 'apellidos', 'tel', 'email', 'tipo', 'agente'].forEach(function (k) { x[k] = fval(bg, k); }); save(); toast('Contacto actualizado'); route(); }
      });
    };
  };

  // ---------- DEMANDAS ----------
  P.demandas = function (c, q) {
    var st = { q: '', op: '', estado: 'Activa', agente: '' };
    c.innerHTML = '<div class="ph"><div><h1>Demandas y cruces</h1><div class="sub">Lo que buscan tus clientes y los inmuebles de toda la red que encajan</div></div><div class="acts"><button class="btn" id="nueva">+ Nueva demanda</button></div></div>' +
      '<div class="toolbar"><input type="search" id="fq" placeholder="Cliente, ciudad…"><select id="fop"><option value="">Compra y alquiler</option><option value="venta">Compra</option><option value="alquiler">Alquiler</option></select><select id="fest"><option value="Activa">Activas</option><option value="Pausada">Pausadas</option><option value="">Todas</option></select>' + (scopeAgentIds().length > 1 ? '<select id="fag">' + agentOptions('', true) + '</select>' : '') + '<span class="count" id="cnt"></span></div><div class="card" id="tbl"></div>';
    var cache = {};
    function ncr(d) { if (cache[d.id] == null) cache[d.id] = crucesDemanda(d).length; return cache[d.id]; }
    var T = table($('#tbl'), {
      rows: function () { var qq = norm(st.q); return DB.demandas.filter(function (d) { var ct = contacto(d.contacto); return inScope(d.agente) && (!st.op || d.op === st.op) && (!st.estado || d.estado === st.estado) && (!st.agente || d.agente === st.agente) && (!qq || norm(cname(ct) + ' ' + d.ciudad).indexOf(qq) >= 0); }); },
      sort: 'cruces', asc: false, count: function (n) { $('#cnt').textContent = num(n) + ' demandas'; }, href: function (d) { return '#/demandas?d=' + d.id; },
      cols: [
        { k: 'contacto', t: 'Cliente', v: function (d) { return cname(contacto(d.contacto)); }, r: function (d) { var ct = contacto(d.contacto); return '<b>' + esc(cname(ct)) + '</b><br><span class="small muted">' + esc(ct.tel) + '</span>'; } },
        { k: 'op', t: 'Busca', r: function (d) { return (d.op === 'venta' ? 'Compra' : 'Alquiler') + ' · ' + esc(d.tipos.join(', ')); } },
        { k: 'ciudad', t: 'Ciudad' },
        { k: 'precioMax', t: 'Hasta', cls: 'right nowrap', r: function (d) { return eur(d.precioMax); } },
        { k: 'habMin', t: 'Hab.', cls: 'right', r: function (d) { return d.habMin ? d.habMin + '+' : '—'; } },
        { k: 'financiacion', t: 'Financiación' },
        { k: 'cruces', t: 'Cruces', cls: 'right', v: ncr, r: function (d) { var n = ncr(d); return n ? '<span class="badge b-acc">' + n + '</span>' : '<span class="muted">0</span>'; } },
        { k: 'agente', t: 'Agente', v: function (d) { return ag(d.agente).nombre; }, r: function (d) { return who(d.agente); } }
      ]
    });
    var deb; $('#fq').oninput = function () { clearTimeout(deb); var v = this.value; deb = setTimeout(function () { st.q = v; T.draw(); }, 200); };
    $('#fop').onchange = function () { st.op = this.value; T.draw(); };
    $('#fest').onchange = function () { st.estado = this.value; T.draw(); };
    if ($('#fag')) $('#fag').onchange = function () { st.agente = this.value; T.draw(); };
    $('#nueva').onclick = function () { nuevaDemanda(); };
    if (q.d) verCruces(q.d, function () { cache = {}; T.redraw(); });
  };
  function verCruces(did, after) {
    var d = DB.demandas.filter(function (x) { return x.id === did; })[0]; if (!d) return;
    var ct = contacto(d.contacto), list = crucesDemanda(d).sort(function (a, b) { return a.precio - b.precio; });
    var m = modal('Cruces para ' + esc(cname(ct)), '<p class="muted" style="margin-top:0">' + (d.op === 'venta' ? 'Compra' : 'Alquiler') + ' · ' + esc(d.tipos.join(', ')) + ' en ' + esc(d.ciudad) + ' · hasta ' + eur(d.precioMax) + (d.habMin ? ' · ' + d.habMin + '+ hab.' : '') + (d.extras.length ? ' · con ' + d.extras.join(', ') : '') + '</p>' +
      '<div class="card"><div class="bd np list">' + (list.length ? list.map(function (p) { var sent = d.enviados.indexOf(p.ref) >= 0, own = p.agente === d.agente; return '<label class="it" style="cursor:pointer"><input type="checkbox" value="' + p.ref + '"' + (sent ? ' disabled' : '') + '><img src="' + img(p.fotos[0], 160) + '" style="width:64px;height:48px;object-fit:cover;border-radius:6px"><div class="m"><b>' + p.ref + ' · ' + esc(p.titulo) + '</b><span>' + eur(p.precio) + ' · ' + (p.hab ? p.hab + ' hab · ' : '') + p.m2 + ' m² · ' + (own ? 'cartera propia' : 'colaboración con ' + esc(ag(p.agente).nombre)) + '</span></div>' + (sent ? '<span class="badge b-ok">Enviado</span>' : '') + '<a class="btn ghost sm" href="#/inmueble/' + p.ref + '">Ficha</a></label>'; }).join('') : '<div class="empty">Ningún inmueble de la red encaja ahora. Te avisaremos cuando entre uno.</div>') + '</div></div>' +
      '<div class="f" style="margin-top:12px"><div class="cbs"><label><input type="checkbox" id="dpaus"' + (d.estado === 'Pausada' ? ' checked' : '') + '> Demanda pausada</label></div></div>', {
      wide: true, okText: 'Enviar seleccionados por email', onOk: function (bg) {
        var sel = $$('input[type=checkbox][value]:checked', bg).map(function (i) { return i.value; });
        d.estado = $('#dpaus', bg).checked ? 'Pausada' : 'Activa';
        sel.forEach(function (r) { if (d.enviados.indexOf(r) < 0) d.enviados.push(r); });
        if (sel.length) log('Cruce', sel.length + ' inmuebles enviados a ' + cname(ct));
        save(); toast(sel.length ? 'Enviados ' + sel.length + ' inmuebles a ' + ct.nombre + ' (demo)' : 'Demanda actualizada');
        if (after) after(); history.replaceState(null, '', '#/demandas');
      }
    });
    m.el.addEventListener('click', function (e) { if (e.target.closest('[data-x]') || e.target === m.el) history.replaceState(null, '', '#/demandas'); });
  }
  function nuevaDemanda(ct) {
    var ciudades = W.ciudades.map(function (c) { return c.ciudad; });
    var contactosSel = ct ? '<input type="hidden" name="contacto" value="' + ct.id + '"><p><b>' + esc(cname(ct)) + '</b></p>' : '<div><label>Cliente</label><select name="contacto"><option value="__new">+ Crear contacto nuevo…</option>' + DB.contactos.filter(function (x) { return inScope(x.agente) && x.tipo !== 'Propietario'; }).slice(0, 300).map(function (x) { return '<option value="' + x.id + '">' + esc(cname(x)) + ' · ' + x.tel + '</option>'; }).join('') + '</select></div>';
    modal('Nueva demanda', '<form class="f">' + contactosSel +
      '<div class="row r3"><div><label>Operación</label><select name="op"><option value="venta">Compra</option><option value="alquiler">Alquiler</option></select></div><div><label>Ciudad</label><select name="ciudad">' + ciudades.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></div><div><label>Precio máximo (€)</label><input name="max" type="number" required></div></div>' +
      '<div><label>Tipos</label><div class="cbs">' + W.tipos.map(function (t) { return '<label><input type="checkbox" name="t_' + t + '"' + (t === 'Piso' ? ' checked' : '') + '> ' + t + '</label>'; }).join('') + '</div></div>' +
      '<div class="row r3"><div><label>Dormitorios mín.</label><input name="hab" type="number" value="2" min="0"></div><div><label>m² mín.</label><input name="m2" type="number" value="0" min="0"></div><div><label>Financiación</label><select name="fin"><option>Hipoteca aprobada</option><option>Necesita hipoteca</option><option>Fondos propios</option><option>Pendiente de vender</option><option>—</option></select></div></div>' +
      '<div><label>Imprescindible</label><div class="cbs">' + [['garaje', 'Garaje'], ['ascensor', 'Ascensor'], ['terraza', 'Terraza'], ['trastero', 'Trastero'], ['piscina', 'Piscina'], ['jardin', 'Jardín']].map(function (x) { return '<label><input type="checkbox" name="x_' + x[0] + '"> ' + x[1] + '</label>'; }).join('') + '</div></div>' +
      '<div><label>Agente</label><select name="agente">' + agentOptions((ct && ct.agente) || USER.agente) + '</select></div></form>', {
      wide: true, okText: 'Crear y ver cruces', onOk: function (bg) {
        var tipos = W.tipos.filter(function (t) { return fval(bg, 't_' + t); }); if (!tipos.length) { toast('Elige al menos un tipo'); return false; }
        var extras = ['garaje', 'ascensor', 'terraza', 'trastero', 'piscina', 'jardin'].filter(function (x) { return fval(bg, 'x_' + x); });
        function crear(cid) {
          var d = { id: uid('d'), contacto: cid, agente: fval(bg, 'agente'), op: fval(bg, 'op'), tipos: tipos, ciudad: fval(bg, 'ciudad'), precioMax: +fval(bg, 'max'), habMin: +fval(bg, 'hab') || 0, m2Min: +fval(bg, 'm2') || 0, extras: extras, financiacion: fval(bg, 'fin'), estado: 'Activa', creada: HOYS, enviados: [] };
          DB.demandas.unshift(d); log('Demanda', 'Nueva demanda'); save(); location.hash = '#/demandas?d=' + d.id;
        }
        var cid = fval(bg, 'contacto');
        if (cid === '__new') { var vals = { op: fval(bg, 'op') }; setTimeout(function () { nuevoContacto({ tipo: vals.op === 'venta' ? 'Comprador' : 'Inquilino', agente: fval(bg, 'agente') }, function (x) { crear(x.id); }); }, 0); }
        else crear(cid);
      }
    });
  }

  // ---------- LEADS ----------
  P.leads = function (c) {
    var st = { estado: '', tipo: '' };
    c.innerHTML = '<div class="ph"><div><h1>Leads</h1><div class="sub">Contactos que llegan desde la web, los portales y el teléfono</div></div></div>' +
      '<div class="toolbar"><select id="fest"><option value="">Todos los estados</option><option>Nuevo</option><option>Contactado</option><option>Cualificado</option><option>Convertido</option><option>Descartado</option></select><select id="ftipo"><option value="">Todos los tipos</option><option>Consulta inmueble</option><option>Valoración</option>' + (isManager() ? '<option>Candidato agente</option>' : '') + '</select><span class="count" id="cnt"></span></div><div class="card" id="tbl"></div>';
    var T = table($('#tbl'), {
      rows: function () { return DB.leads.filter(function (l) { return (l.agente ? inScope(l.agente) : isManager()) && (!st.estado || l.estado === st.estado) && (!st.tipo || l.tipo === st.tipo); }); },
      sort: 'fecha', asc: false, per: 30, count: function (n) { $('#cnt').textContent = n + ' leads'; },
      cols: [
        { k: 'fecha', t: 'Recibido', cls: 'nowrap', r: function (l) { return fdt(l.fecha); } },
        { k: 'nombre', t: 'Lead', r: function (l) { return '<b>' + esc(l.nombre) + '</b><br><span class="small muted">' + esc(l.tel) + ' · ' + esc(l.email) + '</span>'; } },
        { k: 'tipo', t: 'Tipo / mensaje', r: function (l) { return '<b>' + esc(l.tipo) + (l.ref ? ' · <a href="#/inmueble/' + l.ref + '">' + l.ref + '</a>' : '') + '</b><br><span class="small muted">' + esc(l.mensaje) + '</span>'; } },
        { k: 'origen', t: 'Origen' },
        { k: 'agente', t: 'Asignado', v: function (l) { return l.agente ? ag(l.agente).nombre : ''; }, r: function (l) { return isManager() ? '<select data-asig="' + l.id + '" class="btn ghost sm" style="font-weight:500">' + (l.agente ? '' : '<option value="">Sin asignar</option>') + agentOptions(l.agente) + '</select>' : who(l.agente); } },
        { k: 'estado', t: 'Estado', r: function (l) { return '<select data-est="' + l.id + '" class="btn ghost sm" style="font-weight:600">' + ['Nuevo', 'Contactado', 'Cualificado', 'Convertido', 'Descartado'].map(function (s) { return '<option' + (s === l.estado ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>'; } },
        { k: 'acc', t: '', sortable: false, r: function (l) { return l.estado === 'Convertido' || l.estado === 'Descartado' ? '' : '<button class="btn sm" data-conv="' + l.id + '">Convertir</button>'; } }
      ]
    });
    $('#fest').onchange = function () { st.estado = this.value; T.draw(); };
    $('#ftipo').onchange = function () { st.tipo = this.value; T.draw(); };
    function L(id) { return DB.leads.filter(function (l) { return l.id === id; })[0]; }
    $('#tbl').addEventListener('change', function (e) {
      var s = e.target;
      if (s.dataset.est) { L(s.dataset.est).estado = s.value; save(); renderNav(); toast('Lead: ' + s.value); }
      if (s.dataset.asig) { var l = L(s.dataset.asig); l.agente = s.value; save(); toast('Asignado a ' + ag(s.value).nombre); }
    });
    $('#tbl').addEventListener('click', function (e) {
      var b = e.target.closest('[data-conv]'); if (!b) return;
      var l = L(b.dataset.conv), parts = l.nombre.split(' ');
      if (l.tipo === 'Candidato agente') { l.estado = 'Convertido'; save(); toast('Candidato enviado a selección (demo)'); T.redraw(); renderNav(); return; }
      nuevoContacto({ nombre: parts[0], apellidos: parts.slice(1).join(' '), tel: l.tel, email: l.email, agente: l.agente || USER.agente || scopeAgentIds()[0], tipo: l.tipo === 'Valoración' ? 'Propietario' : 'Comprador', notas: l.mensaje + (l.ref ? ' (' + l.ref + ')' : '') }, function (x) {
        l.estado = 'Convertido'; save(); renderNav(); toast('Lead convertido en contacto'); location.hash = '#/contacto/' + x.id;
      });
    });
  };

  // ---------- AGENDA ----------
  var agendaOff = 0, agendaAg = '';
  P.agenda = function (c) {
    var base = addDays(HOYS, -((HOY.getDay() + 6) % 7) + agendaOff * 7);
    var dias = [0, 1, 2, 3, 4, 5].map(function (i) { return addDays(base, i); });
    var many = scopeAgentIds().length > 1;
    if (!many) agendaAg = USER.agente;
    else if (agendaAg && !inScope(agendaAg)) agendaAg = '';
    var evs = DB.eventos.filter(function (e) { return inScope(e.agente) && (!agendaAg || e.agente === agendaAg) && e.fecha >= dias[0] && e.fecha <= dias[5]; });
    var H0 = 8, H1 = 21, PX = 52;
    c.innerHTML = '<div class="ph"><div><h1>Agenda</h1><div class="sub">Semana del ' + fdate(dias[0]) + ' al ' + fdate(dias[5]) + ' · ' + evs.length + ' citas</div></div><div class="acts">' + (many ? '<select id="ag" class="btn ghost" style="font-weight:500">' + agentOptions(agendaAg, true, 'Todos (' + scopeAgentIds().length + ' agentes)') + '</select>' : '') + '<button class="btn ghost" data-w="-1">‹</button><button class="btn ghost" data-w="0">Hoy</button><button class="btn ghost" data-w="1">›</button><button class="btn" id="nueva">+ Nueva cita</button></div></div>' +
      '<div class="legend" style="margin-bottom:10px"><span style="--c:var(--blue)">Visita</span><span style="--c:var(--accent)">Captación</span><span style="--c:#8693a8">Llamada</span><span style="--c:var(--violet)">Firma arras</span><span style="--c:var(--ok)">Notaría</span><span style="--c:var(--amber)">Reunión</span></div>' +
      (many && !agendaAg && evs.length > 120 ? '<p class="small muted">Mostrando toda la vista: elige un agente para ver su agenda con detalle.</p>' : '') +
      '<div class="week"><div class="wh"></div>' + dias.map(function (d) { var dd = new Date(d + 'T12:00:00'); return '<div class="wh' + (d === HOYS ? ' today' : '') + '">' + dd.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }) + '</div>'; }).join('') +
      '<div class="hours">' + Array.from({ length: H1 - H0 }, function (_, i) { return '<div>' + (H0 + i) + ':00</div>'; }).join('') + '</div>' +
      dias.map(function (d) {
        var de = evs.filter(function (e) { return e.fecha === d; }).sort(function (a, b) { return a.hora < b.hora ? -1 : 1; });
        var lanes = {};
        return '<div class="day' + (d === HOYS ? ' today' : '') + '" style="height:' + ((H1 - H0) * PX) + 'px">' + de.map(function (e) {
          var hh = +e.hora.slice(0, 2) + (+e.hora.slice(3) / 60); var top = (hh - H0) * PX; var hgt = Math.max(22, e.duracion / 60 * PX - 2);
          var k = e.hora; lanes[k] = (lanes[k] || 0) + 1; var lane = lanes[k] - 1;
          var p = e.ref && inm(e.ref), a = ag(e.agente);
          return '<div class="ev ' + e.tipo + (e.hecho ? ' done' : '') + '" data-e="' + e.id + '" style="top:' + top + 'px;height:' + hgt + 'px;' + (lane ? 'left:' + (3 + lane * 14) + 'px;' : '') + '"><b>' + e.hora + '</b> ' + esc(e.titulo) + (p ? ' · ' + p.ref : '') + (many && !agendaAg ? '<br><span class="muted">' + esc(a.nombre) + '</span>' : '') + '</div>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    $$('[data-w]', c).forEach(function (b) { b.onclick = function () { agendaOff = +b.dataset.w === 0 ? 0 : agendaOff + +b.dataset.w; route(); }; });
    if ($('#ag')) $('#ag').onchange = function () { agendaAg = this.value; route(); };
    $('#nueva').onclick = function () { nuevaCita({ agente: agendaAg || USER.agente }); };
    c.querySelector('.week').onclick = function (e) {
      var el = e.target.closest('[data-e]'); if (!el) return;
      var ev = DB.eventos.filter(function (x) { return x.id === el.dataset.e; })[0], p = ev.ref && inm(ev.ref), ct = ev.contacto && contacto(ev.contacto);
      modal(esc(ev.titulo), '<dl class="dl"><dt>Cuándo</dt><dd>' + fdate(ev.fecha) + ' · ' + ev.hora + ' (' + ev.duracion + ' min)</dd><dt>Agente</dt><dd>' + who(ev.agente) + '</dd>' + (p ? '<dt>Inmueble</dt><dd><a href="#/inmueble/' + p.ref + '">' + p.ref + ' · ' + esc(p.titulo) + '</a></dd>' : '') + (ct ? '<dt>Cliente</dt><dd><a href="#/contacto/' + ct.id + '">' + esc(cname(ct)) + '</a> · ' + esc(ct.tel) + '</dd>' : '') + '</dl>' +
        '<form class="f" style="margin-top:16px"><div class="cbs"><label><input type="checkbox" name="hecho"' + (ev.hecho ? ' checked' : '') + '> Realizada</label></div><div><label>Resultado / comentarios</label><textarea name="res">' + esc(ev.resultado || '') + '</textarea></div></form>', {
        onOk: function (bg) { ev.hecho = fval(bg, 'hecho'); ev.resultado = fval(bg, 'res'); if (ev.hecho && ev.tipo === 'Visita' && p) setInm(p.ref, { visitas: (p.visitas || 0) + 1 }); save(); toast('Cita actualizada'); route(); }
      });
    };
  };
  function nuevaCita(pre) {
    pre = pre || {};
    var agSel = pre.agente || USER.agente || scopeAgentIds()[0];
    var props = allInm().filter(function (p) { return inScope(p.agente) && (p.estado === 'Disponible' || p.estado === 'Reservado' || p.estado === 'Captación'); });
    modal('Nueva cita', '<form class="f"><div class="row r3"><div><label>Tipo</label><select name="tipo">' + ['Visita', 'Captación', 'Llamada', 'Firma arras', 'Notaría', 'Reunión'].map(function (t) { return '<option' + (t === pre.tipo ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div><div><label>Fecha</label><input type="date" name="fecha" value="' + HOYS + '" required></div><div><label>Hora</label><input type="time" name="hora" value="10:00" required></div></div>' +
      '<div><label>Inmueble</label><select name="ref"><option value="">—</option>' + props.map(function (p) { return '<option value="' + p.ref + '"' + (p.ref === pre.ref ? ' selected' : '') + '>' + p.ref + ' · ' + esc(p.titulo) + '</option>'; }).join('') + '</select></div>' +
      '<div class="row"><div><label>Cliente</label><select name="contacto"><option value="">—</option>' + DB.contactos.filter(function (x) { return inScope(x.agente); }).slice(0, 400).map(function (x) { return '<option value="' + x.id + '"' + (x.id === pre.contacto ? ' selected' : '') + '>' + esc(cname(x)) + '</option>'; }).join('') + '</select></div><div><label>Agente</label><select name="agente">' + agentOptions(agSel) + '</select></div></div>' +
      '<div class="cbs"><label><input type="checkbox" name="aviso" checked> Enviar recordatorio por SMS/WhatsApp al cliente</label></div></form>', {
      okText: 'Crear cita', onOk: function (bg) {
        var t = fval(bg, 'tipo'), r = fval(bg, 'ref'), p = r && inm(r);
        DB.eventos.push({ id: uid('e'), agente: fval(bg, 'agente'), tipo: t, fecha: fval(bg, 'fecha'), hora: fval(bg, 'hora'), duracion: t === 'Notaría' ? 90 : t === 'Llamada' ? 15 : 45, ref: r || null, contacto: fval(bg, 'contacto') || null, titulo: t === 'Captación' && p ? 'Captación en ' + p.zona : t, hecho: false, resultado: '' });
        log('Agenda', t + ' ' + fval(bg, 'fecha')); save(); toast('Cita creada'); agendaOff = Math.round((new Date(fval(bg, 'fecha')) - new Date(addDays(HOYS, -((HOY.getDay() + 6) % 7)))) / 6048e5 - 0.49); if (location.hash.indexOf('#/agenda') === 0) route(); else location.hash = '#/agenda';
      }
    });
  }

  // ---------- OPERACIONES ----------
  P.operaciones = function (c) {
    var FASES = ['Oferta', 'Arras', 'Notaría', 'Cerrada'];
    var ops = DB.operaciones.filter(function (o) { return inScope(o.captador) || inScope(o.vendedor); });
    var limite = addDays(HOYS, -45);
    c.innerHTML = '<div class="ph"><div><h1>Operaciones</h1><div class="sub">Arrastra las tarjetas para avanzar de fase · al cerrar, el inmueble pasa a vendido/alquilado y entra en liquidación</div></div></div>' +
      '<div class="kanban">' + FASES.map(function (f) {
        var list = ops.filter(function (o) { return o.fase === f && (f !== 'Cerrada' || o.fecha >= limite); }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
        var tot = list.reduce(function (s, o) { return s + o.honorarios; }, 0);
        return '<div class="col" data-fase="' + f + '"><h4>' + f + (f === 'Cerrada' ? ' (últimos 45 días)' : '') + ' <span>' + list.length + ' · ' + Math.round(tot / 1000) + 'k €</span></h4>' + list.map(function (o) {
          var colab = o.captador !== o.vendedor;
          return '<div class="kc" draggable="true" data-o="' + o.id + '"><b>' + esc(o.titulo) + '</b><span class="small muted">' + (o.ref ? o.ref + ' · ' : '') + (o.op === 'venta' ? 'Venta ' : 'Alquiler ') + eur(o.precio) + '</span><div class="row"><span>' + who(o.captador) + (colab ? ' + ' + esc(ag(o.vendedor).nombre) : '') + '</span><b style="color:var(--ink)">' + eur(o.honorarios) + '</b></div><div class="row"><span>' + fdate(o.fecha) + (o.comprador ? ' · ' + esc(cname(contacto(o.comprador))) : '') + '</span>' + (colab ? '<span class="badge b-violet">Colaboración 50/50</span>' : '') + '</div></div>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    var dragId = null;
    c.addEventListener('dragstart', function (e) { var k = e.target.closest('.kc'); if (k) { dragId = k.dataset.o; e.dataTransfer.effectAllowed = 'move'; } });
    $$('.col', c).forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', function () { col.classList.remove('over'); });
      col.addEventListener('drop', function (e) { e.preventDefault(); col.classList.remove('over'); if (dragId) moverOp(dragId, col.dataset.fase); });
    });
    c.addEventListener('click', function (e) {
      var k = e.target.closest('.kc'); if (!k || e.target.closest('a')) return;
      var o = DB.operaciones.filter(function (x) { return x.id === k.dataset.o; })[0];
      modal(esc(o.titulo), '<dl class="dl"><dt>Fase</dt><dd>' + badge(o.fase, FASE_B) + '</dd><dt>Precio</dt><dd>' + eur(o.precio) + '</dd><dt>Honorarios</dt><dd>' + eur(o.honorarios) + '</dd><dt>Captador</dt><dd>' + who(o.captador) + '</dd><dt>Vendedor</dt><dd>' + who(o.vendedor) + '</dd><dt>Comprador</dt><dd>' + esc(cname(contacto(o.comprador))) + '</dd>' + (o.ref ? '<dt>Inmueble</dt><dd><a href="#/inmueble/' + o.ref + '">' + o.ref + '</a></dd>' : '') + '</dl><div class="f" style="margin-top:16px"><label>Mover a</label><select id="mf">' + FASES.map(function (f) { return '<option' + (f === o.fase ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>', { onOk: function (bg) { moverOp(o.id, $('#mf', bg).value); } });
    });
  };
  function moverOp(id, fase) {
    var o = DB.operaciones.filter(function (x) { return x.id === id; })[0]; if (!o || o.fase === fase) return;
    o.fase = fase;
    if (o.ref) setInm(o.ref, { estado: fase === 'Cerrada' ? (o.op === 'venta' ? 'Vendido' : 'Alquilado') : fase === 'Oferta' ? 'Disponible' : 'Reservado', publicado: fase !== 'Cerrada' });
    if (fase === 'Cerrada') { o.fecha = HOYS; o.liquidada = false; }
    log('Operación', o.titulo + ' → ' + fase, o.ref); save(); toast(fase === 'Cerrada' ? '¡Operación cerrada! Entra en la liquidación de ' + MESES_L[HOY.getMonth()].toLowerCase() : 'Movida a ' + fase); route();
  }
  function nuevaOperacion(p) {
    var compr = DB.contactos.filter(function (x) { return x.tipo !== 'Propietario'; });
    modal('Nueva operación · ' + p.ref, '<form class="f"><div class="row"><div><label>Precio acordado (€)</label><input name="precio" type="number" value="' + p.precio + '" required></div><div><label>Fase</label><select name="fase"><option>Oferta</option><option>Arras</option><option>Notaría</option></select></div></div>' +
      '<div class="row"><div><label>Comprador / inquilino</label><select name="comp">' + compr.filter(function (x) { return inScope(x.agente); }).slice(0, 300).concat(crucesInm(p).map(function (d) { return contacto(d.contacto); })).filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (x) { return '<option value="' + x.id + '">' + esc(cname(x)) + '</option>'; }).join('') + '</select></div><div><label>Agente vendedor (si es otro agente, 50/50)</label><select name="vend">' + agentes().map(function (a) { return '<option value="' + a.id + '"' + (a.id === p.agente ? ' selected' : '') + '>' + esc(a.nombre + ' ' + a.apellidos) + ' · ' + esc(del(a.delegacion).nombre) + '</option>'; }).join('') + '</select></div></div></form>', {
      okText: 'Crear operación', onOk: function (bg) {
        var pr = +fval(bg, 'precio'), f = fval(bg, 'fase');
        DB.operaciones.push({ id: uid('o'), titulo: p.titulo, ref: p.ref, op: p.op, precio: pr, honorarios: p.op === 'venta' ? Math.round(pr * p.honorarios / 100) : pr, captador: p.agente, vendedor: fval(bg, 'vend'), fase: f, fecha: HOYS, comprador: fval(bg, 'comp'), liquidada: false });
        if (f !== 'Oferta') setInm(p.ref, { estado: 'Reservado' });
        log('Operación', 'Nueva operación ' + p.ref, p.ref); save(); toast('Operación creada'); location.hash = '#/operaciones';
      }
    });
  }

  // ---------- TAREAS ----------
  P.tareas = function (c) {
    var st = { ver: 'pend' };
    c.innerHTML = '<div class="ph"><div><h1>Tareas</h1></div><div class="acts"><select id="ver" class="btn ghost" style="font-weight:500"><option value="pend">Pendientes</option><option value="hoy">Vencidas y de hoy</option><option value="hechas">Hechas</option><option value="">Todas</option></select><button class="btn" id="nueva">+ Nueva tarea</button></div></div><div class="card"><div class="bd np list" id="lista"></div></div>';
    function draw() {
      var l = DB.tareas.filter(function (t) { return inScope(t.agente) && (st.ver === 'pend' ? !t.hecha : st.ver === 'hechas' ? t.hecha : st.ver === 'hoy' ? !t.hecha && t.vence <= HOYS : true); }).sort(function (a, b) { return a.vence < b.vence ? -1 : 1; });
      $('#lista').innerHTML = l.length ? l.map(tareaItem).join('') : '<div class="empty">No hay tareas</div>';
    }
    $('#ver').onchange = function () { st.ver = this.value; draw(); };
    bindTareas(c);
    $('#nueva').onclick = function () {
      modal('Nueva tarea', '<form class="f"><div><label>Tarea</label><input name="txt" required></div><div class="row r3"><div><label>Vence</label><input type="date" name="vence" value="' + addDays(HOYS, 1) + '"></div><div><label>Prioridad</label><select name="pri"><option>Media</option><option>Alta</option><option>Baja</option></select></div><div><label>Agente</label><select name="agente">' + agentOptions(USER.agente) + '</select></div></div></form>', {
        onOk: function (bg) { DB.tareas.push({ id: uid('t'), agente: fval(bg, 'agente'), texto: fval(bg, 'txt'), ref: null, vence: fval(bg, 'vence'), hecha: false, prioridad: fval(bg, 'pri') }); save(); renderNav(); draw(); toast('Tarea creada'); }
      });
    };
    draw();
  };

  // ---------- AGENTES ----------
  P.agentes = function (c) {
    if (!isManager()) { location.hash = '#/agente/' + USER.agente; return; }
    var st = { q: '', plan: '' };
    c.innerHTML = '<div class="ph"><div><h1>Agentes</h1><div class="sub">' + scopeAgentIds().length + ' agentes en tu vista</div></div><div class="acts"><button class="btn" id="alta">+ Alta de agente</button></div></div>' +
      '<div class="toolbar"><input type="search" id="fq" placeholder="Buscar agente…"><select id="fplan"><option value="">Todos los planes</option><option value="base">Base 70 %</option><option value="pro">Pro 85 %</option><option value="top">Top 100 %</option></select><span class="count" id="cnt"></span></div><div class="card" id="tbl"></div>';
    var L = {}; function liq(id) { return L[id] || (L[id] = liquidacion(id, ANIO)); }
    var T = table($('#tbl'), {
      rows: function () { var qq = norm(st.q); return agentes().filter(function (a) { return inScope(a.id) && (!st.plan || planDe(a.id) === st.plan) && (!qq || norm(a.nombre + ' ' + a.apellidos + ' ' + a.ciudad).indexOf(qq) >= 0); }); },
      sort: 'bruto', asc: false, count: function (n) { $('#cnt').textContent = n + ' agentes'; }, href: function (a) { return '#/agente/' + a.id; },
      cols: [
        { k: 'nombre', t: 'Agente', v: function (a) { return a.nombre + a.apellidos; }, r: function (a) { return '<span class="who">' + av(a) + '<span><b>' + esc(a.nombre + ' ' + a.apellidos) + '</b><br><span class="small muted">' + esc(a.nivel) + '</span></span></span>'; } },
        { k: 'delegacion', t: 'Delegación', v: function (a) { return del(a.delegacion).nombre; }, r: function (a) { return esc(del(a.delegacion).nombre); } },
        { k: 'plan', t: 'Plan', v: function (a) { return planDe(a.id); }, r: function (a) { var p = planDe(a.id); return '<span class="badge ' + (p === 'top' ? 'b-dark' : p === 'pro' ? 'b-acc' : '') + '">' + PLANES[p].n + ' ' + Math.round(PLANES[p].pct * 100) + ' %</span>'; } },
        { k: 'cartera', t: 'Cartera', cls: 'right', v: function (a) { return allInm().filter(function (p) { return p.agente === a.id && p.estado === 'Disponible'; }).length; }, r: function (a) { return allInm().filter(function (p) { return p.agente === a.id && p.estado === 'Disponible'; }).length; } },
        { k: 'ops', t: 'Ops. ' + ANIO, cls: 'right', v: function (a) { return liq(a.id).n; }, r: function (a) { return num(Math.round(liq(a.id).n * 10) / 10); } },
        { k: 'bruto', t: 'Honorarios', cls: 'right nowrap', v: function (a) { return liq(a.id).bruto; }, r: function (a) { return eur(liq(a.id).bruto); } },
        { k: 'neto', t: 'Neto agente', cls: 'right nowrap', v: function (a) { return liq(a.id).neto; }, r: function (a) { return eur(liq(a.id).neto); } },
        { k: 'red', t: 'Ingreso red', cls: 'right nowrap', v: function (a) { return liq(a.id).red; }, r: function (a) { return '<b>' + eur(liq(a.id).red) + '</b>'; } },
        { k: 'valoracion', t: 'Valoración', cls: 'right', r: function (a) { return '★ ' + (a.valoracion || 0).toFixed(1); } }
      ]
    });
    var deb; $('#fq').oninput = function () { clearTimeout(deb); var v = this.value; deb = setTimeout(function () { st.q = v; T.draw(); }, 200); };
    $('#fplan').onchange = function () { st.plan = this.value; T.draw(); };
    $('#alta').onclick = function () {
      var dels = USER.rol === 'direccion' ? W.delegaciones : [del(USER.delegacion)];
      modal('Alta de agente', '<form class="f"><div class="row"><div><label>Nombre</label><input name="nombre" required></div><div><label>Apellidos</label><input name="apellidos" required></div></div><div class="row"><div><label>Teléfono</label><input name="tel" required></div><div><label>Email corporativo</label><input name="email" placeholder="nombre.apellido@alboreda.com"></div></div>' +
        '<div class="row r3"><div><label>Delegación</label><select name="del">' + dels.map(function (d) { return '<option value="' + d.id + '">' + esc(d.nombre) + '</option>'; }).join('') + '</select></div><div><label>Plan</label><select name="plan"><option value="base">Base 70 %</option><option value="pro">Pro 85 %</option><option value="top">Top 100 %</option></select></div><div><label>Nivel</label><select name="nivel"><option>Agente</option><option>Agente senior</option><option>Team leader</option></select></div></div>' +
        '<div class="cbs"><label><input type="checkbox" checked> Enviar contrato de colaboración para firma digital</label><label><input type="checkbox" checked> Crear acceso al CRM y página de agente</label><label><input type="checkbox" checked> Inscribir en el onboarding de 30 días</label></div></form>', {
        wide: true, okText: 'Dar de alta', onOk: function (bg) {
          var d = del(fval(bg, 'del')), n = fval(bg, 'nombre'), a1 = fval(bg, 'apellidos');
          var a = { id: uid('ag'), slug: '', nombre: n, apellidos: a1, nombreCompleto: n + ' ' + a1.split(' ')[0], iniciales: (n[0] + a1[0]).toUpperCase(), color: '#2f6fdb', delegacion: d.id, ciudad: d.ciudad, nivel: fval(bg, 'nivel'), especialidades: [], idiomas: ['Español'], anios: 0, ventas12m: 0, valoracion: 0, resenas: 0, tel: fval(bg, 'tel'), email: fval(bg, 'email'), bio: '', alta: +ANIO, verificado: false, activos: 0 };
          DB.altas.push(a); DB.planes[a.id] = fval(bg, 'plan'); DB.usuarios.push({ id: 'u-' + a.id, nombre: n + ' ' + a1, rol: 'agente', agente: a.id, delegacion: d.id, iniciales: a.iniciales, color: a.color });
          log('Red', 'Alta de agente ' + n + ' ' + a1); inv(); save(); refreshScope(); toast('Agente dado de alta'); location.hash = '#/agente/' + a.id;
        }
      });
    };
  };

  P.agente = function (c, q, id) {
    var a = ag(id);
    if (!a || !inScope(a.id)) { c.innerHTML = '<div class="empty card">Agente no encontrado o fuera de tu ámbito.</div>'; return; }
    var lq = liquidacion(a.id, ANIO), d = del(a.delegacion);
    var cart = allInm().filter(function (p) { return p.agente === a.id && (p.estado === 'Disponible' || p.estado === 'Reservado' || p.estado === 'Captación'); });
    var porMes = MESES.map(function (m, i) { return liquidacion(a.id, ANIO + '-' + String(i + 1).padStart(2, '0')); });
    var mx = Math.max.apply(null, porMes.map(function (x) { return x.bruto; })) || 1;
    c.innerHTML = '<div class="ph">' + (isManager() ? '<a class="btn ghost sm" href="#/agentes">← Agentes</a>' : '') + av(a, 'xl') + '<div><h1>' + esc(a.nombre + ' ' + a.apellidos) + '</h1><div class="sub">' + esc(a.nivel) + ' · ' + esc(d.nombre) + ' · en la red desde ' + a.alta + ' · ' + esc(a.tel) + ' · ' + esc(a.email) + '</div></div><div class="acts">' + (a.slug ? '<a class="btn ghost" target="_blank" href="' + a.url + '">Perfil público ↗</a>' : '') + (USER.rol === 'direccion' || (USER.rol === 'director' && a.delegacion === USER.delegacion) ? '<select id="plan" class="btn ghost" style="font-weight:600">' + Object.keys(PLANES).map(function (k) { return '<option value="' + k + '"' + (k === planDe(a.id) ? ' selected' : '') + '>Plan ' + PLANES[k].n + ' ' + Math.round(PLANES[k].pct * 100) + ' %</option>'; }).join('') + '</select>' : '<span class="badge b-acc" style="font-size:13px;padding:6px 12px">Plan ' + lq.plan + ' ' + Math.round(lq.pct * 100) + ' %</span>') + '</div></div>' +
      '<div class="grid g4" style="margin-bottom:16px"><div class="kpi"><div class="lb">Cartera activa</div><div class="v">' + cart.length + '</div><div class="d">' + cart.filter(function (p) { return p.exclusiva; }).length + ' en exclusiva</div></div><div class="kpi"><div class="lb">Operaciones ' + ANIO + '</div><div class="v">' + num(Math.round(lq.n * 10) / 10) + '</div><div class="d">Las colaboraciones cuentan 0,5</div></div><div class="kpi"><div class="lb">Honorarios generados</div><div class="v">' + eur(lq.bruto) + '</div><div class="d">' + ANIO + ' hasta hoy</div></div><div class="kpi"><div class="lb">Neto para el agente</div><div class="v" style="color:var(--ok)">' + eur(lq.neto) + '</div><div class="d">tras plan, cuotas y fees</div></div></div>' +
      '<div class="grid g-main"><div class="card"><div class="hd"><h3>Honorarios por mes</h3><div class="acts"><a class="btn ghost sm" href="#/comisiones?ag=' + a.id + '">Liquidaciones</a></div></div><div class="bd"><div class="bars">' + porMes.map(function (x, i) { return '<div class="b' + (i === HOY.getMonth() ? ' cur' : '') + '"><em>' + (x.bruto ? Math.round(x.bruto / 1000) + 'k' : '') + '</em><i style="height:' + Math.round(x.bruto / mx * 100) + '%"></i><span>' + MESES[i] + '</span></div>'; }).join('') + '</div></div></div>' +
      '<div class="card"><div class="hd"><h3>Ficha</h3></div><div class="bd"><dl class="dl"><dt>Especialidades</dt><dd>' + esc((a.especialidades || []).join(', ') || '—') + '</dd><dt>Idiomas</dt><dd>' + esc((a.idiomas || []).join(', ')) + '</dd><dt>Experiencia</dt><dd>' + a.anios + ' años</dd><dt>Valoración</dt><dd>★ ' + (a.valoracion || 0).toFixed(1) + ' (' + (a.resenas || 0) + ' reseñas)</dd><dt>Verificado</dt><dd>' + (a.verificado ? 'Sí' : 'Pendiente') + '</dd></dl></div></div></div>' +
      '<div class="card" style="margin-top:16px"><div class="hd"><h3>Cartera (' + cart.length + ')</h3></div><div class="bd np list">' + (cart.length ? cart.map(function (p) { return '<a class="it" href="#/inmueble/' + p.ref + '"><img src="' + img(p.fotos[0], 160) + '" style="width:54px;height:40px;object-fit:cover;border-radius:6px"><div class="m"><b>' + p.ref + ' · ' + esc(p.titulo) + '</b><span>' + eur(p.precio) + ' · captado ' + fdate(p.captado) + '</span></div>' + badge(p.estado) + '</a>'; }).join('') : '<div class="empty">Sin inmuebles en cartera</div>') + '</div></div>';
    if ($('#plan')) $('#plan').onchange = function () { DB.planes[a.id] = this.value; log('Red', 'Plan de ' + a.nombre + ' → ' + this.value); save(); toast('Plan actualizado'); route(); };
  };

  // ---------- DELEGACIONES ----------
  P.delegaciones = function (c) {
    if (!isManager()) { location.hash = '#/panel'; return; }
    var dels = USER.rol === 'direccion' ? W.delegaciones : [del(USER.delegacion)];
    c.innerHTML = '<div class="ph"><div><h1>Delegaciones</h1><div class="sub">Resultados ' + ANIO + ' por delegación</div></div></div><div class="grid g3">' + dels.map(function (d) {
      var ids = agentes().filter(function (a) { return a.delegacion === d.id; }).map(function (a) { return a.id; });
      var br = 0, red = 0, n = 0; ids.forEach(function (id) { var l = liquidacion(id, ANIO); br += l.bruto; red += l.red; n += l.n; });
      var cart = allInm().filter(function (p) { return ids.indexOf(p.agente) >= 0 && p.estado === 'Disponible'; }).length;
      var dir = ag(ids[0]);
      return '<div class="card"><div class="hd"><h3>' + esc(d.nombre) + '</h3>' + (d.sede ? '<span class="badge b-acc">Sede</span>' : '') + '</div><div class="bd"><p class="small muted" style="margin:0 0 12px">' + esc(d.direccion) + ' · ' + d.tel + '<br>Cubre: ' + esc(d.ciudades.join(', ')) + '</p>' +
        '<div class="grid g2" style="gap:10px"><div><div class="small muted">Agentes</div><b style="font-size:20px">' + ids.length + '</b></div><div><div class="small muted">Cartera</div><b style="font-size:20px">' + cart + '</b></div><div><div class="small muted">Operaciones</div><b style="font-size:20px">' + num(Math.round(n)) + '</b></div><div><div class="small muted">Honorarios</div><b style="font-size:20px">' + Math.round(br / 1000) + 'k €</b></div></div>' +
        '<p style="margin:14px 0 0" class="small">Ingreso red: <b>' + eur(red) + '</b></p><div style="display:flex;align-items:center;gap:8px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">' + av(dir, 'sm') + '<span class="small">Dirige <b>' + esc(dir.nombre + ' ' + dir.apellidos) + '</b></span></div>' +
        (USER.rol === 'direccion' ? '<button class="btn ghost sm" style="margin-top:12px" data-scope="' + d.id + '">Ver solo esta delegación</button>' : '') + '</div></div>';
    }).join('') + '</div>';
    c.onclick = function (e) { var b = e.target.closest('[data-scope]'); if (!b) return; localStorage.setItem(SKEY, b.dataset.scope); renderShell(); refreshScope(); location.hash = '#/panel'; route(); };
  };

  // ---------- COMISIONES ----------
  P.comisiones = function (c, q) {
    var mes = q.mes || (HOY.getMonth() ? ANIO + '-' + String(HOY.getMonth()).padStart(2, '0') : HOYS.slice(0, 7));
    var meses = []; for (var i = 0; i <= HOY.getMonth(); i++) meses.push(ANIO + '-' + String(i + 1).padStart(2, '0'));
    var ids = q.ag && inScope(q.ag) ? [q.ag] : scopeAgentIds();
    var rows = ids.map(function (id) { return Object.assign({ id: id }, liquidacion(id, mes)); }).filter(function (r) { return r.n > 0 || USER.rol === 'agente' || PLANES[planDe(r.id)].cuota > 0; });
    var tot = rows.reduce(function (s, r) { s.bruto += r.bruto; s.neto += r.neto; s.red += r.red; s.n += r.n; return s; }, { bruto: 0, neto: 0, red: 0, n: 0 });
    var opsMes = DB.operaciones.filter(function (o) { return o.fase === 'Cerrada' && o.fecha.indexOf(mes) === 0 && ids.some(function (id) { return shareOf(o, id) > 0; }); });
    var liquidadas = opsMes.length && opsMes.every(function (o) { return o.liquidada; });
    c.innerHTML = '<div class="ph"><div><h1>' + (USER.rol === 'agente' ? 'Mis liquidaciones' : 'Comisiones y liquidaciones') + '</h1><div class="sub">' + MESES_L[+mes.slice(5) - 1] + ' ' + ANIO + (ids.length === 1 && isManager() ? ' · ' + esc(ag(ids[0]).nombre + ' ' + ag(ids[0]).apellidos) : '') + '</div></div><div class="acts"><select id="mes" class="btn ghost" style="font-weight:600">' + meses.map(function (m) { return '<option value="' + m + '"' + (m === mes ? ' selected' : '') + '>' + MESES_L[+m.slice(5) - 1] + ' ' + ANIO + '</option>'; }).reverse().join('') + '</select><button class="btn ghost" id="exp">Exportar CSV</button>' + (USER.rol === 'direccion' ? '<button class="btn" id="liq"' + (liquidadas || !opsMes.length ? ' disabled' : '') + '>' + (liquidadas ? '✓ Liquidado' : 'Marcar mes como liquidado') + '</button>' : '') + '</div></div>' +
      '<div class="grid g4" style="margin-bottom:16px"><div class="kpi"><div class="lb">Operaciones cerradas</div><div class="v">' + num(Math.round(tot.n * 10) / 10) + '</div></div><div class="kpi"><div class="lb">Honorarios generados</div><div class="v">' + eur(tot.bruto) + '</div></div><div class="kpi"><div class="lb">' + (USER.rol === 'agente' ? 'Tu neto' : 'A pagar a agentes') + '</div><div class="v" style="color:var(--ok)">' + eur(tot.neto) + '</div></div><div class="kpi"><div class="lb">' + (USER.rol === 'agente' ? 'Aportación a la red' : 'Ingreso de la red') + '</div><div class="v">' + eur(tot.red) + '</div></div></div>' +
      '<div class="card" id="tbl"></div>' +
      '<div class="card" style="margin-top:16px"><div class="hd"><h3>Operaciones del mes (' + opsMes.length + ')</h3></div><div class="bd np list">' + (opsMes.length ? opsMes.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).map(function (o) { return '<div class="it"><div class="m"><b>' + esc(o.titulo) + '</b><span>' + fdate(o.fecha) + ' · ' + (o.op === 'venta' ? 'Venta' : 'Alquiler') + ' ' + eur(o.precio) + ' · captador ' + esc(ag(o.captador).nombre) + (o.vendedor !== o.captador ? ' · vendedor ' + esc(ag(o.vendedor).nombre) + ' (50/50)' : '') + '</span></div><b class="mono">' + eur(o.honorarios) + '</b>' + (o.liquidada ? '<span class="badge b-ok">Liquidada</span>' : '<span class="badge b-amber">Pendiente</span>') + '</div>'; }).join('') : '<div class="empty">Sin operaciones cerradas este mes</div>') + '</div></div>' +
      '<p class="small muted">Reglas: Base 70 % sin cuota · Pro 85 % con 149 €/mes · Top 100 % con 349 €/mes y 450 € por operación. En colaboraciones entre agentes los honorarios se reparten 50/50 antes de aplicar el plan.</p>';
    table($('#tbl'), {
      rows: function () { return rows; }, sort: 'bruto', asc: false, per: 100, href: function (r) { return '#/agente/' + r.id; },
      cols: [
        { k: 'id', t: 'Agente', v: function (r) { return ag(r.id).nombre; }, r: function (r) { return who(r.id); } },
        { k: 'plan', t: 'Plan', r: function (r) { return r.plan + ' ' + Math.round(r.pct * 100) + ' %'; } },
        { k: 'n', t: 'Ops.', cls: 'right', r: function (r) { return num(Math.round(r.n * 10) / 10); } },
        { k: 'bruto', t: 'Honorarios', cls: 'right nowrap', r: function (r) { return eur(r.bruto); } },
        { k: 'cuota', t: 'Cuota', cls: 'right nowrap', r: function (r) { return r.cuota ? '−' + eur(r.cuota) : '—'; } },
        { k: 'fees', t: 'Fee ops.', cls: 'right nowrap', r: function (r) { return r.fees ? '−' + eur(r.fees) : '—'; } },
        { k: 'neto', t: 'Neto agente', cls: 'right nowrap', r: function (r) { return '<b style="color:' + (r.neto < 0 ? 'var(--red)' : 'var(--ok)') + '">' + eur(r.neto) + '</b>'; } },
        { k: 'red', t: 'Red', cls: 'right nowrap', r: function (r) { return eur(r.red); } }
      ]
    });
    $('#mes').onchange = function () { location.hash = '#/comisiones?mes=' + this.value + (q.ag ? '&ag=' + q.ag : ''); };
    $('#exp').onclick = function () { csv('liquidacion-' + mes + '.csv', [['Agente', 'Delegación', 'Plan', 'Operaciones', 'Honorarios', 'Cuota', 'Fee operaciones', 'Neto agente', 'Ingreso red']].concat(rows.map(function (r) { var a = ag(r.id); return [a.nombre + ' ' + a.apellidos, del(a.delegacion).nombre, r.plan, r.n, Math.round(r.bruto), r.cuota, r.fees, Math.round(r.neto), Math.round(r.red)]; }))); };
    if ($('#liq')) $('#liq').onclick = function () { opsMes.forEach(function (o) { o.liquidada = true; }); log('Comisiones', 'Liquidado ' + mes); save(); toast('Mes marcado como liquidado'); route(); };
  };

  // ---------- AJUSTES ----------
  P.ajustes = function (c) {
    c.innerHTML = '<div class="ph"><div><h1>Ajustes</h1></div></div><div class="grid g2"><div class="card"><div class="hd"><h3>Tu sesión</h3></div><div class="bd"><dl class="dl"><dt>Usuario</dt><dd>' + esc(USER.nombre) + '</dd><dt>Rol</dt><dd>' + USER.rol + '</dd><dt>Delegación</dt><dd>' + (USER.delegacion ? esc(del(USER.delegacion).nombre) : 'Todas') + '</dd></dl><button class="btn ghost" style="margin-top:14px" id="logout">Cambiar de usuario</button></div></div>' +
      '<div class="card"><div class="hd"><h3>Datos de demostración</h3></div><div class="bd"><p class="muted" style="margin-top:0">Todo lo que cambias se guarda en este navegador. Puedes exportarlo o volver al estado inicial.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="export">Exportar JSON</button><button class="btn danger" id="reset">Restablecer datos</button></div></div></div>' +
      '<div class="card" style="grid-column:1/-1"><div class="hd"><h3>Actividad reciente</h3></div><div class="bd np list">' + (DB.historial.length ? DB.historial.slice(0, 30).map(function (h) { return '<div class="it"><div class="m"><b>' + esc(h.tipo) + ' · ' + esc(h.texto) + '</b><span>' + esc(h.usuario) + ' · ' + fdt(h.fecha) + '</span></div>' + (h.ref ? '<a class="btn ghost sm" href="#/inmueble/' + h.ref + '">' + h.ref + '</a>' : '') + '</div>'; }).join('') : '<div class="empty">Aún no has hecho cambios</div>') + '</div></div></div>';
    $('#logout').onclick = function () { localStorage.removeItem(UKEY); localStorage.removeItem(SKEY); location.hash = ''; boot(); };
    $('#export').onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' })); a.download = 'alboreda-crm.json'; a.click(); };
    $('#reset').onclick = function () { modal('Restablecer datos', '<p>Se perderán todos los cambios hechos en este navegador y se cargarán los datos de demostración iniciales.</p>', { okText: 'Restablecer', onOk: function () { localStorage.removeItem(KEY); load(); inv(); refreshScope(); toast('Datos restablecidos'); route(); } }); };
  };

  // ================= Router =================
  function parse() {
    var h = location.hash.slice(2) || 'panel', qi = h.indexOf('?'), q = {};
    if (qi >= 0) { new URLSearchParams(h.slice(qi + 1)).forEach(function (v, k) { q[k] = v; }); h = h.slice(0, qi); }
    var parts = h.split('/'); return { page: parts[0], id: decodeURIComponent(parts.slice(1).join('/')), q: q };
  }
  function route() {
    if (!USER) return;
    var r = parse(), c = $('#content');
    $$('.modal-bg').forEach(function (m) { m.remove(); });
    $('.sidebar').classList.remove('open');
    renderNav();
    var fn = P[r.page] || P.panel;
    c.onclick = null;
    var fresh = c.cloneNode(false); c.parentNode.replaceChild(fresh, c); c = fresh;
    fn(c, r.q, r.id);
    document.title = (($('h1', c) || {}).textContent || 'CRM') + ' · Alboreda CRM';
    window.scrollTo(0, 0);
  }
  function boot() {
    load();
    var uid0 = localStorage.getItem(UKEY);
    USER = DB.usuarios.filter(function (u) { return u.id === uid0; })[0] || null;
    if (!USER) { renderLogin(); return; }
    refreshScope(); renderShell(); route();
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('DOMContentLoaded', boot);
})();
