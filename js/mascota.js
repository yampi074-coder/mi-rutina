// =====================================================
// mascota.js — Pipo, la mascota. Es un SVG dibujado con código.
// Cambia de cara y color según el ánimo.
// =====================================================

const COLORES = {
  feliz: '#00a888',
  normal: '#338ced',
  preocupado: '#d28e05',
  triste: '#6b7a8f',
};

const BOCAS = {
  feliz: '<path d="M78 112 Q100 134 122 112" stroke="#14161a" stroke-width="5" fill="#14161a" stroke-linecap="round"/>',
  normal: '<path d="M84 116 Q100 126 116 116" stroke="#14161a" stroke-width="5" fill="none" stroke-linecap="round"/>',
  preocupado: '<path d="M84 120 Q92 114 100 120 Q108 126 116 120" stroke="#14161a" stroke-width="5" fill="none" stroke-linecap="round"/>',
  triste: '<path d="M82 124 Q100 108 118 124" stroke="#14161a" stroke-width="5" fill="none" stroke-linecap="round"/>',
};

function ojos(animo) {
  if (animo === 'feliz') {
    // ojos cerrados de felicidad ^ ^
    return `<path d="M70 88 Q78 78 86 88" stroke="#14161a" stroke-width="5" fill="none" stroke-linecap="round"/>
            <path d="M114 88 Q122 78 130 88" stroke="#14161a" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  }
  const cejas = animo === 'triste'
    ? `<path d="M66 80 L86 72" stroke="#14161a" stroke-width="4" stroke-linecap="round"/>
       <path d="M134 80 L114 72" stroke="#14161a" stroke-width="4" stroke-linecap="round"/>`
    : animo === 'preocupado'
      ? `<path d="M66 72 L86 70" stroke="#14161a" stroke-width="4" stroke-linecap="round"/>
         <path d="M134 72 L114 70" stroke="#14161a" stroke-width="4" stroke-linecap="round"/>`
      : '';
  return `${cejas}
    <circle cx="78" cy="92" r="9" fill="#14161a"/><circle cx="81" cy="89" r="3" fill="#fff"/>
    <circle cx="122" cy="92" r="9" fill="#14161a"/><circle cx="125" cy="89" r="3" fill="#fff"/>`;
}

function extras(animo) {
  if (animo === 'triste') {
    return `<path class="lagrima" d="M74 104 Q70 114 74 118 Q78 114 74 104Z" fill="#84b9f3"/>
            <path class="lagrima l2" d="M126 104 Q122 114 126 118 Q130 114 126 104Z" fill="#84b9f3"/>`;
  }
  if (animo === 'preocupado') {
    return '<path d="M150 58 Q144 70 150 74 Q156 70 150 58Z" fill="#84b9f3"/>';
  }
  if (animo === 'feliz') {
    return `<path class="brillo" d="M36 50 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4Z" fill="#f2a600"/>
            <path class="brillo b2" d="M166 40 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3Z" fill="#f2a600"/>`;
  }
  return '';
}

export function dibujarMascota(animo = 'normal') {
  const color = COLORES[animo] || COLORES.normal;
  return `
  <svg class="mascota ${animo}" viewBox="0 0 200 180" role="img" aria-label="Pipo está ${animo}">
    <ellipse cx="100" cy="168" rx="52" ry="7" fill="#000" opacity=".25"/>
    <g class="cuerpo">
      <!-- hojita en la cabeza -->
      <path d="M100 34 Q98 18 112 12 Q114 28 100 34Z" fill="#0aac23"/>
      <path d="M100 36 L100 30" stroke="#0aac23" stroke-width="4" stroke-linecap="round"/>
      <!-- cuerpo -->
      <path d="M100 34 C150 34 168 76 166 112 C164 148 136 162 100 162 C64 162 36 148 34 112 C32 76 50 34 100 34Z" fill="${color}"/>
      <!-- cachetes -->
      <circle cx="62" cy="110" r="9" fill="#ee7fac" opacity=".55"/>
      <circle cx="138" cy="110" r="9" fill="#ee7fac" opacity=".55"/>
      ${ojos(animo)}
      ${BOCAS[animo] || BOCAS.normal}
    </g>
    ${extras(animo)}
  </svg>`;
}
