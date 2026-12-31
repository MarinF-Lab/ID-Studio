# ID Studio — DESIGN.md

**Concepto:** *Capas con profundidad, en escenas.*
La web se recorre como una secuencia de seis escenas a pantalla completa (sin scroll
infinito). La profundidad no viene de modelos 3D sino de **capas planas** a distintas
alturas, con sombras suaves y movimiento con **física de resorte**. Cada escena tiene
su propia forma de interacción.

**Prohibido:** modelos 3D tipo CGI, glassmorphism, orbes difusos, texto con degradado,
emoji como iconos, tarjetas idénticas en fila, scroll infinito.

---

## Escenas

| # | Escena | Interacción |
|---|---|---|
| 1 | Inicio | Portátil plano por capas (globo, ventanas de SIGEDUAL e ID Contable, tapa, teclado, etiquetas) con parallax de cursor, dedo o inclinación, y la **terminal interactiva** en su pantalla (`ayuda`, `servicios`, `portafolio`, `proceso`, `contacto`, `proyectos`, `limpiar`). Entre Inicio y Portafolio la cámara entra en la pantalla y sale de ella |
| 2 | Servicios | **Línea del boceto al producto**: la composición está dos veces, dibujada en líneas (`.draft`, una copia que crea `script.js`) y terminada; arrastrar la línea decide cuánto se ve de cada una y separa las capas. El **selector** la desarma y la recompone, y cada servicio empieza en boceto. "Cotizar esto" preselecciona el formulario |
| 3 | Portafolio | **Un proyecto cada vez** en un carrusel con desplazamiento nativo + **filtros** por categoría. En computador y tableta, un **índice** con todos los proyectos a la vista (un toque lleva a cada uno); en computador, flechas grandes a los lados, ← → en toda la sección y todo dentro de la ventana, sin desplazarse (desde unos 600 px de alto). En el celular se desliza. Cada proyecto tiene tres capas planas (número y órbita, ventana, detalle de lo que hace) que se separan al deslizar, movidas por CSS (`view-timeline`) y sin JavaScript por fotograma. Las ventanas no llevan cifras inventadas y muestran la dirección real. Datos en `projects.js`; el dibujo de cada proyecto, en `ART` (`script.js`) |
| 4 | Planes | **Pila de capas**: cada servicio que se toca sale de su fila y cae sobre la pila; el total suma los precios (los que se editan en la app Clientes ID, documento `publico/planes`; si no se pueden leer, los de `content.js`) y aplica el pack si están sus servicios. De un mismo `grupo` solo se elige uno. Tocar una capa de atrás la trae delante; "Cotizar" lleva la lista al formulario (máximo 80 caracteres, el límite de la base) |
| 5 | Nosotros | Tres pestañas. **Equipo**: baraja que se arrastra. **Propósito**: el visitante escribe el nombre de su negocio y lo ve en una web, una tarjeta y un celular (no se guarda; "Lo quiero así" lo pone en el mensaje). **Cómo trabajamos**: línea de tiempo arrastrable (4 etapas) con entregables por profundidad |
| 6 | Contacto | **Formulario por pasos** (tipo → plazo → canal de contacto → datos → resumen); cada respuesta queda como una capa detrás del formulario y se toca para cambiarla. Se navega y se rellena sin cuenta; la entrada con Google se pide solo al pulsar «Enviar» |

**Navegación:** rueda/trackpad (un gesto = una escena, se ignora la inercia), deslizar en
móvil, ↑/↓/PageUp/PageDown/Espacio, puntos laterales, menú y `#hash` por escena.
Si una escena es más alta que la pantalla, primero se recorre por dentro.

**Transición entre escenas:** cada elemento con clase `.t` y `data-z` (0–1) sale y entra
con un desplazamiento proporcional a su profundidad: lo cercano viaja más. Salida
`cubic-bezier(.55,0,.75,.2)` ~0.5–0.7 s; entrada `cubic-bezier(.16,1,.3,1)` 0.98 s con
retraso escalonado por `data-z`. La dirección se invierte al retroceder.

**Efectos en CSS, no en JavaScript** (regla del servidor): `@starting-style` en lo que aparece (menú,
campos de contacto, avisos), `interpolate-size` en la pestaña de Servicios y `field-sizing` en el
mensaje. Sin soporte, todo aparece sin efecto. No hay `<select>` ni cabeceras `sticky`: si se añaden,
llevan `appearance: base-select` y `scroll-state(stuck: top)`.

## Color (modo oscuro y claro)

La marca completa (logo, tokens, componentes) está en el manual y en el kit `brand/v1/`. El modo oscuro es el predeterminado; `data-theme="light"` en `<html>` activa el claro. La elección se guarda en `localStorage` (`ids-theme`); si no hay elección, se sigue el modo del sistema.

| Token | Oscuro | Claro | Rol |
|---|---|---|---|
| `--bg` | `#121F30` | `#D9DDE2` | Fondo (el del logo) |
| `--bg-2` / `--bg-3` / `--bg-4` | `#182839` / `#1F3246` / `#2B3D52` | `#ECEFF2` / `#FFFFFF` / `#E3E8ED` | Superficies por nivel de elevación |
| `--ink` / `--ink-2` / `--ink-3` | `#EDF2F7` / `#B4C3CF` / `#9CB0BD` | `#0A1922` / `#46596A` / `#4E6374` | Texto principal, secundario, terciario |
| `--signal` | `#F95A8A` | `#A23C69` | Acento: el `>` del logo. Acción principal y foco |
| `--plum` | `#843B5B` | `#722652` | Ciruela: la línea de la terminal del logo |
| `--screen` | `#0E1A29` | `#0C1A27` | Pantalla de la terminal: siempre oscura |
| `--online` / `--amber` / `--blue` | `#3EE6C4` / `#FFB547` / `#7FA8F0` | `#0F6B50` / `#8A5A00` / `#2F5FB3` | Estados: producción, beta, desarrollo |
| `--m-*` | | | Colores del logo (símbolo `#idMark`) |

## Tipografía

- **Títulos y logo:** Poppins 700 (600 en "Studio"), tracking −0.025em.
- **Texto:** Inter 400/600, base 17px.
- **Mono:** JetBrains Mono — etiquetas, terminal, contadores, el cursor `>_`.
- **Eslogan:** "Porque tu ID>_entidad importa" (en el `<h1>` con `aria-label` "Porque tu identidad importa").

## Profundidad y forma

- **Sombra natural en tres capas**, escalada por `--d` (profundidad 0–1.4):
  contacto (1px) + media + ambiente amplia. Más profundidad = sombra más grande y suave.
- Brillo superior `inset 0 1px 0 rgba(255,255,255,.06)` y borde `inset 0 0 0 1px var(--line)`.
- Radios: 16px tarjetas, 22px paneles grandes, 999px botones y chips.

## Movimiento

- Resorte amortiguado (`Spring`: rigidez 60–140, amortiguación 14–20) para parallax,
  arrastres y encaje; nada usa interpolación lineal.
- Los bucles de animación corren solo en la escena activa y con la pestaña visible, y los de Servicios se paran al llegar al reposo.
- Las capas que se mueven llevan **sombra corta** (`0 10px 22px`): `--shadow` es para lo que está quieto. Con las sombras grandes un Galaxy A71 baja de 57 a 32 fotogramas por segundo.
- `prefers-reduced-motion`: transiciones como fundido corto, sin parallax ni flotación.
