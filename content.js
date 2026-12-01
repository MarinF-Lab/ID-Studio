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
  {name: 'Nombre Apellido', role: 'Fundador · Desarrollo', bio: 'Diseña y construye las plataformas de ID Studio, de la idea a producción.', initials: 'NA', color: '#F95A8A', photo: null, provisional: true},
  {name: 'Nombre Apellido', role: 'Diseño de interfaz', bio: 'Convierte procesos complejos en pantallas claras y fáciles de usar.', initials: 'NA', color: '#7B5CFF', photo: null, provisional: true},
  {name: 'Nombre Apellido', role: 'Soporte y operaciones', bio: 'Mantiene los sistemas en línea y acompaña a cada cliente después del lanzamiento.', initials: 'NA', color: '#3EE6C4', photo: null, provisional: true},
];

// Planes (escena Planes). price: texto libre ("desde $X", "$X/mes").
// payUrl: link de pago de Mercado Pago; mientras sea null, el botón abre "Cotizar".
// tipo: con qué opción se preselecciona el formulario de contacto.
window.PLANS = {
  servicios: [
    {name: 'Landing', price: 'desde $—', period: 'pago único', desc: 'Una página que presenta tu negocio y convierte visitas en contactos.', features: ['Diseño a medida', 'Optimizada para celular y Google', 'Formulario de contacto', 'Publicación incluida'], tipo: 'Web o tienda online', payUrl: null, provisional: true},
    {name: 'Web + tienda', price: 'desde $—', period: 'pago único', desc: 'Sitio completo con catálogo, carrito y panel para administrar productos.', features: ['Catálogo y carrito', 'Panel de administración', 'Pagos online', 'Capacitación de uso'], tipo: 'Web o tienda online', payUrl: null, featured: true, provisional: true},
    {name: 'Software a medida', price: 'desde $—', period: 'según alcance', desc: 'Un sistema hecho para tus procesos: gestión, reportes, cuentas y roles.', features: ['Levantamiento de procesos', 'Prototipo navegable', 'Desarrollo por etapas', 'App instalable (PWA)'], tipo: 'Software a medida', payUrl: null, provisional: true},
    {name: 'Mantenimiento', price: '$—', period: '/mes', desc: 'Tu sistema en línea, seguro y mejorando mes a mes.', features: ['Monitoreo y respaldos', 'Actualizaciones de seguridad', 'Horas de mejoras incluidas', 'Soporte por WhatsApp y correo'], tipo: 'Mantenimiento', payUrl: null, provisional: true},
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
