import { almacenAlimento } from './alimento.js'
import { llamar } from './contextoRancho.js'
import { pareoDeApi, almacenPareos } from './pareoAretes.js'
import { almacenRecordatorios, recordatorioDeApi } from './recordatorios.js'
import { almacenIntervalos } from './sanidad.js'
import { almacenSalud } from './salud.js'

// Todo lo que el portal necesita del rancho activo y que antes vivía en este navegador: ahora se
// pide a la API (que lo lee de la base de datos) y se vuelca en los almacenes en memoria.

// Claves que usaban las versiones anteriores del portal para guardar datos en este navegador.
// Ya no se leen; se borran para no dejar copias viejas (y datos de animales) en el equipo.
const CLAVES_ANTIGUAS = [
  'ovium.salud',
  'ovium.recordatorios',
  'ovium.intervalos',
  'ovium.almacenaje',
  'ovium.pareos',
  'ovium.copia',
]

export function borrarDatosAntiguosDelNavegador() {
  try {
    for (const clave of CLAVES_ANTIGUAS) localStorage.removeItem(clave)
  } catch {
    // Sin localStorage no hay nada que borrar.
  }
}

// Pide todo en paralelo. Se llama después de fijarContexto(token, ranchoId).
export async function cargarDatosRancho() {
  const [salud, recordatorios, intervalos, corrales, sensores, aretes] = await Promise.all([
    llamar('get', '/salud'),
    llamar('get', '/recordatorios'),
    llamar('get', '/intervalos-sanitarios'),
    llamar('get', '/corrales'),
    llamar('get', '/sensores-agua'),
    llamar('get', '/aretes-gps'),
  ])
  return { salud, recordatorios, intervalos, corrales, sensores, aretes }
}

export function aplicarDatosRancho({ salud, recordatorios, intervalos, corrales, sensores, aretes }) {
  almacenSalud.actualizar(() => salud)
  almacenRecordatorios.actualizar(() => recordatorios.map(recordatorioDeApi))
  almacenIntervalos.actualizar(() => intervalos)
  almacenAlimento.actualizar(() => ({ corrales, sensores }))
  almacenPareos.actualizar(() => aretes.map(pareoDeApi))
}

export function vaciarDatosRancho() {
  almacenSalud.actualizar(() => ({}))
  almacenRecordatorios.actualizar(() => [])
  almacenIntervalos.actualizar(() => ({}))
  almacenAlimento.actualizar(() => ({ corrales: [], sensores: [] }))
  almacenPareos.actualizar(() => [])
}
