// Ajustes: cambiar PIN, respaldo, datos de ejemplo, cerrar sesión
import { cargar, guardar, reemplazarTodo, borrarTodo, hoy, sumarDias, aFecha, uid, esc, CATEGORIAS } from '../db.js';
import { cambiarPin, cerrarSesion, tokenActual } from '../auth.js';

export function render(el, ir) {
  const d = cargar();
  const token = tokenActual() || '';
  const [h, p] = token.split('.');
  let payload = {};
  try { payload = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))); } catch { /* nada */ }

  el.innerHTML = `
    <section class="tarjeta">
      <h2>Cuenta</h2>
      <p>Usuario: <b>${esc(d.config.nombre)}</b></p>
      <button id="b-salir" class="btn sec ancho">🔒 Bloquear app</button>
    </section>

    <section class="tarjeta">
      <h2>Cambiar PIN</h2>
      <form id="f-pin" class="form">
        <input id="actual" type="password" inputmode="numeric" maxlength="6" placeholder="PIN actual" required>
        <input id="nuevo" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" placeholder="PIN nuevo (4-6 números)" required>
        <button class="btn">Cambiar</button>
        <p id="msg-pin" role="alert"></p>
      </form>
    </section>

    <section class="tarjeta">
      <h2>Respaldo</h2>
      <p class="sub">Tus datos viven en este celular. Descarga un respaldo de vez en cuando.</p>
      <div class="fila2">
        <button id="b-exportar" class="btn sec">⬇️ Descargar</button>
        <label class="btn sec">⬆️ Restaurar<input id="i-importar" type="file" accept=".json" hidden></label>
      </div>
    </section>

    <section class="tarjeta">
      <h2>Tu token JWT (sesión actual)</h2>
      <p class="sub">Así se ve el token que protege la app. Vence en ${payload.exp ? Math.max(0, Math.round((payload.exp - Date.now() / 1000) / 60)) : 0} min.</p>
      <code class="token"><span class="t1">${esc(h || '')}</span>.<span class="t2">${esc(p || '')}</span>.<span class="t3">${esc(token.split('.')[2] || '')}</span></code>
      <pre class="payload">${esc(JSON.stringify(payload, null, 2))}</pre>
    </section>

    <section class="tarjeta">
      <h2>Zona de pruebas</h2>
      <p class="sub">Solo para probar. No lo uses en tu celular real: se mezcla con tus datos.</p>
      <button id="b-demo" class="btn sec ancho">🧪 Cargar 3 meses de datos de ejemplo</button>
      <button id="b-borrar" class="btn peligro ancho">🗑️ Borrar todo</button>
    </section>`;

  el.querySelector('#b-salir').onclick = () => { cerrarSesion(); ir('/login'); };

  el.querySelector('#f-pin').onsubmit = async e => {
    e.preventDefault();
    const ok = await cambiarPin(el.querySelector('#actual').value, el.querySelector('#nuevo').value);
    const msg = el.querySelector('#msg-pin');
    msg.textContent = ok ? '✅ PIN cambiado' : '❌ El PIN actual no es correcto';
    msg.className = ok ? 'ok' : 'error';
    e.target.reset();
  };

  el.querySelector('#b-exportar').onclick = () => {
    // El respaldo NO incluye el PIN ni la seguridad
    const { config, seguridad, ...resto } = d;
    const blob = new Blob([JSON.stringify({ ...resto, nombre: config.nombre }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mi-rutina-respaldo-${hoy()}.json`;
    a.click();
  };

  el.querySelector('#i-importar').onchange = async e => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    try {
      const datos = JSON.parse(await archivo.text());
      if (!Array.isArray(datos.movimientos)) throw new Error();
      if (!confirm('Esto reemplaza tus datos actuales por los del respaldo. ¿Seguir?')) return;
      delete datos.nombre;
      reemplazarTodo({ ...datos, config: d.config, seguridad: d.seguridad });
      alert('✅ Respaldo restaurado');
      ir('/inicio');
    } catch {
      alert('❌ Ese archivo no es un respaldo válido');
    }
  };

  el.querySelector('#b-demo').onclick = () => {
    if (!confirm('Esto agrega datos inventados para probar las estadísticas. ¿Seguir?')) return;
    cargarDemo(d);
    ir('/stats');
  };

  el.querySelector('#b-borrar').onclick = () => {
    if (!confirm('¿Seguro? Se borra TODO, incluida tu cuenta. No se puede deshacer.')) return;
    borrarTodo();
    cerrarSesion();
    ir('/login');
  };
}

// Genera ~90 días de datos falsos para ver las gráficas llenas
function cargarDemo(d) {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const inicio = sumarDias(hoy(), -89);
  d.config.creado = inicio;
  const pesos = { 'Press banca': 40, Sentadilla: 50, 'Peso muerto': 60, 'Press militar': 25 };

  for (let i = 0; i < 90; i++) {
    const f = sumarDias(inicio, i);
    const dia = aFecha(f).getDay();
    const constancia = i > 75 ? 0.45 : 0.85; // las últimas 2 semanas flojas, para ver a Pipo triste
    const checks = new Set(d.checks[f] || []);

    if (aFecha(f).getDate() === 1) d.movimientos.push({ id: uid(), tipo: 'ingreso', monto: 800000, categoria: 'Mesada', nota: '', fecha: f });
    if (aFecha(f).getDate() === 15) d.movimientos.push({ id: uid(), tipo: 'ingreso', monto: r(150, 400) * 1000, categoria: 'Trabajo', nota: 'Turnos', fecha: f });

    if (Math.random() < constancia) {
      checks.add('h-dinero');
      for (let k = 0; k < r(1, 2); k++) {
        const cat = CATEGORIAS.gasto[Math.min(7, Math.floor(Math.random() ** 1.6 * 8))];
        d.movimientos.push({ id: uid(), tipo: 'gasto', monto: r(3, 35) * 1000, categoria: cat, nota: '', fecha: f });
      }
    }
    if ([1, 3, 5].includes(dia) && Math.random() < constancia) {
      checks.add('h-gym');
      Object.keys(pesos).forEach(ej => {
        if (Math.random() < 0.6) {
          pesos[ej] += Math.random() < 0.35 ? 2.5 : 0;
          d.entrenos.push({ id: uid(), fecha: f, ejercicio: ej, series: 4, reps: r(6, 12), peso: pesos[ej] });
        }
      });
    }
    if (dia >= 1 && dia <= 5 && Math.random() < constancia) {
      checks.add('h-estudio');
      d.estudio.push({ id: uid(), fecha: f, minutos: r(3, 12) * 10, tema: ['C++ punteros', 'Ejercicios de lógica', 'Arreglos', 'JavaScript'][r(0, 3)] });
    }
    if (checks.size) d.checks[f] = [...checks];

    // Salud
    d.salud[f] = {
      agua: r(3, 9),
      sueno: r(10, 17) / 2,
      ...(i % 3 === 0 ? { peso: Math.round((72 - i * 0.03 + Math.random() * 0.6) * 10) / 10 } : {}),
    };
  }
  if (!d.rutinas.length) {
    d.rutinas.push({ id: uid(), nombre: 'Pecho y hombro', ejercicios: [
      { ejercicio: 'Press banca', series: 4, reps: 10 },
      { ejercicio: 'Press militar', series: 3, reps: 12 },
    ] });
  }
  if (!d.fijos.length) d.fijos.push({ id: uid(), nombre: 'Plan celular', tipo: 'gasto', monto: 45000, categoria: 'Servicios', dia: 10, registrados: [] });
  if (!d.deudas.length) d.deudas.push({ id: uid(), tipo: 'meDeben', persona: 'Juan', monto: 20000, pagado: 5000, nota: 'Almuerzo', fecha: sumarDias(hoy(), -3) });
  guardar();
}
