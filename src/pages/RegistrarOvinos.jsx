import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSesion } from '../sesion/contexto.js'
import {
  FILAS_INICIALES,
  MAX_FILAS,
  MENSAJE_ENVIADO,
  SEXOS,
  fechaHoy,
  filaEstaVacia,
  filaVacia,
  mensajeDeError,
  prepararSolicitud,
  solicitarRegistroOvinos,
} from '../ovinos.js'

const filasNuevas = () => Array.from({ length: FILAS_INICIALES }, () => filaVacia())

// Tabla para llenar: cada fila es un ovino. Al enviar no se dan de alta: quedan
// en espera de validación interna (ver contrato propuesto en src/ovinos.js).
export default function RegistrarOvinos() {
  const { sesion, ranchoActivo } = useSesion()
  const [filas, setFilas] = useState(filasNuevas)
  const [errores, setErrores] = useState([])
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState(null) // { tipo: 'ok', total } | { tipo: 'error', mensaje }

  if (!sesion) {
    return (
      <section>
        <h1>Registrar ovinos</h1>
        <p>
          Inicia sesión para registrar ovinos. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  if (!ranchoActivo) {
    return (
      <section>
        <h1>Registrar ovinos</h1>
        <p>Elige un rancho en el selector de la barra superior.</p>
      </section>
    )
  }

  const hoy = fechaHoy()
  const filasConError = new Set(errores.map((error) => error.fila))
  const llenas = filas.filter((fila) => !filaEstaVacia(fila)).length

  const cambiar = (clave, campo) => (evento) => {
    const valor = evento.target.value
    setResultado(null)
    setFilas((actuales) =>
      actuales.map((fila) => (fila.clave === clave ? { ...fila, [campo]: valor } : fila)),
    )
  }

  const agregarFila = () => {
    setFilas((actuales) => (actuales.length < MAX_FILAS ? [...actuales, filaVacia()] : actuales))
  }

  const quitarFila = (clave) => {
    setFilas((actuales) =>
      actuales.length > 1 ? actuales.filter((fila) => fila.clave !== clave) : actuales,
    )
  }

  async function enviar(evento) {
    evento.preventDefault()
    setResultado(null)
    const { errores: encontrados, ovinos } = prepararSolicitud(filas, hoy)
    setErrores(encontrados)
    if (encontrados.length) return

    setEnviando(true)
    try {
      await solicitarRegistroOvinos(sesion.token, ranchoActivo.id, ovinos)
      setResultado({ tipo: 'ok', total: ovinos.length })
      setFilas(filasNuevas())
    } catch (error) {
      setResultado({ tipo: 'error', mensaje: mensajeDeError(error) })
    } finally {
      setEnviando(false)
    }
  }

  const campoTexto = (fila, campo, etiqueta, extra = {}) => (
    <input
      type="text"
      value={fila[campo]}
      onChange={cambiar(fila.clave, campo)}
      aria-label={`${etiqueta} de la fila ${filas.indexOf(fila) + 1}`}
      maxLength={64}
      disabled={enviando}
      {...extra}
    />
  )

  return (
    <section>
      <h1>Registrar ovinos</h1>
      <p>
        Rancho: <strong>{ranchoActivo.nombre}</strong>. Llena una fila por ovino y envía la tabla.
        Los ovinos no se agregan de inmediato: primero pasan por una validación interna.
      </p>

      {resultado?.tipo === 'ok' && (
        <div role="status">
          <p className="estado estado--ok">{MENSAJE_ENVIADO}</p>
          <p>
            Enviaste {resultado.total} {resultado.total === 1 ? 'ovino' : 'ovinos'}. Aparecerán en
            tu inventario cuando se validen.
          </p>
        </div>
      )}
      {resultado?.tipo === 'error' && (
        <p className="estado estado--error" role="alert">
          {resultado.mensaje}
        </p>
      )}
      {errores.length > 0 && (
        <div className="estado estado--error" role="alert">
          <p>Revisa la tabla antes de enviar:</p>
          <ul>
            {errores.map((error, indice) => (
              <li key={indice}>
                {error.fila ? `Fila ${error.fila}: ` : ''}
                {error.mensaje}
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={enviar} noValidate>
        <div className="tabla-contenedor">
          <table className="tabla tabla--captura">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Arete</th>
                <th scope="col">SINIIGA</th>
                <th scope="col">Folio</th>
                <th scope="col">Sexo</th>
                <th scope="col">Fecha de nacimiento</th>
                <th scope="col">Raza</th>
                <th scope="col">Madre (arete)</th>
                <th scope="col">Padre (arete)</th>
                <th scope="col">
                  <span className="solo-lectores">Quitar fila</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila, indice) => (
                <tr key={fila.clave} className={filasConError.has(indice + 1) ? 'fila--error' : undefined}>
                  <th scope="row">{indice + 1}</th>
                  <td>{campoTexto(fila, 'arete', 'Arete')}</td>
                  <td>{campoTexto(fila, 'siniiga', 'SINIIGA')}</td>
                  <td>{campoTexto(fila, 'folio', 'Folio')}</td>
                  <td>
                    <select
                      value={fila.sexo}
                      onChange={cambiar(fila.clave, 'sexo')}
                      aria-label={`Sexo de la fila ${indice + 1}`}
                      disabled={enviando}
                    >
                      <option value="">Elegir…</option>
                      {SEXOS.map(({ valor, texto }) => (
                        <option key={valor} value={valor}>
                          {texto}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="date"
                      value={fila.fechaNacimiento}
                      max={hoy}
                      onChange={cambiar(fila.clave, 'fechaNacimiento')}
                      aria-label={`Fecha de nacimiento de la fila ${indice + 1}`}
                      disabled={enviando}
                    />
                  </td>
                  <td>{campoTexto(fila, 'raza', 'Raza')}</td>
                  <td>{campoTexto(fila, 'madre', 'Madre (arete)')}</td>
                  <td>{campoTexto(fila, 'padre', 'Padre (arete)')}</td>
                  <td>
                    <button
                      type="button"
                      className="boton boton--secundario"
                      onClick={() => quitarFila(fila.clave)}
                      disabled={enviando || filas.length === 1}
                      aria-label={`Quitar la fila ${indice + 1}`}
                    >
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="acciones">
          <button
            type="button"
            className="boton boton--secundario"
            onClick={agregarFila}
            disabled={enviando || filas.length >= MAX_FILAS}
          >
            Agregar fila
          </button>
          <button type="submit" className="boton" disabled={enviando || llenas === 0}>
            {enviando ? 'Enviando…' : 'Enviar para validación'}
          </button>
          <span className="acciones__resumen">
            {llenas} {llenas === 1 ? 'ovino listo' : 'ovinos listos'} para enviar
          </span>
        </div>
      </form>
    </section>
  )
}
