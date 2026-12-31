# App de clientes · Android

Muestra las consultas que llegan desde la web y permite responderlas, y edita los planes y servicios que la web muestra. El panel (`app/src/main/assets/`) va dentro
de la app; de internet solo llegan los datos. Kotlin hace lo que una página no puede: elegir la cuenta de Google,
abrir WhatsApp, Instagram o el correo, y guardar la copia.

- **Acceso:** lo decide `firestore.rules`. Solo ven datos las cuentas con un documento `autorizados/<código>`, que se
  crea en la consola de Firebase. La app muestra ese código a quien aún no tiene permiso.
- **Planes:** un solo documento público, `publico/planes`; la web lo lee al cargar. `tools/planes-iniciales.js --subir` lo crea una vez desde
  `content.js`; después se edita en la app.
- **Compilar:** GitHub Actions, «App de clientes (Android)». El APK queda 7 días en la ejecución. Subir `versionCode` en cada entrega.
- **Firma:** los secretos `CLIENTES_FIRMA_B64` y `CLIENTES_FIRMA_CLAVE` y la variable `CLIENTES_CERT_SHA256`. Sin la misma
  firma no se puede actualizar la app ni entrar con Google (su huella está registrada en Firebase).
- **Firebase JS 12.19.0** va incluido (`firebase-*.js`, de gstatic.com, con la importación de `firebase-app.js` cambiada a local).
- **Probar:** `node tools/probar-panel.js` (datos inventados, Android por USB). Para verlo: `tools/panel-demo.html`.
