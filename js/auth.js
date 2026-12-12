// =====================================================
// auth.js — Seguridad: PIN + token JWT
//
// 1. El PIN NUNCA se guarda tal cual. Se guarda un "hash" (PBKDF2),
//    que es como una huella: sirve para comparar, pero no se puede
//    devolver al PIN original.
// 2. Al entrar con el PIN correcto se crea un token JWT firmado (HS256)
//    que vence en 15 minutos.
// 3. El router revisa el token en CADA cambio de pantalla. Si alguien
//    escribe la URL a mano (#/dinero) sin token válido, lo manda al login.
// =====================================================

import { cargar, guardar } from './db.js';

const enc = new TextEncoder();
const MINUTOS_SESION = 15;
const MAX_FALLOS = 5;
const BLOQUEO_MS = 60 * 1000; // 1 minuto bloqueado tras 5 fallos

// ---------- Base64 URL (el formato que usa JWT) ----------
function aB64url(bytes) {
  let s = '';
  new Uint8Array(bytes).forEach(b => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deB64url(texto) {
  const b64 = texto.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((texto.length + 3) % 4);
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

const jsonAB64 = obj => aB64url(enc.encode(JSON.stringify(obj)));

// ---------- Hash del PIN ----------
async function hashPin(pin, saltB64) {
  const material = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: deB64url(saltB64), iterations: 150000, hash: 'SHA-256' },
    material,
    256
  );
  return aB64url(bits);
}

export function hayCuenta() {
  return !!cargar().config;
}

export async function crearCuenta(nombre, pin) {
  const d = cargar();
  const salt = aB64url(crypto.getRandomValues(new Uint8Array(16)));
  d.config = { nombre, salt, pinHash: await hashPin(pin, salt), creado: new Date().toISOString().slice(0, 10) };
  guardar();
  await crearToken(nombre);
}

export async function cambiarPin(actual, nuevo) {
  const d = cargar();
  if ((await hashPin(actual, d.config.salt)) !== d.config.pinHash) return false;
  d.config.salt = aB64url(crypto.getRandomValues(new Uint8Array(16)));
  d.config.pinHash = await hashPin(nuevo, d.config.salt);
  guardar();
  return true;
}

// Devuelve { ok: true } o { ok: false, mensaje }
export async function iniciarSesion(pin) {
  const d = cargar();
  const seg = d.seguridad;
  const ahora = Date.now();

  if (seg.bloqueadoHasta > ahora) {
    const s = Math.ceil((seg.bloqueadoHasta - ahora) / 1000);
    return { ok: false, mensaje: `Demasiados intentos. Espera ${s} s.` };
  }

  const hash = await hashPin(pin, d.config.salt);
  if (hash !== d.config.pinHash) {
    seg.fallos++;
    if (seg.fallos >= MAX_FALLOS) {
      seg.fallos = 0;
      seg.bloqueadoHasta = ahora + BLOQUEO_MS;
      guardar();
      return { ok: false, mensaje: 'PIN incorrecto. Bloqueado por 1 minuto.' };
    }
    guardar();
    return { ok: false, mensaje: `PIN incorrecto (${MAX_FALLOS - seg.fallos} intentos restantes)` };
  }

  seg.fallos = 0;
  guardar();
  await crearToken(d.config.nombre);
  return { ok: true };
}

// ---------- JWT ----------
// La llave secreta se crea al iniciar sesión y vive solo mientras
// la pestaña/app esté abierta (sessionStorage). Al cerrar la app, se borra.
async function llaveSecreta() {
  let secreto = sessionStorage.getItem('jwt_secreto');
  if (!secreto) {
    secreto = aB64url(crypto.getRandomValues(new Uint8Array(32)));
    sessionStorage.setItem('jwt_secreto', secreto);
  }
  return crypto.subtle.importKey('raw', deB64url(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function crearToken(nombre) {
  const ahora = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = { sub: nombre, iat: ahora, exp: ahora + MINUTOS_SESION * 60 };

  const datos = `${jsonAB64(header)}.${jsonAB64(payload)}`;
  const firma = await crypto.subtle.sign('HMAC', await llaveSecreta(), enc.encode(datos));
  const token = `${datos}.${aB64url(firma)}`;

  sessionStorage.setItem('jwt', token);
  return token;
}

// Devuelve el payload si el token es válido, o null si no
export async function verificarToken() {
  const token = sessionStorage.getItem('jwt');
  if (!token || !sessionStorage.getItem('jwt_secreto')) return null;

  const partes = token.split('.');
  if (partes.length !== 3) return null;

  try {
    const [h, p, f] = partes;
    // 1) ¿La firma corresponde? Si alguien cambió el payload, no coincide
    const valida = await crypto.subtle.verify('HMAC', await llaveSecreta(), deB64url(f), enc.encode(`${h}.${p}`));
    if (!valida) return null;

    // 2) ¿Ya venció?
    const payload = JSON.parse(new TextDecoder().decode(deB64url(p)));
    if (payload.exp < Date.now() / 1000) return null;

    return payload;
  } catch {
    return null;
  }
}

// Si estás usando la app, la sesión se alarga sola
export async function renovarSiHaceFalta() {
  const payload = await verificarToken();
  if (payload && payload.exp - Date.now() / 1000 < (MINUTOS_SESION * 60) / 2) {
    await crearToken(payload.sub);
  }
}

export function cerrarSesion() {
  sessionStorage.removeItem('jwt');
  sessionStorage.removeItem('jwt_secreto');
}

export function tokenActual() {
  return sessionStorage.getItem('jwt');
}
