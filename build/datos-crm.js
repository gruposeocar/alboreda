#!/usr/bin/env node
/* Convierte el feed del CRM en los datos que lee la web.
   -------------------------------------------------------------------------
   Uso:
     node build/datos-crm.js                      lee CRM_FEED (variable de entorno)
     node build/datos-crm.js feed.json            lee un fichero de disco
     node build/datos-crm.js --demo               deja los datos de demostración

   Escribe assets/data.js con la misma forma que tenían los datos de
   demostración, para que build.js y assets/app.js no se enteren del cambio:
   los mismos nombres de campo y las mismas funciones.

   Dos diferencias con la demostración, y conviene saberlas:

   - Las fotos son direcciones completas del servidor de Inmovilla
     (fotos15.apinmo.com). Mientras dure ese contrato la web tira de ahí. El CRM
     ya guarda un hueco para la copia propia de cada foto: el día que se
     descarguen al servidor, se cambia aquí la función `img` y la web entera
     pasa a servirlas desde casa.
   - De los agentes solo se sabe el nombre, su delegación y cuántos inmuebles
     llevan. No hay reseñas, ni idiomas, ni años de experiencia: eso eran datos
     inventados de la demostración, y aquí van vacíos a propósito. */

'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DESTINO = path.join(ROOT, 'assets', 'data.js');
const arg = process.argv[2];

if (arg === '--demo') {
  console.log('Nada que hacer: assets/data.js se queda como está.');
  process.exit(0);
}

// ---------------------------------------------------------------- comunidades
const COMUNIDAD = {
  'A Coruña': 'Galicia', 'Lugo': 'Galicia', 'Ourense': 'Galicia', 'Pontevedra': 'Galicia'
};

const slugify = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const media = ns => ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : null;

// ---------------------------------------------------------------- lectura
async function feed() {
  if (arg && !arg.startsWith('--')) return JSON.parse(fs.readFileSync(arg, 'utf8'));
  const url = process.env.CRM_FEED;
  if (!url) {
    console.error('Falta CRM_FEED (la dirección del feed del CRM) o un fichero como argumento.');
    process.exit(1);
  }
  const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`El CRM devolvió ${r.status} al pedir el feed`);
  return r.json();
}

