import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAhora } from '../ahora.js'
import { useAlmacen } from '../almacenLocal.js'
import { ALIMENTOS, almacenAlimento, diasQueAlcanza, nivel } from '../alimento.js'
import { etiquetaIdentificador, obtenerAnimales } from '../animales.js'
import { almacenRecordatorios, formatearFecha } from '../recordatorios.js'
import { ESTADOS_SALUD, almacenSalud, estadoReal, reproduccionDe, saludDe } from '../salud.js'
import {
  almacenIntervalos,
  calcularVencimientos,
  fechaLocal,
  obtenerEventos,
  textoFaltan,
  textoTipo,
} from '../sanidad.js'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'

const SIN_ANIMALES = []
const SIN_EVENTOS = {}
const DIAS_ALIMENTO_BAJO = 7

function Dato({ valor, texto, a, clase = '' }) {
  const contenido = (
    <>
      <strong>{valor}</strong>
      <span>{texto}</span>
    </>
  )
  return a ? (
    <Link to={a} className={`dato ${clase}`}>
      {contenido}
    </Link>
  ) : (
    <div className={`dato ${clase}`}>{contenido}</div>
  )
}

export default function Resumen() {
  const { sesion, ranchoActivo } = useSesion()
  const ahora = useAhora()
  const hoy = fechaLocal(ahora)
  const salud = useAlmacen(almacenSalud)
  const intervalos = useAlmacen(almacenIntervalos)
  const recordatorios = useAlmacen(almacenRecordatorios)
  const almacen = useAlmacen(almacenAlimento)

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  const { datos, cargando, error } = useConsulta(
    token && ranchoId ? `resumen|${token}|${ranchoId}` : null,
    async () => {
      const animales = await obtenerAnimales(token, ranchoId)
      const { porAnimal } = await obtenerEventos(token, ranchoId, animales)
      return { animales, porAnimal }
    },
  )
  const animales = datos?.animales ?? SIN_ANIMALES
  const porAnimal = datos?.porAnimal ?? SIN_EVENTOS

  const cuentas = useMemo(() => {
    const vivos = animales.filter((a) => a.estado !== 'baja')
    const porEstado = Object.fromEntries(ESTADOS_SALUD.map((e) => [e.clave, 0]))
    for (const a of vivos) porEstado[estadoReal(a, salud).clave] += 1
    return {
      vivos,
      hembras: vivos.filter((a) => a.sexo === 'H').length,
      machos: vivos.filter((a) => a.sexo === 'M').length,
      porEstado,
      gestantes: vivos.filter((a) => reproduccionDe(a)?.clave === 'gestante').length,
      lactando: vivos.filter((a) => reproduccionDe(a)?.clave === 'lactando').length,
    }
  }, [animales, salud])

  const vencimientos = useMemo(
    () => calcularVencimientos({ animales, porAnimal, intervalos, hoy }),
    [animales, porAnimal, intervalos, hoy],
  )
  const vencidas = vencimientos.filter((v) => v.estado === 'vencido')
  const proximas = vencimientos.filter((v) => v.estado === 'proximo' || v.estado === 'urgente')
  const sinRegistro = vencimientos.filter((v) => v.estado === 'sin-registro')

  const pendientes = recordatorios.filter((r) => r.estado === 'pendiente').sort((a, b) => a.venceEn - b.venceEn)
  const sonando = recordatorios.filter((r) => r.estado === 'sonando')

  // Alimento y agua que se están acabando.
  const alimentoBajo = []
  for (const corral of almacen.corrales) {
    for (const alimento of ALIMENTOS) {
      const dias = diasQueAlcanza(corral, alimento.id)
      const { kg, capacidad } = corral.alimentos[alimento.id]
      if (dias !== null && dias < DIAS_ALIMENTO_BAJO) {
        alimentoBajo.push({
          clave: `${corral.id}|${alimento.id}`,
          texto: `${corral.nombre}: ${alimento.nombre.toLowerCase()} para ${Math.floor(dias)} ${Math.floor(dias) === 1 ? 'día' : 'días'}`,
        })
      } else if (nivel(kg, capacidad) < 0.2) {
        alimentoBajo.push({ clave: `${corral.id}|${alimento.id}`, texto: `${corral.nombre}: ${alimento.nombre.toLowerCase()} casi vacío` })
      }
    }
  }
  const aguaBaja = almacen.sensores.filter((s) => nivel(s.litros, s.capacidad) < 0.2)

  if (!sesion) {
    return (
      <section>
        <h1>Resumen</h1>
        <p>
          Inicia sesión para ver el resumen. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  if (!ranchoActivo) {
    return (
      <section>
        <h1>Resumen</h1>
        <p>Elige un rancho en el selector de la barra superior.</p>
      </section>
    )
  }

  const total = cuentas.vivos.length
  const requiereAtencion = animales.filter((a) => {
    const clave = estadoReal(a, salud).clave
    return ['enfermo', 'tratamiento', 'cuarentena'].includes(clave)
  })

  const hayAlgo =
    sonando.length > 0 ||
    requiereAtencion.length > 0 ||
    vencidas.length > 0 ||
    alimentoBajo.length > 0 ||
    aguaBaja.length > 0

  return (
    <section>
      <h1>Resumen de {ranchoActivo.nombre}</h1>
      {cargando && <p>Cargando resumen…</p>}
      {error && (
        <p className="estado estado--error" role="alert">
          {error}
        </p>
      )}

      {!cargando && !error && (
        <>
          <div className="datos">
            <Dato valor={total} texto={`animales (${cuentas.hembras} hembras, ${cuentas.machos} machos)`} a="/animales" />
            <Dato valor={cuentas.porEstado.saludable} texto="saludables" a="/animales" clase="dato--bien" />
            <Dato valor={cuentas.gestantes} texto="gestantes" a="/animales" />
            <Dato valor={cuentas.lactando} texto="lactando" a="/animales" />
            <Dato valor={vencidas.length} texto="vacunas o cuidados vencidos" a="/salud" clase={vencidas.length ? 'dato--mal' : ''} />
            <Dato valor={pendientes.length} texto="recordatorios pendientes" a="/recordatorios" />
          </div>

          <h2>Salud del hato</h2>
          {total === 0 ? (
            <p>Aún no hay animales en este rancho.</p>
          ) : (
            <>
              <div className="barra-salud" role="img" aria-label={ESTADOS_SALUD.map((e) => `${e.texto}: ${cuentas.porEstado[e.clave]}`).join(', ')}>
                {ESTADOS_SALUD.filter((e) => cuentas.porEstado[e.clave] > 0).map((e) => (
                  <span
                    key={e.clave}
                    className={`barra-salud__tramo barra-salud__tramo--${e.clave}`}
                    style={{ flexGrow: cuentas.porEstado[e.clave] }}
                    title={`${e.texto}: ${cuentas.porEstado[e.clave]}`}
                  />
                ))}
              </div>
              <ul className="leyenda-salud">
                {ESTADOS_SALUD.map((e) => (
                  <li key={e.clave}>
                    <span className={`etiqueta etiqueta--salud-${e.clave}`}>{e.texto}</span> {cuentas.porEstado[e.clave]}
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2>Requiere atención</h2>
          {!hayAlgo ? (
            <p className="estado estado--ok">Todo en orden por ahora.</p>
          ) : (
            <ul className="atencion">
              {sonando.map((r) => (
                <li key={r.id}>
                  <Link to="/recordatorios">Recordatorio: {r.texto}</Link>
                </li>
              ))}
              {requiereAtencion.map((a) => {
                const registro = saludDe(salud, a.id)
                return (
                  <li key={a.id}>
                    <Link to={`/animales/${a.id}`}>{etiquetaIdentificador(a)}</Link> · {estadoReal(a, salud).texto}
                    {registro.nota && <> · {registro.nota}</>}
                  </li>
                )
              })}
              {vencidas.slice(0, 5).map((v) => (
                <li key={v.clave}>
                  <Link to={`/animales/${v.animal.id}`}>{etiquetaIdentificador(v.animal)}</Link> · {textoTipo(v.tipo)} ·{' '}
                  {textoFaltan(v).toLowerCase()}
                </li>
              ))}
              {vencidas.length > 5 && (
                <li>
                  <Link to="/salud">Y {vencidas.length - 5} más vencidas en el calendario de salud</Link>
                </li>
              )}
              {alimentoBajo.map((f) => (
                <li key={f.clave}>
                  <Link to="/almacenaje">{f.texto}</Link>
                </li>
              ))}
              {aguaBaja.map((s) => (
                <li key={s.id}>
                  <Link to="/almacenaje">{s.nombre}: poca agua</Link>
                </li>
              ))}
            </ul>
          )}

          <h2>Lo que viene</h2>
          <ul className="atencion">
            {proximas.length > 0 && (
              <li>
                <Link to="/salud">
                  {proximas.length} {proximas.length === 1 ? 'cuidado toca' : 'cuidados tocan'} en los próximos 14 días
                </Link>
              </li>
            )}
            {sinRegistro.length > 0 && (
              <li>
                <Link to="/salud">{sinRegistro.length} sin ninguna aplicación registrada</Link>
              </li>
            )}
            {pendientes.slice(0, 3).map((r) => (
              <li key={r.id}>
                <Link to="/recordatorios">
                  {r.texto} · {formatearFecha(r.venceEn)}
                </Link>
              </li>
            ))}
            {proximas.length === 0 && sinRegistro.length === 0 && pendientes.length === 0 && <li>Nada programado.</li>}
          </ul>
        </>
      )}
    </section>
  )
}
