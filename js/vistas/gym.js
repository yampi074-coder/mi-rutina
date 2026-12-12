// Módulo de gym: entreno (manual o con rutina), rutinas guardadas y descanso
import { cargar, guardar, hoy, uid, esc, fechaBonita, marcarAuto } from '../db.js';
import { iniciarDescanso } from '../temporizador.js';

let pestana = 'entreno'; // 'entreno' | 'rutinas'
let ultimoEjercicio = null;

// Entreno en curso (se guarda en la sesión por si cambias de pantalla)
const leerSesion = () => JSON.parse(sessionStorage.getItem('rutinaEnCurso') || 'null');
const guardarSesion = s => (s ? sessionStorage.setItem('rutinaEnCurso', JSON.stringify(s)) : sessionStorage.removeItem('rutinaEnCurso'));

function records(d) {
  const r = {};
  d.entrenos.forEach(e => { if (!r[e.ejercicio] || e.peso > r[e.ejercicio]) r[e.ejercicio] = e.peso; });
  return r;
}

// Último peso usado en un ejercicio (para sugerirlo)
function ultimoPeso(d, ejercicio) {
  const lista = d.entrenos.filter(e => e.ejercicio === ejercicio).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return lista.at(-1)?.peso ?? '';
}

export function render(el) {
  const barra = `<div class="tabs">
      <button data-pes="entreno" class="${pestana === 'entreno' ? 'activo' : ''}">Entreno</button>
      <button data-pes="rutinas" class="${pestana === 'rutinas' ? 'activo' : ''}">Mis rutinas</button>
    </div>`;
  if (pestana === 'rutinas') renderRutinas(el, barra);
  else renderEntreno(el, barra);
  el.querySelectorAll('[data-pes]').forEach(b => (b.onclick = () => { pestana = b.dataset.pes; render(el); }));
}

