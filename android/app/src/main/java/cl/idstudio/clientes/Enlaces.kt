package cl.idstudio.clientes

/** Lo único que la app abre fuera: los tres canales de contacto. */
fun permitido(url: String) =
    listOf("https://wa.me/", "https://www.instagram.com/", "mailto:").any(url::startsWith)
