// ── Firebase · ID Studio ──
// Se carga bajo demanda (import dinámico) solo cuando alguien envía el formulario.
// La configuración web de Firebase es pública por diseño; la seguridad la dan
// las reglas de Firestore (firestore.rules): la web solo puede CREAR mensajes, y con la cuenta de Google de quien escribe.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { initializeAuth, inMemoryPersistence, browserPopupRedirectResolver, signInWithPopup, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
// Versión ligera: sin conexión falla al momento. La completa deja el envío en espera sin avisar y el mensaje se pierde.
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore-lite.js";

const firebaseConfig = {
  apiKey: "AIzaSyAjCxtWTbctqsXX3ohIcbcFeDe8-jFxcnk",
  authDomain: "id-studio-53f5a.web.app",
  projectId: "id-studio-53f5a",
  storageBucket: "id-studio-53f5a.firebasestorage.app",
  messagingSenderId: "240572086932",
  appId: "1:240572086932:web:e683693942f0e32f4f9281",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
// La sesión solo vive en esta página: no queda abierta en equipos compartidos ni cambia la del panel.
const auth = initializeAuth(app, {persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver});

// Guarda un mensaje del formulario en la colección "mensajes".
// Solo envía los campos que las reglas aceptan. Pide la cuenta de Google si aún no se ha entrado.
export async function enviarMensaje({tipo, plazo, plan, nombre, whatsapp, instagram, correo, mensaje, privacidad}) {
  const user = auth.currentUser || (await signInWithPopup(auth, new GoogleAuthProvider())).user;
  const doc = {tipo, nombre, privacidad, origen: "web", uid: user.uid, cuenta: user.email, creado: serverTimestamp()};
  if (plazo) doc.plazo = plazo;
  if (plan) doc.plan = plan;
  if (whatsapp) doc.whatsapp = whatsapp;
  if (instagram) doc.instagram = instagram;
  if (correo) doc.correo = correo;
  if (mensaje) doc.mensaje = mensaje;
  const ref = await addDoc(collection(db, "mensajes"), doc);
  return ref.id;
}
