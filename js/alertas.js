// =====================================================
// alertas.js — Revisa cómo vas y decide:
//   - qué alertas mostrar ("ayer no fuiste al gym")
//   - el ánimo de la mascota (feliz, normal, triste, preocupado)
//   - si manda una notificación al celular
// =====================================================

import { cargar, guardar, hoy, sumarDias, aFecha } from './db.js';

// ¿Qué hábitos tocaban en una fecha?
export function habitosDelDia(d, fecha) {
  const dia = aFecha(fecha).getDay();
  return d.habitos.filter(h => h.dias.includes(dia));
}

// % de hábitos cumplidos en un día (null si ese día no tocaba nada)
export function cumplimientoDia(d, fecha) {
  const tocan = habitosDelDia(d, fecha);
  if (tocan.length === 0) return null;
  const hechos = d.checks[fecha] || [];
  return tocan.filter(h => hechos.includes(h.id)).length / tocan.length;
}

// Racha: días seguidos cumpliendo un hábito (los días que no toca no rompen la racha)
export function racha(d, habito) {
  let n = 0;
  let fecha = hoy();
  const inicio = d.config?.creado || hoy();
  // Si hoy toca y aún no lo haces, empezamos a contar desde ayer
  if (!(d.checks[fecha] || []).includes(habito.id)) fecha = sumarDias(fecha, -1);
  while (fecha >= inicio) {
    const toca = habito.dias.includes(aFecha(fecha).getDay());
    if (toca) {
      if ((d.checks[fecha] || []).includes(habito.id)) n++;
      else break;
    }
    fecha = sumarDias(fecha, -1);
  }
  return n;
}

export function analizar() {
  const d = cargar();
  const alertas = [];
  const inicio = d.config?.creado || hoy();
  const ayer = sumarDias(hoy(), -1);

  // 1) Hábitos que no hiciste ayer
  const fallidosAyer = ayer >= inicio
    ? habitosDelDia(d, ayer).filter(h => !(d.checks[ayer] || []).includes(h.id))
    : [];
  fallidosAyer.forEach(h => alertas.push({ tipo: 'mal', texto: `Ayer no cumpliste: ${h.icono} ${h.nombre}` }));

  // 2) Cumplimiento de los últimos 7 días (sin contar hoy)
  let suma = 0, dias = 0;
  for (let i = 1; i <= 7; i++) {
    const f = sumarDias(hoy(), -i);
    if (f < inicio) break;
    const c = cumplimientoDia(d, f);
    if (c !== null) { suma += c; dias++; }
  }
  const semana = dias ? suma / dias : null;

  // 3) Días sin ir al gym
  const gym = d.habitos.find(h => h.auto === 'gym');
  if (gym && d.entrenos.length) {
    const ultimo = d.entrenos.map(e => e.fecha).sort().at(-1);
    const sinGym = Math.round((aFecha(hoy()) - aFecha(ultimo)) / 864e5);
    if (sinGym >= 4) alertas.push({ tipo: 'mal', texto: `Llevas ${sinGym} días sin entrenar 🏋️` });
  }

  // 4) Dinero del mes
  const mes = hoy().slice(0, 7);
  let ingresos = 0, gastos = 0;
  d.movimientos.filter(m => m.fecha.startsWith(mes)).forEach(m => (m.tipo === 'ingreso' ? (ingresos += m.monto) : (gastos += m.monto)));
  const enRojo = gastos > ingresos && gastos > 0;
  if (enRojo) alertas.push({ tipo: 'aviso', texto: 'Este mes llevas más gastos que ingresos 💸' });

  // 5) Días sin registrar movimientos
  if (d.movimientos.length) {
    const ultimo = d.movimientos.map(m => m.fecha).sort().at(-1);
    const sinRegistrar = Math.round((aFecha(hoy()) - aFecha(ultimo)) / 864e5);
    if (sinRegistrar >= 3) alertas.push({ tipo: 'aviso', texto: `Hace ${sinRegistrar} días no registras gastos` });
  }

  // 6) Racha buena = felicitación
  const mejores = d.habitos.map(h => ({ h, r: racha(d, h) })).filter(x => x.r >= 5);
  mejores.forEach(x => alertas.push({ tipo: 'bien', texto: `🔥 Racha de ${x.r} en ${x.h.nombre}` }));

  // ---------- Ánimo de la mascota ----------
  let animo = 'normal';
  let mensaje = '¡Vamos con toda hoy!';

  if (semana === null) {
    mensaje = '¡Hola! Empecemos a construir tu rutina.';
  } else if (semana < 0.5 || fallidosAyer.length >= 2) {
    animo = 'triste';
    mensaje = 'Me pongo triste cuando dejas la rutina… ¿retomamos hoy?';
  } else if (enRojo) {
    animo = 'preocupado';
    mensaje = 'Ojo con la plata, este mes vamos en rojo.';
  } else if (semana >= 0.8 && fallidosAyer.length === 0) {
    animo = 'feliz';
    mensaje = '¡Vas durísimo! Sigue así 💪';
  } else if (fallidosAyer.length === 1) {
    mensaje = 'Ayer se te pasó algo, pero hoy lo recuperas.';
  }

  return { alertas, animo, mensaje, semana };
}

// ---------- Notificaciones del celular ----------
export function puedeNotificar() {
  return 'Notification' in window;
}

export async function pedirPermiso() {
  if (!puedeNotificar()) return 'no-soportado';
  return Notification.requestPermission();
}

// Manda máximo UNA notificación al día con lo más importante
export async function notificarSiHaceFalta(resultado) {
  if (!puedeNotificar() || Notification.permission !== 'granted') return;
  const d = cargar();
  if (d.avisos[hoy()]) return;

  const malas = resultado.alertas.filter(a => a.tipo !== 'bien');
  if (malas.length === 0) return;

  const titulo = resultado.animo === 'triste' ? 'Pipo está triste 😢' : 'Pipo tiene algo que decirte';
  const opciones = { body: malas.map(a => a.texto).join('\n'), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' };

  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(titulo, opciones);
    else new Notification(titulo, opciones);
    d.avisos = { [hoy()]: true }; // solo guardamos el de hoy
    guardar();
  } catch {
    /* si el navegador no deja, no pasa nada */
  }
}
