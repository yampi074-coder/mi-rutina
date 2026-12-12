// Pantalla de inicio: Pipo, alertas, hábitos de hoy y resumen
import { cargar, guardar, hoy, sumarDias, dinero, esc, saludDia } from '../db.js';
import { tocaMostrarResumen, htmlResumen, lunesPasado } from '../resumen.js';
import { dibujarMascota } from '../mascota.js';
import { analizar, habitosDelDia, racha, puedeNotificar, pedirPermiso, notificarSiHaceFalta } from '../alertas.js';

export function render(el) {
  const d = cargar();
  const r = analizar();
  const fecha = hoy();
  const hechos = d.checks[fecha] || [];
  const tocanHoy = habitosDelDia(d, fecha);

  // Resumen del mes
  const mes = fecha.slice(0, 7);
  let ingresos = 0, gastos = 0;
  d.movimientos.filter(m => m.fecha.startsWith(mes)).forEach(m => (m.tipo === 'ingreso' ? (ingresos += m.monto) : (gastos += m.monto)));

  // Entrenos esta semana (últimos 7 días)
  const hace7 = sumarDias(fecha, -6);
  const diasGym = new Set(d.entrenos.filter(e => e.fecha >= hace7).map(e => e.fecha)).size;
  const minutos = d.estudio.filter(e => e.fecha >= hace7).reduce((s, e) => s + e.minutos, 0);

  const mostrarBotonNotif = puedeNotificar() && Notification.permission === 'default';
  const salud = saludDia(fecha);

  // Gastos fijos que se registraron solos al abrir la app
  const fijosNuevos = JSON.parse(sessionStorage.getItem('fijosNuevos') || '[]');
  fijosNuevos.forEach(n => r.alertas.unshift({ tipo: 'bien', texto: `🔁 Se registró solo: ${n}` }));

  el.innerHTML = `
    <section class="tarjeta pipo ${r.animo}">
      ${dibujarMascota(r.animo)}
      <p class="burbuja">${esc(r.mensaje)}</p>
    </section>

    ${r.alertas.length ? `<section class="alertas">${r.alertas.map(a => `<div class="alerta ${a.tipo}">${esc(a.texto)}</div>`).join('')}</section>` : ''}

    ${tocaMostrarResumen() ? htmlResumen(lunesPasado(), { conBoton: true }) : ''}

    ${mostrarBotonNotif ? '<button id="b-notif" class="btn sec ancho">🔔 Activar notificaciones</button>' : ''}

    <section class="tarjeta">
      <h2>Hoy</h2>
      ${tocanHoy.length ? '' : '<p class="vacio">Hoy no tienes hábitos programados. ¡Descansa!</p>'}
      <ul class="checks">
        ${tocanHoy.map(h => `
          <li>
            <label class="${hechos.includes(h.id) ? 'hecho' : ''}">
              <input type="checkbox" data-id="${h.id}" ${hechos.includes(h.id) ? 'checked' : ''}>
              <span>${h.icono} ${esc(h.nombre)}</span>
              <small>🔥 ${racha(d, h)}</small>
            </label>
          </li>`).join('')}
      </ul>
    </section>

    <section class="resumen">
      <div class="tarjeta mini"><small>Saldo del mes</small><b class="${ingresos - gastos < 0 ? 'neg' : ''}">${dinero(ingresos - gastos)}</b></div>
      <div class="tarjeta mini"><small>Gym (7 días)</small><b>${diasGym} ${diasGym === 1 ? 'día' : 'días'}</b></div>
      <div class="tarjeta mini"><small>Estudio (7 días)</small><b>${(minutos / 60).toFixed(1)} h</b></div>
      <div class="tarjeta mini"><small>Cumplimiento</small><b>${r.semana === null ? '—' : Math.round(r.semana * 100) + '%'}</b></div>
    </section>

    <section class="tarjeta rapido">
      <div><small>💧 Agua</small><b>${salud.agua || 0} / ${d.metaAgua}</b></div>
      <button id="b-agua" class="btn chico">+ vaso</button>
      <div><small>😴 Anoche</small><b>${salud.sueno ? salud.sueno + ' h' : '—'}</b></div>
      <a href="#/salud" class="btn sec chico">Salud</a>
    </section>`;

  el.querySelector('#b-agua').onclick = () => { salud.agua = (salud.agua || 0) + 1; guardar(); navigator.vibrate?.(30); render(el); };

  const bResumen = el.querySelector('#b-resumen-ok');
  if (bResumen) bResumen.onclick = () => { d.resumenVisto = lunesPasado(); guardar(); render(el); };

  // Marcar / desmarcar hábitos
  el.querySelectorAll('.checks input').forEach(chk => {
    chk.onchange = () => {
      const lista = new Set(d.checks[fecha] || []);
      chk.checked ? lista.add(chk.dataset.id) : lista.delete(chk.dataset.id);
      d.checks[fecha] = [...lista];
      guardar();
      render(el);
    };
  });

  const b = el.querySelector('#b-notif');
  if (b) b.onclick = async () => { await pedirPermiso(); render(el); notificarSiHaceFalta(r); };

  sessionStorage.removeItem('fijosNuevos');
  notificarSiHaceFalta(r);
}
