/* Alboreda CRM — semilla de datos de demostración (ficticios).
   Se apoya en ../assets/data.js (agentes, delegaciones, inmuebles de la web). */
(function () {
  'use strict';
  var W = window.ALBOREDA;

  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var rnd = mulberry32(777);
  function ri(a, b) { return Math.floor(rnd() * (b - a + 1)) + a; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function chance(p) { return rnd() < p; }
  var HOY = new Date(2026, 11, 2, 9, 0, 0);
  function dia(offset) { var d = new Date(HOY.getTime() + offset * 86400000); return d.toISOString().slice(0, 10); }

  var NOM = ['José', 'María', 'Antonio', 'Carmen', 'Manuel', 'Josefa', 'Francisco', 'Isabel', 'David', 'Ana', 'Juan', 'Laura', 'Javier', 'Cristina', 'Luis', 'Marta', 'Carlos', 'Lucía', 'Pedro', 'Elena', 'Miguel', 'Raquel', 'Ángel', 'Rosa', 'Rafael', 'Pilar', 'Alberto', 'Sonia', 'Enrique', 'Beatriz', 'Ramón', 'Nuria', 'Xosé', 'Uxía', 'Iván', 'Noelia', 'Óscar', 'Patricia', 'Andrés', 'Mónica'];
  var APE = ['García', 'Fernández', 'González', 'Rodríguez', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz', 'Hernández', 'Díaz', 'Moreno', 'Álvarez', 'Romero', 'Alonso', 'Gutiérrez', 'Navarro', 'Vázquez', 'Castro', 'Rey', 'Otero', 'Pena', 'Varela', 'Rivas', 'Lorenzo', 'Pazos', 'Couto', 'Mosquera', 'Calvo'];
  function persona() { var n = pick(NOM), a1 = pick(APE), a2 = pick(APE); return { nombre: n, apellidos: a1 + ' ' + a2 }; }
  function tel() { return '6' + ri(10, 99) + ' ' + ri(100, 999) + ' ' + ri(100, 999); }
  function mail(p) { return (p.nombre[0] + p.apellidos.split(' ')[0]).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + ri(1, 99) + '@ejemplo.com'; }

  var agentes = W.agentes;
  var delDe = {}; agentes.forEach(function (a) { delDe[a.id] = a.delegacion; });
  function agentesDeDel(d) { return agentes.filter(function (a) { return a.delegacion === d; }); }

  // ---------- Usuarios demo ----------
  var usuarios = [
    { id: 'u-dir', nombre: 'Dirección de red', rol: 'direccion', agente: null, delegacion: null, iniciales: 'DR', color: '#0d1626' }
  ];
  W.delegaciones.forEach(function (d) {
    var dir = agentes.filter(function (a) { return a.delegacion === d.id && /Director/.test(a.nivel); })[0];
    if (dir) usuarios.push({ id: 'u-' + dir.id, nombre: dir.nombre + ' ' + dir.apellidos, rol: 'director', agente: dir.id, delegacion: d.id, iniciales: dir.iniciales, color: dir.color });
  });
  agentes.filter(function (a) { return !/Director/.test(a.nivel); }).forEach(function (a) {
    usuarios.push({ id: 'u-' + a.id, nombre: a.nombre + ' ' + a.apellidos, rol: 'agente', agente: a.id, delegacion: a.delegacion, iniciales: a.iniciales, color: a.color });
  });

  // ---------- Planes ----------
  var planes = {};
  agentes.forEach(function (a) { planes[a.id] = /Director/.test(a.nivel) ? 'top' : a.nivel === 'Team leader' ? pick(['pro', 'top']) : pick(['base', 'base', 'pro', 'pro', 'pro', 'top']); });

  // ---------- Contactos ----------
  var contactos = [], cid = 1;
  function nuevoContacto(tipo, agente, extra) {
    var p = persona();
    var c = { id: 'c' + (cid++), nombre: p.nombre, apellidos: p.apellidos, tel: tel(), email: mail(p), tipo: tipo, agente: agente, origen: pick(['Web Alboreda', 'Web Alboreda', 'Portal', 'Teléfono', 'Recomendación', 'Cartel', 'Redes sociales']), creado: dia(-ri(1, 300)), notas: '', etiquetas: [] };
    for (var k in extra) c[k] = extra[k];
    contactos.push(c); return c;
  }

  // ---------- Inmuebles (extensión CRM) ----------
  var inmuebles = {};
  W.inmuebles.forEach(function (p) {
    var prop = nuevoContacto('Propietario', p.agente, {});
    inmuebles[p.ref] = {
      estado: p.estado === 'Disponible' ? 'Disponible' : p.estado, propietario: prop.id, captado: dia(-ri(5, 200)), honorarios: p.op === 'alquiler' ? 100 : pick([3, 3.5, 4, 4, 5]),
      honorariosTipo: p.op === 'alquiler' ? 'mensualidad' : 'porcentaje',
      precioMinimo: p.op === 'venta' ? Math.round(p.precio * (0.9 + rnd() * 0.07) / 1000) * 1000 : p.precio,
      publicado: true, portales: chance(0.8), visitas: ri(0, 24), consultas: ri(0, 60), llaves: chance(0.6), notas: ''
    };
  });

  // ---------- Demandas ----------
  var demandas = [], did = 1;
  var compradores = [];
  W.delegaciones.forEach(function (d) {
    var ags = agentesDeDel(d.id);
    var n = Math.round(d.inmuebles * 0.8) + 4;
    for (var i = 0; i < n; i++) {
      var ag = pick(ags);
      var op = chance(0.78) ? 'venta' : 'alquiler';
      var c = nuevoContacto(op === 'venta' ? pick(['Comprador', 'Comprador', 'Inversor']) : 'Inquilino', ag.id, {});
      compradores.push(c);
      var ciudad = pick(d.ciudades);
      var tipos = pick([['Piso'], ['Piso', 'Ático', 'Dúplex'], ['Casa', 'Chalet'], ['Piso', 'Casa'], ['Chalet', 'Adosado'], ['Local'], ['Piso', 'Estudio']]);
      var ref = W.inmuebles.filter(function (p) { return p.ciudad === ciudad && p.op === op && tipos.indexOf(p.tipo) >= 0; });
      var base = ref.length ? pick(ref).precio : (op === 'venta' ? 200000 : 800);
      demandas.push({
        id: 'd' + (did++), contacto: c.id, agente: ag.id, op: op, tipos: tipos, ciudad: ciudad,
        precioMax: op === 'venta' ? Math.round(base * (1 + rnd() * 0.35) / 5000) * 5000 : Math.round(base * (1 + rnd() * 0.3) / 50) * 50,
        habMin: tipos[0] === 'Local' ? 0 : ri(1, 4), m2Min: pick([0, 0, 60, 80, 100]),
        extras: chance(0.3) ? [pick(['garaje', 'ascensor', 'terraza', 'trastero'])] : [],
        financiacion: op === 'venta' ? pick(['Hipoteca aprobada', 'Necesita hipoteca', 'Fondos propios', 'Pendiente de vender']) : '—',
        estado: chance(0.85) ? 'Activa' : 'Pausada', creada: c.creado, enviados: []
      });
    }
  });

  // ---------- Leads ----------
  var leads = [], lid = 1;
  var MSG = ['Me interesa este inmueble, ¿se puede visitar esta semana?', '¿Sigue disponible? ¿Admiten mascotas?', 'Quería saber si el precio es negociable.', 'Busco algo parecido pero con garaje.', 'Quiero vender mi piso y me gustaría una valoración.', '¿Cuáles son los gastos de comunidad?', 'Necesito información sobre la hipoteca.', 'Estoy interesado en unirme como agente.'];
  for (var l = 0; l < 70; l++) {
    var p = pick(W.inmuebles);
    var tipoLead = chance(0.12) ? 'Valoración' : chance(0.05) ? 'Candidato agente' : 'Consulta inmueble';
    var pers = persona();
    var horas = ri(0, 24 * 21);
    var fecha = new Date(HOY.getTime() - horas * 3600000);
    leads.push({
      id: 'l' + (lid++), nombre: pers.nombre + ' ' + pers.apellidos, tel: tel(), email: mail(pers),
      tipo: tipoLead, ref: tipoLead === 'Consulta inmueble' ? p.ref : null, ciudad: p.ciudad,
      agente: tipoLead === 'Candidato agente' ? null : p.agente, origen: pick(['Web Alboreda', 'Web Alboreda', 'Idealista', 'Fotocasa', 'Habitaclia', 'Teléfono']),
      mensaje: tipoLead === 'Valoración' ? MSG[4] : tipoLead === 'Candidato agente' ? MSG[7] : pick(MSG.slice(0, 4).concat(MSG.slice(5, 7))),
      fecha: fecha.toISOString().slice(0, 16), estado: horas < 30 ? 'Nuevo' : pick(['Contactado', 'Contactado', 'Cualificado', 'Convertido', 'Descartado'])
    });
  }
  leads.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });

  // ---------- Agenda ----------
  var eventos = [], eid = 1;
  var TIPOS_EV = [['Visita', 0.5], ['Captación', 0.15], ['Llamada', 0.15], ['Firma arras', 0.07], ['Notaría', 0.05], ['Reunión', 0.08]];
  function tipoEv() { var r = rnd(); for (var i = 0; i < TIPOS_EV.length; i++) { r -= TIPOS_EV[i][1]; if (r <= 0) return TIPOS_EV[i][0]; } return 'Visita'; }
  agentes.forEach(function (a) {
    var props = W.inmuebles.filter(function (p) { return p.agente === a.id; });
    var compr = compradores.filter(function (c) { return c.agente === a.id; });
    for (var off = -10; off <= 14; off++) {
      var dd = new Date(HOY.getTime() + off * 86400000); if (dd.getDay() === 0) continue;
      var n = dd.getDay() === 6 ? ri(0, 1) : ri(0, 3);
      for (var k = 0; k < n; k++) {
        var t = tipoEv(); var p = props.length ? pick(props) : null; var c = compr.length ? pick(compr) : null;
        var h = ri(9, 19);
        eventos.push({
          id: 'e' + (eid++), agente: a.id, tipo: t, fecha: dia(off), hora: (h < 10 ? '0' : '') + h + ':' + pick(['00', '30']), duracion: t === 'Notaría' ? 90 : t === 'Llamada' ? 15 : 45,
          ref: (t === 'Llamada' || t === 'Reunión') ? null : (p && p.ref), contacto: c && t !== 'Captación' && t !== 'Reunión' ? c.id : null,
          titulo: t === 'Captación' ? 'Captación en ' + (p ? p.zona : a.ciudad) : t === 'Reunión' ? pick(['Reunión de delegación', 'Formación Academia', 'Mentoring']) : t,
          hecho: off < 0 ? chance(0.9) : false, resultado: off < 0 && t === 'Visita' ? pick(['Le gusta, segunda visita', 'No encaja por precio', 'Pide más fotos', 'Hará oferta', 'Descartado']) : ''
        });
      }
    }
  });

  // ---------- Operaciones ----------
  var FASES = ['Oferta', 'Arras', 'Notaría', 'Cerrada'];
  var operaciones = [], oid = 1;
  // cerradas 2026 (históricas)
  agentes.forEach(function (a) {
    var n = Math.max(1, Math.round(a.ventas12m * 0.32));
    for (var i = 0; i < n; i++) {
      var plantilla = pick(W.inmuebles.filter(function (p) { return delDe[p.agente] === a.delegacion; }));
      var op = chance(0.8) ? 'venta' : 'alquiler';
      var precio = op === 'venta' ? Math.round(plantilla.precio * (0.85 + rnd() * 0.3) / 1000) * 1000 : Math.max(450, Math.round(plantilla.precio / 400) * 10);
      if (op === 'alquiler' && plantilla.op === 'alquiler') precio = plantilla.precio;
      var pct = op === 'venta' ? pick([3, 3.5, 4, 4, 5]) : 0;
      var hon = op === 'venta' ? Math.round(precio * pct / 100) : precio;
      var colab = chance(0.22);
      var otro = colab ? pick(agentes.filter(function (x) { return x.id !== a.id; })) : null;
      var m = ri(0, 10);
      operaciones.push({
        id: 'o' + (oid++), titulo: plantilla.tipo + ' en ' + plantilla.zona + ', ' + plantilla.ciudad, ref: null, op: op, precio: precio,
        honorarios: hon, captador: a.id, vendedor: otro ? otro.id : a.id, fase: 'Cerrada',
        fecha: '2026-' + String(m + 1).padStart(2, '0') + '-' + String(ri(1, 28)).padStart(2, '0'), comprador: null, liquidada: m < 10
      });
    }
  });
  // en curso sobre inmuebles actuales
  var enCurso = W.inmuebles.filter(function () { return chance(0.07); });
  enCurso.forEach(function (p) {
    var fase = pick(['Oferta', 'Oferta', 'Arras', 'Arras', 'Notaría']);
    var c = pick(compradores.filter(function (x) { return delDe[x.agente] === delDe[p.agente]; }) || compradores);
    var precio = p.op === 'venta' ? Math.round(p.precio * (0.93 + rnd() * 0.06) / 1000) * 1000 : p.precio;
    var hon = p.op === 'venta' ? Math.round(precio * inmuebles[p.ref].honorarios / 100) : precio;
    operaciones.push({ id: 'o' + (oid++), titulo: p.titulo, ref: p.ref, op: p.op, precio: precio, honorarios: hon, captador: p.agente, vendedor: c ? c.agente : p.agente, fase: fase, fecha: dia(-ri(0, 25)), comprador: c ? c.id : null, liquidada: false });
    if (fase !== 'Oferta') inmuebles[p.ref].estado = 'Reservado';
  });

  // ---------- Tareas ----------
  var tareas = [], tid = 1;
  var TXT = ['Llamar a propietario para revisar precio', 'Subir fotos profesionales', 'Pedir nota simple', 'Renovar encargo de venta', 'Enviar cruces a compradores', 'Preparar contrato de arras', 'Solicitar certificado energético', 'Seguimiento tras visita', 'Pedir reseña al cliente', 'Actualizar descripción del anuncio'];
  agentes.forEach(function (a) {
    var props = W.inmuebles.filter(function (p) { return p.agente === a.id; });
    for (var i = 0; i < ri(2, 6); i++) tareas.push({ id: 't' + (tid++), agente: a.id, texto: pick(TXT), ref: props.length && chance(0.7) ? pick(props).ref : null, vence: dia(ri(-4, 10)), hecha: chance(0.2), prioridad: pick(['Alta', 'Media', 'Media', 'Baja']) });
  });

  window.CRM_SEED = {
    version: 5,
    usuarios: usuarios, planes: planes, contactos: contactos, inmuebles: inmuebles, demandas: demandas,
    leads: leads, eventos: eventos, operaciones: operaciones, tareas: tareas, hoy: HOY.toISOString(),
    altas: [], historial: []
  };
})();
