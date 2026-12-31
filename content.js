// ── Contenido editable · ID Studio ──
// Todo lo marcado con provisional: true es TEXTO DE EJEMPLO y muestra la etiqueta
// "Ejemplo" en la web. Reemplázalo por los datos reales y quita esa marca.

window.SITE = {
  // Número de WhatsApp con código de país, solo dígitos (ej. '56912345678').
  // Mientras sea null, los botones de WhatsApp no se muestran.
  whatsapp: null,
};

// Equipo (escena Nosotros). photo: ruta a una imagen cuadrada, o null para usar las iniciales.
window.TEAM = [
  {name: 'Isaac Marin', role: 'Socio fundador · Desarrollo', bio: 'Diseña y programa las plataformas de ID Studio, desde la primera idea hasta su puesta en producción.', initials: 'IM', color: '#F95A8A', photo: null},
  {name: 'Dionicio Toyo', role: 'Socio fundador · Comercial', bio: 'Conoce a cada cliente, entiende su negocio y se asegura de que cada proyecto resuelva lo que necesita.', initials: 'DT', color: '#7FA8F0', photo: null},
];
// Tarjeta final del equipo (se muestra mientras sea distinta de null)
window.JOIN = {title: 'Estamos creciendo', text: '¿Diseñas o programas y eres del Maule? Escríbenos: queremos sumar más personas al equipo.', note: 'Atención remota a todo Chile · Lun–Vie 9:00–18:00'};

// Planes, packs y servicios se editan desde la app de clientes. Lo de aquí es el respaldo si la web no puede leerlos.
// Planes (escena Planes). price: texto libre ("desde $X", "$X/mes").
// payUrl: link de pago de Mercado Pago; mientras sea null, el botón abre "Cotizar".
// tipo: con qué opción se preselecciona el formulario de contacto.
// grupo: de los servicios con el mismo grupo solo se puede elegir uno (una tienda ya incluye el sitio web).
// Packs: su precio reemplaza a la suma de los servicios de `incluye` (escribe sus nombres igual que abajo).
window.PACKS = [
  {name: 'Pack Emprende', price: 'desde $110.000', save: 'Ahorras $10.000', desc: 'Identidad visual + sitio web informativo: tu negocio con marca propia y presencia en internet.', tipo: 'Web o tienda online', incluye: ['Identidad visual', 'Sitio web informativo']},
];

window.PLANS = {
  servicios: [
    {name: 'Sitio web informativo', price: 'desde $75.000', period: 'IVA incluido · pago único', desc: 'Una web de hasta 5 secciones que presenta tu negocio y convierte visitas en contactos.', features: ['Diseño a medida', 'Optimizada para celular y Google', 'Formulario de contacto', 'Publicación incluida'], tipo: 'Web o tienda online', payUrl: null, grupo: 'web'},
    {name: 'Tienda online', price: 'desde $120.000', period: 'IVA incluido · pago único', desc: 'Catálogo, carrito y panel para administrar tus productos y pedidos.', features: ['Catálogo y carrito', 'Panel de administración', 'Pagos online', 'Capacitación de uso'], tipo: 'Web o tienda online', payUrl: null, grupo: 'web', featured: true},
    {name: 'Aplicación a medida', price: 'desde $200.000', period: 'IVA incluido · según alcance', desc: 'Un sistema hecho para tus procesos: gestión, reportes, cuentas y roles.', features: ['Levantamiento de procesos', 'Prototipo navegable', 'Desarrollo por etapas', 'App instalable (PWA)'], tipo: 'Software a medida', payUrl: null},
    {name: 'Identidad visual', price: 'desde $45.000', period: 'IVA incluido · pago único', desc: 'Logotipo y manual de marca para que tu negocio se vea igual en todas partes.', features: ['Logotipo en versiones claro y oscuro', 'Paleta de colores y tipografías', 'Manual de uso', 'Archivos listos para redes e impresión'], tipo: 'Otro / aún no sé', payUrl: null},
    {name: 'Mantenimiento', price: 'desde $15.000', period: 'al mes · IVA incluido', desc: 'Tu sitio o sistema en línea, seguro y al día, sin que tengas que preocuparte.', features: ['Hosting y respaldos', 'Actualizaciones de seguridad', 'Pequeños cambios incluidos', 'Soporte por WhatsApp y correo'], tipo: 'Mantenimiento', payUrl: null},
  ],
  productos: [
    {name: 'ID Contable · Básico', price: '$—', period: '/mes', desc: 'Para estudios contables que parten con pocos clientes.', features: ['Hasta 10 empresas', 'Consultas al SII', 'Reportes mensuales'], tipo: 'Producto: ID Contable', payUrl: null, provisional: true},
    {name: 'ID Contable · Pro', price: '$—', period: '/mes', desc: 'Para estudios en crecimiento que necesitan trabajar en equipo.', features: ['Hasta 50 empresas', 'Usuarios y roles', 'Indicadores económicos', 'Soporte prioritario'], tipo: 'Producto: ID Contable', payUrl: null, featured: true, provisional: true},
    {name: 'ID Contable · Empresa', price: 'a convenir', period: '', desc: 'Para firmas grandes con necesidades especiales.', features: ['Empresas ilimitadas', 'Integraciones a medida', 'Acompañamiento dedicado'], tipo: 'Producto: ID Contable', payUrl: null, provisional: true},
  ],
};

// Testimonios (escena Nosotros). Solo reales y con permiso del cliente.
// Mientras la lista esté vacía, el bloque no se muestra.
// Formato: {quote: '…', name: 'Nombre', company: 'Empresa'}
window.TESTIMONIALS = [];
