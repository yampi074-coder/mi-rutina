// =====================================================
// app.js — El "cerebro": router (qué pantalla mostrar),
// guardia de seguridad, menú y globitos de las gráficas.
// =====================================================

import { verificarToken, renovarSiHaceFalta, cerrarSesion } from './auth.js';
import * as login from './vistas/login.js';
import * as inicio from './vistas/inicio.js';
import * as dinero from './vistas/dinero.js';
import * as gym from './vistas/gym.js';
import * as habitos from './vistas/habitos.js';
import * as stats from './vistas/stats.js';
import * as salud from './vistas/salud.js';
import { aplicarFijos } from './db.js';
import * as ajustes from './vistas/ajustes.js';

// Cada ruta de la URL (#/algo) apunta a una pantalla
const RUTAS = {
  '/login': { vista: login, titulo: 'Mi Rutina', publica: true },
  '/inicio': { vista: inicio, titulo: 'Inicio' },
  '/dinero': { vista: dinero, titulo: 'Dinero' },
  '/gym': { vista: gym, titulo: 'Gym' },
  '/salud': { vista: salud, titulo: 'Salud' },
  '/habitos': { vista: habitos, titulo: 'Hábitos' },
  '/stats': { vista: stats, titulo: 'Estadísticas' },
  '/ajustes': { vista: ajustes, titulo: 'Ajustes' },
};

const main = document.querySelector('#contenido');
const ir = ruta => (location.hash = '#' + ruta);

// ---------- Router con guardia ----------
async function navegar() {
  const ruta = location.hash.slice(1) || '/inicio';
  const destino = RUTAS[ruta];

  // Ruta que no existe → inicio
  if (!destino) return ir('/inicio');

  const sesion = await verificarToken();

  // 🛡️ GUARDIA: sin token válido no se entra a ninguna pantalla privada,
  // aunque escribas la URL a mano
  if (!destino.publica && !sesion) {
    sessionStorage.setItem('destino', ruta);
    return ir('/login');
  }
  // Si ya tienes sesión, no tiene sentido ver el login
  if (ruta === '/login' && sesion) return ir('/inicio');

  if (sesion) {
    await renovarSiHaceFalta();
    // Registrar gastos/ingresos fijos que ya tocan este mes
    const nuevos = aplicarFijos();
    if (nuevos.length) sessionStorage.setItem('fijosNuevos', JSON.stringify(nuevos));
  }

  document.body.classList.toggle('sin-sesion', !sesion);
  document.querySelector('#titulo').textContent = destino.titulo;
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('activo', a.getAttribute('href') === '#' + ruta));

  main.innerHTML = '';
  destino.vista.render(main, ir);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', navegar);
navegar();

// ---------- Bloqueo por inactividad ----------
// Si la app estuvo en segundo plano y el token venció, vuelve al login
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible') {
    const ruta = location.hash.slice(1);
    if (!RUTAS[ruta]?.publica && !(await verificarToken())) navegar();
  }
});

// Cada minuto revisa si la sesión venció
setInterval(async () => {
  const ruta = location.hash.slice(1);
  if (!RUTAS[ruta]?.publica && !(await verificarToken())) {
    cerrarSesion();
    navegar();
  }
}, 60 * 1000);

// Botón de bloquear en la barra de arriba
document.querySelector('#b-bloquear').onclick = () => { cerrarSesion(); ir('/login'); };

// ---------- Globitos (tooltips) para las gráficas ----------
const tip = document.querySelector('#tip');
function mostrarTip(e) {
  const t = e.target.closest('[data-tip]');
  if (!t) return (tip.hidden = true);
  tip.textContent = t.dataset.tip;
  tip.hidden = false;
  const x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, e.clientX - tip.offsetWidth / 2));
  tip.style.left = x + 'px';
  tip.style.top = e.clientY - tip.offsetHeight - 14 + 'px';
}
document.addEventListener('pointermove', mostrarTip);
document.addEventListener('pointerdown', mostrarTip);
document.addEventListener('scroll', () => (tip.hidden = true), true);

// ---------- Service worker (para que funcione sin internet e instalable) ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
