// =====================================================
// db.js — Guarda y lee TODOS los datos de la app.
// Los datos viven en el celular (localStorage), no en internet.
// =====================================================

const CLAVE = 'miRutina_v1';

// Categorías para el módulo de dinero
export const CATEGORIAS = {
  gasto: ['Comida', 'Transporte', 'Universidad', 'Gym', 'Ocio', 'Ropa', 'Servicios', 'Deudas', 'Otros'],
  ingreso: ['Mesada', 'Trabajo', 'Beca', 'Otros'],
};

// Así se ven los datos la primera vez que abres la app
function datosIniciales() {
  return {
    config: null, // { nombre, pinHash, salt, creado }
    movimientos: [], // { id, tipo, monto, categoria, nota, fecha }
    ejercicios: ['Press banca', 'Sentadilla', 'Peso muerto', 'Press militar', 'Remo con barra', 'Dominadas', 'Curl bíceps'],
    entrenos: [], // { id, fecha, ejercicio, series, reps, peso }
    // auto = el hábito se marca solo cuando registras algo en ese módulo
    // dias: 0=domingo, 1=lunes ... 6=sábado
    habitos: [
      { id: 'h-gym', nombre: 'Ir al gym', icono: '🏋️', dias: [1, 3, 5], auto: 'gym' },
      { id: 'h-estudio', nombre: 'Estudiar programación', icono: '💻', dias: [1, 2, 3, 4, 5], auto: 'estudio' },
      { id: 'h-dinero', nombre: 'Registrar gastos', icono: '💸', dias: [0, 1, 2, 3, 4, 5, 6], auto: 'dinero' },
    ],
    checks: {}, // { '2027-01-15': ['h-gym', 'h-estudio'] }
    estudio: [], // { id, fecha, minutos, tema }
    seguridad: { fallos: 0, bloqueadoHasta: 0 },
    avisos: {}, // fechas en que ya se mandó notificación
    // ---- Nuevo en v2 ----
    fijos: [], // { id, nombre, tipo, monto, categoria, dia, registrados: ['2027-01'] }
    deudas: [], // { id, tipo: 'meDeben'|'debo', persona, monto, pagado, nota, fecha }
    rutinas: [], // { id, nombre, ejercicios: [{ ejercicio, series, reps }] }
    salud: {}, // { '2027-01-15': { agua: 6, sueno: 7.5, peso: 70.2 } }
    metaAgua: 8,
    descanso: 90, // segundos del temporizador
    resumenVisto: '', // lunes de la última semana cuyo resumen ya cerraste
  };
}

let cache = null;

export function cargar() {
  if (cache) return cache;
  try {
    const texto = localStorage.getItem(CLAVE);
    cache = texto ? { ...datosIniciales(), ...JSON.parse(texto) } : datosIniciales();
  } catch {
    cache = datosIniciales();
  }
  return cache;
}

export function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(cache));
}

export function reemplazarTodo(nuevos) {
  cache = { ...datosIniciales(), ...nuevos };
  guardar();
}

export function borrarTodo() {
  localStorage.removeItem(CLAVE);
  cache = null;
}

// ---------- Hábitos automáticos ----------
// Cuando registras un gasto, un entreno o estudio, se marca el hábito del día
export function marcarAuto(tipo, fecha) {
  const d = cargar();
  const habito = d.habitos.find(h => h.auto === tipo);
  if (!habito) return;
  const lista = d.checks[fecha] || [];
  if (!lista.includes(habito.id)) lista.push(habito.id);
  d.checks[fecha] = lista;
}

// ---------- Gastos fijos ----------
// Revisa los gastos/ingresos fijos y registra los que ya tocan este mes.
// Devuelve los nombres de los que se registraron ahora.
export function aplicarFijos() {
  const d = cargar();
  const fecha = hoy();
  const mes = fecha.slice(0, 7);
  const diaHoy = Number(fecha.slice(8));
  const nuevos = [];
  d.fijos.forEach(f => {
    if (f.registrados.includes(mes) || diaHoy < f.dia) return;
    const dia = String(Math.min(f.dia, 28)).padStart(2, '0');
    d.movimientos.push({ id: uid(), tipo: f.tipo, monto: f.monto, categoria: f.categoria, nota: `${f.nombre} (fijo)`, fecha: `${mes}-${dia}` });
    f.registrados.push(mes);
    nuevos.push(f.nombre);
  });
  if (nuevos.length) guardar();
  return nuevos;
}

// Datos de salud de un día (agua, sueño, peso)
export function saludDia(fecha) {
  const d = cargar();
  d.salud[fecha] = d.salud[fecha] || {};
  return d.salud[fecha];
}

// Lunes de la semana de una fecha
export function lunesDe(iso) {
  const dia = aFecha(iso).getDay();
  return sumarDias(iso, dia === 0 ? -6 : 1 - dia);
}

// ---------- Ayudas de fechas y formato ----------
export function fechaISO(f) {
  const a = f.getFullYear();
  const m = String(f.getMonth() + 1).padStart(2, '0');
  const d = String(f.getDate()).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

export const hoy = () => fechaISO(new Date());

// Convierte '2027-01-15' en un Date sin problemas de zona horaria
export function aFecha(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function sumarDias(iso, n) {
  const f = aFecha(iso);
  f.setDate(f.getDate() + n);
  return fechaISO(f);
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function dinero(n) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
}

export function dineroCorto(n) {
  const abs = Math.abs(n);
  if (abs >= 1e6) return '$' + (n / 1e6).toFixed(1).replace('.0', '') + 'M';
  if (abs >= 1e3) return '$' + Math.round(n / 1e3) + 'k';
  return '$' + n;
}

export const DIAS_CORTOS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function fechaBonita(iso) {
  const f = aFecha(iso);
  if (iso === hoy()) return 'Hoy';
  if (iso === sumarDias(hoy(), -1)) return 'Ayer';
  return `${f.getDate()} ${MESES[f.getMonth()]}`;
}

// Evita que alguien meta código HTML en una nota (ataque XSS)
export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
