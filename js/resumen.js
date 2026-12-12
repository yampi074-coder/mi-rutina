// =====================================================
// resumen.js — Resumen de una semana (lunes a domingo)
// y comparación con la semana anterior.
// =====================================================

import { cargar, sumarDias, aFecha, lunesDe, hoy, dinero, esc, MESES } from './db.js';
import { habitosDelDia } from './alertas.js';

function datosSemana(d, lunes) {
  const domingo = sumarDias(lunes, 6);
  const enSemana = f => f >= lunes && f <= domingo;

  // Hábitos
  let toca = 0, hecho = 0;
  for (let i = 0; i < 7; i++) {
    const f = sumarDias(lunes, i);
    if (f < (d.config?.creado || f)) continue;
    const lista = habitosDelDia(d, f);
    toca += lista.length;
    hecho += lista.filter(h => (d.checks[f] || []).includes(h.id)).length;
  }

  // Dinero
  const movs = d.movimientos.filter(m => enSemana(m.fecha));
  const gastos = movs.filter(m => m.tipo === 'gasto').reduce((s, m) => s + m.monto, 0);
  const ingresos = movs.filter(m => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0);
  const porCat = {};
  movs.filter(m => m.tipo === 'gasto').forEach(m => (porCat[m.categoria] = (porCat[m.categoria] || 0) + m.monto));
  const topCat = Object.entries(porCat).sort((a, b) => b[1] - a[1])[0];

  // Salud
  const salud = Object.entries(d.salud).filter(([f]) => enSemana(f)).map(([, v]) => v);
  const prom = campo => {
    const vals = salud.map(v => v[campo]).filter(Boolean);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const pesos = Object.entries(d.salud).filter(([f, v]) => enSemana(f) && v.peso).sort(([a], [b]) => a.localeCompare(b));

  return {
    lunes,
    domingo,
    cumplimiento: toca ? hecho / toca : null,
    diasGym: new Set(d.entrenos.filter(e => enSemana(e.fecha)).map(e => e.fecha)).size,
    horasEstudio: d.estudio.filter(e => enSemana(e.fecha)).reduce((s, e) => s + e.minutos, 0) / 60,
    gastos,
    ingresos,
    topCat,
    agua: prom('agua'),
    sueno: prom('sueno'),
    cambioPeso: pesos.length >= 2 ? pesos.at(-1)[1].peso - pesos[0][1].peso : null,
  };
}

// Flechita de comparación: ▲ subió, ▼ bajó
function comparar(actual, antes, { invertir = false, formato = v => v } = {}) {
  if (antes === null || actual === null || antes === undefined) return '';
  const dif = actual - antes;
  if (Math.abs(dif) < 0.05) return '<small class="gris">= igual</small>';
  const mejor = invertir ? dif < 0 : dif > 0;
  return `<small class="${mejor ? 'pos' : 'neg'}">${dif > 0 ? '▲' : '▼'} ${formato(Math.abs(dif))}</small>`;
}

const rango = (a, b) => {
  const fa = aFecha(a), fb = aFecha(b);
  return `${fa.getDate()} ${MESES[fa.getMonth()]} – ${fb.getDate()} ${MESES[fb.getMonth()]}`;
};

// Lunes de la semana pasada
export const lunesPasado = () => sumarDias(lunesDe(hoy()), -7);

// ¿Hay que mostrar el resumen en Inicio?
export function tocaMostrarResumen() {
  const d = cargar();
  const lunes = lunesPasado();
  const creado = d.config?.creado || hoy();
  return d.resumenVisto !== lunes && creado <= sumarDias(lunes, 6);
}

export function htmlResumen(lunes = lunesPasado(), { conBoton = false } = {}) {
  const d = cargar();
  const s = datosSemana(d, lunes);
  const a = datosSemana(d, sumarDias(lunes, -7));
  const pct = v => (v === null ? '—' : Math.round(v * 100) + '%');

  let frase = '¡Buena semana! Sigue así 💪';
  if (s.cumplimiento !== null && s.cumplimiento < 0.5) frase = 'Semana floja… esta la recuperamos 😤';
  else if (s.cumplimiento !== null && s.cumplimiento >= 0.85) frase = '¡Semanón! Estás imparable 🔥';

  const fila = (icono, titulo, valor, comp = '') => `
    <li><span class="ico">${icono}</span><div><small>${titulo}</small><b>${valor}</b></div>${comp}</li>`;

  return `
    <section class="tarjeta resumen-semana">
      <h2>📋 Tu semana <small class="gris">${rango(s.lunes, s.domingo)}</small></h2>
      <p class="frase">${frase}</p>
      <ul class="filas-resumen">
        ${fila('✅', 'Cumplimiento de hábitos', pct(s.cumplimiento), comparar(s.cumplimiento, a.cumplimiento, { formato: v => Math.round(v * 100) + '%' }))}
        ${fila('🏋️', 'Días de gym', s.diasGym, comparar(s.diasGym, a.diasGym))}
        ${fila('💻', 'Horas de estudio', s.horasEstudio.toFixed(1) + ' h', comparar(s.horasEstudio, a.horasEstudio, { formato: v => v.toFixed(1) + ' h' }))}
        ${fila('💸', 'Gastaste', dinero(s.gastos), comparar(s.gastos, a.gastos, { invertir: true, formato: dinero }))}
        ${s.topCat ? fila('🏷️', 'En lo que más gastaste', `${esc(s.topCat[0])} · ${dinero(s.topCat[1])}`) : ''}
        ${s.sueno !== null ? fila('😴', 'Sueño promedio', s.sueno.toFixed(1) + ' h', comparar(s.sueno, a.sueno, { formato: v => v.toFixed(1) + ' h' })) : ''}
        ${s.agua !== null ? fila('💧', 'Agua promedio', s.agua.toFixed(1) + ' vasos', comparar(s.agua, a.agua, { formato: v => v.toFixed(1) })) : ''}
        ${s.cambioPeso !== null ? fila('⚖️', 'Cambio de peso', `${s.cambioPeso > 0 ? '+' : ''}${s.cambioPeso.toFixed(1)} kg`) : ''}
      </ul>
      ${conBoton ? '<button id="b-resumen-ok" class="btn sec ancho">Entendido 👍</button>' : ''}
    </section>`;
}
