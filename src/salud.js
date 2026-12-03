import { crearAlmacen } from './almacenLocal.js'
import { guardarEnServidor, llamar } from './contextoRancho.js'

// Estado de salud "de la vida real" de cada animal. Se guarda en la base de datos
// (GET /ranchos/{id}/salud y POST /ranchos/{id}/animales/{animal}/salud); el almacén de abajo es
// solo la copia en memoria que lleva SincronizarDatos.
// También viene de la API: la baja (muerte, venta, desecho) y el estado reproductivo.

export const ESTADOS_SALUD = [
  { clave: 'saludable', texto: 'Saludable', ayuda: 'Come, se mueve y se ve normal.' },
  { clave: 'observacion', texto: 'En observación', ayuda: 'Algo raro (cojea, come menos, tos); se vigila.' },
  { clave: 'enfermo', texto: 'Enfermo', ayuda: 'Tiene una enfermedad o lesión y falta atenderlo.' },
  { clave: 'tratamiento', texto: 'En tratamiento', ayuda: 'Ya recibe medicina o curación.' },
  { clave: 'recuperacion', texto: 'En recuperación', ayuda: 'Terminó el tratamiento y se está reponiendo.' },
  { clave: 'cuarentena', texto: 'En cuarentena', ayuda: 'Apartado del hato para no contagiar.' },
]

const POR_CLAVE = Object.fromEntries(ESTADOS_SALUD.map((estado) => [estado.clave, estado]))

// { [animalId]: { estado, nota, fecha, historial: [{ estado, nota, fecha }] } }
export const almacenSalud = crearAlmacen('ovium.salud', {}, { persistir: false })

export async function marcarSalud(animalId, estado, nota) {
  const registro = await guardarEnServidor('guardar el estado de salud', () =>
    llamar('post', `/animales/${animalId}/salud`, { estado, nota: nota.trim() }),
  )
  if (!registro) return
  almacenSalud.actualizar((actual) => {
    const historial = [registro, ...(actual[animalId]?.historial ?? [])].slice(0, 30)
    return { ...actual, [animalId]: { ...registro, historial } }
  })
}

export function saludDe(salud, animalId) {
  const registro = salud[animalId]
  return POR_CLAVE[registro?.estado] ? registro : { estado: 'saludable', nota: '', fecha: null, historial: [] }
}

export function textoSalud(clave) {
  return POR_CLAVE[clave]?.texto ?? 'Saludable'
}

// Estado reproductivo tal como lo guarda la API (texto libre) en palabras de rancho.
export function reproduccionDe(animal) {
  const valor = String(animal.estadoReproductivo ?? '').trim().toLowerCase()
  if (!valor) return null
  if (valor.startsWith('gest')) return { clave: 'gestante', texto: 'Gestante' }
  if (valor.startsWith('lact')) return { clave: 'lactando', texto: 'Lactando' }
  if (valor.startsWith('mant')) return { clave: 'mantenimiento', texto: 'En mantenimiento' }
  if (valor.startsWith('vac')) return { clave: 'vacia', texto: 'Vacía' }
  return { clave: valor, texto: valor.charAt(0).toUpperCase() + valor.slice(1) }
}

// Estado principal que se muestra en la lista: la baja manda sobre todo lo demás.
export function estadoReal(animal, salud) {
  if (animal.estado === 'baja') return { clave: 'baja', texto: 'Dado de baja' }
  const { estado } = saludDe(salud, animal.id)
  return { clave: estado, texto: textoSalud(estado) }
}

// Opciones del filtro de la lista. `coincide` recibe el animal y el almacén de salud.
export const FILTROS_ESTADO = [
  { valor: 'vivos', texto: 'Todos los que siguen en el rancho', coincide: (a) => a.estado !== 'baja' },
  ...ESTADOS_SALUD.map(({ clave, texto }) => ({
    valor: clave,
    texto,
    coincide: (a, salud) => estadoReal(a, salud).clave === clave,
  })),
  { valor: 'gestante', texto: 'Gestantes', coincide: (a) => a.estado !== 'baja' && reproduccionDe(a)?.clave === 'gestante' },
  { valor: 'lactando', texto: 'Lactando', coincide: (a) => a.estado !== 'baja' && reproduccionDe(a)?.clave === 'lactando' },
  { valor: 'baja', texto: 'Dados de baja', coincide: (a) => a.estado === 'baja' },
  { valor: 'todos', texto: 'Todos (incluye bajas)', coincide: () => true },
]
