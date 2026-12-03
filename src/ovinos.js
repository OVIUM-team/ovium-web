// Registro de ovinos desde el portal.
//
// Los ovinos NO se dan de alta al enviar: se guardan en la tabla `solicitud_ovino` de la base de
// datos como "pendiente" y esperan aprobación. Se manda una petición por fila, así cada fila
// muestra su propio resultado.
//
//   POST /ranchos/{rancho_id}/solicitudes-ovinos
//   { "ovinos": [{ sexo, fecha_nacimiento, raza (nombre), madre_arete, padre_arete,
//                  identificadores: [{ tipo: "arete" | "SINIIGA" | "folio", valor }] }] }
//   -> 201 { id, estado: "pendiente", total, ovinos: [...] }
//   -> 409 si un arete o SINIIGA ya está registrado o ya espera aprobación
//   -> 422 si los datos no son válidos
//   -> 403 si el rol no puede capturar (técnico y asociación solo consultan)

import api from './api.js'
import { nombreRaza } from './razas.js'

export const SEXOS = [
  { valor: 'hembra', texto: 'Hembra' },
  { valor: 'macho', texto: 'Macho' },
]

export const FILAS_INICIALES = 3
export const MAX_FILAS = 100

// Roles que la API deja capturar animales.
export const ROLES_QUE_REGISTRAN = ['productor', 'rama']

const CAMPOS = ['arete', 'siniiga', 'folio', 'sexo', 'fechaNacimiento', 'razaId', 'madreId', 'padreId']

function nuevoId() {
  return crypto.randomUUID()
}

// Cada fila lleva un id propio: es el id del animal que se manda a la API. Así, si una
// fila se reintenta después de un error de red, no se crea un animal duplicado.
export function filaVacia() {
  return {
    clave: nuevoId(),
    arete: '',
    siniiga: '',
    folio: '',
    sexo: '',
    fechaNacimiento: '',
    razaId: '',
    madreId: '',
    padreId: '',
  }
}

export function filaEstaVacia(fila) {
  return CAMPOS.every((campo) => String(fila[campo] ?? '').trim() === '')
}

export function fechaHoy() {
  return new Date().toLocaleDateString('en-CA') // AAAA-MM-DD en hora local
}

// Revisa las filas llenas y arma lo que se manda a la API.
// Las filas totalmente vacías se ignoran. `errores` lleva el número de fila (1 = primera).
// `existentes` son los identificadores ya registrados en el rancho ("tipo|valor").
// `aretePorAnimal` traduce el id de la madre/padre elegido a su arete (id -> texto): la tabla de
// pendientes guarda el arete de los papás, no su id.
export function prepararRegistro(
  filas,
  hoy = fechaHoy(),
  existentes = new Set(),
  aretePorAnimal = new Map(),
) {
  const errores = []
  const ovinos = []
  const vistos = new Map() // "tipo|valor" -> fila donde apareció

  filas.forEach((fila, indice) => {
    if (filaEstaVacia(fila)) return
    const numero = indice + 1

    const identificadores = [
      { tipo: 'arete', valor: fila.arete.trim() },
      { tipo: 'SINIIGA', valor: fila.siniiga.trim() },
      { tipo: 'folio', valor: fila.folio.trim() },
    ].filter((identificador) => identificador.valor)

    if (!identificadores.length) {
      errores.push({ fila: numero, mensaje: 'escribe al menos un arete, SINIIGA o folio.' })
    }
    if (!fila.sexo) {
      errores.push({ fila: numero, mensaje: 'elige el sexo.' })
    }
    if (fila.fechaNacimiento && fila.fechaNacimiento > hoy) {
      errores.push({ fila: numero, mensaje: 'la fecha de nacimiento no puede ser futura.' })
    }
    if (fila.madreId && fila.madreId === fila.padreId) {
      errores.push({ fila: numero, mensaje: 'la madre y el padre no pueden ser el mismo animal.' })
    }
    for (const { tipo, valor } of identificadores) {
      const llave = `${tipo}|${valor.toLowerCase()}`
      if (existentes.has(llave)) {
        errores.push({ fila: numero, mensaje: `${tipo} ${valor} ya está registrado en el rancho.` })
      } else if (vistos.has(llave)) {
        errores.push({
          fila: numero,
          mensaje: `${tipo} ${valor} ya está en la fila ${vistos.get(llave)}.`,
        })
      } else {
        vistos.set(llave, numero)
      }
    }

    ovinos.push({
      clave: fila.clave,
      datos: {
        sexo: fila.sexo,
        fecha_nacimiento: fila.fechaNacimiento || null,
        raza: nombreRaza(fila.razaId),
        madre_arete: aretePorAnimal.get(fila.madreId) ?? null,
        padre_arete: aretePorAnimal.get(fila.padreId) ?? null,
        identificadores,
      },
    })
  })

  if (!ovinos.length) {
    errores.push({ fila: null, mensaje: 'llena al menos una fila antes de registrar.' })
  }
  return { errores, ovinos }
}

// "Su Dorper ha sido registrado, y está en espera de aprobación." Si son varios, nombra las razas.
export function mensajeEnviado(ovinos) {
  const razas = [...new Set(ovinos.map((ovino) => ovino.raza).filter(Boolean))]
  if (ovinos.length === 1) {
    return `Su ${razas[0] ?? 'ovino'} ha sido registrado, y está en espera de aprobación.`
  }
  const detalle = razas.length ? ` (${razas.join(', ')})` : ''
  return `Sus ${ovinos.length} ovinos${detalle} han sido registrados, y están en espera de aprobación.`
}

// Guarda un ovino como pendiente de aprobación. Un 401 lo maneja api.js (cierra la sesión).
export function solicitarRegistroOvino(token, ranchoId, datos) {
  return api.post(
    `/ranchos/${ranchoId}/solicitudes-ovinos`,
    { ovinos: [datos] },
    { headers: { Authorization: `Bearer ${token}` } },
  )
}

// Texto para el usuario según lo que respondió la API.
export function mensajeDeError(error) {
  const detalle = typeof error?.data?.detail === 'string' ? error.data.detail : null
  if (error?.status === 409) {
    return detalle
      ? `${detalle}. Si reintentaste esta fila, puede que ya haya quedado en espera de aprobación.`
      : 'ese arete o SINIIGA ya está registrado.'
  }
  if (error?.status === 403) {
    return 'tu usuario no tiene permiso para registrar ovinos en este rancho.'
  }
  if (error?.status === 422) {
    return detalle ? `${detalle}.` : 'revisa los datos de la fila.'
  }
  if (error?.name !== 'ApiError') {
    return 'no se pudo conectar con el servidor. Inténtalo de nuevo.'
  }
  return detalle ?? error?.message ?? 'no se pudo registrar. Inténtalo de nuevo.'
}
