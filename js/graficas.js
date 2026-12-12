// =====================================================
// graficas.js — Gráficas hechas a mano con SVG (sin librerías).
// Cada función recibe datos y devuelve un texto SVG.
// Los elementos con data-tip muestran un globito al tocarlos.
// =====================================================

import { esc } from './db.js';

export const COLOR = {
  azul: '#338ced',
  naranja: '#e76624',
  aqua: '#00a888',
  violeta: '#9887ef',
};

// Escala "bonita" para el eje: 0, 25k, 50k... en vez de 0, 23.417...
function maxBonito(v) {
  if (v <= 0) return 1;
  const pot = 10 ** Math.floor(Math.log10(v));
  const n = v / pot;
  const paso = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return paso * pot;
}

// Barra con las esquinas de arriba redondeadas y pegada a la base
function barra(x, y, w, h, r = 4) {
  if (h <= 0) return '';
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

// Barra horizontal con el extremo derecho redondeado
function barraH(x, y, w, h, r = 4) {
  if (w <= 0) return '';
  r = Math.min(r, h / 2, w);
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}

export function leyenda(series) {
  return `<div class="leyenda">${series
    .map(s => `<span><i style="background:${s.color}"></i>${esc(s.nombre)}</span>`)
    .join('')}</div>`;
}

const vacio = texto => `<p class="vacio">${texto}</p>`;

// ---------- Barras verticales (1 o más series) ----------
export function barras({ etiquetas, series, formato = v => v, formatoEje = formato, alto = 180, max: maxFijo = null }) {
  const todos = series.flatMap(s => s.valores);
  if (!todos.some(v => v > 0)) return vacio('Aún no hay datos para esta gráfica.');

  const W = 340, H = alto, izq = 42, der = 6, arriba = 10, abajo = 22;
  const anchoUtil = W - izq - der, altoUtil = H - arriba - abajo;
  const max = maxFijo ?? maxBonito(Math.max(...todos));
  const y = v => arriba + altoUtil - (v / max) * altoUtil;

  let svg = '';
  // líneas guía suaves
  for (let i = 0; i <= 2; i++) {
    const v = (max / 2) * i, yy = y(v);
    svg += `<line x1="${izq}" x2="${W - der}" y1="${yy}" y2="${yy}" class="guia"/>`;
    svg += `<text x="${izq - 6}" y="${yy + 3}" class="eje" text-anchor="end">${esc(formatoEje(v))}</text>`;
  }

  const grupo = anchoUtil / etiquetas.length;
  const anchoBarra = Math.min(22, (grupo * 0.7 - 2 * (series.length - 1)) / series.length);
  const anchoGrupo = anchoBarra * series.length + 2 * (series.length - 1);

  etiquetas.forEach((et, i) => {
    const x0 = izq + grupo * i + (grupo - anchoGrupo) / 2;
    series.forEach((s, j) => {
      const v = s.valores[i] || 0;
      const x = x0 + j * (anchoBarra + 2);
      const tip = esc(`${et} · ${s.nombre}: ${formato(v)}`);
      svg += `<path d="${barra(x, y(v), anchoBarra, y(0) - y(v))}" fill="${s.color}"/>`;
      // zona táctil más grande que la barra
      svg += `<rect x="${x - 1}" y="${arriba}" width="${anchoBarra + 2}" height="${altoUtil}" fill="transparent" data-tip="${tip}"/>`;
    });
    svg += `<text x="${izq + grupo * i + grupo / 2}" y="${H - 6}" class="eje" text-anchor="middle">${esc(et)}</text>`;
  });
  svg += `<line x1="${izq}" x2="${W - der}" y1="${y(0)}" y2="${y(0)}" class="base"/>`;

  return `${series.length > 1 ? leyenda(series) : ''}<svg viewBox="0 0 ${W} ${H}" class="grafica">${svg}</svg>`;
}

// ---------- Barras horizontales (rankings, porcentajes) ----------
export function barrasHorizontales({ items, color = COLOR.azul, max = null }) {
  if (!items.length) return vacio('Aún no hay datos para esta gráfica.');
  const W = 340, fila = 26, izq = 110, der = 64;
  const H = items.length * fila + 4;
  const tope = max ?? Math.max(...items.map(i => i.valor), 1);
  let svg = '';
  items.forEach((it, i) => {
    const yy = i * fila + 4;
    const w = (it.valor / tope) * (W - izq - der);
    svg += `<text x="${izq - 8}" y="${yy + 13}" class="etq" text-anchor="end">${esc(it.etiqueta)}</text>`;
    svg += `<rect x="${izq}" y="${yy + 2}" width="${W - izq - der}" height="14" rx="4" class="pista"/>`;
    svg += `<path d="${barraH(izq, yy + 2, Math.max(w, 0), 14)}" fill="${it.color || color}"/>`;
    svg += `<text x="${W - der + 8}" y="${yy + 13}" class="valor">${esc(it.texto)}</text>`;
    svg += `<rect x="0" y="${yy}" width="${W}" height="${fila}" fill="transparent" data-tip="${esc(`${it.etiqueta}: ${it.texto}`)}"/>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="grafica">${svg}</svg>`;
}

// ---------- Línea (progreso en el tiempo) ----------
export function linea({ puntos, color = COLOR.aqua, formato = v => v, alto = 170, textoVacio = 'Registra este ejercicio al menos 2 días para ver tu progreso.' }) {
  if (puntos.length < 2) return vacio(textoVacio);
  const W = 340, H = alto, izq = 42, der = 14, arriba = 14, abajo = 22;
  const valores = puntos.map(p => p.valor);
  let min = Math.min(...valores), max = Math.max(...valores);
  if (min === max) { min -= 5; max += 5; }
  const margen = (max - min) * 0.15;
  min = Math.max(0, min - margen); max = max + margen;

  const x = i => izq + (i / (puntos.length - 1)) * (W - izq - der);
  const y = v => arriba + (1 - (v - min) / (max - min)) * (H - arriba - abajo);

  let svg = '';
  [min, (min + max) / 2, max].forEach(v => {
    svg += `<line x1="${izq}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}" class="guia"/>`;
    svg += `<text x="${izq - 6}" y="${y(v) + 3}" class="eje" text-anchor="end">${esc(formato(Math.round(v)))}</text>`;
  });
  const d = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.valor)}`).join('');
  svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;

  puntos.forEach((p, i) => {
    svg += `<circle cx="${x(i)}" cy="${y(p.valor)}" r="4" fill="${color}" stroke="var(--tarjeta)" stroke-width="2"/>`;
    svg += `<circle cx="${x(i)}" cy="${y(p.valor)}" r="14" fill="transparent" data-tip="${esc(`${p.etiqueta}: ${formato(p.valor)}`)}"/>`;
  });
  // solo la primera y la última fecha en el eje, para que no se amontone
  svg += `<text x="${x(0)}" y="${H - 6}" class="eje" text-anchor="start">${esc(puntos[0].etiqueta)}</text>`;
  svg += `<text x="${x(puntos.length - 1)}" y="${H - 6}" class="eje" text-anchor="end">${esc(puntos.at(-1).etiqueta)}</text>`;
  // el último valor con etiqueta directa
  const ult = puntos.at(-1);
  svg += `<text x="${x(puntos.length - 1) - 8}" y="${y(ult.valor) - 10}" class="valor" text-anchor="end">${esc(formato(ult.valor))}</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" class="grafica">${svg}</svg>`;
}

// ---------- Calendario de cumplimiento (tipo GitHub) ----------
// dias = [{ fecha, valor (0..1 o null), etiqueta }], empezando en domingo
const ESCALA = ['#0f4a96', '#2370cd', '#519ced', '#9dc8f7'];
function colorCelda(v) {
  if (v === null) return 'var(--sin-dato)';
  if (v === 0) return 'var(--cero)';
  if (v < 0.4) return ESCALA[0];
  if (v < 0.7) return ESCALA[1];
  if (v < 1) return ESCALA[2];
  return ESCALA[3];
}

export function calendario(dias) {
  const tam = 16, gap = 3, izq = 18;
  const semanas = Math.ceil(dias.length / 7);
  const W = izq + semanas * (tam + gap), H = 7 * (tam + gap);
  let svg = '';
  ['L', 'X', 'V'].forEach((l, i) => {
    svg += `<text x="0" y="${(i * 2 + 1) * (tam + gap) + 12}" class="eje">${l}</text>`;
  });
  dias.forEach((d, i) => {
    const col = Math.floor(i / 7), fila = i % 7;
    if (!d) return;
    svg += `<rect x="${izq + col * (tam + gap)}" y="${fila * (tam + gap)}" width="${tam}" height="${tam}" rx="3" fill="${colorCelda(d.valor)}" data-tip="${esc(d.etiqueta)}"/>`;
  });
  const leyendaCal = `<div class="leyenda-cal">Menos
    <i style="background:var(--cero)"></i>${ESCALA.map(c => `<i style="background:${c}"></i>`).join('')} Más</div>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="grafica cal" style="max-width:${W * 1.4}px">${svg}</svg>${leyendaCal}`;
}
