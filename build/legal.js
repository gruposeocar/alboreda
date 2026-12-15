/* Textos legales de alboreda.com: aviso legal, política de privacidad y política
   de cookies. Se generan como páginas estáticas desde build.js, igual que el
   resto del sitio, para que lleven la cabecera y el pie que tocan.

   Cómo mantenerlo: los datos del titular están en TITULAR, en un solo sitio.
   Si cambia el domicilio social o el correo, se cambia aquí y se vuelve a
   generar. Las tres páginas llevan la fecha de ACTUALIZADO; actualízala cuando
   cambie el contenido, no cuando se regenere la web. */

const TITULAR = {
  razon: 'Grupo Seocar, S.L.',
  marca: 'Alboreda',
  nif: 'B70592050',
  domicilio: 'Praza das Atochas 10, bajo, 15001 A Coruña',
  registro: 'Registro Mercantil de A Coruña, tomo 3.692, folio 96, inscripción 2.ª, hoja C-58.674',
  email: 'contacto@alboreda.com'
};

const ACTUALIZADO = 'diciembre de 2026';

function datosTitular(tel) {
  return `<ul>
<li><strong>Razón social:</strong> ${TITULAR.razon}</li>
<li><strong>Nombre comercial:</strong> ${TITULAR.marca}</li>
<li><strong>NIF:</strong> ${TITULAR.nif}</li>
<li><strong>Domicilio social:</strong> ${TITULAR.domicilio}</li>
<li><strong>Datos registrales:</strong> ${TITULAR.registro}</li>
<li><strong>Correo electrónico:</strong> <a href="mailto:${TITULAR.email}">${TITULAR.email}</a></li>
${tel ? `<li><strong>Teléfono:</strong> <a href="tel:+34${tel.replace(/ /g, '')}">${tel}</a></li>` : ''}
</ul>`;
}

function cabeceraLegal(titulo) {
  return `<section class="section"><div class="wrap narrow article">
<h1>${titulo}</h1>
<p class="muted small">Última actualización: ${ACTUALIZADO}</p>`;
}

const CIERRE = '</div></section>';

function avisoLegal(tel) {
  return cabeceraLegal('Aviso legal') + `
<h2>1. Datos identificativos</h2>
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de 11 de julio, de servicios de la sociedad de la información y de comercio electrónico (LSSI-CE), se informa de que el sitio web alboreda.com es titularidad de:</p>
${datosTitular(tel)}

<h2>2. Qué es Alboreda</h2>
<p>Alboreda es una red de agentes inmobiliarios con delegaciones propias que intermedia en la compraventa y el alquiler de vivienda en España. A través de esta web se pueden consultar los inmuebles de la cartera, pedir una valoración gratuita, crear alertas de nuevos inmuebles y ponerse en contacto con un agente o con una delegación.</p>
<p>La intermediación la presta ${TITULAR.razon} o la delegación que corresponda en cada zona. El contrato de compraventa o de arrendamiento se firma siempre entre el propietario y la parte compradora o arrendataria.</p>

<h2>3. Información sobre los inmuebles</h2>
<p>Las superficies, características, certificados energéticos y precios que aparecen en las fichas proceden de la información facilitada por los propietarios y de fuentes oficiales como el Catastro. Son orientativos y no constituyen oferta contractual: deben comprobarse antes de cualquier operación. Los precios pueden cambiar sin previo aviso y los inmuebles están sujetos a disponibilidad.</p>
<p>Por privacidad del propietario, la ubicación de los inmuebles se muestra de forma aproximada hasta que la visita se concierta con un agente.</p>

<h2>4. Condiciones de uso</h2>
<p>El acceso a la web es libre y gratuito, salvo el coste de la conexión. Quien la use se compromete a hacerlo conforme a la ley y a este aviso legal, y a no emplear sus contenidos para actividades ilícitas ni para dañar la web o a terceros. Queda prohibido extraer de forma masiva los datos de los anuncios o de los agentes, de forma manual o automatizada, con rastreadores, bots o herramientas de inteligencia artificial.</p>

<h2>5. Propiedad intelectual</h2>
<p>Los textos, el diseño, las fotografías, la marca y el código de esta web pertenecen a ${TITULAR.razon} o se usan con autorización. Se permite enlazar a sus páginas públicas; cualquier otro uso requiere permiso por escrito.</p>

<h2>6. Responsabilidad</h2>
<p>Trabajamos para que la información sea exacta y esté actualizada, pero no garantizamos que esté libre de errores ni que la web esté siempre disponible. Tampoco respondemos de los contenidos de las webs de terceros a las que se enlace.</p>

<h2>7. Oposición a comunicaciones comerciales no solicitadas</h2>
<p>${TITULAR.razon} se opone expresamente a recibir comunicaciones comerciales, publicitarias o promocionales que no haya solicitado o autorizado previamente, por cualquier medio, conforme al artículo 21 de la Ley 34/2002 (LSSI-CE) y al artículo 66 de la Ley 11/2022, General de Telecomunicaciones. Las direcciones de correo, teléfonos y formularios que aparecen en esta web se publican solo para atender a propietarios, compradores, arrendatarios y agentes. Su publicación no supone consentimiento para recibir publicidad, y queda prohibido recopilarlos o utilizarlos con fines comerciales. Cualquier comunicación comercial recibida sin consentimiento previo será denunciada ante la Agencia Española de Protección de Datos.</p>

<h2>8. Privacidad y cookies</h2>
<p>El tratamiento de los datos personales se explica en la <a href="/privacidad/">política de privacidad</a>, y lo que se guarda en el navegador, en la <a href="/cookies/">política de cookies</a>.</p>

<h2>9. Legislación y jurisdicción</h2>
<p>Se aplica la legislación española. Si quien usa la web tiene la condición de consumidor, serán competentes los juzgados de su domicilio; en los demás casos, los de A Coruña.</p>
` + CIERRE;
}

