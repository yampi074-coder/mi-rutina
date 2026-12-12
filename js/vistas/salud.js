// Módulo de salud: agua, sueño y peso corporal
import { cargar, guardar, hoy, saludDia, fechaBonita, sumarDias } from '../db.js';
import { linea, COLOR } from '../graficas.js';

export function render(el) {
  const d = cargar();
  const fecha = hoy();
  const s = saludDia(fecha);
  const agua = s.agua || 0;

  // Historial de peso corporal
  const pesos = Object.entries(d.salud).filter(([, v]) => v.peso).sort(([a], [b]) => a.localeCompare(b));
  const ultimo = pesos.at(-1);
  const hace30 = sumarDias(fecha, -30);
  const base = pesos.find(([f]) => f >= hace30) || pesos[0];
  const cambio = ultimo && base ? Math.round((ultimo[1].peso - base[1].peso) * 10) / 10 : 0;

  // Promedio de sueño de 7 días
  let suenoTotal = 0, noches = 0;
  for (let i = 0; i < 7; i++) {
    const v = d.salud[sumarDias(fecha, -i)]?.sueno;
    if (v) { suenoTotal += v; noches++; }
  }

  el.innerHTML = `
    <section class="tarjeta">
      <h2>💧 Agua hoy <small class="gris">meta: ${d.metaAgua} vasos</small></h2>
      <div class="agua">
        <button id="agua-menos" class="redondo" aria-label="Quitar vaso">−</button>
        <div class="vasos">
          ${Array.from({ length: Math.max(d.metaAgua, agua) }, (_, i) => `<span class="${i < agua ? 'lleno' : ''}">💧</span>`).join('')}
          <b>${agua} / ${d.metaAgua}</b>
        </div>
        <button id="agua-mas" class="redondo azul" aria-label="Agregar vaso">+</button>
      </div>
      ${agua >= d.metaAgua ? '<p class="ok centro">¡Meta cumplida! 🎉</p>' : ''}
      <button id="b-meta" class="link">Cambiar meta</button>
    </section>

    <section class="tarjeta">
      <h2>😴 ¿Cuánto dormiste anoche? ${noches ? `<small class="gris">promedio 7 días: ${(suenoTotal / noches).toFixed(1)} h</small>` : ''}</h2>
      <div class="chips">
        ${[5, 6, 7, 8, 9].map(h => `<button class="chip ${s.sueno === h ? 'on' : ''}" data-horas="${h}">${h} h</button>`).join('')}
      </div>
      <div class="fila2 arriba">
        <input id="sueno" type="number" inputmode="decimal" min="0" max="16" step="0.5" placeholder="Otra (ej: 6.5)" value="${s.sueno && ![5, 6, 7, 8, 9].includes(s.sueno) ? s.sueno : ''}">
        <button id="b-sueno" class="btn sec">Guardar</button>
      </div>
      ${s.sueno && s.sueno < 6 ? '<p class="aviso-txt">Dormiste poco. Hoy intenta acostarte más temprano 🌙</p>' : ''}
    </section>

    <section class="tarjeta">
      <h2>⚖️ Peso corporal</h2>
      ${ultimo ? `<div class="totales dos">
        <div><small>Último (${fechaBonita(ultimo[0])})</small><b>${ultimo[1].peso} kg</b></div>
        <div><small>Cambio (30 días)</small><b>${cambio > 0 ? '+' : ''}${cambio} kg</b></div>
      </div>` : ''}
      <form id="f-peso" class="fila2 arriba">
        <input id="peso-c" type="number" inputmode="decimal" min="20" max="300" step="0.1" placeholder="Peso de hoy (kg)" value="${s.peso ?? ''}" required>
        <button class="btn">Guardar</button>
      </form>
      ${pesos.length >= 2 ? linea({ puntos: pesos.slice(-20).map(([f, v]) => ({ etiqueta: fechaBonita(f), valor: v.peso })), color: COLOR.violeta, formato: v => v + ' kg' }) : '<p class="vacio">Pésate al menos 2 días para ver la gráfica. Tip: pésate siempre a la misma hora.</p>'}
    </section>`;

  // Agua
  const cambiarAgua = n => { s.agua = Math.max(0, agua + n); guardar(); render(el); if (n > 0) navigator.vibrate?.(30); };
  el.querySelector('#agua-mas').onclick = () => cambiarAgua(1);
  el.querySelector('#agua-menos').onclick = () => cambiarAgua(-1);
  el.querySelector('#b-meta').onclick = () => {
    const n = Number(prompt('¿Cuántos vasos al día?', d.metaAgua));
    if (n > 0 && n <= 20) { d.metaAgua = Math.round(n); guardar(); render(el); }
  };

  // Sueño
  el.querySelectorAll('[data-horas]').forEach(b => (b.onclick = () => { s.sueno = Number(b.dataset.horas); guardar(); render(el); }));
  el.querySelector('#b-sueno').onclick = () => {
    const v = Number(el.querySelector('#sueno').value);
    if (v > 0) { s.sueno = v; guardar(); render(el); }
  };

  // Peso
  el.querySelector('#f-peso').onsubmit = e => {
    e.preventDefault();
    s.peso = Number(el.querySelector('#peso-c').value);
    guardar();
    render(el);
  };
}
