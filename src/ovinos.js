import api from './api.js'

// Registro de ovinos por parte del cliente (productor).
//
// Los ovinos NO se dan de alta al enviar: se guardan en la tabla `solicitud_ovino` de la base de
// datos como "pendiente" y esperan aprobación.
//
//   POST /ranchos/{id}/solicitudes-ovinos
//   { "ovinos": [{ sexo, fecha_nacimiento, raza, madre_arete, padre_arete,
//                  identificadores: [{ tipo: "arete" | "SINIIGA" | "folio", valor }] }] }
//   -> 201 { id, estado: "pendiente", total, ovinos: [...] }
//   -> 409 si un arete o SINIIGA ya está registrado o ya espera aprobación

export const SEXOS = [
  { valor: 'hembra', texto: 'Hembra' },
  { valor: 'macho', texto: 'Macho' },
]

export const FILAS_INICIALES = 5
export const MAX_FILAS = 100

// "Su Dorper ha sido registrado, y está en espera de aprobación." Si mandas varios, nombra las razas.
export function mensajeEnviado(ovinos) {
  const razas = [...new Set(ovinos.map((ovino) => ovino.raza).filter(Boolean))]
  if (ovinos.length === 1) {
    return `Su ${razas[0] ?? 'ovino'} ha sido registrado, y está en espera de aprobación.`
  }
  const detalle = razas.length ? ` (${razas.join(', ')})` : ''
  return `Sus ${ovinos.length} ovinos${detalle} han sido registrados, y están en espera de aprobación.`
}

const CAMPOS = ['arete', 'siniiga', 'folio', 'sexo', 'fechaNacimiento', 'raza', 'madre', 'padre']

let contador = 0

// Cada fila lleva una clave propia para que React no confunda filas al quitar una.
export function filaVacia() {
  contador += 1
  return {
    clave: contador,
    arete: '',
    siniiga: '',
    folio: '',
    sexo: '',
    fechaNacimiento: '',
    raza: '',
    madre: '',
    padre: '',
  }
}

export function filaEstaVacia(fila) {
  return CAMPOS.every((campo) => fila[campo].trim() === '')
}

export function fechaHoy() {
  return new Date().toLocaleDateString('en-CA') // AAAA-MM-DD en hora local
}

// Revisa las filas llenas y arma el cuerpo de la solicitud.
// Las filas totalmente vacías se ignoran. `errores` lleva el número de fila (1 = primera).
export function prepararSolicitud(filas, hoy = fechaHoy()) {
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
    for (const { tipo, valor } of identificadores) {
      const llave = `${tipo}|${valor.toLowerCase()}`
      if (vistos.has(llave)) {
        errores.push({
          fila: numero,
          mensaje: `${tipo} ${valor} ya está en la fila ${vistos.get(llave)}.`,
        })
      } else {
        vistos.set(llave, numero)
      }
    }

    ovinos.push({
      sexo: fila.sexo,
      fecha_nacimiento: fila.fechaNacimiento || null,
      raza: fila.raza.trim() || null,
      madre_arete: fila.madre.trim() || null,
      padre_arete: fila.padre.trim() || null,
      identificadores,
    })
  })

  if (!ovinos.length) {
    errores.push({ fila: null, mensaje: 'llena al menos una fila antes de enviar.' })
  }
  return { errores, ovinos }
}

// Manda la solicitud (queda pendiente de aprobación). Un 401 lo maneja api.js (cierra la sesión).
export function solicitarRegistroOvinos(token, ranchoId, ovinos) {
  return api.post(
    `/ranchos/${ranchoId}/solicitudes-ovinos`,
    { ovinos },
    { headers: { Authorization: `Bearer ${token}` } },
  )
}

// Texto para el usuario según lo que respondió la API. El 409 trae el motivo (p. ej. arete repetido).
export function mensajeDeError(error) {
  if (error?.status === 409 && typeof error.data?.detail === 'string') {
    return error.data.detail
  }
  if (error?.status === 404 || error?.status === 405) {
    return 'El servidor no tiene disponible el registro de ovinos. Avisa al equipo de backend.'
  }
  if (error?.status === 403) {
    return 'No tienes permiso para registrar ovinos en este rancho.'
  }
  if (error?.status === 422) {
    return 'El servidor rechazó los datos. Revisa las filas e inténtalo de nuevo.'
  }
  return error?.message ?? 'No se pudo enviar. Inténtalo de nuevo.'
}
