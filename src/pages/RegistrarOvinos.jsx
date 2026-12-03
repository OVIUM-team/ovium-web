import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'
import { etiquetaIdentificador, obtenerAnimales } from '../animales.js'
import { RAZAS } from '../razas.js'
import {
  FILAS_INICIALES,
  MAX_FILAS,
  ROLES_QUE_REGISTRAN,
  SEXOS,
  fechaHoy,
  filaEstaVacia,
  filaVacia,
  mensajeDeError,
  mensajeEnviado,
  prepararRegistro,
  solicitarRegistroOvino,
} from '../ovinos.js'

const filasNuevas = () => Array.from({ length: FILAS_INICIALES }, () => filaVacia())
const SIN_ANIMALES = []

// Opciones para elegir madre o padre. Solo entran los animales con identificador: la solicitud
// guarda el arete de los papás, y sin identificador no habría cómo nombrarlos.
function opcionesDeAnimales(animales) {
  return animales
    .filter((a) => a.identificadores.length > 0)
    .map((a) => ({ valor: a.id, texto: etiquetaIdentificador(a) }))
    .sort((x, y) => x.texto.localeCompare(y.texto))
}

// Valor del identificador principal (el que se manda como arete de la madre o del padre).
function areteDe(animal) {
  const orden = ['arete', 'SINIIGA', 'folio', 'folio UNO']
  const principal = [...animal.identificadores].sort(
    (a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo),
  )[0]
  return principal?.valor ?? null
}

