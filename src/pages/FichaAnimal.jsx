import { Link, useParams } from 'react-router-dom'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'
import { obtenerPesajes } from '../pesajes.js'
import {
  etiquetaIdentificador,
  etiquetaRaza,
  etiquetaSexo,
  obtenerAnimales,
  obtenerBaja,
} from '../animales.js'

const SIN_ANIMALES = []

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

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  const { datos, cargando, error } = useConsulta(
    token && ranchoId ? `${token}|${ranchoId}|${animalId}` : null,
    async () => {
      const animales = await obtenerAnimales(token, ranchoId)
      const actual = animales.find((a) => a.id === animalId)
      const baja = actual?.estado === 'baja' ? await obtenerBaja(token, ranchoId, animalId) : null
      return { animales, baja }
    },
  )

const consultaPesajes = useConsulta(
  token && ranchoId && animalId
    ? `${token}|${ranchoId}|${animalId}|pesajes`
    : null,
  () => obtenerPesajes(token, ranchoId, animalId),
)

  const animales = datos?.animales ?? SIN_ANIMALES
  const baja = datos?.baja ?? null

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

<h2>Pesajes</h2>

{consultaPesajes.cargando && <p>Cargando pesajes…</p>}

{consultaPesajes.error && (
  <p className="estado estado--error" role="alert">
    No se pudieron consultar los pesajes: {consultaPesajes.error}
  </p>
)}

{!consultaPesajes.cargando &&
  !consultaPesajes.error &&
  consultaPesajes.datos && (
    <>
      <p>
        Edad actual:{' '}
        {consultaPesajes.datos.edad_actual
          ? `${consultaPesajes.datos.edad_actual.meses} meses y ${consultaPesajes.datos.edad_actual.dias} días`
          : 'No disponible'}
      </p>

      {consultaPesajes.datos.pesajes.length === 0 ? (
        <p>Sin pesajes registrados.</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Edad al pesaje</th>
              <th scope="col">Peso (kg)</th>
              <th scope="col">Ganancia diaria (kg/día)</th>
            </tr>
          </thead>
          <tbody>
            {consultaPesajes.datos.pesajes.map((pesaje) => (
              <tr key={pesaje.id}>
                <td>{pesaje.fecha}</td>
                <td>
                  {pesaje.edad_al_pesaje
                    ? `${pesaje.edad_al_pesaje.meses} meses y ${pesaje.edad_al_pesaje.dias} días`
                    : 'No disponible'}
                </td>
                <td>{pesaje.peso}</td>
                <td>{pesaje.gdp_kg_dia ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )}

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
