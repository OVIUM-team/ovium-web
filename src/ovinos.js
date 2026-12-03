import api from './api.js'

// Registro de ovinos desde el portal.
//
// Usa el endpoint que ya existe en la API: POST /ranchos/{id}/animales, que da de alta
// el animal al instante (estado "activo"). La API recibe un animal por llamada, así que
// se manda una petición por fila y cada fila muestra su propio resultado.
//
//   POST /ranchos/{rancho_id}/animales
//   {
//     "id": uuid,                       // lo genera el cliente: si se reintenta, no se duplica
//     "sexo": "hembra" | "macho",
//     "fecha_nacimiento": "AAAA-MM-DD" | null,
//     "raza_id": uuid | null,           // ver src/razas.js
//     "madre_id": uuid | null,          // hembra registrada en el mismo rancho
//     "padre_id": uuid | null,          // macho registrado en el mismo rancho
//     "identificadores": [{ "tipo": "arete" | "SINIIGA" | "folio", "valor": texto }]
//   }
//   -> 201 con el animal creado
//   -> 409 si un identificador ya está en uso o la referencia no es válida
//   -> 422 si los datos no son válidos (por ejemplo, madre o padre de otro rancho)
//   -> 403 si el rol no puede capturar (técnico y asociación solo consultan)
//
// Si más adelante se decide que los registros pasen por una validación interna antes del
// alta, se cambia solo `registrarOvino` por el endpoint nuevo.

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
export function prepararRegistro(filas, hoy = fechaHoy(), existentes = new Set()) {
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
        id: fila.clave,
        sexo: fila.sexo,
        fecha_nacimiento: fila.fechaNacimiento || null,
        raza_id: fila.razaId || null,
        madre_id: fila.madreId || null,
        padre_id: fila.padreId || null,
        identificadores,
      },
    })
  })

  if (!ovinos.length) {
    errores.push({ fila: null, mensaje: 'llena al menos una fila antes de registrar.' })
  }
  return { errores, ovinos }
}

// Da de alta un ovino. Un 401 lo maneja api.js (cierra la sesión).
export function registrarOvino(token, ranchoId, datos) {
  return api.post(`/ranchos/${ranchoId}/animales`, datos, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

// Texto para el usuario según lo que respondió la API.
export function mensajeDeError(error) {
  const detalle = typeof error?.data?.detail === 'string' ? error.data.detail : null
  if (error?.status === 409) {
    return 'ya existe un animal con ese arete, SINIIGA o folio. Si reintentaste esta fila, puede que ya se haya registrado: revísalo en Animales.'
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
