// Módulo de gym: registrar ejercicios, series, repeticiones y peso
import { cargar, guardar, hoy, uid, esc, fechaBonita, marcarAuto } from '../db.js';

let ultimoEjercicio = null;

export function render(el) {
  const d = cargar();
  const fecha = hoy();
  const deHoy = d.entrenos.filter(e => e.fecha === fecha);

  // Récord (peso máximo) por ejercicio
  const records = {};
  d.entrenos.forEach(e => { if (!records[e.ejercicio] || e.peso > records[e.ejercicio]) records[e.ejercicio] = e.peso; });

  // Historial: últimos 6 días entrenados (sin hoy)
  const fechas = [...new Set(d.entrenos.map(e => e.fecha))].filter(f => f !== fecha).sort().reverse().slice(0, 6);

  const sel = ultimoEjercicio || d.ejercicios[0];

  el.innerHTML = `
    <section class="tarjeta">
      <h2>Registrar serie</h2>
      <form id="f-gym" class="form">
        <select id="ejercicio">
          ${d.ejercicios.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('')}
          <option value="__nuevo">➕ Otro ejercicio…</option>
        </select>
        <div class="fila3">
          <label>Series<input id="series" type="number" inputmode="numeric" min="1" value="3" required></label>
          <label>Reps<input id="reps" type="number" inputmode="numeric" min="1" value="10" required></label>
          <label>Peso (kg)<input id="peso" type="number" inputmode="decimal" min="0" step="0.5" value="${records[sel] ?? ''}" required></label>
        </div>
        <input id="fecha" type="date" value="${fecha}" max="${fecha}" required>
        <button class="btn">Guardar</button>
      </form>
    </section>

    <section class="tarjeta">
      <h2>Entreno de hoy</h2>
      ${deHoy.length ? listaEntrenos(deHoy, records) : '<p class="vacio">Aún no registras nada hoy.</p>'}
    </section>

    <section class="tarjeta">
      <h2>Récords personales 🏆</h2>
      ${Object.keys(records).length ? `<ul class="lista">${Object.entries(records).sort((a, b) => b[1] - a[1]).map(([ej, p]) => `<li><b>${esc(ej)}</b><span>${p} kg</span></li>`).join('')}</ul>` : '<p class="vacio">Tus récords aparecen aquí.</p>'}
    </section>

    <section class="tarjeta">
      <h2>Historial</h2>
      ${fechas.length ? fechas.map(f => `<h3 class="dia">${fechaBonita(f)}</h3>${listaEntrenos(d.entrenos.filter(e => e.fecha === f), records)}`).join('') : '<p class="vacio">Sin entrenos anteriores.</p>'}
    </section>`;

  // Si elige "Otro ejercicio", se pide el nombre
  const selEj = el.querySelector('#ejercicio');
  selEj.onchange = () => {
    if (selEj.value === '__nuevo') {
      const nombre = prompt('Nombre del ejercicio:')?.trim();
      if (nombre && !d.ejercicios.includes(nombre)) { d.ejercicios.push(nombre); guardar(); }
      ultimoEjercicio = nombre || ultimoEjercicio;
      render(el);
    } else {
      ultimoEjercicio = selEj.value;
      el.querySelector('#peso').value = records[selEj.value] ?? '';
    }
  };

  el.querySelector('#f-gym').onsubmit = e => {
    e.preventDefault();
    const f = el.querySelector('#fecha').value;
    ultimoEjercicio = selEj.value;
    d.entrenos.push({
      id: uid(),
      fecha: f,
      ejercicio: selEj.value,
      series: Number(el.querySelector('#series').value),
      reps: Number(el.querySelector('#reps').value),
      peso: Number(el.querySelector('#peso').value),
    });
    marcarAuto('gym', f);
    guardar();
    render(el);
  };

  el.querySelectorAll('.borrar').forEach(b => (b.onclick = () => {
    if (!confirm('¿Borrar este registro?')) return;
    d.entrenos = d.entrenos.filter(x => x.id !== b.dataset.id);
    guardar();
    render(el);
  }));
}

function listaEntrenos(lista, records) {
  return `<ul class="lista">${lista.map(e => `
    <li>
      <div><b>${esc(e.ejercicio)}</b><small>${e.series} × ${e.reps} reps</small></div>
      <span>${e.peso} kg ${e.peso === records[e.ejercicio] && e.peso > 0 ? '🏆' : ''}</span>
      <button class="borrar" data-id="${e.id}" aria-label="Borrar">✕</button>
    </li>`).join('')}</ul>`;
}
