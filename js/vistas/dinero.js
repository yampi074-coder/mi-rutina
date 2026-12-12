// Módulo de dinero: movimientos, gastos fijos y deudas
import { cargar, guardar, hoy, uid, dinero, esc, fechaBonita, marcarAuto, aplicarFijos, CATEGORIAS, MESES } from '../db.js';

let tipoActual = 'gasto';
let mesVisto = null; // 'YYYY-MM'
let seccion = 'mov'; // 'mov' | 'fijos' | 'deudas'

// Barra de arriba para cambiar de sección
function barraSecciones() {
  const b = (id, txt) => `<button data-sec="${id}" class="${seccion === id ? 'activo' : ''}">${txt}</button>`;
  return `<div class="tabs tres">${b('mov', 'Movimientos')}${b('fijos', 'Fijos')}${b('deudas', 'Deudas')}</div>`;
}

export function render(el) {
  if (seccion === 'fijos') renderFijos(el);
  else if (seccion === 'deudas') renderDeudas(el);
  else renderMovimientos(el);

  el.querySelectorAll('[data-sec]').forEach(b => (b.onclick = () => { seccion = b.dataset.sec; render(el); }));
}

function renderMovimientos(el) {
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
    ${barraSecciones()}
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
  el.querySelectorAll('[data-tipo]').forEach(b => (b.onclick = () => { tipoActual = b.dataset.tipo; render(el); }));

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

// =====================================================
// GASTOS FIJOS: se registran solos cada mes en el día que eliges
// =====================================================
function renderFijos(el) {
  const d = cargar();
  const mes = hoy().slice(0, 7);
  const totalGastos = d.fijos.filter(f => f.tipo === 'gasto').reduce((s, f) => s + f.monto, 0);
  const totalIngresos = d.fijos.filter(f => f.tipo === 'ingreso').reduce((s, f) => s + f.monto, 0);

  el.innerHTML = `
    ${barraSecciones()}
    <section class="tarjeta">
      <h2>Nuevo fijo</h2>
      <p class="sub">Ej: arriendo, plan del celular, mesada. Se registra solo cada mes.</p>
      <form id="f-fijo" class="form">
        <div class="fila2">
          <select id="tipo-fijo"><option value="gasto">Gasto</option><option value="ingreso">Ingreso</option></select>
          <select id="cat-fijo">${CATEGORIAS.gasto.map(c => `<option>${c}</option>`).join('')}</select>
        </div>
        <input id="nombre-fijo" maxlength="30" placeholder="Nombre (ej: Plan celular)" required>
        <div class="fila2">
          <input id="monto-fijo" type="number" inputmode="numeric" min="1" placeholder="Monto ($)" required>
          <label class="en-linea">Día del mes<input id="dia-fijo" type="number" inputmode="numeric" min="1" max="28" value="1" required></label>
        </div>
        <button class="btn">Agregar fijo</button>
      </form>
    </section>

    <section class="tarjeta">
      <h2>Mis fijos</h2>
      <div class="totales dos">
        <div><small>Gastos fijos al mes</small><b class="neg">${dinero(totalGastos)}</b></div>
        <div><small>Ingresos fijos al mes</small><b class="pos">${dinero(totalIngresos)}</b></div>
      </div>
      ${d.fijos.length ? '' : '<p class="vacio">No tienes gastos fijos todavía.</p>'}
      <ul class="lista">
        ${d.fijos.map(f => `
          <li>
            <div><b>${esc(f.nombre)}</b><small>Día ${f.dia} · ${esc(f.categoria)} · ${f.registrados.includes(mes) ? '✅ ya registrado este mes' : '⏳ pendiente este mes'}</small></div>
            <span class="${f.tipo === 'ingreso' ? 'pos' : 'neg'}">${dinero(f.monto)}</span>
            <button class="borrar" data-id="${f.id}" aria-label="Borrar">✕</button>
          </li>`).join('')}
      </ul>
    </section>`;

  // Cambiar categorías según gasto/ingreso
  const tipo = el.querySelector('#tipo-fijo');
  tipo.onchange = () => {
    el.querySelector('#cat-fijo').innerHTML = CATEGORIAS[tipo.value].map(c => `<option>${c}</option>`).join('');
  };

  el.querySelector('#f-fijo').onsubmit = e => {
    e.preventDefault();
    const dia = Number(el.querySelector('#dia-fijo').value);
    const nuevo = {
      id: uid(),
      nombre: el.querySelector('#nombre-fijo').value.trim(),
      tipo: tipo.value,
      monto: Math.round(Number(el.querySelector('#monto-fijo').value)),
      categoria: el.querySelector('#cat-fijo').value,
      dia,
      registrados: [],
    };
    // Si el día ya pasó este mes, preguntamos si ya lo anotó a mano
    if (Number(hoy().slice(8)) >= dia && confirm('¿Ya registraste el de ESTE mes? (Aceptar = sí, no lo dupliques)')) {
      nuevo.registrados.push(hoy().slice(0, 7));
    }
    d.fijos.push(nuevo);
    guardar();
    aplicarFijos();
    render(el);
  };

  el.querySelectorAll('.borrar').forEach(b => (b.onclick = () => {
    if (!confirm('¿Borrar este fijo? Los movimientos que ya se registraron se quedan.')) return;
    d.fijos = d.fijos.filter(f => f.id !== b.dataset.id);
    guardar();
    render(el);
  }));
}

// =====================================================
// DEUDAS: quién te debe y a quién le debes
// =====================================================
let tipoDeuda = 'meDeben';

function renderDeudas(el) {
  const d = cargar();
  const pendientes = d.deudas.filter(x => x.pagado < x.monto);
  const saldadas = d.deudas.filter(x => x.pagado >= x.monto).slice(-5).reverse();
  const meDeben = pendientes.filter(x => x.tipo === 'meDeben').reduce((s, x) => s + x.monto - x.pagado, 0);
  const debo = pendientes.filter(x => x.tipo === 'debo').reduce((s, x) => s + x.monto - x.pagado, 0);

  const item = x => {
    const falta = x.monto - x.pagado;
    const pct = Math.round((x.pagado / x.monto) * 100);
    return `
      <li class="deuda">
        <div>
          <b>${esc(x.persona)}</b>
          <small>${fechaBonita(x.fecha)}${x.nota ? ' · ' + esc(x.nota) : ''}</small>
          <div class="progreso"><i style="width:${pct}%"></i></div>
          <small>Pagado ${dinero(x.pagado)} de ${dinero(x.monto)}</small>
        </div>
        <div class="acciones-deuda">
          <span class="${x.tipo === 'meDeben' ? 'pos' : 'neg'}">${dinero(falta)}</span>
          <button class="btn sec chico" data-abonar="${x.id}">Abonar</button>
        </div>
        <button class="borrar" data-id="${x.id}" aria-label="Borrar">✕</button>
      </li>`;
  };

  el.innerHTML = `
    ${barraSecciones()}
    <section class="totales dos tarjeta">
      <div><small>Me deben</small><b class="pos">${dinero(meDeben)}</b></div>
      <div><small>Debo</small><b class="neg">${dinero(debo)}</b></div>
    </section>

    <section class="tarjeta">
      <div class="tabs">
        <button data-td="meDeben" class="${tipoDeuda === 'meDeben' ? 'activo' : ''}">Me deben</button>
        <button data-td="debo" class="${tipoDeuda === 'debo' ? 'activo' : ''}">Yo debo</button>
      </div>
      <form id="f-deuda" class="form">
        <input id="persona" maxlength="30" placeholder="${tipoDeuda === 'meDeben' ? '¿Quién te debe?' : '¿A quién le debes?'}" required>
        <input id="monto-deuda" type="number" inputmode="numeric" min="1" placeholder="Monto ($)" required>
        <input id="nota-deuda" maxlength="40" placeholder="Nota (ej: almuerzo del martes)">
        <button class="btn">Guardar</button>
      </form>
    </section>

    <section class="tarjeta">
      <h2>Me deben</h2>
      ${pendientes.some(x => x.tipo === 'meDeben') ? `<ul class="lista">${pendientes.filter(x => x.tipo === 'meDeben').map(item).join('')}</ul>` : '<p class="vacio">Nadie te debe 🙌</p>'}
    </section>

    <section class="tarjeta">
      <h2>Yo debo</h2>
      ${pendientes.some(x => x.tipo === 'debo') ? `<ul class="lista">${pendientes.filter(x => x.tipo === 'debo').map(item).join('')}</ul>` : '<p class="vacio">No debes nada 🙌</p>'}
    </section>

    ${saldadas.length ? `<section class="tarjeta"><h2>Saldadas ✅</h2><ul class="lista">${saldadas.map(x => `
      <li><div><b>${esc(x.persona)}</b><small>${x.tipo === 'meDeben' ? 'Te pagó' : 'Le pagaste'}</small></div><span>${dinero(x.monto)}</span>
      <button class="borrar" data-id="${x.id}" aria-label="Borrar">✕</button></li>`).join('')}</ul></section>` : ''}`;

  el.querySelectorAll('[data-td]').forEach(b => (b.onclick = () => { tipoDeuda = b.dataset.td; render(el); }));

  el.querySelector('#f-deuda').onsubmit = e => {
    e.preventDefault();
    d.deudas.push({
      id: uid(),
      tipo: tipoDeuda,
      persona: el.querySelector('#persona').value.trim(),
      monto: Math.round(Number(el.querySelector('#monto-deuda').value)),
      pagado: 0,
      nota: el.querySelector('#nota-deuda').value.trim(),
      fecha: hoy(),
    });
    guardar();
    render(el);
  };

  el.querySelectorAll('[data-abonar]').forEach(b => (b.onclick = () => {
    const x = d.deudas.find(y => y.id === b.dataset.abonar);
    const falta = x.monto - x.pagado;
    const texto = prompt(`¿Cuánto se abonó? (falta ${dinero(falta)})`, falta);
    const abono = Math.min(Math.round(Number(texto)), falta);
    if (!abono || abono <= 0) return;
    x.pagado += abono;
    // Opcional: que también aparezca en tus movimientos
    const tipoMov = x.tipo === 'meDeben' ? 'ingreso' : 'gasto';
    if (confirm(`¿Registrarlo también como ${tipoMov} en tus movimientos?`)) {
      d.movimientos.push({ id: uid(), tipo: tipoMov, monto: abono, categoria: tipoMov === 'gasto' ? 'Deudas' : 'Otros', nota: `Deuda: ${x.persona}`, fecha: hoy() });
    }
    guardar();
    render(el);
  }));

  el.querySelectorAll('.borrar').forEach(b => (b.onclick = () => {
    if (!confirm('¿Borrar esta deuda?')) return;
    d.deudas = d.deudas.filter(y => y.id !== b.dataset.id);
    guardar();
    render(el);
  }));
}
