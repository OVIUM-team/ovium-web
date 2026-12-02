import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSesion } from '../sesion/contexto.js'
import {
  etiquetaIdentificador,
  etiquetaRaza,
  etiquetaSexo,
  obtenerAnimales,
  obtenerBaja,
} from '../animales.js'

// Enlace a un animal del rancho (madre, padre o cría), o texto si no está registrado.
function Pariente({ id, etiqueta, animales }) {
  if (!id) return <span>{etiqueta}: no registrado</span>
  const pariente = animales.find((a) => a.id === id)
  return (
    <span>
      {etiqueta}:{' '}
      {pariente ? (
        <Link to={`/animales/${id}`}>{etiquetaIdentificador(pariente)}</Link>
      ) : (
        <span>registrado en otro rancho o no disponible</span>
      )}
    </span>
  )
}

export default function FichaAnimal() {
  const { animalId } = useParams()
  const { sesion, ranchoActivo } = useSesion()
  const [animales, setAnimales] = useState([])
  const [baja, setBaja] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  useEffect(() => {
    if (!token || !ranchoId) return
    let cancelado = false
    setCargando(true)
    setError(null)
    obtenerAnimales(token, ranchoId)
      .then(async (datos) => {
        if (cancelado) return
        setAnimales(datos)
        const actual = datos.find((a) => a.id === animalId)
        const bajaActual =
          actual?.estado === 'baja' ? await obtenerBaja(token, ranchoId, animalId) : null
        if (!cancelado) setBaja(bajaActual)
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
  }, [token, ranchoId, animalId])

  if (!sesion) {
    return (
      <section>
        <h1>Ficha del animal</h1>
        <p>
          Inicia sesión para ver el animal. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  if (!ranchoActivo) {
    return (
      <section>
        <h1>Ficha del animal</h1>
        <p>Elige un rancho en el selector de la barra superior.</p>
      </section>
    )
  }

  const animal = animales.find((a) => a.id === animalId)
  const crias = animal ? animales.filter((a) => animal.crias.includes(a.id)) : []

  return (
    <section>
      <p>
        <Link to="/animales">← Volver a animales</Link>
      </p>

      {cargando && <p>Cargando ficha…</p>}
      {error && (
        <p className="estado estado--error" role="alert">
          {error}
        </p>
      )}

      {!cargando && !error && !animal && <p>Animal no encontrado en este rancho.</p>}

      {animal && (
        <>
          <h1>Ficha · {etiquetaIdentificador(animal)}</h1>
          <p>
            <span className={`etiqueta ${animal.sexo === 'H' ? 'etiqueta--hembra' : 'etiqueta--macho'}`}>
              {etiquetaSexo(animal.sexo)}
            </span>{' '}
            · {animal.tipo} · {etiquetaRaza(animal.razaId)} · Estado: {animal.estado}
          </p>

          <div className={`ficha ${animal.sexo === 'H' ? 'fila--hembra' : animal.sexo === 'M' ? 'fila--macho' : ''}`}>
            <h2>Datos</h2>
            <ul>
              <li>Fecha de nacimiento: {animal.fechaNacimiento ?? 'No registrada'}</li>
              <li>
                Identificadores:{' '}
                {animal.identificadores.length
                  ? animal.identificadores.map((i) => `${i.tipo} ${i.valor}`).join(', ')
                  : 'Ninguno'}
              </li>
            </ul>

            <h2>Genealogía</h2>
            <ul>
              <li>
                <Pariente id={animal.madreId} etiqueta="Madre" animales={animales} />
              </li>
              <li>
                <Pariente id={animal.padreId} etiqueta="Padre" animales={animales} />
              </li>
            </ul>

            <h2>Crías</h2>
            {crias.length ? (
              <ul>
                {crias.map((cria) => (
                  <li key={cria.id}>
                    <Link to={`/animales/${cria.id}`}>{etiquetaIdentificador(cria)}</Link> ·{' '}
                    {etiquetaSexo(cria.sexo)}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Sin crías registradas.</p>
            )}

            {animal.estado === 'baja' && (
              <>
                <h2>Historial de baja</h2>
                {baja ? (
                  <p>
                    Dado de baja el {baja.fecha} por {baja.motivo}.
                  </p>
                ) : (
                  <p>Baja registrada sin detalle disponible.</p>
                )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}