// Tabla para registrar ovinos: una fila por animal. Al registrar, cada fila se guarda en la base de
// datos como pendiente de aprobación (POST /ranchos/{id}/solicitudes-ovinos): todavía no aparece en
// Animales. Las que entran se quitan de la tabla; las que fallan se quedan con su motivo.
export default function RegistrarOvinos() {
  const { sesion, ranchoActivo } = useSesion()
  const [filas, setFilas] = useState(filasNuevas)
  const [errores, setErrores] = useState([])
  const [errorPorFila, setErrorPorFila] = useState({}) // clave -> mensaje de la API
  const [enviando, setEnviando] = useState(false)
  const [mensajeOk, setMensajeOk] = useState(null) // texto de la última vez que se guardó algo

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id
  const {
    datos,
    cargando: cargandoAnimales,
    error: errorAnimales,
  } = useConsulta(token && ranchoId ? `${token}|${ranchoId}` : null, () =>
    obtenerAnimales(token, ranchoId),
  )
  const animales = datos ?? SIN_ANIMALES

  const activos = useMemo(() => animales.filter((a) => a.estado === 'activo'), [animales])
  const hembras = useMemo(() => activos.filter((a) => a.sexo === 'H'), [activos])
  const machos = useMemo(() => activos.filter((a) => a.sexo === 'M'), [activos])
  const aretePorAnimal = useMemo(
    () => new Map(animales.filter((a) => a.identificadores.length > 0).map((a) => [a.id, areteDe(a)])),
    [animales],
  )
  const identificadoresExistentes = useMemo(
    () =>
      new Set(
        animales.flatMap((a) => a.identificadores.map((i) => `${i.tipo}|${i.valor.toLowerCase()}`)),
      ),
    [animales],
  )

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

  if (!ROLES_QUE_REGISTRAN.includes(sesion.usuario?.rol)) {
    return (
      <section>
        <h1>Registrar ovinos</h1>
        <p>
          Tu usuario es de consulta: puede ver los animales, pero no registrarlos. Solo el
          productor y las cuentas rama pueden dar de alta ovinos.
        </p>
        <p>
          <Link to="/animales">Ver animales</Link>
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
    setMensajeOk(null)
    setErrorPorFila(({ [clave]: _quitado, ...resto }) => resto)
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

  async function registrar(evento) {
    evento.preventDefault()
    setMensajeOk(null)
    setErrorPorFila({})
    const { errores: encontrados, ovinos } = prepararRegistro(
      filas,
      hoy,
      identificadoresExistentes,
      aretePorAnimal,
    )
    setErrores(encontrados)
    if (encontrados.length) return

    setEnviando(true)
    const exitosas = new Set()
    const guardados = []
    const fallidas = {}
    // Una por una: así el resultado de cada fila es claro y no se satura la API.
    for (const { clave, datos: ovino } of ovinos) {
      try {
        await solicitarRegistroOvino(token, ranchoId, ovino)
        exitosas.add(clave)
        guardados.push(ovino)
      } catch (error) {
        if (error?.status === 401) break // la sesión venció: api.js ya manda al login
        fallidas[clave] = mensajeDeError(error)
      }
    }
    setEnviando(false)
    setErrorPorFila(fallidas)
    setMensajeOk(guardados.length ? mensajeEnviado(guardados) : null)
    if (exitosas.size) {
      setFilas((actuales) => {
        const restantes = actuales.filter((fila) => !exitosas.has(fila.clave))
        return restantes.length ? restantes : filasNuevas()
      })
    }
  }

  const campoTexto = (fila, indice, campo, etiqueta) => (
    <input
      type="text"
      value={fila[campo]}
      onChange={cambiar(fila.clave, campo)}
      aria-label={`${etiqueta} de la fila ${indice + 1}`}
      maxLength={64}
      disabled={enviando}
    />
  )

  const lista = (fila, indice, campo, etiqueta, opciones) => (
    <select
      value={fila[campo]}
      onChange={cambiar(fila.clave, campo)}
      aria-label={`${etiqueta} de la fila ${indice + 1}`}
      disabled={enviando}
    >
      <option value="">{opciones.length ? 'Sin dato' : 'No hay en el rancho'}</option>
      {opciones.map(({ valor, texto }) => (
        <option key={valor} value={valor}>
          {texto}
        </option>
      ))}
    </select>
  )

  const opcionesMadre = opcionesDeAnimales(hembras)
  const opcionesPadre = opcionesDeAnimales(machos)
  const opcionesRaza = RAZAS.map((r) => ({ valor: r.id, texto: r.nombre }))
  const fallaron = Object.keys(errorPorFila).length

  return (
    <section>
      <h1>Registrar ovinos</h1>
      <p>
        Rancho: <strong>{ranchoActivo.nombre}</strong>. Llena una fila por ovino y presiona
        Registrar. Los ovinos no se agregan de inmediato: se guardan y quedan en espera de aprobación.
      </p>

      {cargandoAnimales && <p>Cargando los animales del rancho para elegir madre y padre…</p>}
      {errorAnimales && (
        <p className="estado estado--error" role="alert">
          No se pudieron cargar los animales del rancho: {errorAnimales}
        </p>
      )}

      {mensajeOk && (
        <p className="estado estado--ok" role="status">
          {mensajeOk}
        </p>
      )}
      {fallaron > 0 && (
        <p className="estado estado--error" role="alert">
          {fallaron === 1 ? '1 fila no se registró' : `${fallaron} filas no se registraron`}: revisa el
          motivo en la tabla, corrígela y vuelve a registrar.
        </p>
      )}
      {errores.length > 0 && (
        <div className="estado estado--error" role="alert">
          <p>Revisa la tabla antes de registrar:</p>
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

      <form onSubmit={registrar} noValidate>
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
                <th scope="col">Madre</th>
                <th scope="col">Padre</th>
                <th scope="col">
                  <span className="solo-lectores">Quitar fila</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila, indice) => {
                const errorApi = errorPorFila[fila.clave]
                const conError = errorApi || filasConError.has(indice + 1)
                return [
                  <tr key={fila.clave} className={conError ? 'fila--error' : undefined}>
                    <th scope="row">{indice + 1}</th>
                    <td>{campoTexto(fila, indice, 'arete', 'Arete')}</td>
                    <td>{campoTexto(fila, indice, 'siniiga', 'SINIIGA')}</td>
                    <td>{campoTexto(fila, indice, 'folio', 'Folio')}</td>
                    <td>
                      {lista(
                        fila,
                        indice,
                        'sexo',
                        'Sexo',
                        SEXOS.map(({ valor, texto }) => ({ valor, texto })),
                      )}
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
                    <td>{lista(fila, indice, 'razaId', 'Raza', opcionesRaza)}</td>
                    <td>{lista(fila, indice, 'madreId', 'Madre', opcionesMadre)}</td>
                    <td>{lista(fila, indice, 'padreId', 'Padre', opcionesPadre)}</td>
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
                  </tr>,
                  errorApi && (
                    <tr key={`${fila.clave}-error`} className="fila--error">
                      <td colSpan={10} role="alert">
                        Fila {indice + 1}: {errorApi}
                      </td>
                    </tr>
                  ),
                ]
              })}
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
            {enviando ? 'Registrando…' : 'Registrar'}
          </button>
          <span className="acciones__resumen">
            {llenas} {llenas === 1 ? 'ovino listo' : 'ovinos listos'} para registrar
          </span>
        </div>
      </form>
    </section>
  )
}
