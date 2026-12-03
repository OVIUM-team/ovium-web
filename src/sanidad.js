import { crearAlmacen } from './almacenLocal.js'
import api from './api.js'
import { guardarEnServidor, llamar } from './contextoRancho.js'

// Calendario de salud: vacunas, desparasitaciones, vitaminas y selenio.
// Las aplicaciones se guardan en el servidor (API de eventos sanitarios, cartilla por animal).
// "Cada cuánto toca" es una referencia general que el usuario puede cambiar por rancho (también
// se guarda en la base de datos) y de ahí sale la próxima fecha.

export const TIPOS_SANITARIOS = [
  { clave: 'vacunacion', texto: 'Vacunación', dias: 180, ayuda: 'Clostridiales y otras; 2 veces al año es lo común.' },
  { clave: 'desparasitacion', texto: 'Desparasitación', dias: 90, ayuda: 'Según carga de parásitos; cada 2–3 meses es una referencia.' },
  { clave: 'vitaminas', texto: 'Vitaminas', dias: 90, ayuda: 'Vitaminas A, D y E.' },
  { clave: 'selenio', texto: 'Selenio', dias: 180, ayuda: 'Previene la enfermedad del músculo blanco en corderos.' },
]

export const TIPOS_REGISTRO = [...TIPOS_SANITARIOS, { clave: 'tratamiento', texto: 'Tratamiento' }]

export function textoTipo(clave) {
  return TIPOS_REGISTRO.find((t) => t.clave === clave)?.texto ?? clave
}

// { [tipo]: días } que el usuario cambió; lo que falte usa el valor de referencia.
export const almacenIntervalos = crearAlmacen('ovium.intervalos', {}, { persistir: false })

// Mientras se escribe el número solo cambia el almacén (cambiarIntervalo); al terminar
// (guardarIntervalo) se manda al servidor. Un valor vacío o inválido vuelve a la referencia.
export function cambiarIntervalo(clave, texto) {
  almacenIntervalos.actualizar((actual) => ({ ...actual, [clave]: texto }))
}

export async function guardarIntervalo(clave) {
  const dias = Math.round(Number(almacenIntervalos.obtener()[clave]))
  const valido = Number.isFinite(dias) && dias >= 1 && dias <= 3650
  await guardarEnServidor('guardar el intervalo', () =>
    valido
      ? llamar('put', `/intervalos-sanitarios/${clave}`, { dias })
      : llamar('delete', `/intervalos-sanitarios/${clave}`),
  )
  almacenIntervalos.actualizar((actual) => {
    const resto = Object.fromEntries(Object.entries(actual).filter(([k]) => k !== clave))
    return valido ? { ...resto, [clave]: dias } : resto
  })
}

export function intervaloDe(intervalos, clave) {
  const propio = Number(intervalos[clave])
  if (Number.isFinite(propio) && propio > 0) return propio
  return TIPOS_SANITARIOS.find((t) => t.clave === clave)?.dias ?? 90
}

// ---- Fechas (siempre texto "AAAA-MM-DD" en hora local; los días se cuentan sin horas) ----

export function fechaLocal(ms) {
  const d = new Date(ms)
  const dos = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

function dia(fecha) {
  const [a, m, d] = fecha.split('-').map(Number)
  return Date.UTC(a, m - 1, d) / 86_400_000
}

export function sumarDias(fecha, dias) {
  return new Date((dia(fecha) + dias) * 86_400_000).toISOString().slice(0, 10)
}

export function diasEntre(desde, hasta) {
  return dia(hasta) - dia(desde)
}

export function formatearDia(fecha) {
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(dia(fecha) * 86_400_000),
  )
}

// Momento (ms) para el recordatorio de un vencimiento: las 8:00 del día que toca.
// Si ya pasó, se avisa a las 8:00 de mañana.
export function momentoRecordatorio(fecha, ahoraMs) {
  const [a, m, d] = fecha.split('-').map(Number)
  let momento = new Date(a, m - 1, d, 8, 0).getTime()
  if (momento <= ahoraMs + 60_000) {
    const manana = new Date(ahoraMs)
    manana.setDate(manana.getDate() + 1)
    momento = new Date(manana.getFullYear(), manana.getMonth(), manana.getDate(), 8, 0).getTime()
  }
  return momento
}

