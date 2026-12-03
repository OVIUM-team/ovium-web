import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Tabla from '../components/Tabla.jsx'
import { useAhora } from '../ahora.js'
import { useAlmacen } from '../almacenLocal.js'
import { etiquetaIdentificador, obtenerAnimales } from '../animales.js'
import { crearParaFecha } from '../recordatorios.js'
import {
  TIPOS_REGISTRO,
  TIPOS_SANITARIOS,
  almacenIntervalos,
  calcularVencimientos,
  cambiarIntervalo,
  fechaLocal,
  formatearDia,
  guardarIntervalo,
  intervaloDe,
  momentoRecordatorio,
  obtenerEventos,
  registrarAplicacion,
  textoFaltan,
  textoTipo,
} from '../sanidad.js'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'

const SIN_ANIMALES = []
const SIN_EVENTOS = {}

// Más rojo = más urgente: vencido (rojo), urgente (naranja), próximo (amarillo), al día (verde).
const CLASE_ESTADO = {
  vencido: 'etiqueta--salud-enfermo',
  urgente: 'etiqueta--salud-tratamiento',
  proximo: 'etiqueta--salud-observacion',
  'al-dia': 'etiqueta--salud-saludable',
  'sin-registro': 'etiqueta--salud-baja',
}

const formularioInicial = { tipo: 'vacunacion', producto: '', dosis: '', observaciones: '' }

