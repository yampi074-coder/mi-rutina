// Módulo de dinero: registrar ingresos y gastos
import { cargar, guardar, hoy, uid, dinero, esc, fechaBonita, marcarAuto, CATEGORIAS, MESES } from '../db.js';

let tipoActual = 'gasto';
let mesVisto = null; // 'YYYY-MM'

export function render(el) {
  const d = cargar();
  mesVisto = mesVisto || hoy().slice(0, 7);
  const [a, m] = mesVisto.split('-').map(Number);

  const delMes = d.movimientos.filter(x => x.fecha.startsWith(mesVisto)).sort((x, y) => (y.fecha + y.id).localeCompare(x.fecha + x.id));
  const ingresos = delMes.filter(x => x.tipo === 'ingreso').reduce((s, x) => s + x.monto, 0);
  const gastos = delMes.filter(x => x.tipo === 'gasto').reduce((s, x) => s + x.monto, 0);

  // Agrupar por fecha
  const porFecha = {};
  delMes.forEach(x => (porFecha[x.fecha] = porFecha[x.fecha] || []).push(x));

  el.innerHTML = `
    <section class="tarjeta">
      <div class="tabs">
        <button data-tipo="gasto" class="${tipoActual === 'gasto' ? 'activo' : ''}">Gasto</button>
        <button data-tipo="ingreso" class="${tipoActual === 'ingreso' ? 'activo' : ''}">Ingreso</button>
      </div>
      <form id="f-mov" class="form">
        <input id="monto" type="number" inputmode="numeric" min="1" step="1" placeholder="Monto ($)" required>
        <select id="categoria">${CATEGORIAS[tipoActual].map(c => `<option>${c}</option>`).join('')}</select>
        <input id="nota" maxlength="60" placeholder="Nota (opcional)">
        <input id="fecha" type="date" value="${hoy()}" max="${hoy()}" required>
        <button class="btn">Guardar ${tipoActual}</button>
      </form>
    </section>

    <section class="tarjeta">
      <div class="nav-mes">
        <button id="mes-ant" aria-label="Mes anterior">‹</button>
        <h2>${MESES[m - 1]} ${a}</h2>
        <button id="mes-sig" aria-label="Mes siguiente" ${mesVisto >= hoy().slice(0, 7) ? 'disabled' : ''}>›</button>
      </div>
      <div class="totales">
        <div><small>Ingresos</small><b class="pos">${dinero(ingresos)}</b></div>
        <div><small>Gastos</small><b class="neg">${dinero(gastos)}</b></div>
        <div><small>Saldo</small><b class="${ingresos - gastos < 0 ? 'neg' : ''}">${dinero(ingresos - gastos)}</b></div>
      </div>
    </section>

    <section class="tarjeta">
      <h2>Movimientos</h2>
      ${delMes.length ? '' : '<p class="vacio">No hay movimientos este mes.</p>'}
      ${Object.entries(porFecha).map(([f, lista]) => `
        <h3 class="dia">${fechaBonita(f)}</h3>
        <ul class="lista">
          ${lista.map(x => `
            <li>
              <div><b>${esc(x.categoria)}</b>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</div>
              <span class="${x.tipo === 'ingreso' ? 'pos' : 'neg'}">${x.tipo === 'ingreso' ? '+' : '−'}${dinero(x.monto)}</span>
              <button class="borrar" data-id="${x.id}" aria-label="Borrar">✕</button>
            </li>`).join('')}
        </ul>`).join('')}
    </section>`;

  // Cambiar entre gasto / ingreso
  el.querySelectorAll('.tabs button').forEach(b => (b.onclick = () => { tipoActual = b.dataset.tipo; render(el); }));

  // Guardar movimiento
  el.querySelector('#f-mov').onsubmit = e => {
    e.preventDefault();
    const fecha = el.querySelector('#fecha').value;
    d.movimientos.push({
      id: uid(),
      tipo: tipoActual,
      monto: Math.round(Number(el.querySelector('#monto').value)),
      categoria: el.querySelector('#categoria').value,
      nota: el.querySelector('#nota').value.trim(),
      fecha,
    });
    marcarAuto('dinero', fecha);
    guardar();
    mesVisto = fecha.slice(0, 7);
    render(el);
  };

  // Borrar
  el.querySelectorAll('.borrar').forEach(b => (b.onclick = () => {
    if (!confirm('¿Borrar este movimiento?')) return;
    d.movimientos = d.movimientos.filter(x => x.id !== b.dataset.id);
    guardar();
    render(el);
  }));

  // Navegar meses
  const moverMes = n => {
    const f = new Date(a, m - 1 + n, 1);
    mesVisto = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
    render(el);
  };
  el.querySelector('#mes-ant').onclick = () => moverMes(-1);
  el.querySelector('#mes-sig').onclick = () => moverMes(1);
}