// ---- API ----

const encabezados = (token) => ({ Authorization: `Bearer ${token}` })

// Cartilla de un animal (de la más antigua a la más reciente).
export function obtenerCartilla(token, ranchoId, animalId) {
  return api.get(`/ranchos/${ranchoId}/animales/${animalId}/eventos-sanitarios`, {
    headers: encabezados(token),
  })
}

// Eventos de todos los animales que siguen en el rancho: { [animalId]: evento[] }.
// Si la cartilla de alguno falla, ese animal queda fuera y se avisa en `fallidos`.
export async function obtenerEventos(token, ranchoId, animales) {
  const vivos = animales.filter((a) => a.estado !== 'baja')
  const resultados = await Promise.allSettled(vivos.map((a) => obtenerCartilla(token, ranchoId, a.id)))
  const porAnimal = {}
  let fallidos = 0
  resultados.forEach((r, i) => {
    if (r.status === 'fulfilled') porAnimal[vivos[i].id] = r.value
    else fallidos += 1
  })
  return { porAnimal, fallidos }
}

// Registra la misma aplicación a varios animales en un solo paso (todo o nada).
export function registrarAplicacion(token, ranchoId, { animalIds, fecha, tipo, producto, dosis, observaciones }) {
  return api.post(
    `/ranchos/${ranchoId}/eventos-sanitarios/lote`,
    {
      fecha,
      tipo,
      producto: producto.trim(),
      dosis: dosis.trim(),
      ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
      animales: animalIds.map((animal_id) => ({ animal_id })),
    },
    { headers: encabezados(token) },
  )
}

// ---- Vencimientos ----

// Por cada animal vivo y cada tipo preventivo: cuándo se aplicó la última vez y cuándo toca.
// estado, de más a menos urgente:
//   'vencido'      ya pasó la fecha
//   'sin-registro' nunca se ha registrado
//   'urgente'      toca hoy o en los próximos `diasUrgente` (3) días
//   'proximo'      toca en los próximos `diasAviso` (14) días
//   'al-dia'       falta más tiempo
export function calcularVencimientos({ animales, porAnimal, intervalos, hoy, diasAviso = 14, diasUrgente = 3 }) {
  const filas = []
  for (const animal of animales) {
    if (animal.estado === 'baja' || !porAnimal[animal.id]) continue
    for (const tipo of TIPOS_SANITARIOS) {
      const ultimo = porAnimal[animal.id].filter((e) => e.tipo === tipo.clave).at(-1)
      const intervalo = intervaloDe(intervalos, tipo.clave)
      const toca = ultimo ? sumarDias(ultimo.fecha, intervalo) : hoy
      const faltan = diasEntre(hoy, toca)
      const estado = !ultimo ? 'sin-registro' : faltan < 0 ? 'vencido' : faltan <= diasUrgente ? 'urgente' : faltan <= diasAviso ? 'proximo' : 'al-dia'
      filas.push({
        clave: `${animal.id}|${tipo.clave}`,
        animal,
        tipo: tipo.clave,
        ultima: ultimo?.fecha ?? null,
        toca,
        faltan,
        estado,
      })
    }
  }
  const orden = { vencido: 0, urgente: 1, 'sin-registro': 2, proximo: 3, 'al-dia': 4 }
  return filas.sort((a, b) => orden[a.estado] - orden[b.estado] || a.faltan - b.faltan)
}

export function textoFaltan(fila) {
  if (fila.estado === 'sin-registro') return 'Sin registro'
  if (fila.faltan < 0) return `Vencida hace ${-fila.faltan} ${-fila.faltan === 1 ? 'día' : 'días'}`
  if (fila.faltan === 0) return 'Toca hoy'
  return `En ${fila.faltan} ${fila.faltan === 1 ? 'día' : 'días'}`
}
