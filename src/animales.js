import api from './api.js'
import { nombreRaza } from './razas.js'

// Contrato real de la API (ovium-backend, /ranchos/{id}/animales):
//   GET .../animales                   -> [{ id, sexo, raza_id, estado, fecha_nacimiento }]
//   GET .../animales/{animal_id}       -> { madre_id, padre_id, identificadores, madre, padre, ... }
//   GET .../animales/{animal_id}/baja  -> { fecha, motivo, ... } (404 si el animal no tiene baja)
// La lista no trae padres, así que se pide el detalle de cada animal y de ahí salen las crías.
// Es suficiente para el prototipo; con muchos animales conviene un filtro madre_id/padre_id en la API.

// La API guarda el sexo como texto libre y hoy devuelve "hembra" y "macho".
// En la interfaz se trabaja con H = hembra y M = macho; esta función normaliza el valor
// (acepta "hembra", "macho", "H" y "M", sin importar mayúsculas). Otros valores se dejan igual.
export function normalizarSexo(sexo) {
  const valor = String(sexo ?? '').trim().toLowerCase()
  if (valor === 'hembra' || valor === 'h') return 'H'
  if (valor === 'macho' || valor === 'm') return 'M'
  return sexo
}

export function etiquetaSexo(sexo) {
  if (sexo === 'H') return 'Hembra'
  if (sexo === 'M') return 'Macho'
  return sexo ?? '—'
}

const ORDEN_IDENTIFICADORES = ['arete', 'SINIIGA', 'folio', 'folio UNO']

// Muestra el identificador oficial primero (arete o SINIIGA), luego folio.
export function etiquetaIdentificador(animal) {
  const principal = [...animal.identificadores].sort(
    (a, b) => ORDEN_IDENTIFICADORES.indexOf(a.tipo) - ORDEN_IDENTIFICADORES.indexOf(b.tipo),
  )[0]
  return principal ? `${principal.tipo} ${principal.valor}` : 'Sin identificador'
}

// La API todavía no tiene GET /razas: el nombre sale del catálogo fijo de src/razas.js.
// Si llega un id que no está en el catálogo, se muestra un fragmento del id.
export function etiquetaRaza(razaId) {
  if (!razaId) return 'Sin raza'
  return nombreRaza(razaId) ?? `Raza …${razaId.slice(-4)}`
}

// Devuelve todos los animales del rancho (activos y dados de baja), ya con padres y crías calculados.
export async function obtenerAnimales(token, rancho_id) {
  const encabezados = { Authorization: `Bearer ${token}` }
  const base = `/ranchos/${rancho_id}/animales`
  const lista = await api.get(base, { headers: encabezados })

  const detalles = await Promise.allSettled(
    lista.map((animal) => api.get(`${base}/${animal.id}`, { headers: encabezados })),
  )

  const animales = lista.map((animal, indice) => {
    const detalle = detalles[indice].status === 'fulfilled' ? detalles[indice].value : null
    return {
      id: animal.id,
      sexo: normalizarSexo(animal.sexo),
      razaId: animal.raza_id,
      estado: animal.estado,
      fechaNacimiento: animal.fecha_nacimiento,
      madreId: detalle?.madre_id ?? null,
      padreId: detalle?.padre_id ?? null,
      identificadores: detalle?.identificadores ?? [],
      detalleOk: detalle !== null,
      crias: [],
      tipo: '',
    }
  })

  for (const animal of animales) {
    animal.crias = animales
      .filter((otro) => otro.madreId === animal.id || otro.padreId === animal.id)
      .map((otro) => otro.id)

    if (!animal.detalleOk) animal.tipo = 'Sin datos'
    else if (animal.madreId || animal.padreId) animal.tipo = 'Cría'
    else if (animal.sexo === 'M') animal.tipo = 'Semental'
    else animal.tipo = etiquetaSexo(animal.sexo)
  }

  return animales
}

// Baja del animal, o null si no tiene (la API responde 404 en ese caso).
export async function obtenerBaja(token, rancho_id, animal_id) {
  try {
    return await api.get(`/ranchos/${rancho_id}/animales/${animal_id}/baja`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch (error) {
    if (error.status === 404) return null
    throw error
  }
}