function privacidad(tel) {
  return cabeceraLegal('Política de privacidad') + `
<p>Aquí se explica qué datos recogemos en alboreda.com, para qué los usamos, cuánto tiempo los guardamos y cómo ejercer los derechos que da el Reglamento (UE) 2016/679 (RGPD) y la Ley Orgánica 3/2018 (LOPDGDD).</p>

<h2>1. Responsable del tratamiento</h2>
${datosTitular(tel)}

<h2>2. Qué datos tratamos y con qué finalidad</h2>
<ul>
<li><strong>Contacto con un agente o con una delegación, y solicitudes de visita</strong> (formularios de las fichas de inmueble, de los perfiles de agente y de las páginas de oficina): nombre, teléfono, correo electrónico y el mensaje que escribas. Los usamos para responderte, organizar la visita y hacer el seguimiento de tu interés en ese inmueble.</li>
<li><strong>Valoración gratuita de una vivienda</strong> (formulario de «Vender con Alboreda»): nombre, teléfono, correo, dirección o zona del inmueble y los datos que nos des sobre él (tipo, superficie, estado, si está alquilado). Los usamos para preparar la valoración y para que el agente de tu zona se ponga en contacto contigo.</li>
<li><strong>Alertas de inmuebles</strong>: correo electrónico y, si nos lo das, teléfono, además de los criterios de búsqueda que elijas (zona, tipo, operación y precio). Los usamos solo para avisarte de los inmuebles que encajan con esos criterios. Antes de activar la alerta te enviamos un mensaje para que confirmes que el contacto es tuyo.</li>
<li><strong>Alta como agente</strong> (formulario de «Únete como agente»): nombre, teléfono, correo, zona en la que quieres trabajar y tu experiencia profesional. Los usamos para valorar tu candidatura y contactar contigo.</li>
<li><strong>Datos técnicos</strong>: la dirección IP desde la que se envía un formulario, que usamos solo para evitar envíos automáticos y se descarta enseguida.</li>
</ul>
<p>No pedimos datos de categorías especiales. Si nos los envías por error, los eliminaremos.</p>

<h2>3. Base jurídica</h2>
<ul>
<li><strong>Responder a tu consulta, preparar la valoración y organizar las visitas:</strong> las medidas precontractuales que nos pides (artículo 6.1.b RGPD).</li>
<li><strong>Alertas de inmuebles y cualquier aviso comercial:</strong> tu consentimiento, que das al marcar la casilla del formulario y confirmar el contacto (artículo 6.1.a RGPD y artículo 21 LSSI). Puedes retirarlo cuando quieras, y cada aviso lleva un enlace para darte de baja.</li>
<li><strong>Candidaturas de agentes:</strong> las medidas previas a una posible relación profesional, a petición tuya (artículo 6.1.b).</li>
<li><strong>Seguridad de la web y prevención de envíos automáticos:</strong> nuestro interés legítimo en que los formularios funcionen (artículo 6.1.f).</li>
<li><strong>Obligaciones contables y fiscales,</strong> si llegamos a intermediar en una operación (artículo 6.1.c).</li>
</ul>

<h2>4. Cuánto tiempo los guardamos</h2>
<ul>
<li>Consultas que no terminan en encargo: un máximo de 12 meses desde el último contacto.</li>
<li>Valoraciones que no terminan en encargo de venta: un máximo de 12 meses desde que las pides.</li>
<li>Alertas de inmuebles: hasta que te des de baja o retires el consentimiento. Si una alerta lleva 24 meses sin que abras ningún aviso, la damos de baja nosotros.</li>
<li>Candidaturas de agentes: un máximo de 12 meses, salvo que nos pidas antes que las borremos.</li>
<li>Clientes: mientras dure el encargo y, después, durante los plazos legales (en general, 6 años para la documentación mercantil y 4 para la fiscal).</li>
</ul>

<h2>5. A quién se comunican</h2>
<ul>
<li><strong>Al agente o a la delegación de Alboreda</strong> que vaya a atenderte, que trata tus datos dentro de nuestra organización y con nuestras instrucciones.</li>
<li><strong>A proveedores que nos prestan servicios</strong> como encargados del tratamiento: alojamiento web, correo electrónico y la herramienta interna en la que registramos las solicitudes. Solo acceden a los datos para prestarnos el servicio y tienen firmado el contrato que exige el artículo 28 RGPD.</li>
<li><strong>A la otra parte de la operación,</strong> solo cuando una compraventa o un alquiler avanza y es necesario para formalizarlo, y después de avisarte.</li>
<li>A las administraciones públicas y juzgados cuando lo exija la ley.</li>
</ul>
<p>No vendemos ni cedemos tus datos a terceros para que te hagan publicidad.</p>

<h2>6. Transferencias internacionales</h2>
<p>Nuestros proveedores tratan los datos dentro del Espacio Económico Europeo. Si alguno los tratase fuera, sería con una decisión de adecuación de la Comisión Europea o con las garantías del capítulo V del RGPD, y lo indicaríamos en esta página.</p>

<h2>7. Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación y la portabilidad de tus datos, y retirar tu consentimiento en cualquier momento, escribiendo a <a href="mailto:${TITULAR.email}">${TITULAR.email}</a> e indicando qué derecho quieres ejercer. Si hace falta para identificarte, te pediremos un documento que lo acredite. Si crees que no hemos tratado bien tus datos, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">aepd.es</a>).</p>

<h2>8. Seguridad</h2>
<p>La web funciona con conexión cifrada (HTTPS) y aplicamos medidas técnicas y organizativas razonables para proteger los datos frente a pérdidas, accesos no autorizados o alteraciones.</p>

<h2>9. Cookies</h2>
<p>Lo que se guarda en tu navegador está explicado en la <a href="/cookies/">política de cookies</a>.</p>

<h2>10. Cambios</h2>
<p>Si cambiamos esta política, lo indicaremos aquí con la fecha de actualización.</p>
` + CIERRE;
}

