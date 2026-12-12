// Pantalla de entrada: crear cuenta (primera vez) o poner el PIN
import { hayCuenta, crearCuenta, iniciarSesion } from '../auth.js';
import { cargar, esc } from '../db.js';
import { dibujarMascota } from '../mascota.js';

export function render(el, ir) {
  if (!hayCuenta()) return renderRegistro(el, ir);

  const nombre = cargar().config.nombre;
  el.innerHTML = `
    <section class="login">
      ${dibujarMascota('normal')}
      <h1>Hola, ${esc(nombre)}</h1>
      <p class="sub">Escribe tu PIN para entrar</p>
      <form id="f-login" autocomplete="off">
        <input id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="••••" required autofocus>
        <button class="btn">Entrar</button>
        <p id="error" class="error" role="alert"></p>
      </form>
    </section>`;

  el.querySelector('#f-login').onsubmit = async e => {
    e.preventDefault();
    const pin = el.querySelector('#pin');
    const res = await iniciarSesion(pin.value);
    if (res.ok) {
      ir(sessionStorage.getItem('destino') || '/inicio');
      sessionStorage.removeItem('destino');
    } else {
      el.querySelector('#error').textContent = res.mensaje;
      pin.value = '';
      pin.classList.add('sacudir');
      setTimeout(() => pin.classList.remove('sacudir'), 400);
    }
  };
}

function renderRegistro(el, ir) {
  el.innerHTML = `
    <section class="login">
      ${dibujarMascota('feliz')}
      <h1>¡Bienvenido!</h1>
      <p class="sub">Soy Pipo. Te voy a acompañar con tu plata, el gym y tus hábitos.</p>
      <form id="f-registro" autocomplete="off">
        <label>¿Cómo te llamas?<input id="nombre" maxlength="20" required></label>
        <label>Crea un PIN (4 a 6 números)<input id="pin1" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required></label>
        <label>Repite el PIN<input id="pin2" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required></label>
        <button class="btn">Empezar</button>
        <p id="error" class="error" role="alert"></p>
      </form>
    </section>`;

  el.querySelector('#f-registro').onsubmit = async e => {
    e.preventDefault();
    const nombre = el.querySelector('#nombre').value.trim();
    const p1 = el.querySelector('#pin1').value;
    const p2 = el.querySelector('#pin2').value;
    if (p1 !== p2) {
      el.querySelector('#error').textContent = 'Los PIN no coinciden';
      return;
    }
    await crearCuenta(nombre, p1);
    ir('/inicio');
  };
}