export default function CalendarioSalud() {
  const { sesion, ranchoActivo } = useSesion()
  const ahora = useAhora()
  const hoy = fechaLocal(ahora)
  const intervalos = useAlmacen(almacenIntervalos)

  const [tipoFiltro, setTipoFiltro] = useState('')
  const [verAlDia, setVerAlDia] = useState(true)
  const [avisados, setAvisados] = useState({}) // { [clave de fila]: texto del recordatorio puesto }

  const [formulario, setFormulario] = useState(formularioInicial)
  const [fecha, setFecha] = useState('')
  const [elegidos, setElegidos] = useState([])
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState(null) // { tipo: 'ok' | 'error', texto }

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  const { datos, cargando, error, recargar } = useConsulta(
    token && ranchoId ? `sanidad|${token}|${ranchoId}` : null,
    async () => {
      const animales = await obtenerAnimales(token, ranchoId)
      const { porAnimal, fallidos } = await obtenerEventos(token, ranchoId, animales)
      return { animales, porAnimal, fallidos }
    },
  )
  const animales = datos?.animales ?? SIN_ANIMALES
  const porAnimal = datos?.porAnimal ?? SIN_EVENTOS
  const vivos = useMemo(() => animales.filter((a) => a.estado !== 'baja'), [animales])

  const filas = useMemo(
    () => calcularVencimientos({ animales, porAnimal, intervalos, hoy }),
    [animales, porAnimal, intervalos, hoy],
  )
  const vencidas = filas.filter((f) => f.estado === 'vencido').length
  const sinRegistro = filas.filter((f) => f.estado === 'sin-registro').length
  const urgentes = filas.filter((f) => f.estado === 'urgente').length
  const proximas = filas.filter((f) => f.estado === 'proximo').length
  const alDia = filas.filter((f) => f.estado === 'al-dia').length
  const visibles = filas.filter(
    (f) => (!tipoFiltro || f.tipo === tipoFiltro) && (verAlDia || f.estado !== 'al-dia'),
  )

  if (!sesion) {
    return (
      <section>
        <h1>Calendario de salud</h1>
        <p>
          Inicia sesión para ver el calendario. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  if (!ranchoActivo) {
    return (
      <section>
        <h1>Calendario de salud</h1>
        <p>Elige un rancho en el selector de la barra superior.</p>
      </section>
    )
  }

  function recordar(fila) {
    const cuando = momentoRecordatorio(fila.toca, ahora)
    const nombre = etiquetaIdentificador(fila.animal)
    crearParaFecha(`${textoTipo(fila.tipo)} de ${nombre}`, new Date(cuando).toISOString(), ahora)
    setAvisados((actual) => ({
      ...actual,
      [fila.clave]: new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(cuando),
    }))
  }

  const cambiar = (campo) => (evento) =>
    setFormulario((actual) => ({ ...actual, [campo]: evento.target.value }))

  const alternar = (id) =>
    setElegidos((actual) => (actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]))

  async function guardar(evento) {
    evento.preventDefault()
    setMensaje(null)
    if (!elegidos.length) return setMensaje({ tipo: 'error', texto: 'Elige al menos un animal.' })
    const dia = fecha || hoy
    setGuardando(true)
    try {
      await registrarAplicacion(token, ranchoId, { ...formulario, fecha: dia, animalIds: elegidos })
      setMensaje({
        tipo: 'ok',
        texto: `Se registró ${textoTipo(formulario.tipo).toLowerCase()} a ${elegidos.length} ${
          elegidos.length === 1 ? 'animal' : 'animales'
        }.`,
      })
      setFormulario(formularioInicial)
      setElegidos([])
      recargar()
    } catch (err) {
      const detalle = typeof err.data?.detail === 'string' ? ` ${err.data.detail}` : ''
      setMensaje({ tipo: 'error', texto: `No se pudo guardar.${detalle || ` (${err.message})`}` })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section>
      <h1>Calendario de salud</h1>
      <p>Qué le toca a cada animal: vacunas, desparasitación, vitaminas y selenio.</p>

      {cargando && <p>Cargando calendario…</p>}
      {error && (
        <p className="estado estado--error" role="alert">
          {error}
        </p>
      )}
      {datos?.fallidos > 0 && (
        <p className="estado estado--error" role="alert">
          No se pudo leer la cartilla de {datos.fallidos} {datos.fallidos === 1 ? 'animal' : 'animales'}.
        </p>
      )}

      {!cargando && !error && (
        <>
          <ul className="resumen-salud" aria-label="Resumen">
            <li className="resumen-salud__dato resumen-salud__dato--mal">
              <strong>{vencidas}</strong> vencidas
            </li>
            <li className="resumen-salud__dato resumen-salud__dato--urgente">
              <strong>{urgentes}</strong> en 3 días o menos
            </li>
            <li className="resumen-salud__dato resumen-salud__dato--aviso">
              <strong>{proximas}</strong> en 4 a 14 días
            </li>
            <li className="resumen-salud__dato resumen-salud__dato--bien">
              <strong>{alDia}</strong> al día
            </li>
            <li className="resumen-salud__dato">
              <strong>{sinRegistro}</strong> sin registro
            </li>
          </ul>

          <div className="filtros" role="group" aria-label="Filtros del calendario">
            <label>
              Tipo
              <select value={tipoFiltro} onChange={(e) => setTipoFiltro(e.target.value)}>
                <option value="">Todos</option>
                {TIPOS_SANITARIOS.map((t) => (
                  <option key={t.clave} value={t.clave}>
                    {t.texto}
                  </option>
                ))}
              </select>
            </label>
            <label className="filtros__casilla">
              <input type="checkbox" checked={verAlDia} onChange={(e) => setVerAlDia(e.target.checked)} />
              Mostrar también los que van bien (al día)
            </label>
          </div>

          <Tabla
            clavefila="clave"
            claseFila={(f) => `fila-urgencia fila-urgencia--${f.estado}`}
            vacio="Nada con esos filtros."
            datos={visibles}
            columnas={[
              {
                clave: 'animal',
                titulo: 'Animal',
                render: (f) => <Link to={`/animales/${f.animal.id}`}>{etiquetaIdentificador(f.animal)}</Link>,
              },
              { clave: 'tipo', titulo: 'Qué', render: (f) => textoTipo(f.tipo) },
              { clave: 'ultima', titulo: 'Última vez', render: (f) => (f.ultima ? formatearDia(f.ultima) : '—') },
              { clave: 'toca', titulo: 'Toca', render: (f) => (f.ultima ? formatearDia(f.toca) : 'Ya') },
              {
                clave: 'estado',
                titulo: 'Estado',
                render: (f) => <span className={`etiqueta ${CLASE_ESTADO[f.estado]}`}>{textoFaltan(f)}</span>,
              },
              {
                clave: 'aviso',
                titulo: 'Aviso',
                render: (f) =>
                  avisados[f.clave] ? (
                    <span className="nota">Te aviso el {avisados[f.clave]}</span>
                  ) : (
                    <button type="button" className="boton-tabla" onClick={() => recordar(f)}>
                      Recordarme
                    </button>
                  ),
              },
            ]}
          />
          <p className="nota">
            Los recordatorios suenan solo mientras el portal esté abierto. Los vencimientos salen de la última
            aplicación registrada más el intervalo de cada tipo (se puede cambiar abajo).
          </p>

          <h2>Registrar una aplicación</h2>
          <form className="formulario formulario--salud" onSubmit={guardar}>
            <label>
              Qué se aplicó
              <select value={formulario.tipo} onChange={cambiar('tipo')}>
                {TIPOS_REGISTRO.map((t) => (
                  <option key={t.clave} value={t.clave}>
                    {t.texto}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fecha
              <input type="date" value={fecha || hoy} max={hoy} onChange={(e) => setFecha(e.target.value)} required />
            </label>
            <label>
              Producto
              <input
                type="text"
                value={formulario.producto}
                onChange={cambiar('producto')}
                maxLength={255}
                required
                placeholder="Ej. Ivermectina"
              />
            </label>
            <label>
              Dosis
              <input
                type="text"
                value={formulario.dosis}
                onChange={cambiar('dosis')}
                maxLength={128}
                required
                placeholder="Ej. 1 ml por cada 50 kg"
              />
            </label>
            <label>
              Observaciones (opcional)
              <input type="text" value={formulario.observaciones} onChange={cambiar('observaciones')} maxLength={1000} />
            </label>

            <fieldset className="animales-elegir">
              <legend>A qué animales</legend>
              <div className="chips">
                <button
                  type="button"
                  className="chip"
                  onClick={() => setElegidos(elegidos.length === vivos.length ? [] : vivos.map((a) => a.id))}
                >
                  {elegidos.length === vivos.length ? 'Quitar todos' : 'Todos'}
                </button>
              </div>
              {vivos.map((a) => (
                <label key={a.id} className="filtros__casilla">
                  <input type="checkbox" checked={elegidos.includes(a.id)} onChange={() => alternar(a.id)} />
                  {etiquetaIdentificador(a)}
                </label>
              ))}
              {vivos.length === 0 && <p>No hay animales en el rancho.</p>}
            </fieldset>

            <button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar aplicación'}
            </button>
            {mensaje && (
              <p
                className={`estado ${mensaje.tipo === 'ok' ? 'estado--ok' : 'estado--error'}`}
                role={mensaje.tipo === 'ok' ? 'status' : 'alert'}
              >
                {mensaje.texto}
              </p>
            )}
          </form>

          <h2>Cada cuántos días toca</h2>
          <p className="nota">
            Son valores de referencia generales, no una receta: confírmalos con tu veterinario. Se guardan en la base
            de datos del rancho al salir del campo.
          </p>
          <div className="intervalos">
            {TIPOS_SANITARIOS.map((t) => (
              <label key={t.clave}>
                {t.texto}
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={intervaloDe(intervalos, t.clave)}
                  onChange={(e) => cambiarIntervalo(t.clave, e.target.value)}
                  onBlur={() => guardarIntervalo(t.clave)}
                />
                <span className="nota">{t.ayuda}</span>
              </label>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
