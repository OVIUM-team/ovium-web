import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { obtenerAnimales, etiquetaIdentificador } from '../animales.js'
import { useAlmacen } from '../almacenLocal.js'
import { almacenPareos, desemparejarArete, emparejarArete } from '../pareoAretes.js'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'

const SIN_ANIMALES = []

function mensajeGeolocalizacion(error) {
  if (error?.code === 1) {
    return 'No diste permiso para ver tu ubicación. Actívalo en el candado de la barra de direcciones y vuelve a intentar.'
  }
  if (error?.code === 2) return 'No se pudo determinar la ubicación. Revisa que el GPS o el Wi‑Fi estén activos.'
  if (error?.code === 3) return 'Tardó demasiado en encontrar la ubicación. Inténtalo de nuevo.'
  return error?.message ?? 'No se pudo obtener la ubicación.'
}

// Mapa de OpenStreetMap con un marcador, sin librerías. Solo necesita internet.
function urlMapa({ latitud, longitud }) {
  const d = 0.004
  const caja = [longitud - d, latitud - d, longitud + d, latitud + d].join('%2C')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${caja}&layer=mapnik&marker=${latitud}%2C${longitud}`
}

export default function Ubicacion() {
  const { sesion, ranchoActivo } = useSesion()
  const pareos = useAlmacen(almacenPareos)
  const [lectura, setLectura] = useState(null) // { posicion } | { error }
  const [buscando, setBuscando] = useState(true)
  const [emparejando, setEmparejando] = useState(false)
  const [animalId, setAnimalId] = useState('')
  const [codigo, setCodigo] = useState('')
  const [errorForm, setErrorForm] = useState('')

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id
  const { datos: animales } = useConsulta(
    emparejando && token && ranchoId ? `${token}|${ranchoId}` : null,
    () => obtenerAnimales(token, ranchoId),
  )

  // Pide la ubicación real. Los setState ocurren dentro de los callbacks del navegador.
  function pedirUbicacion() {
    if (!('geolocation' in navigator)) {
      setLectura({ error: 'Este navegador no puede dar la ubicación.' })
      setBuscando(false)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        setLectura({
          posicion: {
            latitud: posicion.coords.latitude,
            longitud: posicion.coords.longitude,
            precision: posicion.coords.accuracy,
            momento: posicion.timestamp,
          },
        })
        setBuscando(false)
      },
      (error) => {
        setLectura({ error: mensajeGeolocalizacion(error) })
        setBuscando(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  useEffect(() => {
    if (sesion) pedirUbicacion()
    // Solo al abrir la pantalla; después, con el botón "Actualizar".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(sesion)])

  if (!sesion) {
    return (
      <section>
        <h1>Ubicación</h1>
        <p>
          Inicia sesión para ver la ubicación. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  const lista = (animales ?? SIN_ANIMALES).filter((a) => a.estado !== 'baja')
  const posicion = lectura?.posicion

  function guardarPareo(evento) {
    evento.preventDefault()
    const animal = lista.find((a) => a.id === animalId)
    if (!animal) return setErrorForm('Elige el animal al que va el arete.')
    if (!codigo.trim()) return setErrorForm('Escribe el código del arete GPS (viene en el empaque).')
    emparejarArete({ animalId, etiqueta: etiquetaIdentificador(animal), codigo })
    setErrorForm('')
    setCodigo('')
    setAnimalId('')
    setEmparejando(false)
  }

  return (
    <section>
      <h1>Ubicación</h1>
      <p>
        Ubicación real <strong>en este momento</strong>, tomada del GPS o la red de este dispositivo.
      </p>

      <div className="acciones">
        <button
          type="button"
          className="boton"
          onClick={() => {
            setBuscando(true)
            pedirUbicacion()
          }}
          disabled={buscando}
        >
          {buscando ? 'Buscando ubicación…' : 'Actualizar ubicación'}
        </button>
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => setEmparejando((valor) => !valor)}
          aria-expanded={emparejando}
        >
          Emparejar arete
        </button>
      </div>

      {lectura?.error && (
        <p className="estado estado--error" role="alert">
          {lectura.error}
        </p>
      )}

      {posicion && (
        <div className="ubicacion">
          <iframe
            className="ubicacion__mapa"
            title="Mapa con tu ubicación actual"
            src={urlMapa(posicion)}
            loading="lazy"
          />
          <ul className="ubicacion__datos">
            <li>
              Latitud: <strong>{posicion.latitud.toFixed(6)}</strong>
            </li>
            <li>
              Longitud: <strong>{posicion.longitud.toFixed(6)}</strong>
            </li>
            <li>Precisión: ±{Math.round(posicion.precision)} m</li>
            <li>Tomada a las {new Date(posicion.momento).toLocaleTimeString('es-MX')}</li>
            <li>
              <a
                href={`https://www.openstreetmap.org/?mlat=${posicion.latitud}&mlon=${posicion.longitud}#map=17/${posicion.latitud}/${posicion.longitud}`}
                target="_blank"
                rel="noreferrer"
              >
                Abrir en OpenStreetMap
              </a>
            </li>
          </ul>
        </div>
      )}

      {emparejando && (
        <form className="formulario emparejar" onSubmit={guardarPareo} noValidate>
          <h2>Emparejar arete</h2>
          {!ranchoActivo ? (
            <p>Elige un rancho en el selector de la barra superior.</p>
          ) : (
            <>
              <label>
                <span>Animal</span>
                <select value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
                  <option value="">{animales ? 'Elegir animal…' : 'Cargando animales…'}</option>
                  {lista.map((a) => (
                    <option key={a.id} value={a.id}>
                      {etiquetaIdentificador(a)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Código del arete GPS</span>
                <input
                  type="text"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  maxLength={40}
                  placeholder="Ej. GPS-4F2A91"
                />
              </label>
              {errorForm && (
                <p className="estado estado--error" role="alert">
                  {errorForm}
                </p>
              )}
              <div className="acciones">
                <button type="submit" className="boton">
                  Emparejar
                </button>
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={() => setEmparejando(false)}
                >
                  Cancelar
                </button>
              </div>
            </>
          )}
        </form>
      )}

      <h2>Aretes emparejados</h2>
      {pareos.length === 0 ? (
        <p>Todavía no has emparejado ningún arete.</p>
      ) : (
        <ul className="recordatorios">
          {pareos.map((p) => (
            <li key={p.id} className="recordatorio">
              <div>
                <strong>{p.etiqueta}</strong>
                <span>
                  Código {p.codigo} · emparejado el{' '}
                  {new Date(p.fecha).toLocaleDateString('es-MX', { dateStyle: 'medium' })}
                </span>
              </div>
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => desemparejarArete(p.id)}
                aria-label={`Desemparejar ${p.etiqueta}`}
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="nota">
        Demostración: el mapa muestra la ubicación de este dispositivo. Cuando los aretes con GPS
        estén conectados al backend, aquí aparecerá la posición real de cada animal emparejado.
      </p>
    </section>
  )
}
