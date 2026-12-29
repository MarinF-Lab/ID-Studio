// ── Firebase · ID Studio ──
// Se carga bajo demanda (import dinámico) solo cuando alguien envía el formulario.
// La configuración web de Firebase es pública por diseño; la seguridad la dan
// las reglas de Firestore (firestore.rules): la web solo puede CREAR mensajes.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
// Versión ligera: sin conexión falla al momento. La completa deja el envío en espera sin avisar y el mensaje se pierde.
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore-lite.js";

const firebaseConfig = {
  apiKey: "AIzaSyAjCxtWTbctqsXX3ohIcbcFeDe8-jFxcnk",
  authDomain: "id-studio-53f5a.firebaseapp.com",
  projectId: "id-studio-53f5a",
  storageBucket: "id-studio-53f5a.firebasestorage.app",
  messagingSenderId: "240572086932",
  appId: "1:240572086932:web:e683693942f0e32f4f9281",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Guarda un mensaje del formulario en la colección "mensajes".
// Solo envía los campos que las reglas aceptan.
export async function enviarMensaje({tipo, plazo, plan, nombre, correo, mensaje, privacidad}) {
  const doc = {tipo, nombre, correo, privacidad, origen: "web", creado: serverTimestamp()};
  if (plazo) doc.plazo = plazo;
  if (plan) doc.plan = plan;
  if (mensaje) doc.mensaje = mensaje;
  const ref = await addDoc(collection(db, "mensajes"), doc);
  return ref.id;
}
