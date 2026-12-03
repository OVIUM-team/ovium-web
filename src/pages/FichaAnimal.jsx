import { useState } from 'react'
import { useAhora } from '../ahora.js'
import { edadTexto } from '../edad.js'
import { Link, useParams } from 'react-router-dom'
import EstadoAnimal from '../components/EstadoAnimal.jsx'
import { useAlmacen } from '../almacenLocal.js'
import { numeroDelChip } from '../chip.js'
import { fechaLocal, formatearDia, obtenerCartilla, textoTipo } from '../sanidad.js'
import { ESTADOS_SALUD, almacenSalud, marcarSalud, saludDe, textoSalud } from '../salud.js'
import QrArete from '../components/QrArete.jsx'
import { SIGNOS_APGAR, UMBRAL_APGAR, datosNacimiento, textoQr, vitalidad } from '../datosDemo.js'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'
import { obtenerPesajes as obtenerPesajesApi } from '../pesajes.js'
import {
  etiquetaIdentificador,
  etiquetaRaza,
  etiquetaSexo,
  obtenerAnimales,
  mapearPesajes,
  obtenerBaja,
  resumenPesos,
  TIPOS_PESAJE,
} from '../animales.js'

const SIN_ANIMALES = []

const formatoFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

// Cambiar el estado de salud y ver el historial de cambios (se guarda en la base de datos).
function SeccionSalud({ animal }) {
  const salud = useAlmacen(almacenSalud)
  const actual = saludDe(salud, animal.id)
  const [estado, setEstado] = useState(actual.estado)
  const [nota, setNota] = useState('')

  if (animal.estado === 'baja') return null

  const ayuda = ESTADOS_SALUD.find((e) => e.clave === estado)?.ayuda

  const guardar = (evento) => {
    evento.preventDefault()
    marcarSalud(animal.id, estado, nota)
    setNota('')
  }

  return (
    <>
      <h2>Salud</h2>
      <p>
        Ahora: <EstadoAnimal animal={animal} />
        {actual.nota && <> · {actual.nota}</>}
      </p>
      <form className="formulario formulario--salud" onSubmit={guardar}>
        <label>
          Cambiar estado
          <select value={estado} onChange={(e) => setEstado(e.target.value)}>
            {ESTADOS_SALUD.map((e) => (
              <option key={e.clave} value={e.clave}>
                {e.texto}
              </option>
            ))}
          </select>
        </label>
        {ayuda && <p className="nota">{ayuda}</p>}
        <label>
          Nota (qué le pasa, qué se le dio)
          <input
            type="text"
            value={nota}
            maxLength={200}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Ej. cojea de la pata trasera"
          />
        </label>
        <button type="submit">Guardar estado</button>
      </form>
      {actual.historial.length > 0 && (
        <ul className="historial-salud">
          {actual.historial.map((cambio) => (
            <li key={cambio.fecha}>
              {formatoFecha.format(new Date(cambio.fecha))} · {textoSalud(cambio.estado)}
              {cambio.nota && <> · {cambio.nota}</>}
            </li>
          ))}
        </ul>
      )}
      <p className="nota">
        El estado de salud y su historial se guardan en la base de datos del rancho.
      </p>
    </>
  )
}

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
  const hoy = fechaLocal(useAhora())

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  const { datos, cargando, error } = useConsulta(
    token && ranchoId ? `${token}|${ranchoId}|${animalId}` : null,
    async () => {
      const animales = await obtenerAnimales(token, ranchoId)
      const actual = animales.find((a) => a.id === animalId)
      const baja = actual?.estado === 'baja' ? await obtenerBaja(token, ranchoId, animalId) : null
      // La cartilla es un extra: si falla, la ficha se muestra igual.
      const cartilla = actual ? await obtenerCartilla(token, ranchoId, animalId).catch(() => null) : null
      // Los pesajes también son un extra: si fallan, la ficha se muestra igual.
      const pesajesApi = actual ? await obtenerPesajesApi(token, ranchoId, animalId).catch(() => null) : null
      return { animales, baja, cartilla, pesajesApi }
    },
  )

  const animales = datos?.animales ?? SIN_ANIMALES
  const baja = datos?.baja ?? null
  const cartilla = datos?.cartilla ?? null
  const pesajesApi = datos?.pesajesApi ?? null
  const pesajes = pesajesApi ? mapearPesajes(pesajesApi.pesajes) : null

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

  // Peso al nacer y Apgar: datos de demostración (la API aún no los guarda).
  const demo = animal ? datosNacimiento(animal.id) : null
  // El peso al nacer sale del pesaje real si existe; si no, queda el de demostración.
  const pesoReal = resumenPesos(pesajes).alNacer?.peso
  const nacimiento = demo && { ...demo, pesoAlNacerKg: pesoReal ?? demo.pesoAlNacerKg }
  const nombreAnimal = animal ? etiquetaIdentificador(animal) : ''
  const mediciones = nacimiento
    ? [
        { momento: 'Al nacer', puntos: nacimiento.apgar.alNacer },
        { momento: 'A los 5 min', puntos: nacimiento.apgar.min5 },
        { momento: 'A los 60 min', puntos: nacimiento.apgar.min60 },
      ]
    : []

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
            · {animal.tipo !== etiquetaSexo(animal.sexo) && <>{animal.tipo} · </>}{etiquetaRaza(animal.razaId)} · <EstadoAnimal animal={animal} />
          </p>

          <div className={`ficha ${animal.sexo === 'H' ? 'fila--hembra' : animal.sexo === 'M' ? 'fila--macho' : ''}`}>
            <h2>Datos</h2>
            <ul>
              <li>Edad: {edadTexto(animal.fechaNacimiento, hoy)}</li>
              <li>Fecha de nacimiento: {animal.fechaNacimiento ?? 'No registrada'}</li>
              <li>
                Identificadores:{' '}
                {animal.identificadores.length
                  ? animal.identificadores.map((i) => `${i.tipo} ${i.valor}`).join(', ')
                  : 'Ninguno'}
              </li>
            </ul>

            <SeccionSalud key={animal.id} animal={animal} />

            <h2>Cartilla sanitaria</h2>
            {cartilla === null ? (
              <p>No se pudo leer la cartilla.</p>
            ) : cartilla.length ? (
              <ul>
                {[...cartilla].reverse().map((evento) => (
                  <li key={evento.id}>
                    {formatearDia(evento.fecha)} · {textoTipo(evento.tipo)} · {evento.producto} ({evento.dosis})
                    {evento.observaciones && <> · {evento.observaciones}</>}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Sin aplicaciones registradas.</p>
            )}
            <p>
              <Link to="/salud">Ver calendario de salud y registrar una aplicación</Link>
            </p>

            <h2>Nacimiento</h2>
            <ul>
              <li>Nació el: {animal.fechaNacimiento ?? 'No registrado'}</li>
              <li>
                Peso al nacer: {nacimiento.pesoAlNacerKg} kg{pesoReal === undefined && ' (de demostración)'}
              </li>
            </ul>
            <h3>Pesajes</h3>
            {pesajesApi === null ? (
              <p>No se pudieron consultar los pesajes.</p>
            ) : (
              <>
                <p>
                  Edad actual:{' '}
                  {pesajesApi.edad_actual
                    ? `${pesajesApi.edad_actual.meses} meses y ${pesajesApi.edad_actual.dias} días`
                    : 'No disponible'}
                </p>
                {pesajesApi.pesajes.length === 0 ? (
                  <p>Sin pesajes registrados.</p>
                ) : (
                  <table className="tabla">
                    <thead>
                      <tr>
                        <th scope="col">Fecha</th>
                        <th scope="col">Tipo</th>
                        <th scope="col">Edad al pesaje</th>
                        <th scope="col">Peso (kg)</th>
                        <th scope="col">Ganancia diaria (kg/día)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pesajesApi.pesajes.map((pesaje) => (
                        <tr key={pesaje.id}>
                          <td>{formatearDia(pesaje.fecha)}</td>
                          <td>{TIPOS_PESAJE[pesaje.tipo] ?? pesaje.tipo}</td>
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
            <table className="tabla tabla--apgar">
              <caption>Puntuación Apgar (de 0 a 10)</caption>
              <thead>
                <tr>
                  <th scope="col">Momento</th>
                  <th scope="col">Puntos</th>
                  <th scope="col">Vitalidad</th>
                </tr>
              </thead>
              <tbody>
                {mediciones.map(({ momento, puntos }) => (
                  <tr key={momento}>
                    <th scope="row">{momento}</th>
                    <td>{puntos}</td>
                    <td className={puntos >= UMBRAL_APGAR ? 'apgar--normal' : 'apgar--baja'}>
                      {vitalidad(puntos)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="nota">
              Datos de demostración: el Apgar es inventado hasta que el backend lo guarde.
              El Apgar modificado para corderos suma 5 signos de 0 a 2 ({SIGNOS_APGAR.join(', ').toLowerCase()}).
              Con {UMBRAL_APGAR} o más la vitalidad es normal.
            </p>

            <h2>Chip RFID del arete</h2>
            {numeroDelChip(animal) ? (
              <p>
                Número que lleva el chip: <strong>{numeroDelChip(animal)}</strong>
              </p>
            ) : (
              <p>Este animal no tiene arete ni número SINIIGA registrado, así que no hay número para el chip.</p>
            )}
            <p className="nota">
              El chip solo guarda ese número, no el peso ni el Apgar. Al leerlo con un lector, Ovium busca el
              número y muestra todos los datos de esta ficha. <Link to="/chip">Ir a leer un chip</Link>
            </p>

            <details className="respaldo-qr">
              <summary>Respaldo: QR con los datos escritos (funciona sin internet)</summary>
              <QrArete
                texto={textoQr({
                  animal,
                  nombreAnimal,
                  datos: nacimiento,
                  rancho: ranchoActivo.nombre,
                  sexoTexto: etiquetaSexo(animal.sexo),
                })}
                nombreArchivo={`qr-${nombreAnimal.replace(/\s+/g, '-')}`}
              />
            </details>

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
