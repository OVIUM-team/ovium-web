import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAlmacen } from '../almacenLocal.js'
import {
  ALIMENTOS,
  DIETAS,
  actualizarCorral,
  agregarCorral,
  agregarSensor,
  almacenAlimento,
  claseNivel,
  diasQueAlcanza,
  dietaPorId,
  nivel,
  quitarCorral,
  quitarSensor,
} from '../alimento.js'
import { useSesion } from '../sesion/contexto.js'

const numero = (texto) => Math.max(0, Number(texto) || 0)

// Depósito que se llena o baja según la cantidad de alimento.
function Deposito({ alimento, datos, onKg, onCapacidad, diasRestantes, nombreCorral }) {
  const valor = nivel(datos.kg, datos.capacidad)
  const porcentaje = Math.round(valor * 100)
  return (
    <div className="deposito">
      <h4>{alimento.nombre}</h4>
      <div
        className="deposito__tanque"
        role="img"
        aria-label={`${alimento.nombre} en ${nombreCorral}: ${datos.kg} de ${datos.capacidad} kilos, ${porcentaje} por ciento`}
      >
        <div
          className={`deposito__relleno ${claseNivel(valor)}`}
          style={{ height: `${porcentaje}%`, background: alimento.color }}
        />
        <span className="deposito__porcentaje">{porcentaje} %</span>
      </div>
      <p className="deposito__cantidad">
        <strong>{datos.kg}</strong> / {datos.capacidad} kg
      </p>
      <p className={`deposito__dias ${diasRestantes !== null && diasRestantes < 3 ? 'deposito__dias--poco' : ''}`}>
        {diasRestantes === null
          ? 'Esta dieta no lo usa'
          : diasRestantes < 1
            ? 'Alcanza menos de 1 día'
            : `Alcanza ~${Math.floor(diasRestantes)} ${Math.floor(diasRestantes) === 1 ? 'día' : 'días'}`}
      </p>
      <label>
        <span>Hay (kg)</span>
        <input
          type="number"
          min="0"
          max={datos.capacidad}
          value={datos.kg}
          onChange={(e) => onKg(Math.min(numero(e.target.value), datos.capacidad))}
        />
      </label>
      <div className="deposito__pasos">
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => onKg(Math.max(0, datos.kg - 10))}
          aria-label={`Quitar 10 kilos de ${alimento.nombre}`}
        >
          −10
        </button>
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => onKg(Math.min(datos.capacidad, datos.kg + 10))}
          aria-label={`Agregar 10 kilos de ${alimento.nombre}`}
        >
          +10
        </button>
      </div>
      <label>
        <span>Capacidad (kg)</span>
        <input
          type="number"
          min="1"
          value={datos.capacidad}
          onChange={(e) => onCapacidad(Math.max(1, numero(e.target.value)))}
        />
      </label>
    </div>
  )
}

