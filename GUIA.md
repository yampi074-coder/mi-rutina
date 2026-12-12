# Mi Rutina — Guía

App para el celular con **dinero, gym, hábitos, estudio y estadísticas**, la mascota **Pipo** y entrada protegida con **PIN + token JWT**.

Está hecha con HTML, CSS y JavaScript puro, sin frameworks, para que puedas entender y cambiar cada línea.

---

## 1. Probarla en tu computador

Los módulos de JavaScript (`import`/`export`) **no funcionan** si abres `index.html` con doble clic. Necesitas un servidor local, y tienes dos opciones:

**Opción A — VS Code (la más fácil)**
1. Instala la extensión **Live Server**.
2. Abre la carpeta `mi-rutina` en VS Code.
3. Clic derecho en `index.html` → **Open with Live Server**.

**Opción B — Python**
```bash
cd mi-rutina
python -m http.server 8000
```
Luego abre `http://localhost:8000` en el navegador.

> Tip: en Chrome aprieta `F12` y luego el ícono del celular para ver la app en tamaño móvil.
> En **Ajustes → Cargar 3 meses de datos de ejemplo** puedes llenar las estadísticas y ver a Pipo triste.

---

## 2. Subirla a internet gratis (GitHub Pages)

1. Crea una cuenta en github.com, si no tienes.
2. Crea un repositorio nuevo, por ejemplo `mi-rutina`, que sea **público**.
3. Sube todos los archivos de la carpeta. `index.html` debe quedar en la raíz del repositorio.
4. En el repositorio entra a **Settings → Pages**.
5. En *Branch* elige `main` y la carpeta `/ (root)`, y dale **Save**.
6. En 1–2 minutos queda en `https://TU-USUARIO.github.io/mi-rutina/`.

GitHub Pages usa **HTTPS**, y eso es obligatorio para el cifrado del PIN, para instalarla y para las notificaciones.

## 3. Instalarla en el celular

- **Android (Chrome):** abre el link → menú ⋮ → **Instalar app** (o "Agregar a pantalla principal").
- **iPhone (Safari):** abre el link → botón compartir → **Agregar a inicio**.

Queda con su ícono y abre a pantalla completa, como una app normal. También funciona sin internet.

---

## 4. Cómo está organizada

```
mi-rutina/
├── index.html          → la estructura: barra de arriba, contenido, menú de abajo
├── manifest.json       → nombre, ícono y colores para poder "instalarla"
├── sw.js               → service worker: guarda la app para usarla sin internet
├── css/estilos.css     → todo el diseño (tema oscuro)
├── icons/              → íconos de la app
└── js/
    ├── app.js          → ROUTER + GUARDIA: decide qué pantalla mostrar
    ├── auth.js         → SEGURIDAD: hash del PIN y token JWT
    ├── db.js           → DATOS: leer/guardar en el celular + funciones de ayuda
    ├── alertas.js      → analiza cómo vas: alertas, rachas, ánimo de Pipo, notificaciones
    ├── mascota.js      → dibuja a Pipo (SVG) según su ánimo
    ├── graficas.js     → gráficas hechas a mano con SVG
    └── vistas/         → una pantalla por archivo
        ├── login.js    (crear cuenta / poner PIN)
        ├── inicio.js   (Pipo, alertas, hábitos de hoy, resumen)
        ├── dinero.js   (ingresos y gastos por mes)
        ├── gym.js      (series, reps, peso, récords, historial)
        ├── habitos.js  (hábitos con días + registro de estudio)
        ├── stats.js    (todas las estadísticas)
        └── ajustes.js  (PIN, respaldo, ver tu JWT, datos de prueba)
```

Todas las pantallas funcionan igual: tienen una función `render(el)` que arma el HTML con los datos, le pone los eventos a los botones y, cuando algo cambia, **se vuelve a llamar a sí misma** para redibujar.

---

## 5. Cómo funciona cada parte

### 5.1 El router (app.js)
La URL termina en `#/inicio`, `#/dinero`, etc. Cada vez que cambia, se ejecuta `navegar()`, que busca esa ruta en el objeto `RUTAS` y llama a su `render`.

### 5.2 La guardia: "alguien cambia la URL y no lo deja entrar"
Antes de mostrar cualquier pantalla, `navegar()` revisa el token:

```js
const sesion = await verificarToken();
if (!destino.publica && !sesion) {
  return ir('/login');   // 🛡️ sin token válido, para afuera
}
```
Así, escribir `#/dinero` a mano sin haber puesto el PIN te manda al login. Cuando entras, te lleva a la pantalla que intentabas abrir.