function cookies() {
  return cabeceraLegal('Política de cookies') + `
<p>Esta web no usa cookies de analítica, de publicidad ni de seguimiento. No hay rastreadores, ni píxeles publicitarios, ni perfilado de visitantes, así que no te pedimos consentimiento para nada de eso: directamente no existe.</p>

<h2>1. Qué guardamos en tu navegador</h2>
<p>Usamos el almacenamiento local del navegador, que no son cookies pero se le parece, para dos cosas que pides tú al usar la web:</p>
<ul>
<li><strong><code>alb_favs</code></strong>: los inmuebles que marcas como favoritos, para que sigan ahí cuando vuelvas. Se guarda solo en tu dispositivo y no nos llega a nosotros.</li>
<li><strong><code>alb_precios</code></strong>: los precios medios de la última zona que consultas, para no volver a pedirlos al servidor. También se queda en tu dispositivo.</li>
</ul>
<p>Las dos están exentas del deber de consentimiento previo del artículo 22.2 de la LSSI, porque son estrictamente necesarias para prestar el servicio que tú has solicitado. Puedes borrarlas en cualquier momento desde las opciones de privacidad de tu navegador; si lo haces, perderás la lista de favoritos de ese dispositivo.</p>

<h2>2. Mapas</h2>
<p>Las fichas de inmueble y las páginas de oficina incluyen un mapa que <strong>no se carga solo</strong>: hay que pulsar el botón «Cargar mapa». Hasta que lo pulsas no se conecta con ningún tercero. Al pulsarlo, tu navegador descarga la librería de mapas desde unpkg.com y las imágenes del mapa desde OpenStreetMap, que reciben tu dirección IP para poder servirlas. Si prefieres no hacerlo, no pulses el botón: el resto de la ficha funciona igual.</p>

<h2>3. Fuentes tipográficas</h2>
<p>Las fuentes de la web están alojadas en nuestro propio servidor, así que verlas no envía ningún dato a terceros.</p>

<h2>4. Si esto cambia</h2>
<p>Si en el futuro añadimos analítica o publicidad, actualizaremos esta página y te pediremos el consentimiento con un banner antes de instalar nada que no esté exento.</p>

<h2>5. Más información</h2>
<p>Los datos que nos envías por los formularios se explican en la <a href="/privacidad/">política de privacidad</a>.</p>
` + CIERRE;
}

module.exports = { avisoLegal, privacidad, cookies, TITULAR, ACTUALIZADO };
