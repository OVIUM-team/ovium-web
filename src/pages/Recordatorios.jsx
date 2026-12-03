import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAhora } from '../ahora.js'
import { useAlmacen } from '../almacenLocal.js'
import {
  TEMPORIZADORES,
  almacenRecordatorios,
  crearParaFecha,
  crearTemporizador,
  eliminarRecordatorio,
  formatearFalta,
  formatearFecha,
  prepararAvisos,
} from '../recordatorios.js'
import { useSesion } from '../sesion/contexto.js'

// Formato de <input type="datetime-local"> para una fecha en hora local.
function formatoInput(ms) {
  const d = new Date(ms)
  const dos = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`
}

export default function Recordatorios() {
  const { sesion } = useSesion()
  const ahora = useAhora()
  const lista = useAlmacen(almacenRecordatorios)
  const [texto, setTexto] = useState('')
  const [modo, setModo] = useState('temporizador') // 'temporizador' | 'fecha'
  const [minutos, setMinutos] = useState(5)
  const [personalizado, setPersonalizado] = useState('')
  const [fechaHora, setFechaHora] = useState('')
  const [error, setError] = useState('')

  if (!sesion) {
    return (
      <section>
        <h1>Recordatorios</h1>
        <p>
          Inicia sesión para usar recordatorios. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  const pendientes = lista
    .filter((r) => r.estado === 'pendiente')
    .sort((a, b) => a.venceEn - b.venceEn)
  const hechos = lista.filter((r) => r.estado === 'hecho')
  const sonando = lista.filter((r) => r.estado === 'sonando')

  function crear(evento) {
    evento.preventDefault()
    if (!texto.trim()) return setError('Escribe qué quieres recordar.')

    if (modo === 'temporizador') {
      const total = personalizado ? Number(personalizado) : minutos
      if (!Number.isFinite(total) || total <= 0 || total > 7 * 24 * 60) {
        return setError('Pon un número de minutos válido (hasta 10 080).')
      }
      prepararAvisos()
      crearTemporizador(texto, total)
    } else {
      if (!fechaHora) return setError('Elige el día y la hora.')
      if (new Date(fechaHora).getTime() <= Date.now()) {
        return setError('Esa fecha y hora ya pasaron. Elige una futura.')
      }
      prepararAvisos()
      crearParaFecha(texto, fechaHora)
    }
    setError('')
    setTexto('')
    setPersonalizado('')
    setFechaHora('')
  }

  return (
    <section>
      <h1>Recordatorios</h1>
      <p>
        Escribe qué quieres recordar (alimentar a los animales, vacunar, revisar el agua…) y elige
        cuándo te avisa: un temporizador o un día y hora específicos.
      </p>

      <form className="formulario recordatorio-form" onSubmit={crear} noValidate>
        <label>
          <span>¿Qué quieres recordar?</span>
          <input
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Ej. Dar de comer a los corderos del corral 1"
            maxLength={120}
          />
        </label>

        <fieldset className="recordatorio-form__modo">
          <legend>¿Cuándo?</legend>
          <label>
            <input
              type="radio"
              name="modo"
              checked={modo === 'temporizador'}
              onChange={() => setModo('temporizador')}
            />{' '}
            Temporizador
          </label>
          <label>
            <input
              type="radio"
              name="modo"
              checked={modo === 'fecha'}
              onChange={() => {
                setModo('fecha')
                setFechaHora((actual) => actual || formatoInput(Date.now() + 60 * 60_000))
              }}
            />{' '}
            Día y hora específicos
          </label>
        </fieldset>

        {modo === 'temporizador' ? (
          <div>
            <div className="chips" role="group" aria-label="Tiempo del temporizador">
              {TEMPORIZADORES.map((t) => (
                <button
                  key={t.minutos}
                  type="button"
                  className={
                    !personalizado && minutos === t.minutos ? 'chip chip--activo' : 'chip'
                  }
                  aria-pressed={!personalizado && minutos === t.minutos}
                  onClick={() => {
                    setMinutos(t.minutos)
                    setPersonalizado('')
                  }}
                >
                  {t.texto}
                </button>
              ))}
            </div>
            <label className="recordatorio-form__otro">
              <span>O los minutos que quieras</span>
              <input
                type="number"
                min="1"
                max="10080"
                value={personalizado}
                onChange={(e) => setPersonalizado(e.target.value)}
                placeholder="Ej. 45"
              />
            </label>
          </div>
        ) : (
          <label>
            <span>Día y hora</span>
            <input
              type="datetime-local"
              value={fechaHora}
              min={formatoInput(ahora)}
              onChange={(e) => setFechaHora(e.target.value)}
            />
          </label>
        )}

        {error && (
          <p className="estado estado--error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="boton">
          Poner recordatorio
        </button>
      </form>

      <p className="nota">
        Los recordatorios se guardan en la base de datos (son tuyos) y suenan <strong>solo mientras el portal
        esté abierto</strong> en una pestaña. Si el tiempo se cumple con el portal cerrado, te
        avisa en cuanto lo abras.
      </p>

      <h2>Pendientes</h2>
      {pendientes.length === 0 && sonando.length === 0 && <p>No tienes recordatorios pendientes.</p>}
      <ul className="recordatorios">
        {sonando.map((r) => (
          <li key={r.id} className="recordatorio recordatorio--sonando">
            <div>
              <strong>{r.texto}</strong>
              <span>⏰ ¡Ya es hora!</span>
            </div>
          </li>
        ))}
        {pendientes.map((r) => (
          <li key={r.id} className="recordatorio">
            <div>
              <strong>{r.texto}</strong>
              <span>
                {r.tipo} · {formatearFecha(r.venceEn)}
              </span>
            </div>
            <span className="recordatorio__falta" aria-label="Tiempo que falta">
              {formatearFalta(r.venceEn, ahora)}
            </span>
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => eliminarRecordatorio(r.id)}
              aria-label={`Cancelar recordatorio ${r.texto}`}
            >
              Cancelar
            </button>
          </li>
        ))}
      </ul>

      {hechos.length > 0 && (
        <>
          <h2>Hechos</h2>
          <ul className="recordatorios">
            {hechos.map((r) => (
              <li key={r.id} className="recordatorio recordatorio--hecho">
                <div>
                  <strong>{r.texto}</strong>
                  <span>✓ {formatearFecha(r.venceEn)}</span>
                </div>
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={() => eliminarRecordatorio(r.id)}
                  aria-label={`Borrar recordatorio ${r.texto}`}
                >
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
