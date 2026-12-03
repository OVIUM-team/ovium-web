// DATOS DE DEMOSTRACIÓN. La API todavía no guarda el peso al nacer ni la puntuación Apgar,
// así que aquí se inventan, siempre iguales para el mismo animal (salen de su id).
// Cuando el backend los tenga, se reemplaza `datosNacimiento` por la lectura real.
//
// Apgar modificado para corderos (0 a 10): se califican 5 signos, de 0 a 2 cada uno
// (frecuencia cardiaca, respiración, tono muscular, reflejo de irritabilidad y color de las
// mucosas), al nacer, a los 5 y a los 60 minutos. Con 7 o más la vitalidad es normal; con
// menos de 7 es baja y el cordero necesita atención. Lo normal es que suba con los minutos
// (aprox. 6 al nacer, 9 a los 5 min y 10 a los 60 min).
// Fuente: estudios de "modified Apgar score" en corderos (p. ej. Theriogenology / Applied
// Animal Behaviour Science, 2021).

export const SIGNOS_APGAR = [
  'Frecuencia cardiaca',
  'Respiración',
  'Tono muscular',
  'Reflejo de irritabilidad',
  'Color de las mucosas',
]

export const UMBRAL_APGAR = 7

function semilla(texto) {
  let h = 2166136261
  for (const c of String(texto)) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Generador pseudoaleatorio determinista (mulberry32).
function aleatorio(semillaInicial) {
  let a = semillaInicial
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function datosNacimiento(animalId) {
  const azar = aleatorio(semilla(animalId))
  const pesoAlNacerKg = Math.round((2.8 + azar() * 2.4) * 10) / 10 // 2.8 a 5.2 kg
  const alNacer = 4 + Math.floor(azar() * 6) // 4 a 9
  const min5 = Math.min(10, alNacer + 1 + Math.floor(azar() * 3))
  const min60 = Math.min(10, Math.max(min5, 8 + Math.floor(azar() * 3)))
  return { pesoAlNacerKg, apgar: { alNacer, min5, min60 } }
}

export function vitalidad(puntos) {
  return puntos >= UMBRAL_APGAR ? 'Normal' : 'Baja'
}

// Texto que lleva el QR del arete: se lee con cualquier celular, sin internet ni cuenta.
export function textoQr({ animal, nombreAnimal, datos, rancho, sexoTexto }) {
  const { pesoAlNacerKg, apgar } = datos
  return [
    `OVIUM · ${nombreAnimal}`,
    `Rancho: ${rancho ?? '—'}`,
    `Sexo: ${sexoTexto}`,
    `Nacimiento: ${animal.fechaNacimiento ?? 'no registrado'}`,
    `Peso al nacer: ${pesoAlNacerKg} kg`,
    `Apgar: ${apgar.alNacer} (al nacer) · ${apgar.min5} (5 min) · ${apgar.min60} (60 min)`,
    `Estado: ${animal.estado}`,
  ].join('\n')
}
