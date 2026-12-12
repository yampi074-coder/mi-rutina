// Estadísticas: dinero, hábitos, gym y estudio
import { cargar, hoy, sumarDias, aFecha, dinero, dineroCorto, fechaBonita, MESES, esc } from '../db.js';
import { barras, barrasHorizontales, linea, calendario, COLOR } from '../graficas.js';
import { cumplimientoDia, racha } from '../alertas.js';
import { htmlResumen } from '../resumen.js';

let ejercicioVisto = null;

// Recorta textos largos para que quepan en la gráfica
const corto = (t, n = 17) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);

// Lunes de la semana de una fecha
function lunes(iso) {
  const dia = aFecha(iso).getDay();
  return sumarDias(iso, dia === 0 ? -6 : 1 - dia);
}

export function render(el) {
  const d = cargar();
  const fHoy = hoy();

  // ---------- Dinero: últimos 6 meses ----------
  const meses = [];
  for (let i = 5; i >= 0; i--) {
    const f = aFecha(fHoy);
    f.setDate(1);
    f.setMonth(f.getMonth() - i);
    meses.push({ clave: `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`, etiqueta: MESES[f.getMonth()] });
  }
  const sumaMes = (clave, tipo) => d.movimientos.filter(m => m.tipo === tipo && m.fecha.startsWith(clave)).reduce((s, m) => s + m.monto, 0);
  const graficaMeses = barras({
    etiquetas: meses.map(m => m.etiqueta),
    series: [
      { nombre: 'Ingresos', color: COLOR.azul, valores: meses.map(m => sumaMes(m.clave, 'ingreso')) },
      { nombre: 'Gastos', color: COLOR.naranja, valores: meses.map(m => sumaMes(m.clave, 'gasto')) },
    ],
    formato: dinero,
    formatoEje: dineroCorto,
  });

  // Gastos por categoría (mes actual)
  const mesActual = fHoy.slice(0, 7);
  const porCat = {};
  d.movimientos.filter(m => m.tipo === 'gasto' && m.fecha.startsWith(mesActual)).forEach(m => (porCat[m.categoria] = (porCat[m.categoria] || 0) + m.monto));
  const totalGasto = Object.values(porCat).reduce((a, b) => a + b, 0);
  const graficaCat = barrasHorizontales({
    items: Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ etiqueta: c, valor: v, texto: dineroCorto(v) })),
    color: COLOR.naranja,
  });
  const topCat = Object.entries(porCat).sort((a, b) => b[1] - a[1])[0];

  // ---------- Hábitos ----------
  const inicio = d.config?.creado || fHoy;
  const cumpl = d.habitos.map(h => {
    let toca = 0, hecho = 0;
    for (let i = 0; i < 30; i++) {
      const f = sumarDias(fHoy, -i);
      if (f < inicio) break;
      if (h.dias.includes(aFecha(f).getDay())) {
        toca++;
        if ((d.checks[f] || []).includes(h.id)) hecho++;
      }
    }
    return { h, pct: toca ? hecho / toca : 0, toca };
  }).filter(x => x.toca > 0);

  const graficaHabitos = barrasHorizontales({
    items: cumpl.map(x => ({ etiqueta: corto(`${x.h.icono} ${x.h.nombre}`), valor: x.pct, texto: Math.round(x.pct * 100) + '%' })),
    color: COLOR.aqua,
    max: 1,
  });

  // Calendario de las últimas 12 semanas (empieza en domingo)
  const ultimoDomingo = sumarDias(fHoy, -aFecha(fHoy).getDay());
  const primerDia = sumarDias(ultimoDomingo, -7 * 11);
  const dias = [];
  for (let f = primerDia; f <= sumarDias(ultimoDomingo, 6); f = sumarDias(f, 1)) {
    if (f > fHoy) { dias.push(null); continue; }
    const v = f < inicio ? null : cumplimientoDia(d, f);
    dias.push({ fecha: f, valor: v, etiqueta: `${fechaBonita(f)}: ${v === null ? 'sin hábitos' : Math.round(v * 100) + '%'}` });
  }

  const mejorRacha = d.habitos.map(h => ({ h, r: racha(d, h) })).sort((a, b) => b.r - a.r)[0];

  // ---------- Gym ----------
  const ejercicios = [...new Set(d.entrenos.map(e => e.ejercicio))];
  if (!ejercicios.includes(ejercicioVisto)) ejercicioVisto = ejercicios[0] || null;
  const maxPorDia = {};
  d.entrenos.filter(e => e.ejercicio === ejercicioVisto).forEach(e => (maxPorDia[e.fecha] = Math.max(maxPorDia[e.fecha] || 0, e.peso)));
  const puntos = Object.entries(maxPorDia).sort().slice(-12).map(([f, p]) => ({ etiqueta: fechaBonita(f), valor: p }));

  // Días de gym y horas de estudio por semana (8 semanas)
  const semanas = [];
  for (let i = 7; i >= 0; i--) {
    const ini = sumarDias(lunes(fHoy), -7 * i);
    const fin = sumarDias(ini, 6);
    const f = aFecha(ini);
    semanas.push({
      etiqueta: `${f.getDate()}/${f.getMonth() + 1}`,
      gym: new Set(d.entrenos.filter(e => e.fecha >= ini && e.fecha <= fin).map(e => e.fecha)).size,
      horas: d.estudio.filter(e => e.fecha >= ini && e.fecha <= fin).reduce((s, e) => s + e.minutos, 0) / 60,
    });
  }

  // ---------- Salud: últimos 14 días ----------
  const dias14 = Array.from({ length: 14 }, (_, i) => sumarDias(fHoy, i - 13));
  const etiq14 = dias14.map(f => String(aFecha(f).getDate()));
  const suenos = dias14.map(f => d.salud[f]?.sueno || 0);
  const aguas = dias14.map(f => d.salud[f]?.agua || 0);
  const pesosC = Object.entries(d.salud).filter(([, v]) => v.peso).sort(([a], [b]) => a.localeCompare(b)).slice(-20);

  el.innerHTML = `
    ${htmlResumen()}

    <section class="tarjeta">
      <h2>💸 Ingresos vs gastos</h2>
      ${graficaMeses}
    </section>

    <section class="tarjeta">
      <h2>¿En qué se va la plata? <small class="gris">${MESES[Number(mesActual.slice(5)) - 1]}</small></h2>
      ${topCat ? `<p class="dato">Tu mayor gasto es <b>${esc(topCat[0])}</b>: ${Math.round((topCat[1] / totalGasto) * 100)}% del total</p>` : ''}
      ${graficaCat}
    </section>

    <section class="tarjeta">
      <h2>✅ Cumplimiento (30 días)</h2>
      ${mejorRacha && mejorRacha.r > 0 ? `<p class="dato">Mejor racha actual: <b>${mejorRacha.r}</b> en ${esc(mejorRacha.h.nombre)} 🔥</p>` : ''}
      ${graficaHabitos}
    </section>

    <section class="tarjeta">
      <h2>📅 Tus últimas 12 semanas</h2>
      ${calendario(dias)}
    </section>

    <section class="tarjeta">
      <h2>🏋️ Progreso de peso</h2>
      ${ejercicios.length ? `<select id="sel-ej" class="mini-sel">${ejercicios.map(e => `<option ${e === ejercicioVisto ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select>` : ''}
      ${ejercicios.length ? linea({ puntos, formato: v => v + ' kg' }) : '<p class="vacio">Registra entrenos para ver tu progreso.</p>'}
    </section>

    <section class="tarjeta">
      <h2>Días de gym por semana</h2>
      ${barras({ etiquetas: semanas.map(s => s.etiqueta), series: [{ nombre: 'Días', color: COLOR.aqua, valores: semanas.map(s => s.gym) }], formato: v => `${v} días`, formatoEje: v => v, alto: 150, max: Math.max(...semanas.map(s => s.gym)) <= 6 ? 6 : 8 })}
    </section>

    <section class="tarjeta">
      <h2>😴 Horas de sueño <small class="gris">últimos 14 días</small></h2>
      ${barras({ etiquetas: etiq14, series: [{ nombre: 'Sueño', color: COLOR.violeta, valores: suenos }], formato: v => `${v} h`, formatoEje: v => v + 'h', alto: 150, max: 10 })}
    </section>

    <section class="tarjeta">
      <h2>💧 Vasos de agua <small class="gris">meta: ${d.metaAgua}</small></h2>
      ${barras({ etiquetas: etiq14, series: [{ nombre: 'Agua', color: COLOR.azul, valores: aguas }], formato: v => `${v} vasos`, formatoEje: v => v, alto: 150, max: Math.max(d.metaAgua, ...aguas) <= 10 ? 10 : 20 })}
    </section>

    <section class="tarjeta">
      <h2>⚖️ Peso corporal</h2>
      ${linea({ puntos: pesosC.map(([f, v]) => ({ etiqueta: fechaBonita(f), valor: v.peso })), color: COLOR.violeta, formato: v => v + ' kg', textoVacio: 'Pésate al menos 2 días (en Salud) para ver la gráfica.' })}
    </section>

    <section class="tarjeta">
      <h2>💻 Horas de estudio por semana</h2>
      ${barras({ etiquetas: semanas.map(s => s.etiqueta), series: [{ nombre: 'Horas', color: COLOR.violeta, valores: semanas.map(s => Math.round(s.horas * 10) / 10) }], formato: v => `${v} h`, formatoEje: v => v + 'h', alto: 150 })}
    </section>`;

  const sel = el.querySelector('#sel-ej');
  if (sel) sel.onchange = () => { ejercicioVisto = sel.value; render(el); };
}
