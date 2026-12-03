import { crearAlmacen } from './almacenLocal.js'
import { guardarEnServidor, llamar } from './contextoRancho.js'

// Aretes con GPS emparejados con un animal. El emparejamiento se guarda en la base de datos;
// la POSICIÓN sigue siendo demostración: todavía no hay dispositivo ni endpoint que la entregue.
// Cada uno: { id, animalId, etiqueta, codigo, fecha }
export const almacenPareos = crearAlmacen('ovium.pareos', [], { persistir: false })

export function pareoDeApi(t) {
  return { id: t.id, animalId: t.animal_id, etiqueta: t.etiqueta, codigo: t.codigo, fecha: Date.parse(t.fecha) }
}

// Un arete por animal y un animal por arete: el servidor reemplaza el emparejamiento anterior.
export async function emparejarArete({ animalId, etiqueta, codigo }) {
  const guardado = await guardarEnServidor('emparejar el arete', () =>
    llamar('put', `/animales/${animalId}/arete-gps`, { etiqueta, codigo: codigo.trim() }),
  )
  if (!guardado) return
  almacenPareos.actualizar((lista) => [
    ...lista.filter((p) => p.animalId !== guardado.animal_id && p.codigo !== guardado.codigo),
    pareoDeApi(guardado),
  ])
}

export function desemparejarArete(id) {
  almacenPareos.actualizar((lista) => lista.filter((p) => p.id !== id))
  return guardarEnServidor('quitar el arete', () => llamar('delete', `/aretes-gps/${id}`))
}