// =====================================================
// ENTRENO
// =====================================================
function renderEntreno(el, barra) {
  const d = cargar();
  const fecha = hoy();
  const deHoy = d.entrenos.filter(e => e.fecha === fecha);
  const rec = records(d);
  const fechas = [...new Set(d.entrenos.map(e => e.fecha))].filter(f => f !== fecha).sort().reverse().slice(0, 6);
  const sel = ultimoEjercicio || d.ejercicios[0];
  const sesion = leerSesion();
  const rutina = sesion && d.rutinas.find(r => r.id === sesion.rutinaId);

  el.innerHTML = `
    ${barra}

    ${rutina ? tarjetaEnCurso(d, rutina, sesion) : d.rutinas.length ? `
      <section class="tarjeta">
        <h2>Empezar una rutina</h2>
        <div class="chips">${d.rutinas.map(r => `<button class="chip" data-empezar="${r.id}">▶ ${esc(r.nombre)}</button>`).join('')}</div>
      </section>` : ''}

    <section class="tarjeta">
      <h2>⏱️ Descanso entre series</h2>
      <div class="chips">
        ${[60, 90, 120, 180].map(s => `<button class="chip ${d.descanso === s ? 'on' : ''}" data-seg="${s}">${s < 120 ? s + ' s' : s / 60 + ' min'}</button>`).join('')}
      </div>
      <button id="b-descanso" class="btn sec ancho">Iniciar descanso</button>
    </section>

    <section class="tarjeta">
      <h2>Registrar a mano</h2>
      <form id="f-gym" class="form">
        <select id="ejercicio">
          ${d.ejercicios.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('')}
          <option value="__nuevo">➕ Otro ejercicio…</option>
        </select>
        <div class="fila3">
          <label>Series<input id="series" type="number" inputmode="numeric" min="1" value="3" required></label>
          <label>Reps<input id="reps" type="number" inputmode="numeric" min="1" value="10" required></label>
          <label>Peso (kg)<input id="peso" type="number" inputmode="decimal" min="0" step="0.5" value="${ultimoPeso(d, sel)}" required></label>
        </div>
        <input id="fecha" type="date" value="${fecha}" max="${fecha}" required>
        <button class="btn">Guardar</button>
      </form>
    </section>

    <section class="tarjeta">
      <h2>Entreno de hoy</h2>
      ${deHoy.length ? listaEntrenos(deHoy, rec) : '<p class="vacio">Aún no registras nada hoy.</p>'}
    </section>

    <section class="tarjeta">
      <h2>Récords personales 🏆</h2>
      ${Object.keys(rec).length ? `<ul class="lista">${Object.entries(rec).sort((a, b) => b[1] - a[1]).map(([ej, p]) => `<li><b>${esc(ej)}</b><span>${p} kg</span></li>`).join('')}</ul>` : '<p class="vacio">Tus récords aparecen aquí.</p>'}
    </section>

    <section class="tarjeta">
      <h2>Historial</h2>
      ${fechas.length ? fechas.map(f => `<h3 class="dia">${fechaBonita(f)}</h3>${listaEntrenos(d.entrenos.filter(e => e.fecha === f), rec)}`).join('') : '<p class="vacio">Sin entrenos anteriores.</p>'}
    </section>`;

  // --- Empezar rutina ---
  el.querySelectorAll('[data-empezar]').forEach(b => (b.onclick = () => {
    const r = d.rutinas.find(x => x.id === b.dataset.empezar);
    const pesos = {};
    r.ejercicios.forEach(x => (pesos[x.ejercicio] = ultimoPeso(d, x.ejercicio)));
    guardarSesion({ rutinaId: r.id, hechas: {}, pesos });
    render(el);
  }));

  // --- Entreno en curso: marcar series ---
  el.querySelectorAll('[data-peso-ej]').forEach(inp => (inp.onchange = () => {
    const s = leerSesion();
    s.pesos[inp.dataset.pesoEj] = Number(inp.value);
    guardarSesion(s);
  }));

  el.querySelectorAll('[data-serie]').forEach(b => (b.onclick = () => {
    const s = leerSesion();
    const ej = rutina.ejercicios[Number(b.dataset.serie)];
    s.hechas[ej.ejercicio] = (s.hechas[ej.ejercicio] || 0) + 1;
    guardarSesion(s);
    navigator.vibrate?.(40);
    iniciarDescanso(d.descanso);
    render(el);
  }));

  const bTerminar = el.querySelector('#b-terminar');
  if (bTerminar) bTerminar.onclick = () => {
    const s = leerSesion();
    let guardados = 0;
    rutina.ejercicios.forEach(x => {
      const n = s.hechas[x.ejercicio] || 0;
      if (n > 0) {
        d.entrenos.push({ id: uid(), fecha, ejercicio: x.ejercicio, series: n, reps: x.reps, peso: Number(s.pesos[x.ejercicio]) || 0 });
        guardados++;
      }
    });
    if (guardados) marcarAuto('gym', fecha);
    guardar();
    guardarSesion(null);
    alert(guardados ? `✅ Entreno guardado (${guardados} ejercicios)` : 'No marcaste ninguna serie, no se guardó nada.');
    render(el);
  };

  const bCancelar = el.querySelector('#b-cancelar');
  if (bCancelar) bCancelar.onclick = () => {
    if (confirm('¿Cancelar el entreno? No se guarda nada.')) { guardarSesion(null); render(el); }
  };

  // --- Descanso ---
  el.querySelectorAll('[data-seg]').forEach(b => (b.onclick = () => { d.descanso = Number(b.dataset.seg); guardar(); render(el); }));
  el.querySelector('#b-descanso').onclick = () => iniciarDescanso(d.descanso);

  // --- Registro manual ---
  const selEj = el.querySelector('#ejercicio');
  selEj.onchange = () => {
    if (selEj.value === '__nuevo') {
      const nombre = prompt('Nombre del ejercicio:')?.trim();
      if (nombre && !d.ejercicios.includes(nombre)) { d.ejercicios.push(nombre); guardar(); }
      ultimoEjercicio = nombre || ultimoEjercicio;
      render(el);
    } else {
      ultimoEjercicio = selEj.value;
      el.querySelector('#peso').value = ultimoPeso(d, selEj.value);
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

function tarjetaEnCurso(d, rutina, sesion) {
  const total = rutina.ejercicios.reduce((s, x) => s + x.series, 0);
  const hechas = rutina.ejercicios.reduce((s, x) => s + Math.min(sesion.hechas[x.ejercicio] || 0, x.series), 0);
  return `
    <section class="tarjeta en-curso">
      <h2>🔥 ${esc(rutina.nombre)} <small class="gris">${hechas}/${total} series</small></h2>
      <div class="progreso grande"><i style="width:${Math.round((hechas / total) * 100)}%"></i></div>
      <ul class="lista">
        ${rutina.ejercicios.map((x, i) => {
          const n = sesion.hechas[x.ejercicio] || 0;
          const listo = n >= x.series;
          return `
          <li class="${listo ? 'listo' : ''}">
            <div><b>${listo ? '✅ ' : ''}${esc(x.ejercicio)}</b><small>Serie ${Math.min(n + 1, x.series)} de ${x.series} · ${x.reps} reps</small></div>
            <input class="peso-mini" data-peso-ej="${esc(x.ejercicio)}" type="number" inputmode="decimal" step="0.5" min="0" value="${sesion.pesos[x.ejercicio] ?? ''}" placeholder="kg" aria-label="Peso">
            <button class="btn chico" data-serie="${i}" ${listo ? 'disabled' : ''}>✓</button>
          </li>`;
        }).join('')}
      </ul>
      <div class="fila2">
        <button id="b-cancelar" class="btn sec">Cancelar</button>
        <button id="b-terminar" class="btn">Terminar y guardar</button>
      </div>
    </section>`;
}

function listaEntrenos(lista, rec) {
  return `<ul class="lista">${lista.map(e => `
    <li>
      <div><b>${esc(e.ejercicio)}</b><small>${e.series} × ${e.reps} reps</small></div>
      <span>${e.peso} kg ${e.peso === rec[e.ejercicio] && e.peso > 0 ? '🏆' : ''}</span>
      <button class="borrar" data-id="${e.id}" aria-label="Borrar">✕</button>
    </li>`).join('')}</ul>`;
}

// =====================================================
// RUTINAS GUARDADAS
// =====================================================
function renderRutinas(el, barra) {
  const d = cargar();
  el.innerHTML = `
    ${barra}
    <section class="tarjeta">
      <h2>Mis rutinas</h2>
      ${d.rutinas.length ? '' : '<p class="vacio">Crea tu primera rutina abajo (ej: "Pecho y tríceps").</p>'}
      <ul class="lista">
        ${d.rutinas.map(r => `
          <li>
            <div><b>${esc(r.nombre)}</b><small>${r.ejercicios.map(x => `${esc(x.ejercicio)} ${x.series}×${x.reps}`).join(' · ')}</small></div>
            <button class="btn chico" data-empezar="${r.id}">▶</button>
            <button class="borrar" data-id="${r.id}" aria-label="Borrar">✕</button>
          </li>`).join('')}
      </ul>
    </section>

    <section class="tarjeta">
      <h2>Nueva rutina</h2>
      <form id="f-rutina" class="form">
        <input id="nombre-rutina" maxlength="30" placeholder="Nombre (ej: Pierna)" required>
        <p class="sub">Marca los ejercicios y pon series × reps:</p>
        <ul class="elegir-ej">
          ${d.ejercicios.map((x, i) => `
            <li>
              <label><input type="checkbox" data-i="${i}"><span>${esc(x)}</span></label>
              <input type="number" inputmode="numeric" min="1" value="4" data-series="${i}" aria-label="Series">
              <span>×</span>
              <input type="number" inputmode="numeric" min="1" value="10" data-reps="${i}" aria-label="Reps">
            </li>`).join('')}
        </ul>
        <button class="btn">Guardar rutina</button>
      </form>
    </section>`;

  el.querySelector('#f-rutina').onsubmit = e => {
    e.preventDefault();
    const ejercicios = [...el.querySelectorAll('.elegir-ej input[type=checkbox]:checked')].map(c => {
      const i = c.dataset.i;
      return {
        ejercicio: d.ejercicios[i],
        series: Number(el.querySelector(`[data-series="${i}"]`).value) || 3,
        reps: Number(el.querySelector(`[data-reps="${i}"]`).value) || 10,
      };
    });
    if (!ejercicios.length) return alert('Marca al menos un ejercicio');
    d.rutinas.push({ id: uid(), nombre: el.querySelector('#nombre-rutina').value.trim(), ejercicios });
    guardar();
    render(el);
  };

  el.querySelectorAll('[data-empezar]').forEach(b => (b.onclick = () => {
    const r = d.rutinas.find(x => x.id === b.dataset.empezar);
    const pesos = {};
    r.ejercicios.forEach(x => (pesos[x.ejercicio] = ultimoPeso(d, x.ejercicio)));
    guardarSesion({ rutinaId: r.id, hechas: {}, pesos });
    pestana = 'entreno';
    render(el);
  }));

  el.querySelectorAll('.borrar').forEach(b => (b.onclick = () => {
    if (!confirm('¿Borrar esta rutina?')) return;
    d.rutinas = d.rutinas.filter(r => r.id !== b.dataset.id);
    guardar();
    render(el);
  }));
}
