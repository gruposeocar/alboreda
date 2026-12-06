/* Alboreda — datos de demostración (ficticios). Generados de forma determinista. */
(function () {
  'use strict';

  // ---------- RNG determinista ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rnd = mulberry32(20261202);
  function ri(a, b) { return Math.floor(rnd() * (b - a + 1)) + a; }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function chance(p) { return rnd() < p; }
  function shuffle(arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- Fotos (stock libre, Unsplash) ----------
  var U = 'https://images.unsplash.com/photo-';
  var EXT = ['1660361339436-ddd4b85372da', '1698106828998-787ee1cc115c', '1690102067984-03037545d785', '1711453414798-e8d60c8731a9', '1695564579540-82ea788878d4', '1711452183732-1899e63cf0b3', '1595081612273-85a95c19f34e', '1595081611958-6a3b35524cc9', '1595666998368-7153f9c67683'];
  var FLAT = ['1583847268964-b28dc8f51f92', '1772797583328-f83bc3f94f80', '1723748972084-4124765e0a55', '1747336754870-ca7b10cc75f5'];
  var INT = ['1583847268964-b28dc8f51f92', '1772797583328-f83bc3f94f80', '1723748972084-4124765e0a55', '1747336754870-ca7b10cc75f5', '1779105120112-923991ccf483', '1610307540583-7472788642d6', '1764080582659-652c0000ff1d', '1665771080265-62e101266dd9', '1666608153597-05b25a35f82c', '1556020685-ae41abfc9365', '1724582586413-6b69e1c94a17', '1600494448655-ae58f58bb945', '1522444278776-b4adce133d57', '1610307522657-8c0304960189', '1552558636-f6a8f071c2b3', '1674723729484-48973ddc8207', '1649083048770-82e8ffd80431', '1724582586529-62622e50c0b3', '1519710164239-da123dc03ef4', '1649083048381-520a5b3d91ff', '1724582586458-a51791349977', '1724582586495-d050726cf354', '1648475237029-7f853809ca14', '1617326021886-53d6be1d7154'];
  var SIZES = [480, 960, 1600];
  function img(id, w) { w = w || 900; var s = w <= 520 ? 480 : w <= 1000 ? 960 : 1600; return '/img/' + id + '-' + s + '.webp'; }
  function imgRemote(id, w) { return U + id + '?auto=format&fm=webp&fit=crop&w=' + w + '&q=72'; }

  // ---------- Geografía ----------
  // [ciudad, provincia, comunidad, lat, lng, nivel de precio €/m2 venta, peso, zonas]
  var CIUDADES = [
    ['A Coruña', 'A Coruña', 'Galicia', 43.3623, -8.4115, 2300, 10, ['Ensanche', 'Riazor', 'Os Mallos', 'Matogrande', 'Ciudad Vieja', 'Monte Alto', 'Eirís', 'Los Rosales']],
    ['Ferrol', 'A Coruña', 'Galicia', 43.4832, -8.2369, 1250, 9, ['Porta Nova', 'Caranza', 'Canido', 'Ultramar', 'Esteiro', 'A Magdalena', 'Recimil']],
    ['Narón', 'A Coruña', 'Galicia', 43.5167, -8.1500, 1150, 5, ['Santa Cecilia', 'O Alto', 'Piñeiros', 'O Val', 'Xuvia']],
    ['Santiago de Compostela', 'A Coruña', 'Galicia', 42.8782, -8.5448, 2100, 6, ['Ensanche', 'Conxo', 'San Lázaro', 'Santa Marta', 'Casco Histórico']],
    ['Pontedeume', 'A Coruña', 'Galicia', 43.4075, -8.1717, 1300, 3, ['Casco Antiguo', 'Centro', 'Andrade']],
    ['Vigo', 'Pontevedra', 'Galicia', 42.2406, -8.7207, 2200, 8, ['Centro', 'Bouzas', 'Navia', 'Teis', 'Areal', 'Coia', 'Samil']],
    ['Pontevedra', 'Pontevedra', 'Galicia', 42.4310, -8.6444, 1800, 4, ['Centro', 'O Burgo', 'Lérez', 'Monteporreiro']],
    ['Lugo', 'Lugo', 'Galicia', 43.0097, -7.5560, 1350, 5, ['Centro', 'A Residencia', 'O Ceao', 'San Roque']],
    ['Viveiro', 'Lugo', 'Galicia', 43.6620, -7.5946, 1500, 2, ['Centro', 'Covas', 'Celeiro']],
    ['Ourense', 'Ourense', 'Galicia', 42.3358, -7.8639, 1300, 3, ['O Couto', 'A Ponte', 'Centro', 'O Vinteún']],
    ['Oviedo', 'Asturias', 'Asturias', 43.3614, -5.8494, 1900, 4, ['Centro', 'La Florida', 'Buenavista', 'Montecerrao']],
    ['Gijón', 'Asturias', 'Asturias', 43.5322, -5.6611, 2000, 4, ['Centro', 'La Arena', 'Cimadevilla', 'El Coto', 'Somió']],
    ['Santander', 'Cantabria', 'Cantabria', 43.4623, -3.8099, 2500, 3, ['Centro', 'El Sardinero', 'Cuatro Caminos', 'Castilla-Hermida']],
    ['Bilbao', 'Bizkaia', 'País Vasco', 43.2630, -2.9350, 3400, 4, ['Abando', 'Indautxu', 'Deusto', 'Casco Viejo', 'Santutxu']],
    ['Madrid', 'Madrid', 'Comunidad de Madrid', 40.4168, -3.7038, 4800, 10, ['Chamberí', 'Salamanca', 'Retiro', 'Arganzuela', 'Chamartín', 'Tetuán', 'Moncloa', 'Carabanchel']],
    ['Barcelona', 'Barcelona', 'Cataluña', 41.3874, 2.1686, 4600, 8, ['Eixample', 'Gràcia', 'Sant Martí', 'Sants', 'Les Corts', 'Poblenou', 'Sarrià']],
    ['Valencia', 'Valencia', 'Comunidad Valenciana', 39.4699, -0.3763, 2600, 6, ['Ruzafa', 'El Carmen', 'Benimaclet', 'Campanar', 'Cabanyal', "L'Eixample"]],
    ['Alicante', 'Alicante', 'Comunidad Valenciana', 38.3452, -0.4810, 2300, 4, ['Centro', 'Playa de San Juan', 'Benalúa', 'Albufereta']],
    ['Málaga', 'Málaga', 'Andalucía', 36.7213, -4.4214, 3200, 6, ['Centro', 'El Limonar', 'Teatinos', 'Huelin', 'Pedregalejo']],
    ['Marbella', 'Málaga', 'Andalucía', 36.5101, -4.8825, 4500, 3, ['Golden Mile', 'Nueva Andalucía', 'Centro', 'Elviria']],
    ['Sevilla', 'Sevilla', 'Andalucía', 37.3891, -5.9845, 2500, 5, ['Triana', 'Nervión', 'Los Remedios', 'Macarena', 'Centro']],
    ['Zaragoza', 'Zaragoza', 'Aragón', 41.6488, -0.8891, 1900, 3, ['Centro', 'Delicias', 'Universidad', 'Actur']],
    ['Valladolid', 'Valladolid', 'Castilla y León', 41.6523, -4.7245, 1800, 2, ['Centro', 'Parquesol', 'La Victoria']],
    ['Palma', 'Illes Balears', 'Illes Balears', 39.5696, 2.6502, 4200, 3, ['Santa Catalina', 'Son Armadans', 'Portixol', 'Centro']]
  ];

  // ---------- Delegaciones ----------
  var DELEGACIONES = [
    { id: 'coruna', nombre: 'A Coruña · Sede central', ciudad: 'A Coruña', direccion: 'Praza das Atochas 10, bajo · 15001 A Coruña', tel: '981 000 100', sede: true },
    { id: 'ferrol', nombre: 'Ferrolterra', ciudad: 'Ferrol', direccion: 'Rúa Real 112 · 15402 Ferrol', tel: '981 000 110' },
    { id: 'santiago', nombre: 'Santiago', ciudad: 'Santiago de Compostela', direccion: 'Rúa do Hórreo 40 · 15702 Santiago', tel: '981 000 120' },
    { id: 'vigo', nombre: 'Rías Baixas', ciudad: 'Vigo', direccion: 'Rúa Urzaiz 55 · 36201 Vigo', tel: '986 000 130' },
    { id: 'lugo', nombre: 'Lugo y A Mariña', ciudad: 'Lugo', direccion: 'Rúa Montevideo 8 · 27001 Lugo', tel: '982 000 140' },
    { id: 'asturias', nombre: 'Asturias', ciudad: 'Oviedo', direccion: 'C/ Uría 20 · 33003 Oviedo', tel: '985 000 150' },
    { id: 'cantabrico', nombre: 'Cantábrico', ciudad: 'Bilbao', direccion: 'Gran Vía 30 · 48009 Bilbao', tel: '944 000 160' },
    { id: 'madrid', nombre: 'Madrid', ciudad: 'Madrid', direccion: 'C/ Fernando el Santo 15 · 28010 Madrid', tel: '910 000 170' },
    { id: 'barcelona', nombre: 'Barcelona', ciudad: 'Barcelona', direccion: 'Passeig de Gràcia 70 · 08008 Barcelona', tel: '930 000 180' },
    { id: 'levante', nombre: 'Levante', ciudad: 'Valencia', direccion: 'C/ Colón 22 · 46004 Valencia', tel: '960 000 190' },
    { id: 'andalucia', nombre: 'Andalucía', ciudad: 'Málaga', direccion: 'C/ Larios 6 · 29005 Málaga', tel: '951 000 200' },
    { id: 'baleares', nombre: 'Baleares', ciudad: 'Palma', direccion: 'Passeig des Born 12 · 07012 Palma', tel: '971 000 210' }
  ];
  // ciudad -> delegación
  var DEL_DE = {
    'A Coruña': 'coruna', 'Ferrol': 'ferrol', 'Narón': 'ferrol', 'Pontedeume': 'ferrol', 'Santiago de Compostela': 'santiago',
    'Vigo': 'vigo', 'Pontevedra': 'vigo', 'Ourense': 'vigo', 'Lugo': 'lugo', 'Viveiro': 'lugo',
    'Oviedo': 'asturias', 'Gijón': 'asturias', 'Santander': 'cantabrico', 'Bilbao': 'cantabrico',
    'Madrid': 'madrid', 'Valladolid': 'madrid', 'Zaragoza': 'barcelona', 'Barcelona': 'barcelona',
    'Valencia': 'levante', 'Alicante': 'levante', 'Málaga': 'andalucia', 'Marbella': 'andalucia', 'Sevilla': 'andalucia', 'Palma': 'baleares'
  };

  // ---------- Agentes ----------
  var NOMBRES = ['Lucía', 'Marcos', 'Iria', 'Xoán', 'Sara', 'Pablo', 'Noa', 'Brais', 'Carmen', 'Álvaro', 'Elena', 'Hugo', 'Paula', 'Diego', 'Laura', 'Adrián', 'Marta', 'Javier', 'Ana', 'Sergio', 'Uxía', 'Daniel', 'Cristina', 'Iago', 'Raquel', 'Óscar', 'Nerea', 'Rubén', 'Alba', 'Manuel', 'Irene', 'Andrés', 'Beatriz', 'Mario', 'Silvia', 'Tomás', 'Claudia', 'Víctor', 'Rocío', 'Jorge', 'Inés', 'Fernando', 'Eva', 'Gonzalo', 'Sofía', 'Martín', 'Lorena', 'Antón'];
  var APELLIDOS = ['Varela', 'Castro', 'Otero', 'Rey', 'Lema', 'Pena', 'Souto', 'Barreiro', 'Fraga', 'Vilar', 'Domínguez', 'Martínez', 'García', 'López', 'Fernández', 'Sánchez', 'Romero', 'Navarro', 'Torres', 'Iglesias', 'Ruiz', 'Morales', 'Ortega', 'Delgado', 'Cabrera', 'Prieto', 'Méndez', 'Rivas', 'Carballo', 'Seoane', 'Pazos', 'Losada', 'Bermúdez', 'Arias', 'Quintela', 'Bouzas'];
  var ESPECIALIDADES = ['Primera vivienda', 'Obra nueva', 'Inversión', 'Lujo y singulares', 'Alquiler', 'Rural y fincas', 'Locales y oficinas', 'Costa y segunda residencia', 'Herencias', 'Clientes internacionales', 'Reformas y rehabilitación'];
  var IDIOMAS_EXTRA = ['Inglés', 'Francés', 'Portugués', 'Alemán', 'Italiano'];
  var NIVELES = ['Agente', 'Agente', 'Agente', 'Agente senior', 'Agente senior', 'Team leader'];
  var COLORES = ['#e86a3a', '#2f6fdb', '#1f9d77', '#8a4fd8', '#d43f6b', '#c48a12', '#0f8fa8', '#5a6b84'];
  var BIOS = [
    'Llegué al sector inmobiliario después de diez años en banca, así que la financiación de mis clientes es algo que cuido desde el primer día.',
    'Conozco cada calle de mi zona porque vivo en ella. Me gusta acompañar a las familias desde la primera visita hasta la firma en notaría.',
    'Trabajo con un número limitado de inmuebles para poder dedicar a cada propietario el tiempo que merece: reportaje profesional, visitas filtradas y seguimiento semanal.',
    'Arquitecta técnica de formación. Asesoro sobre el estado real del inmueble, posibles reformas y su coste antes de que tomes una decisión.',
    'Especializado en inversores: rentabilidades, alquiler de larga estancia y gestión de comunidades. Hablo claro con los números.',
    'Me apasiona la vivienda rural y las casas con historia. He ayudado a decenas de familias a encontrar su sitio fuera de la ciudad.',
    'Mi método es sencillo: precio realista, buena presentación y mucha comunicación. La mayoría de mis operaciones se cierran en menos de 90 días.',
    'Antes de ser agente independiente dirigí una oficina de una franquicia nacional. En Alboreda tengo la libertad de trabajar a mi manera con el respaldo de una red.'
  ];

  var agentes = [];
  var usedNames = {};
  var agentesPorDel = { coruna: 8, ferrol: 7, santiago: 4, vigo: 6, lugo: 4, asturias: 4, cantabrico: 4, madrid: 8, barcelona: 6, levante: 5, andalucia: 6, baleares: 3 };
  var aid = 1;
  DELEGACIONES.forEach(function (d) {
    var ciudadesDel = Object.keys(DEL_DE).filter(function (c) { return DEL_DE[c] === d.id; });
    var n = agentesPorDel[d.id];
    for (var i = 0; i < n; i++) {
      var nombre, ap1, ap2, key;
      do { nombre = pick(NOMBRES); ap1 = pick(APELLIDOS); ap2 = pick(APELLIDOS); key = nombre + ap1; } while (usedNames[key] || ap1 === ap2);
      usedNames[key] = 1;
      var nivel = i === 0 ? 'Director/a de delegación' : pick(NIVELES);
      var esp = shuffle(ESPECIALIDADES).slice(0, ri(2, 3));
      var idiomas = ['Español'];
      if (d.id === 'coruna' || d.id === 'ferrol' || d.id === 'santiago' || d.id === 'vigo' || d.id === 'lugo') idiomas.push('Gallego');
      if (d.id === 'barcelona' || d.id === 'baleares') idiomas.push('Catalán');
      if (d.id === 'levante') idiomas.push('Valenciano');
      if (d.id === 'cantabrico' && chance(0.5)) idiomas.push('Euskera');
      shuffle(IDIOMAS_EXTRA).slice(0, ri(0, 2)).forEach(function (x) { idiomas.push(x); });
      var slug = (nombre + '-' + ap1).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z-]/g, '');
      var anios = ri(1, 18);
      agentes.push({
        id: 'ag' + (aid++),
        slug: slug,
        nombre: nombre,
        apellidos: ap1 + ' ' + ap2,
        nombreCompleto: nombre + ' ' + ap1,
        iniciales: nombre[0] + ap1[0],
        color: pick(COLORES),
        delegacion: d.id,
        ciudad: i < ciudadesDel.length ? ciudadesDel[i] : pick(ciudadesDel),
        nivel: nivel,
        especialidades: esp,
        idiomas: idiomas,
        anios: anios,
        ventas12m: ri(4, 34),
        valoracion: Math.round((4.3 + rnd() * 0.7) * 10) / 10,
        resenas: ri(6, 140),
        tel: '6' + ri(10, 99) + ' ' + ri(100, 999) + ' ' + ri(100, 999),
        email: slug.replace('-', '.') + '@alboreda.com',
        bio: pick(BIOS),
        alta: 2026 - Math.min(anios, ri(0, 6)),
        verificado: chance(0.85)
      });
    }
  });

  // ---------- Secciones del buscador (como en los portales) ----------
  var PISOS = ['Piso', 'Apartamento', 'Ático', 'Ático dúplex', 'Dúplex', 'Tríplex', 'Estudio', 'Loft'];
  var CASAS = ['Casa', 'Casa adosada', 'Chalet', 'Villa de lujo'];
  var TERRENOS = ['Solar', 'Terreno urbano', 'Terreno rústico'];
  var EDIFICIOS = ['Edificio', 'Hotel', 'Hostal'];
  var SECCIONES = [
    ['viviendas', 'Viviendas', PISOS.concat(CASAS)],
    ['garajes', 'Garajes', ['Garaje']],
    ['trasteros', 'Trasteros', ['Trastero']],
    ['oficinas', 'Oficinas', ['Oficina']],
    ['locales', 'Locales o naves', ['Local', 'Nave']],
    ['terrenos', 'Terrenos', TERRENOS],
    ['edificios', 'Edificios', EDIFICIOS]
  ];

  // ---------- Inmuebles ----------
  var TIPOS = [
    ['Piso', 28], ['Apartamento', 6], ['Ático', 5], ['Ático dúplex', 1], ['Dúplex', 3], ['Tríplex', 1], ['Estudio', 3], ['Loft', 1],
    ['Casa', 12], ['Casa adosada', 5], ['Chalet', 8], ['Villa de lujo', 1],
    ['Local', 5], ['Nave', 2], ['Oficina', 3],
    ['Solar', 2], ['Terreno urbano', 3], ['Terreno rústico', 3],
    ['Garaje', 3], ['Trastero', 2],
    ['Edificio', 2], ['Hotel', 1], ['Hostal', 1]
  ];
  function esTerreno(t) { return TERRENOS.indexOf(t) >= 0; }
  function pickW(list) { var tot = 0; list.forEach(function (x) { tot += x[1]; }); var r = rnd() * tot; for (var i = 0; i < list.length; i++) { r -= list[i][1]; if (r <= 0) return list[i][0]; } return list[0][0]; }

  var ESTADOS = ['Entrar a vivir', 'Entrar a vivir', 'Buen estado', 'Reformado', 'A reformar', 'Obra nueva'];
  var ENERGIA = ['A', 'B', 'C', 'D', 'E', 'E', 'F', 'G', 'G', 'En trámite'];
  var ADJ = { 'Piso': ['luminoso', 'exterior', 'reformado', 'amplio', 'con vistas', 'céntrico'], 'Casa': ['con finca', 'de piedra', 'con jardín', 'independiente', 'familiar'], 'Chalet': ['con piscina', 'de diseño', 'con jardín', 'independiente', 'con vistas al mar'], 'Villa de lujo': ['con piscina', 'de diseño', 'frente al mar', 'con jardín'], 'Loft': ['diáfano', 'reformado', 'de techos altos'], 'Apartamento': ['luminoso', 'exterior', 'céntrico', 'reformado'] };

  var DESC_INTRO = {
    vivienda: ['¿Buscas un hogar en el que entrar a vivir sin preocupaciones?', '¿Te imaginas desayunando con luz natural todo el año?', 'Una oportunidad difícil de repetir en la zona.', 'Ideal para familias que buscan espacio y tranquilidad.', 'Perfecto como primera vivienda o como inversión para alquiler.'],
    local: ['Local comercial en una de las calles con más paso de la zona.', 'Espacio diáfano y versátil, listo para empezar a trabajar.'],
    terreno: ['Terreno con todos los servicios a pie de parcela.', 'Parcela con excelente orientación y acceso asfaltado.'],
    garaje: ['Plaza de garaje de fácil maniobra en edificio con portón automático.']
  };
  var DESC_CIERRE = ['No dejes que te lo cuenten: pide visita con tu agente Alboreda.', 'Tu agente te acompañará en todo el proceso, incluida la financiación.', 'Solicita información sin compromiso; respondemos en menos de 24 horas.'];

  function descripcion(p) {
    var t = p.tipo, txt = [];
    var cat = (t === 'Local' || t === 'Oficina' || t === 'Nave' || EDIFICIOS.indexOf(t) >= 0) ? 'local' : esTerreno(t) ? 'terreno' : t === 'Garaje' ? 'garaje' : 'vivienda';
    txt.push(pick(DESC_INTRO[cat]));
    if (cat === 'vivienda') {
      txt.push('Situado en ' + p.zona + ' (' + p.ciudad + '), a pocos minutos de comercios, colegios y transporte público, este ' + t.toLowerCase() + ' de ' + p.m2 + ' m² se distribuye en ' + p.hab + ' dormitorio' + (p.hab > 1 ? 's' : '') + ' y ' + p.banos + ' baño' + (p.banos > 1 ? 's' : '') + '.');
      txt.push('Al entrar encontramos un amplio salón-comedor de unos ' + Math.round(p.m2 * 0.25) + ' m² con mucha luz natural' + (p.terraza ? ', con salida a una terraza perfecta para disfrutar del buen tiempo' : '') + '. La cocina, independiente y equipada, cuenta con espacio para office.');
      txt.push('El estado general es «' + p.estado.toLowerCase() + '». ' + (p.calefaccion ? 'Dispone de calefacción, ventanas' : 'Dispone de ventanas') + ' de aluminio con doble acristalamiento' + (p.armarios ? ' y armarios empotrados en los dormitorios' : '') + '.');
      var extras = [];
      if (p.garaje) extras.push('plaza de garaje');
      if (p.trastero) extras.push('trastero');
      if (p.ascensor) extras.push('ascensor');
      if (p.piscina) extras.push('piscina');
      if (extras.length) txt.push('Incluye ' + extras.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.');
    } else if (cat === 'local') {
      txt.push(p.m2 + ' m² en ' + p.zona + ', ' + p.ciudad + ', con escaparate a la calle, baño y salida de humos. Apto para múltiples actividades.');
    } else if (cat === 'terreno') {
      txt.push('Superficie de ' + p.m2.toLocaleString('es-ES') + ' m² en ' + p.zona + ' (' + p.ciudad + '). Consulta con tu agente la edificabilidad según el planeamiento vigente.');
    } else {
      txt.push('Ubicada en ' + p.zona + ', ' + p.ciudad + '. Acceso cómodo y vigilancia.');
    }
    txt.push(pick(DESC_CIERRE));
    return txt;
  }

  var agentesPorCiudad = {};
  agentes.forEach(function (a) { var d = a.delegacion; (agentesPorCiudad[d] = agentesPorCiudad[d] || []).push(a); });

  var inmuebles = [];
  var totalW = 0; CIUDADES.forEach(function (c) { totalW += c[6]; });
  var N = 420;
  var hoy = new Date(2026, 11, 2);
  for (var k = 0; k < N; k++) {
    var r = rnd() * totalW, c = CIUDADES[0];
    for (var ci = 0; ci < CIUDADES.length; ci++) { r -= CIUDADES[ci][6]; if (r <= 0) { c = CIUDADES[ci]; break; } }
    var tipo = pickW(TIPOS);
    var op = (esTerreno(tipo) || EDIFICIOS.indexOf(tipo) >= 0) ? 'venta' : (chance(tipo === 'Local' || tipo === 'Oficina' ? 0.45 : 0.24) ? 'alquiler' : 'venta');
    var m2, hab = 0, banos = 0;
    switch (tipo) {
      case 'Estudio': m2 = ri(28, 48); hab = 0; banos = 1; break;
      case 'Loft': m2 = ri(45, 110); hab = chance(0.45) ? 1 : 0; banos = 1; break;
      case 'Apartamento': m2 = ri(40, 85); hab = ri(1, 2); banos = 1; break;
      case 'Ático dúplex': m2 = ri(95, 230); hab = ri(2, 4); banos = ri(2, 3); break;
      case 'Tríplex': m2 = ri(120, 260); hab = ri(3, 5); banos = ri(2, 3); break;
      case 'Casa adosada': m2 = ri(110, 230); hab = ri(3, 5); banos = ri(2, 3); break;
      case 'Villa de lujo': m2 = ri(260, 720); hab = ri(4, 8); banos = ri(3, 6); break;
      case 'Hotel': m2 = ri(700, 4200); hab = ri(14, 70); banos = ri(14, 70); break;
      case 'Hostal': m2 = ri(260, 950); hab = ri(8, 26); banos = ri(6, 26); break;
      case 'Piso': m2 = ri(55, 150); hab = m2 < 70 ? ri(1, 2) : m2 < 100 ? ri(2, 3) : ri(3, 5); banos = hab > 2 ? ri(1, 2) : 1; break;
      case 'Ático': m2 = ri(60, 180); hab = ri(1, 4); banos = ri(1, 3); break;
      case 'Dúplex': m2 = ri(90, 190); hab = ri(2, 4); banos = ri(2, 3); break;
      case 'Casa': m2 = ri(90, 320); hab = ri(2, 6); banos = ri(1, 4); break;
      case 'Chalet': m2 = ri(140, 480); hab = ri(3, 7); banos = ri(2, 5); break;
      case 'Local': m2 = ri(40, 420); banos = 1; break;
      case 'Oficina': m2 = ri(45, 300); banos = ri(1, 2); break;
      case 'Solar': m2 = ri(200, 1200); break;
      case 'Terreno urbano': m2 = ri(400, 6000); break;
      case 'Terreno rústico': m2 = ri(2000, 40000); break;
      case 'Garaje': m2 = ri(10, 16); break;
      case 'Trastero': m2 = ri(4, 22); break;
      case 'Nave': m2 = ri(300, 2400); banos = 1; break;
      case 'Edificio': m2 = ri(300, 1800); hab = ri(4, 16); banos = ri(3, 10); break;
    }
    if (hab) banos = Math.max(1, Math.min(banos, hab));
    var ppm = c[5] * (0.7 + rnd() * 0.65);
    var factor = { 'Estudio': 1.1, 'Piso': 1, 'Apartamento': 1.02, 'Ático': 1.25, 'Ático dúplex': 1.3, 'Dúplex': 1.1, 'Tríplex': 1.12, 'Loft': 1.15,
      'Casa': 0.85, 'Casa adosada': 0.9, 'Chalet': 1.05, 'Villa de lujo': 1.95,
      'Local': 0.75, 'Oficina': 0.9, 'Nave': 0.45,
      'Solar': 0.09, 'Terreno urbano': 0.05, 'Terreno rústico': 0.012,
      'Garaje': 1.2, 'Trastero': 0.9, 'Edificio': 0.8, 'Hotel': 0.95, 'Hostal': 0.72 }[tipo];
    var price = m2 * ppm * factor;
    if (tipo === 'Garaje') price = (8000 + c[5] * 6) * (0.7 + rnd() * 0.6);
    if (tipo === 'Trastero') price = (4000 + c[5] * 3) * (0.7 + rnd() * 0.6);
    if (op === 'alquiler') { price = tipo === 'Garaje' ? 50 + c[5] / 60 : price * 0.0042; price = Math.round(price / 10) * 10; }
    else price = Math.round(price / 1000) * 1000;
    var esVivienda = PISOS.indexOf(tipo) >= 0 || CASAS.indexOf(tipo) >= 0;
    var esPiso = PISOS.indexOf(tipo) >= 0;
    var zona = pick(c[7]);
    var delId = DEL_DE[c[0]];
    var ag = pick(agentesPorCiudad[delId]);
    var dias = ri(0, 120);
    var fecha = new Date(hoy.getTime() - dias * 86400000);
    var p = {
      ref: 'AL' + (10000 + k * 7 + ri(1, 6)),
      op: op, tipo: tipo,
      ciudad: c[0], provincia: c[1], comunidad: c[2], zona: zona,
      lat: c[3] + (rnd() - 0.5) * 0.022, lng: c[4] + (rnd() - 0.5) * 0.03,
      precio: price, m2: m2, hab: hab, banos: banos,
      planta: esPiso ? (tipo.indexOf('Ático') === 0 ? ri(5, 10) : ri(0, 8)) : null,
      ascensor: esPiso ? chance(0.7) : false,
      garaje: esVivienda ? chance(0.4) : false,
      trastero: esVivienda ? chance(0.35) : false,
      terraza: esVivienda ? chance(tipo.indexOf('Ático') === 0 ? 0.95 : 0.4) : false,
      piscina: (tipo === 'Chalet' || tipo === 'Casa adosada') ? chance(0.45) : tipo === 'Villa de lujo' ? chance(0.9) : esPiso ? chance(0.08) : false,
      jardin: (tipo === 'Casa' || tipo === 'Chalet' || tipo === 'Adosado') ? chance(0.8) : false,
      aire: esVivienda ? chance(c[2] === 'Galicia' || c[2] === 'Asturias' ? 0.1 : 0.55) : false,
      calefaccion: esVivienda ? chance(0.8) : false,
      armarios: esVivienda ? chance(0.6) : false,
      amueblado: esVivienda && op === 'alquiler' ? chance(0.75) : false,
      exterior: esPiso ? chance(0.72) : true,
      ultimaPlanta: esPiso ? (tipo.indexOf('Ático') === 0 ? true : chance(0.18)) : false,
      orientacion: esVivienda ? pick(['Norte', 'Sur', 'Este', 'Oeste', 'Sureste', 'Suroeste', 'Noreste', 'Noroeste']) : '—',
      mascotas: op === 'alquiler' && esVivienda ? chance(0.35) : false,
      vistasMar: chance(['A Coruña', 'Ferrol', 'Vigo', 'Gijón', 'Santander', 'Málaga', 'Marbella', 'Alicante', 'Palma', 'Viveiro', 'Pontedeume'].indexOf(c[0]) >= 0 ? 0.22 : 0),
      estado: (esTerreno(tipo) || tipo === 'Garaje') ? '—' : pick(ESTADOS),
      anio: esVivienda ? ri(1955, 2025) : null,
      energia: esVivienda || tipo === 'Local' || tipo === 'Oficina' ? pick(ENERGIA) : '—',
      comunidad: esPiso ? ri(25, 140) : 0,
      agente: ag.id,
      fecha: fecha.toISOString().slice(0, 10),
      exclusiva: chance(0.55),
      destacado: chance(0.08),
      bajada: op === 'venta' && chance(0.12) ? Math.round(price * (0.03 + rnd() * 0.07) / 1000) * 1000 : 0,
      visitaVirtual: chance(0.3)
    };
    // título
    var adj = ADJ[tipo] ? ' ' + pick(ADJ[tipo]) : '';
    var hd = esVivienda && hab ? ' de ' + hab + ' dorm.' : '';
    p.titulo = tipo + adj + hd + ' en ' + zona + ', ' + c[0];
    // fotos
    var urbano = esPiso || tipo === 'Local' || tipo === 'Oficina' || tipo === 'Garaje';
    var portada = urbano ? (chance(0.45) ? pick(FLAT) : pick(INT)) : pick(EXT);
    var n = (esTerreno(tipo) || tipo === 'Garaje') ? ri(2, 4) : ri(6, 12);
    var fotos = [portada].concat(shuffle(INT.filter(function (x) { return x !== portada; })).slice(0, n - 1));
    if (esTerreno(tipo)) fotos = shuffle(['1620205298883-2fdd484e8fea', '1623707768392-6ba309e37b4c', '1746924911936-2d815c1f5b46']).concat(fotos.slice(1, 3));
    p.fotos = fotos;
    p.descripcion = descripcion(p);
    inmuebles.push(p);
  }
  // orden por fecha desc por defecto
  inmuebles.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });

  // stats de agentes a partir de sus inmuebles
  var porAgente = {};
  inmuebles.forEach(function (p) { porAgente[p.agente] = (porAgente[p.agente] || 0) + 1; });
  agentes.forEach(function (a) { a.activos = porAgente[a.id] || 0; });

  // ---------- Reseñas ----------
  var RESENAS = [
    'Nos vendió el piso en cinco semanas y a un precio mejor del que esperábamos. Muy profesional.',
    'Atenta, rápida y siempre disponible. Nos ayudó también con la hipoteca.',
    'Explicó cada paso con claridad. Se nota que conoce el barrio.',
    'Primera vez que comprábamos y nos sentimos acompañados en todo momento.',
    'Fotos y vídeo espectaculares. Las visitas venían muy filtradas.',
    'Gestión impecable de la herencia: coordinó a los cuatro hermanos sin un solo problema.',
    'Alquilamos en una semana con inquilinos solventes. Repetiremos.',
    'Honesto con el precio desde el principio, y acertó.'
  ];
  var CLIENTES = ['María J.', 'Roberto P.', 'Familia Seoane', 'Carlos y Ana', 'Lidia M.', 'Jesús R.', 'Patricia V.', 'Emilio G.', 'Nuria F.', 'Alberto C.'];
  function resenasDe(agenteId) {
    var seed = 0; for (var i = 0; i < agenteId.length; i++) seed = seed * 31 + agenteId.charCodeAt(i);
    var r2 = mulberry32(seed);
    var out = [];
    for (var j = 0; j < 4; j++) out.push({ autor: CLIENTES[Math.floor(r2() * CLIENTES.length)], texto: RESENAS[Math.floor(r2() * RESENAS.length)], nota: r2() < 0.8 ? 5 : 4, fecha: '2026-' + String(1 + Math.floor(r2() * 11)).padStart(2, '0') });
    return out;
  }


  // ---------- Slugs y URLs (SEO) ----------
  function slugify(t) { return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  var rndEstado = mulberry32(4242);
  inmuebles.forEach(function (p) {
    p.estadoConservacion = p.estado;
    p.estado = rndEstado() < 0.03 ? (p.op === 'venta' ? 'Vendido' : 'Alquilado') : 'Disponible';
    var base = p.tipo + ' en ' + (p.op === 'venta' ? 'venta' : 'alquiler') + (p.hab ? ' ' + p.hab + ' dormitorios' : '') + ' ' + p.zona + ' ' + p.ciudad;
    p.slug = slugify(base) + '-' + p.ref.toLowerCase();
    p.url = '/inmueble/' + p.slug + '/';
  });
  agentes.forEach(function (a) { a.url = '/agentes/' + a.slug + '/'; });
  // stats sólo con inmuebles disponibles
  var porAg2 = {}; inmuebles.forEach(function (p) { if (p.estado === 'Disponible') porAg2[p.agente] = (porAg2[p.agente] || 0) + 1; });
  agentes.forEach(function (a) { a.activos = porAg2[a.id] || 0; });

  window.ALBOREDA = {
    secciones: SECCIONES,
    ciudades: CIUDADES.map(function (c) { return { ciudad: c[0], slug: slugify(c[0]), provincia: c[1], comunidad: c[2], lat: c[3], lng: c[4], zonas: c[7] }; }),
    slugify: slugify,
    delegaciones: DELEGACIONES.map(function (d) {
      var c = CIUDADES.filter(function (x) { return x[0] === d.ciudad; })[0];
      d.lat = c[3]; d.lng = c[4];
      d.agentes = agentes.filter(function (a) { return a.delegacion === d.id; }).length;
      d.inmuebles = inmuebles.filter(function (p) { return DEL_DE[p.ciudad] === d.id && p.estado === 'Disponible'; }).length;
      d.ciudades = Object.keys(DEL_DE).filter(function (x) { return DEL_DE[x] === d.id; });
      d.url = '/inmobiliaria/' + slugify(d.nombre.replace(' · Sede central', '')) + '/';
      d.marca = 'Alboreda Inmobiliaria ' + d.nombre.replace(' · Sede central', '');
      return d;
    }),
    agentes: agentes,
    inmuebles: inmuebles,
    tipos: TIPOS.map(function (t) { return t[0]; }),
    especialidades: ESPECIALIDADES,
    resenasDe: resenasDe,
    img: img,
    imgRemote: imgRemote,
    sizes: SIZES,
    fotosTodas: EXT.concat(FLAT, INT, ['1620205298883-2fdd484e8fea', '1623707768392-6ba309e37b4c'])
  };
})();
