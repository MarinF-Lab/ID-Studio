// Modo claro u oscuro: el elegido en la app o, si no hay ninguno, el del teléfono. `Android` pinta las barras a juego.
const systemLight = matchMedia('(prefers-color-scheme: light)'), chosenTheme = () => localStorage.getItem('tema') || '';
function setTheme(choice) {
  if (choice != null) choice ? localStorage.setItem('tema', choice) : localStorage.removeItem('tema');
  const theme = chosenTheme() || (systemLight.matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = theme; window.Android?.tema(theme === 'light');
  document.querySelectorAll('img[src*="idstudio-marca-"]').forEach(i => { i.src = i.src.replace(/marca-(dark|light)/, 'marca-' + theme); });
}
setTheme(); systemLight.addEventListener('change', () => setTheme());
