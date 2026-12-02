import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Tabla from '../components/Tabla.jsx'
import { useSesion } from '../sesion/contexto.js'
import {
  etiquetaIdentificador,
  etiquetaRaza,
  etiquetaSexo,
  obtenerAnimales,
} from '../animales.js'

const filtrosIniciales = { sexo: '', raza: '', estado: 'activo' }

export default function Animales() {
  const { sesion, ranchoActivo } = useSesion()
  const [animales, setAnimales] = useState([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(filtrosIniciales)

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  useEffect(() => {
    if (!token || !ranchoId) {
      setAnimales([])
      return
    }
    let cancelado = false
    setCargando(true)
    setError(null)
    obtenerAnimales(token, ranchoId)
      .then((datos) => {
        if (!cancelado) setAnimales(datos)
      })
      .catch((err) => {
        if (!cancelado) setError(err.message)
      })
      .finally(() => {
        if (!cancelado) setCargando(false)
      })
    return () => {
      cancelado = true
    }
  }, [token, ranchoId])

  const razas = useMemo(
    () => [...new Set(animales.map((a) => a.razaId).filter(Boolean))],
    [animales],
  )

  const visibles = useMemo(
    () =>
      animales.filter(
        (a) =>
          (!filtros.sexo || a.sexo === filtros.sexo) &&
          (!filtros.raza || a.razaId === filtros.raza) &&
          (filtros.estado === 'todos' || a.estado === filtros.estado),
      ),
    [animales, filtros],
  )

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
            <option value="activo">Activos</option>
            <option value="baja">Dados de baja</option>
            <option value="todos">Todos</option>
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
            { clave: 'estado', titulo: 'Estado' },
            { clave: 'crias', titulo: 'Crías', render: (fila) => fila.crias.length },
          ]}
        />
      )}
    </section>
  )
}
