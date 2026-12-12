// =====================================================
// temporizador.js — Cuenta regresiva para el descanso entre series.
// Se ve como una pastilla flotante encima del menú, en cualquier pantalla.
// Usamos la HORA en que termina (no restar 1 cada segundo), así no se
// desfasa aunque el celular ponga la app en pausa un momento.
// =====================================================

let fin = 0;
let intervalo = null;
const caja = () => document.querySelector('#timer');

export function iniciarDescanso(segundos) {
  fin = Date.now() + segundos * 1000;
  clearInterval(intervalo);
  intervalo = setInterval(tic, 250);
  tic();
}

export function detenerDescanso() {
  clearInterval(intervalo);
  intervalo = null;
  caja().hidden = true;
}

function tic() {
  const el = caja();
  const resta = Math.ceil((fin - Date.now()) / 1000);

  if (resta <= 0) {
    clearInterval(intervalo);
    intervalo = null;
    el.innerHTML = '<b>¡A darle! 💪 Siguiente serie</b>';
    el.classList.add('listo');
    avisar();
    setTimeout(() => { el.hidden = true; el.classList.remove('listo'); }, 4000);
    return;
  }

  const m = Math.floor(resta / 60);
  const s = String(resta % 60).padStart(2, '0');
  el.hidden = false;
  el.innerHTML = `
    <span>⏱️ Descanso</span>
    <b>${m}:${s}</b>
    <button data-mas aria-label="Sumar 15 segundos">+15</button>
    <button data-parar aria-label="Parar">✕</button>`;
  el.querySelector('[data-mas]').onclick = () => { fin += 15000; tic(); };
  el.querySelector('[data-parar]').onclick = detenerDescanso;
}

// Vibración + pitido + notificación si la app está en segundo plano
function avisar() {
  navigator.vibrate?.([300, 150, 300]);
  try {
    const ctx = new AudioContext();
    [0, 0.25].forEach(t => {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.frequency.value = 880;
      vol.gain.setValueAtTime(0.2, ctx.currentTime + t);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      osc.connect(vol).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.2);
    });
  } catch { /* sin sonido */ }

  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    navigator.serviceWorker?.getRegistration().then(r => r?.showNotification('¡Se acabó el descanso! 💪', { body: 'Vamos con la siguiente serie', icon: 'icons/icon-192.png', tag: 'descanso' }));
  }
}
