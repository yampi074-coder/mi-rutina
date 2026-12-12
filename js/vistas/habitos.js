// Módulo de hábitos y estudio
import { cargar, guardar, hoy, uid, esc, sumarDias, fechaBonita, marcarAuto, DIAS_CORTOS } from '../db.js';
import { racha } from '../alertas.js';

const ICONOS = ['✅', '🏋️', '💻', '📚', '💧', '🛌', '🏃', '🧘', '🥗', '💸'];
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0]; // lunes primero

export function render(el) {
  const d = cargar();
  const hace7 = sumarDias(hoy(), -6);
  const estudioSemana = d.estudio.filter(e => e.fecha >= hace7).reduce((s, e) => s + e.minutos, 0);
  const ultimosEstudio = [...d.estudio].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);

  el.innerHTML = `
    <section class="tarjeta">
      <h2>Mis hábitos</h2>
      <ul class="lista">
        ${d.habitos.map(h => `
          <li>
            <div><b>${h.icono} ${esc(h.nombre)}</b>
              <small>${ORDEN_DIAS.map(n => `<span class="dia-chip ${h.dias.includes(n) ? 'on' : ''}">${DIAS_CORTOS[n]}</span>`).join('')}
              ${h.auto ? ' · se marca solo' : ''}</small>
            </div>
            <span>🔥 ${racha(d, h)}</span>
            <button class="borrar" data-id="${h.id}" aria-label="Borrar">✕</button>
          </li>`).join('')}
      </ul>
    </section>

    <section class="tarjeta">
      <h2>Nuevo hábito</h2>
      <form id="f-habito" class="form">
        <div class="fila-icono">
          <select id="icono">${ICONOS.map(i => `<option>${i}</option>`).join('')}</select>
          <input id="nombre" maxlength="30" placeholder="Ej: Leer 20 minutos" required>
        </div>
        <div class="dias-sel">
          ${ORDEN_DIAS.map(n => `<label><input type="checkbox" value="${n}" ${n >= 1 && n <= 5 ? 'checked' : ''}><span>${DIAS_CORTOS[n]}</span></label>`).join('')}
        </div>
        <button class="btn">Agregar hábito</button>
      </form>
    </section>

    <section class="tarjeta">
      <h2>Estudio 💻 <small class="gris">${(estudioSemana / 60).toFixed(1)} h esta semana</small></h2>
      <form id="f-estudio" class="form">
        <div class="fila2">
          <input id="minutos" type="number" inputmode="numeric" min="5" step="5" placeholder="Minutos" required>
          <input id="fecha-est" type="date" value="${hoy()}" max="${hoy()}" required>
        </div>
        <input id="tema" maxlength="40" placeholder="¿Qué estudiaste? (ej: punteros en C++)">
        <button class="btn">Guardar estudio</button>
      </form>
      ${ultimosEstudio.length ? `<ul class="lista">${ultimosEstudio.map(e => `
        <li><div><b>${esc(e.tema || 'Programación')}</b><small>${fechaBonita(e.fecha)}</small></div><span>${e.minutos} min</span>
        <button class="borrar-est borrar" data-id="${e.id}" aria-label="Borrar">✕</button></li>`).join('')}</ul>` : ''}
    </section>`;

  el.querySelector('#f-habito').onsubmit = e => {
    e.preventDefault();
    const dias = [...el.querySelectorAll('.dias-sel input:checked')].map(c => Number(c.value));
    if (!dias.length) return alert('Elige al menos un día');
    d.habitos.push({ id: 'h-' + uid(), nombre: el.querySelector('#nombre').value.trim(), icono: el.querySelector('#icono').value, dias, auto: null });
    guardar();
    render(el);
  };

  el.querySelectorAll('.lista .borrar:not(.borrar-est)').forEach(b => (b.onclick = () => {
    if (!confirm('¿Borrar este hábito? Se pierde su historial.')) return;
    d.habitos = d.habitos.filter(h => h.id !== b.dataset.id);
    guardar();
    render(el);
  }));

  el.querySelector('#f-estudio').onsubmit = e => {
    e.preventDefault();
    const fecha = el.querySelector('#fecha-est').value;
    d.estudio.push({ id: uid(), fecha, minutos: Number(el.querySelector('#minutos').value), tema: el.querySelector('#tema').value.trim() });
    marcarAuto('estudio', fecha);
    guardar();
    render(el);
  };

  el.querySelectorAll('.borrar-est').forEach(b => (b.onclick = () => {
    d.estudio = d.estudio.filter(x => x.id !== b.dataset.id);
    guardar();
    render(el);
  }));
}
