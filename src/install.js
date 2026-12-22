// Botón «Instalar»: deja la app en la pantalla de inicio (Android / PC) o explica cómo (iPhone).
export function detectPlatform(ua, touchPoints = 0) {
  // iPad con iPadOS se presenta como Mac; se distingue por la pantalla táctil.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  return 'pc';
}

const STEPS = {
  iphone: ['Abre esta página en <b>Safari</b>.', 'Toca el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba).',
    'Elige <b>Agregar a inicio</b> y luego <b>Agregar</b>.'],
  android: ['Toca el menú <b>⋮</b> de Chrome, arriba a la derecha.', 'Elige <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.'],
  pc: ['En Chrome o Edge, haz clic en el ícono <b>Instalar</b> al final de la barra de direcciones.',
    'O abre el menú <b>⋮</b> y elige <b>Instalar Precios del almacén</b>.'],
};

export const installHelp = platform =>
  `<h2 id="sheet-titulo">Dejar en la pantalla de inicio</h2><ol class="pasos">${STEPS[platform].map(s => `<li>${s}</li>`).join('')}</ol>` +
  '<p class="nota">Así se abre como una app, sin barra del navegador, y funciona sin señal.</p>';

if (typeof window !== 'undefined') {
  let prompt = null; // se escucha antes de cargar app.js para no perder el aviso del navegador
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
  const { actions, openSheet, toast } = await import('./app.js');
  const btn = document.querySelector('#instalar');
  const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

  btn.hidden = installed;
  addEventListener('appinstalled', () => { btn.hidden = true; toast('Listo: quedó en la pantalla de inicio.'); });

  actions.instalar = async () => {
    if (!prompt) return openSheet(installHelp(platform)); // iPhone, Firefox, o el navegador aún no lo ofrece
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    prompt = null;
    if (outcome === 'accepted') btn.hidden = true;
  };
}