### 5.3 El PIN (auth.js)
- El PIN **nunca se guarda**. Se guarda un **hash PBKDF2** (150.000 vueltas de SHA-256 con un "salt" aleatorio). Es como una huella: sirve para comparar, pero no se puede convertir de vuelta en el PIN.
- Si te equivocas **5 veces**, la app se bloquea 1 minuto.

### 5.4 El token JWT (auth.js)
Un JWT tiene 3 partes separadas por puntos: `header.payload.firma`. Lo puedes ver en **Ajustes**, cada parte de un color.

| Parte | Qué tiene |
|---|---|
| header | `{"alg":"HS256","typ":"JWT"}` |
| payload | `{"sub":"Yampi","iat":..., "exp":...}` → quién eres y cuándo vence |
| firma | HMAC-SHA256 de las dos primeras partes con una llave secreta |

`verificarToken()` revisa dos cosas:
1. **La firma:** si alguien cambia el payload (por ejemplo, para que no venza), la firma ya no coincide y el token se rechaza. *(Esto está probado.)*
2. **La fecha `exp`:** el token dura **15 minutos**. Mientras uses la app se renueva solo, y si la dejas quieta, vuelve a pedir el PIN.

El token y su llave se guardan en `sessionStorage`, que se borra al cerrar la app. Por eso **cada vez que abres la app te pide el PIN**.

### 5.5 Pipo y las alertas (alertas.js + mascota.js)
`analizar()` revisa:
- qué hábitos te tocaban **ayer** y no hiciste,
- tu % de cumplimiento de los últimos 7 días,
- cuántos días llevas sin entrenar o sin registrar gastos,
- si este mes gastaste más de lo que entró,
- tus rachas (🔥).

Con eso decide el ánimo de Pipo:

| Ánimo | Cuándo |
|---|---|
| 😄 feliz | cumples 80% o más y ayer no fallaste nada |
| 🙂 normal | vas regular |
| 😟 preocupado | vas bien en hábitos, pero el mes va en rojo |
| 😢 triste | cumples menos del 50% o ayer fallaste 2 o más hábitos |

**Hábitos automáticos:** al guardar un gasto, un entreno o un rato de estudio, se marca solo el hábito "Registrar gastos", "Ir al gym" o "Estudiar programación" de ese día.

### 5.6 Notificaciones
Si tocas **🔔 Activar notificaciones**, cuando abres la app y tienes algo pendiente te llega una notificación al celular, máximo una al día.

### 5.7 Gráficas (graficas.js)
Son SVG dibujados con matemáticas sencillas: convertir un valor en una coordenada `y` con una regla de tres. Al tocar una barra o un punto aparece un globito con el valor.

---

## 6. Límites (para que sepas qué no hace todavía)

1. **Los datos viven solo en tu celular.** Si alguien abre tu link desde otro celular, ve una app vacía y tiene que crear su propia cuenta, porque tus datos no están en internet. La contra: si borras los datos del navegador, se pierden. Usa **Ajustes → Descargar** respaldo de vez en cuando.
2. **El JWT es local.** En una app "de verdad", el token lo firma un **servidor** y la llave nunca está en el celular. Aquí sirve para proteger las pantallas y para que aprendas cómo funciona un JWT, pero alguien que tenga tu celular desbloqueado y sepa de programación podría leer el `localStorage`. Para tu uso personal está bien.
3. **Las notificaciones solo salen al abrir la app.** Para que te lleguen a una hora fija (por ejemplo, 8 p. m.) con la app cerrada se necesita un servidor que mande *push notifications*.

## 7. Siguiente nivel (cuando quieras)

Agregar un backend gratis como **Supabase** o **Firebase** te da:
- tus datos sincronizados en la nube (celular + computador),
- login real con JWT firmado por el servidor,
- notificaciones push programadas.

---

## 8. Retos para practicar programación con tu propia app

Arrancan fáciles y se van poniendo más difíciles:

1. Agrega una categoría de gasto nueva (`CATEGORIAS` en `db.js`).
2. Cambia los mensajes de Pipo (`alertas.js`).
3. Haz que el gym muestre el **volumen total** del día (series × reps × peso).
4. Agrega un **presupuesto mensual** y una alerta cuando pases del 80%.
5. Agrega un ánimo nuevo a Pipo: "dormido" si llevas 3 días sin abrir la app.
6. Muestra en Stats el **promedio de gasto diario** del mes.
7. Agrega un módulo nuevo: **peso corporal** con su gráfica de línea.

**Importante:** si cambias archivos y ya la tienes instalada, sube la `VERSION` en `sw.js` (`mi-rutina-v2`, `v3`...) para que el celular descargue los cambios.
