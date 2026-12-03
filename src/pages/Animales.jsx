import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import EstadoAnimal from '../components/EstadoAnimal.jsx'
import Tabla from '../components/Tabla.jsx'
import { useAlmacen } from '../almacenLocal.js'
import { FILTROS_ESTADO, almacenSalud } from '../salud.js'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'
import {
  etiquetaIdentificador,
  etiquetaRaza,
  etiquetaSexo,
  obtenerAnimales,
} from '../animales.js'

const filtrosIniciales = { sexo: '', raza: '', estado: 'vivos' }
const SIN_ANIMALES = []

export default function Animales() {
  const { sesion, ranchoActivo } = useSesion()
  const [filtros, setFiltros] = useState(filtrosIniciales)
  const salud = useAlmacen(almacenSalud)

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  const { datos, cargando, error } = useConsulta(
    token && ranchoId ? `${token}|${ranchoId}` : null,
    () => obtenerAnimales(token, ranchoId),
  )
  const animales = datos ?? SIN_ANIMALES

  const razas = useMemo(
    () => [...new Set(animales.map((a) => a.razaId).filter(Boolean))],
    [animales],
  )

  const visibles = useMemo(() => {
    const coincideEstado = FILTROS_ESTADO.find((f) => f.valor === filtros.estado)?.coincide
    return animales.filter(
      (a) =>
        (!filtros.sexo || a.sexo === filtros.sexo) &&
        (!filtros.raza || a.razaId === filtros.raza) &&
        (coincideEstado ? coincideEstado(a, salud) : true),
    )
  }, [animales, filtros, salud])

  if (!sesion) {
    return (
      <section>
        <h1>Animales</h1>
        <p>
          Inicia sesión para ver los animales. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  if (!ranchoActivo) {
    return (
      <section>
        <h1>Animales</h1>
        <p>Elige un rancho en el selector de la barra superior.</p>
      </section>
    )
  }

  const cambiarFiltro = (campo) => (evento) =>
    setFiltros((actual) => ({ ...actual, [campo]: evento.target.value }))

  return (
    <section>
      <h1>Animales de {ranchoActivo.nombre}</h1>

      <div className="filtros" role="group" aria-label="Filtros de animales">
        <label>
          Sexo
          <select value={filtros.sexo} onChange={cambiarFiltro('sexo')}>
            <option value="">Todos</option>
            <option value="H">Hembras</option>
            <option value="M">Machos</option>
          </select>
        </label>
        <label>
          Raza
          <select value={filtros.raza} onChange={cambiarFiltro('raza')}>
            <option value="">Todas</option>
            {razas.map((razaId) => (
              <option key={razaId} value={razaId}>
                {etiquetaRaza(razaId)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Estado
          <select value={filtros.estado} onChange={cambiarFiltro('estado')}>
            {FILTROS_ESTADO.map((filtro) => (
              <option key={filtro.valor} value={filtro.valor}>
                {filtro.texto}
              </option>
            ))}
          </select>
        </label>
      </div>

      {cargando && <p>Cargando animales…</p>}
      {error && (
        <p className="estado estado--error" role="alert">
          {error}
        </p>
      )}
      {!cargando && !error && (
        <Tabla
          vacio="No hay animales con esos filtros."
          datos={visibles}
          claseFila={(fila) =>
            fila.sexo === 'H' ? 'fila--hembra' : fila.sexo === 'M' ? 'fila--macho' : undefined
          }
          columnas={[
            {
              clave: 'identificador',
              titulo: 'Identificador',
              render: (fila) => <Link to={`/animales/${fila.id}`}>{etiquetaIdentificador(fila)}</Link>,
            },
            {
              clave: 'sexo',
              titulo: 'Sexo',
              render: (fila) => (
                <span className={`etiqueta ${fila.sexo === 'H' ? 'etiqueta--hembra' : 'etiqueta--macho'}`}>
                  {etiquetaSexo(fila.sexo)}
                </span>
              ),
            },
            { clave: 'tipo', titulo: 'Tipo' },
            { clave: 'raza', titulo: 'Raza', render: (fila) => etiquetaRaza(fila.razaId) },
            { clave: 'estado', titulo: 'Estado', render: (fila) => <EstadoAnimal animal={fila} /> },
            { clave: 'crias', titulo: 'Crías', render: (fila) => fila.crias.length },
          ]}
        />
      )}
    </section>
  )
}
