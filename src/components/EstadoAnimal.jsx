import { useAlmacen } from '../almacenLocal.js'
import { almacenSalud, estadoReal, reproduccionDe } from '../salud.js'

// Etiqueta del estado real del animal (Saludable, Enfermo, En tratamiento, Dado de baja…)
// y, debajo, su condición reproductiva si la tiene (Gestante, Lactando…).
// El color siempre va con el texto.
// Con `soloRegistro` (consulta pública, sin sesión) no se muestra la salud, solo si sigue en el rancho.
export default function EstadoAnimal({ animal, soloRegistro = false }) {
  const salud = useAlmacen(almacenSalud)
  const estado = soloRegistro
    ? animal.estado === 'baja'
      ? { clave: 'baja', texto: 'Dado de baja' }
      : { clave: 'activo', texto: 'En el rancho' }
    : estadoReal(animal, salud)
  const reproduccion = animal.estado === 'baja' ? null : reproduccionDe(animal)

  return (
    <span className="estado-animal">
      <span className={`etiqueta etiqueta--salud-${estado.clave}`}>{estado.texto}</span>
      {reproduccion && <span className="estado-animal__repro">{reproduccion.texto}</span>}
    </span>
  )
}