// ---------------------------------------------------------------- traducción
// Tipos a los que no les corresponde certificado energético.
const SIN_CERTIFICADO = ['Solar', 'Terreno urbano', 'Terreno rústico', 'Garaje', 'Trastero'];
// Estado de conservación tal y como se va a leer en la ficha. Inmovilla escribe
// «Reformar Parcialmente» con mayúscula en medio, y manda «Ninguno» cuando no
// sabe en qué estado está.
function conserva(v) {
  const t = String(v == null ? '' : v).trim();
  if (!t || /^(ninguno|no indicado|sin especificar|otros)$/i.test(t)) return '';
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

/* Las bandas de la ficha.
   -------------------------------------------------------------------------
   Un inmueble recién publicado sale como novedad, uno reservado lo dice
   mientras lo esté, y uno vendido, alquilado o traspasado sigue unos días a
   la vista —con el cartel cruzado y las fotos difuminadas— antes de
   desaparecer. Los días los pone dirección en el CRM y vienen en el feed.

   Cuando coinciden dos, manda la de más abajo en la lista: lo que ya está
   cerrado por encima de todo, y la exclusiva la última, que es la menos
   urgente de contar. */
const DIAS_POR_DEFECTO = { novedad: 15, vendido: 7, alquilado: 7, traspasado: 7, rebaja: 7 };
const CERRADOS = { Vendido: 'vendido', Alquilado: 'alquilado', Traspasado: 'traspasado' };

const diasDesde = fecha => {
  if (!fecha) return null;
  const t = new Date(fecha).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.floor((Date.now() - t) / 86400000);
};

/* Qué banda le toca, y si ya se le ha pasado el tiempo de estar en la web.
   Devuelve null en `banda` cuando no lleva ninguna. */
function bandaDe(p, dias) {
  const cerrado = CERRADOS[p.estado];
  if (cerrado) {
    const pasados = diasDesde(p.estado_desde);
    const tope = dias[cerrado] ?? DIAS_POR_DEFECTO[cerrado];
    // Sin fecha de cambio de estado no se puede contar: se deja a la vista,
    // que es menos malo que hacer desaparecer un inmueble por falta de un dato.
    if (pasados !== null && pasados >= tope) return { banda: cerrado, fuera: true };
    return { banda: cerrado, cerrado: true, fuera: false };
  }
  if (p.estado === 'Reservado') return { banda: 'reservado', fuera: false };
  const desde = diasDesde(p.publicado_desde);
  const topeNov = dias.novedad ?? DIAS_POR_DEFECTO.novedad;
  if (desde !== null && desde < topeNov) return { banda: 'novedad', fuera: false };
  if (p.exclusiva) return { banda: 'exclusiva', fuera: false };
  return { banda: null, fuera: false };
}

/* La rebaja: solo cuando el precio ha bajado, y solo unos días. Una subida no
   se cuenta, que eso no se anuncia. */
function rebajaDe(p, dias) {
  const antes = Number(p.precio_anterior) || 0;
  const ahora = Number(p.precio) || 0;
  if (!antes || !ahora || antes <= ahora) return 0;
  const pasados = diasDesde(p.estado_desde || p.actualizado);
  const tope = dias.rebaja ?? DIAS_POR_DEFECTO.rebaja;
  if (pasados !== null && pasados >= tope) return 0;
  return antes - ahora;
}

function inmueble(p, dias) {
  const f = p.ficha || {};
  // Los párrafos del texto, que la web pinta uno a uno.
  const descripcion = String(p.descripcion || '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
  // La dirección de la ficha, con las palabras que se buscan y la referencia al
  // final para que sea única: /inmueble/piso-en-venta-3-dormitorios-canido-ferrol-al0123/
  // Un inmueble puede estar en venta y en alquiler a la vez, y también en
  // alquiler con opción a compra. En la web vive en una sola ficha —la de
  // venta, que es la que manda— pero sale en los listados de las dos, con su
  // precio en cada uno. `ops` dice en cuáles entra.
  const ops = p.operacion === 'alquiler' ? ['alquiler']
    : p.operacion === 'ambas' || p.operacion === 'opcion_compra' ? ['venta', 'alquiler']
    : ['venta'];
  const slug = slugify([p.tipo, 'en', ops.length > 1 ? 'venta y alquiler' : ops[0],
    p.habitaciones ? p.habitaciones + ' dormitorios' : '', p.zona, p.ciudad].filter(Boolean).join(' '))
    + '-' + String(p.ref).toLowerCase();
  return {
    ref: p.ref,
    // La referencia que el inmueble tenía en SC Inmobiliarias. Mientras
    // scinmobiliarias.com siga en pie hay quien llama diciendo «el SC01965»,
    // y si aquí no aparece no hay forma de que cuadre con lo que vio.
    refSC: p.ref_inmovilla || null,
    op: ops[0],
    ops,
    opcionCompra: p.operacion === 'opcion_compra',
    tipo: p.tipo,
    ciudad: p.ciudad,
    provincia: p.provincia,
    comunidad: COMUNIDAD[p.provincia] || '',
    zona: p.zona || '',
    lat: p.lat, lng: p.lng,
    precio: p.precio,
    precioAlquiler: p.precio_alquiler || null,
    m2: p.m2 || null,
    mUtiles: p.m_utiles || null,
    mParcela: p.m_parcela || null,
    hab: p.habitaciones || 0,
    banos: p.banos || 0,
    planta: p.planta && p.planta !== '0' ? parseInt(p.planta, 10) : null,
    // Estas ya vienen como campos propios del CRM; el JSON de la ficha queda de
    // respaldo por si el feed viniera de una versión anterior.
    ascensor: !!(p.ascensor ?? f.ascensor),
    garaje: !!(p.garaje ?? (f.plaza_garaje || f.garaje_doble)),
    trastero: !!(p.trastero ?? f.trastero),
    terraza: !!(p.terraza ?? (f.terraza || f.terraza_acristalada)),
    balcon: !!(p.balcon ?? f.balcon),
    piscina: !!(p.piscina ?? (f.piscina_propia || f.piscina_comunitaria)),
    jardin: !!(p.jardin ?? f.jardin),
    patio: !!(p.patio ?? f.patio),
    chimenea: !!(p.chimenea ?? f.chimenea),
    aire: !!(p.aire_acondicionado ?? (f.aire_acondicionado || f.aire_central)),
    calefaccion: !!(p.calefaccion ?? (f.calefaccion || f.calefaccion_central)),
    armarios: !!(p.armarios ?? f.armarios_empotrados),
    amueblado: !!(p.amueblado ?? f.amueblado),
    exterior: !!(p.exterior ?? f.exterior),
    ultimaPlanta: false,
    orientacion: p.orientacion || f.orientacion || '',
    mascotas: !!(p.admite_mascotas ?? f.admite_mascotas),
    vistasMar: !!(p.vistas_al_mar ?? f.vistas_al_mar),
    adaptado: !!(p.adaptado_movilidad ?? f.adaptado_movilidad),
    aseos: p.aseos ?? f.aseos ?? null,
    plazasParking: p.plazas_parking ?? null,
    gastosComunidad: p.gastos_comunidad ?? null,
    mSalon: p.m_salon ?? null,
    mCocina: p.m_cocina ?? null,
    mTerraza: p.m_terraza ?? null,
    // «Ninguno» es lo que manda Inmovilla cuando no tiene el dato: no es un
    // estado de conservación y no se publica.
    conservacion: conserva(p.conservacion || f.conservacion),
    // Plantas que tiene el edificio, no la planta del inmueble. Se dice en las
    // fichas de los portales y ayuda a entender un tercero sin ascensor.
    plantasEdificio: p.plantas_edificio ?? f.plantas_edificio ?? null,
    // Del agua caliente lo que interesa es de qué es (gas natural, eléctrica,
    // butano), no si la hay.
    aguaCaliente: p.agua_caliente || f.agua_caliente || '',
    suelo: p.tipo_suelo || f.tipo_suelo || '',
    estado: p.estado,
    anio: p.antiguedad || f.antiguedad || null,
    // Certificado energético. Si no hay letra no se deja en blanco: en un solar
    // o un garaje no hace falta («—»), y en una vivienda que no lo tiene lo
    // honesto es decir que está en trámite, que es lo que exige la ley para
    // poder anunciarla.
    energia: p.energia_letra || f.energia_letra ||
      (SIN_CERTIFICADO.includes(p.tipo) ? '—' : 'En trámite'),
    energiaValor: p.energia_valor ?? null,
    emisiones: p.emisiones_letra || null,
    emisionesValor: p.emisiones_valor ?? null,
    agente: p.agente ? 'ag' + slugify(p.agente) : null,
    // La fecha que manda es la de captacion: 'actualizado' lo toca cualquier
    // cambio (y una importacion masiva lo iguala todo), asi que ordenar por ella
    // dejaba los «ultimos inmuebles» en un orden sin sentido.
    fecha: (p.captado || p.actualizado || '').slice(0, 10),
    tocado: (p.actualizado || '').slice(0, 10),
    exclusiva: !!p.exclusiva,
    destacado: false,
    // Cuánto ha bajado, para enseñar el precio anterior tachado. 0 = no hay
    // rebaja que contar.
    bajada: rebajaDe(p, dias || {}),
    precioAnterior: Number(p.precio_anterior) || null,
    // La banda que le toca y si está cerrado (vendido, alquilado, traspasado),
    // que es lo que difumina las fotos y apaga el formulario.
    banda: bandaDe(p, dias || {}).banda,
    cerrado: !!bandaDe(p, dias || {}).cerrado,
    visitaVirtual: !!f.tour_virtual,
    titulo: p.titulo,
    // El vídeo del inmueble es un enlace de YouTube; los planos, fotos como
    // las demás. Mientras el CRM no los mande vienen vacíos y la ficha no
    // pinta esas secciones.
    video: p.video || p.video_youtube || null,
    planos: p.planos || [],
    // Qué se ve en cada foto, en el mismo orden que `fotos` («Cocina»,
    // «Baño»). Las va a etiquetar el CRM de forma automática.
    fotosEtiquetas: p.fotos_etiquetas || [],
    // Dos líneas escritas para el listado. Si no vienen, la web usa las dos
    // primeras frases de la descripción.
    resumen: p.resumen || '',
    fotos: p.fotos || [],
    descripcion,
    slug, url: '/inmueble/' + slug + '/'
  };
}

function agente(a, delegaciones, inmuebles) {
  // Nombre y primer apellido, no los dos. En la web se presenta a una persona,
  // no se rellena un formulario: «Yolanda Castiñeira» basta y se lee mejor.
  // Los compuestos con partícula se respetan («De Castro», «Del Río»), que si
  // no quedan cortados a la mitad.
  const PARTICULAS = ['de', 'del', 'la', 'las', 'los', 'da', 'do', 'dos', 'van', 'von', "d'"];
  const trozos = String(a.apellidos || '').trim().split(/\s+/).filter(Boolean);
  const primerApellido = [];
  for (const t of trozos) {
    primerApellido.push(t);
    if (!PARTICULAS.includes(t.toLowerCase())) break;
  }
  const nombreCompleto = [a.nombre, primerApellido.join(' ')].filter(Boolean).join(' ');
  const id = 'ag' + slugify(nombreCompleto);
  const del = delegaciones.find(d => d.id === a.delegacion_id);
  return {
    id,
    slug: slugify(nombreCompleto),
    nombre: a.nombre,
    apellidos: primerApellido.join(' '),
    nombreCompleto,
    iniciales: a.iniciales || (a.nombre[0] + (a.apellidos?.[0] || '')).toUpperCase(),
    color: '#1d1d1f',
    delegacion: a.delegacion_id,
    ciudad: del ? del.central : '',
    nivel: 'Agente inmobiliario',
    // Vacíos a propósito: no son datos que existan.
    especialidades: [],
    idiomas: [],
    anios: null,
    ventas12m: null,
    valoracion: null,
    resenas: 0,
    tel: del ? del.telefono : '',
    email: null,
    bio: '',
    alta: null,
    verificado: false,
    activos: a.publicados,
    url: '/agentes/' + slugify(nombreCompleto) + '/'
  };
}

// ---------------------------------------------------------------- escritura
(async () => {
  const datos = await feed();
  const dias = datos.bandas || {};
  const todos = (datos.inmuebles || []).map(p => inmueble(p, dias));
  /* Los que ya han cumplido sus días fuera de la web no entran en la cartera,
     pero su página no se tira a la basura: se queda una redirección al listado
     de su tipo y su zona. Una ficha que ha costado meses posicionar no se
     merece acabar en un 404. */
  const caducados = new Set();
  for (const p of (datos.inmuebles || [])) {
    if (bandaDe(p, dias).fuera) caducados.add(p.ref);
  }
  const inmuebles = todos.filter(p => !caducados.has(p.ref));
  const retirados = todos.filter(p => caducados.has(p.ref))
    .map(p => ({ slug: p.slug, url: p.url, tipo: p.tipo, op: p.op, ciudad: p.ciudad }));
  const agentes = (datos.agentes || []).map(a => agente(a, datos.delegaciones || [], inmuebles));

  // Ciudades: salen de los propios inmuebles, con sus zonas reales.
  const porCiudad = new Map();
  for (const p of inmuebles) {
    const c = porCiudad.get(p.ciudad) || { ciudad: p.ciudad, provincia: p.provincia, lats: [], lngs: [], zonas: new Set() };
    if (p.lat) c.lats.push(p.lat);
    if (p.lng) c.lngs.push(p.lng);
    if (p.zona) c.zonas.add(p.zona);
    porCiudad.set(p.ciudad, c);
  }
  const ciudades = [...porCiudad.values()].map(c => ({
    ciudad: c.ciudad, slug: slugify(c.ciudad), provincia: c.provincia,
    comunidad: COMUNIDAD[c.provincia] || '',
    lat: media(c.lats), lng: media(c.lngs),
    zonas: [...c.zonas].sort()
  })).sort((a, b) => a.ciudad.localeCompare(b.ciudad, 'es'));

  // Qué delegación cubre cada ciudad, según los inmuebles que ya tiene.
  // Solo valen las delegaciones abiertas: el CRM asigna por concello y puede
  // apuntar a una que todavía está en cartera (Lugo, Ribeira Sacra…), y esa no
  // tiene página en la web.
  const abiertas = new Set((datos.delegaciones || []).map(d => d.id));
  const delDeCiudad = {};
  for (const p of datos.inmuebles || []) {
    if (p.delegacion && abiertas.has(p.delegacion)) delDeCiudad[p.ciudad] = p.delegacion;
  }

  // Hay cartera en concellos que caen fuera de las delegaciones abiertas
  // (Baralla, Begonte, O Corgo, Quiroga…). No se van a dejar de publicar por
  // eso: cada uno se atiende desde la delegación abierta que tenga más cerca.
  //
  // Pero una cosa es quién lo atiende y otra decir que la oficina está allí.
  // Baralla, Begonte y O Corgo son de Lugo y Quiroga también, así que ponerlos
  // en la lista de «Inmobiliaria en…» de Ferrolterra o de A Coruña era
  // sencillamente falso, y de cara a Google es peor: una página que dice
  // atender una comarca a 150 km no se la cree nadie. Se quedan atendidos
  // desde la delegación de guardia, pero fuera de su lista de concellos.
  const km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 82);
  const fueraDeZona = new Set();
  for (const c of ciudades) {
    if (delDeCiudad[c.ciudad] || !c.lat) continue;
    const cerca = (datos.delegaciones || []).filter(d => d.lat)
      .sort((x, y) => km(c, x) - km(c, y))[0];
    if (cerca) { delDeCiudad[c.ciudad] = cerca.id; fueraDeZona.add(c.ciudad); }
  }
  for (const c of ciudades) c.fueraDeZona = fueraDeZona.has(c.ciudad);

  const delegaciones = (datos.delegaciones || []).map(d => ({
    id: d.id,
    nombre: d.nombre,
    ciudad: d.central,
    // Las delegaciones no tienen dirección física de cara al público: solo la localidad.
    direccion: d.central,
    tel: d.telefono,
    sede: !!d.sede,
    lat: d.lat, lng: d.lng,
    agentes: agentes.filter(a => a.delegacion === d.id).length,
    inmuebles: d.publicados,
    // `ciudades` es lo que se enseña como zona de la oficina; `atiende` es quién
    // lleva cada concello, incluidos los que caen fuera y se atienden de prestado.
    ciudades: Object.keys(delDeCiudad).filter(c => delDeCiudad[c] === d.id && !fueraDeZona.has(c)).sort(),
    atiende: Object.keys(delDeCiudad).filter(c => delDeCiudad[c] === d.id).sort(),
    url: '/inmobiliaria/' + slugify(d.nombre) + '/',
    marca: d.marca
  }));

  const tipos = [...new Set(inmuebles.map(p => p.tipo))].sort();
  const fotosTodas = [...new Set(inmuebles.flatMap(p => p.fotos))];

  // De dónde cuelgan las fotos propias. Por defecto el CRM.
  const baseMedios = (process.env.CRM_MEDIOS || 'https://crm.alboreda.com').replace(/\/$/, '');

  const cabecera = `/* Alboreda — cartera real, generada desde el CRM (crm.alboreda.com).
   NO SE EDITA A MANO: lo reescribe build/datos-crm.js en cada actualización.
   Generado: ${datos.generado || new Date().toISOString()}
   Inmuebles publicados: ${inmuebles.length} · Agentes: ${agentes.length} */`;

  const salida = `${cabecera}
(function () {
  'use strict';
  function slugify(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  // Una foto puede venir de dos sitios, y mientras dure la descarga conviven:
  //
  //   /medios/13141038/1   ya está en el servidor propio: se le pega el ancho
  //                        y queda .../1-960.webp, que pesa un 80 % menos
  //   https://fotos15…     todavía en Inmovilla: se sirve tal cual hasta que
  //                        se baje
  //
  // Cuando termine la descarga no quedará ninguna del segundo tipo, y la web
  // dejará de depender de que Inmovilla siga ahí.
  var CRM = '${baseMedios}';
  function img(id, w) {
    if (typeof id !== 'string' || id.indexOf('/medios/') !== 0) return id;
    return CRM + id + '-' + (w || 960) + '.webp';
  }
  function imgRemote(id, w) { return img(id, w); }
  function resenasDe() { return []; }

  var inmuebles = ${JSON.stringify(inmuebles)};
  var retirados = ${JSON.stringify(retirados)};
  var agentes = ${JSON.stringify(agentes)};

  window.ALBOREDA = {
    secciones: ${JSON.stringify(datos.secciones || [])},
    ciudades: ${JSON.stringify(ciudades)},
    slugify: slugify,
    delegaciones: ${JSON.stringify(delegaciones)},
    agentes: agentes,
    inmuebles: inmuebles,
    retirados: retirados,
    tipos: ${JSON.stringify(tipos)},
    especialidades: [],
    resenasDe: resenasDe,
    img: img,
    imgRemote: imgRemote,
    sizes: [480, 960, 1600],
    fotosTodas: ${JSON.stringify(fotosTodas)}
  };
})();
`;
  fs.writeFileSync(DESTINO, salida);
  console.log(`assets/data.js escrito: ${inmuebles.length} inmuebles, ${agentes.length} agentes, ` +
    `${delegaciones.length} delegaciones, ${ciudades.length} ciudades, ${fotosTodas.length} fotos ` +
    `(${fotosTodas.filter(f => typeof f === 'string' && f.indexOf('/medios/') === 0).length} ya en el ` +
    `servidor propio, el resto todavía en Inmovilla).`);
})();