function TarjetaCorral({ corral, puedeQuitar }) {
  const dieta = dietaPorId(corral.dieta)

  const cambiarKg = (alimentoId) => (kg) =>
    actualizarCorral(corral.id, (c) => ({
      ...c,
      alimentos: { ...c.alimentos, [alimentoId]: { ...c.alimentos[alimentoId], kg } },
    }))

  const cambiarCapacidad = (alimentoId) => (capacidad) =>
    actualizarCorral(corral.id, (c) => ({
      ...c,
      alimentos: {
        ...c.alimentos,
        [alimentoId]: { kg: Math.min(c.alimentos[alimentoId].kg, capacidad), capacidad },
      },
    }))

  return (
    <article className="corral">
      <header className="corral__encabezado">
        <label>
          <span>Corral</span>
          <input
            type="text"
            value={corral.nombre}
            maxLength={30}
            onChange={(e) => actualizarCorral(corral.id, (c) => ({ ...c, nombre: e.target.value }))}
          />
        </label>
        <label>
          <span>Animales</span>
          <input
            type="number"
            min="0"
            value={corral.animales}
            onChange={(e) =>
              actualizarCorral(corral.id, (c) => ({ ...c, animales: Math.floor(numero(e.target.value)) }))
            }
          />
        </label>
        <label>
          <span>Dieta</span>
          <select
            value={corral.dieta}
            onChange={(e) => actualizarCorral(corral.id, (c) => ({ ...c, dieta: e.target.value }))}
          >
            {DIETAS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </label>
        {puedeQuitar && (
          <button
            type="button"
            className="boton boton--secundario"
            onClick={() => quitarCorral(corral.id)}
            aria-label={`Quitar ${corral.nombre}`}
          >
            Quitar corral
          </button>
        )}
      </header>
      <p className="nota">{dieta.descripcion}</p>

      <div className="depositos">
        {ALIMENTOS.map((alimento) => (
          <Deposito
            key={alimento.id}
            alimento={alimento}
            datos={corral.alimentos[alimento.id]}
            nombreCorral={corral.nombre}
            diasRestantes={diasQueAlcanza(corral, alimento.id)}
            onKg={cambiarKg(alimento.id)}
            onCapacidad={cambiarCapacidad(alimento.id)}
          />
        ))}
      </div>
    </article>
  )
}

function Sensores({ sensores, corrales }) {
  const [agregando, setAgregando] = useState(false)
  const [nombre, setNombre] = useState('')
  const [corral, setCorral] = useState('')
  const [error, setError] = useState('')

  function guardar(evento) {
    evento.preventDefault()
    if (!nombre.trim()) return setError('Ponle un nombre al sensor.')
    agregarSensor({ nombre, corral: corral || corrales[0]?.nombre || '—' })
    setNombre('')
    setCorral('')
    setError('')
    setAgregando(false)
  }

  return (
    <>
      <h2>Agua</h2>
      <div className="sensores">
        {sensores.map((s) => (
          <div key={s.id} className="sensor">
            <p className="sensor__nombre">
              {s.nombre} <span className="sensor__corral">· {s.corral}</span>
            </p>
            <p className="sensor__lectura">
              <strong>{s.litros}</strong> L
            </p>
            <div
              className="sensor__barra"
              role="img"
              aria-label={`${s.litros} de ${s.capacidad} litros`}
            >
              <div
                className={`sensor__relleno ${claseNivel(nivel(s.litros, s.capacidad))}`}
                style={{ width: `${Math.round(nivel(s.litros, s.capacidad) * 100)}%` }}
              />
            </div>
            <p className="nota">Lectura simulada · capacidad {s.capacidad} L</p>
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => quitarSensor(s.id)}
              aria-label={`Quitar sensor ${s.nombre}`}
            >
              Quitar
            </button>
          </div>
        ))}
      </div>
      {sensores.length === 0 && <p>No hay sensores de agua.</p>}

      <div className="acciones">
        <button
          type="button"
          className="boton"
          onClick={() => setAgregando((valor) => !valor)}
          aria-expanded={agregando}
        >
          Agregar sensor
        </button>
      </div>

      {agregando && (
        <form className="formulario emparejar" onSubmit={guardar} noValidate>
          <h3>Nuevo sensor de agua</h3>
          <label>
            <span>Nombre</span>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={40}
              placeholder="Ej. Bebedero norte"
            />
          </label>
          <label>
            <span>Corral</span>
            <select value={corral} onChange={(e) => setCorral(e.target.value)}>
              {corrales.map((c) => (
                <option key={c.id} value={c.nombre}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p className="estado estado--error" role="alert">
              {error}
            </p>
          )}
          <div className="acciones">
            <button type="submit" className="boton">
              Agregar
            </button>
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => setAgregando(false)}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </>
  )
}

export default function Almacenaje() {
  const { sesion } = useSesion()
  const { corrales, sensores } = useAlmacen(almacenAlimento)

  if (!sesion) {
    return (
      <section>
        <h1>Almacenaje</h1>
        <p>
          Inicia sesión para ver el almacenaje. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  return (
    <section>
      <h1>Almacenaje</h1>

      <h2>Alimento por corral</h2>
      <p>
        Pon cuánto alimento hay en cada corral y el depósito se llena o baja. Abajo de cada uno
        verás para cuántos días alcanza con la dieta elegida.
      </p>

      {corrales.map((corral) => (
        <TarjetaCorral key={corral.id} corral={corral} puedeQuitar={corrales.length > 1} />
      ))}
      <div className="acciones">
        <button type="button" className="boton boton--secundario" onClick={agregarCorral}>
          Agregar corral
        </button>
      </div>

      <details className="dietas">
        <summary>¿Qué comen los ovinos? Dietas de referencia</summary>
        <p>
          Los ovinos son rumiantes: su base es el <strong>forraje</strong> (pasto, heno, alfalfa).
          Según la etapa se agrega <strong>concentrado</strong> (grano y proteína) y siempre{' '}
          <strong>sal mineral</strong> y agua limpia. Consumo aproximado por animal al día, en kg de
          alimento tal como se ofrece:
        </p>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Dieta</th>
                <th scope="col">Forraje</th>
                <th scope="col">Concentrado</th>
                <th scope="col">Sal mineral</th>
              </tr>
            </thead>
            <tbody>
              {DIETAS.map((d) => (
                <tr key={d.id}>
                  <th scope="row">{d.nombre}</th>
                  <td>{d.consumo.forraje}</td>
                  <td>{d.consumo.concentrado}</td>
                  <td>{d.consumo.mineral}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="nota">
          Valores orientativos basados en tablas de requerimientos (NRC y extensión universitaria):
          el consumo de materia seca va de ~2.4 % del peso corporal en mantenimiento a ~4.8 % en
          lactancia con mellizos. Consulta a un nutriólogo para ajustar la dieta de tu rebaño.
        </p>
      </details>

      <Sensores sensores={sensores} corrales={corrales} />
    </section>
  )
}
