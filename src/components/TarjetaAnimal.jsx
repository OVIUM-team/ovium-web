import { Link } from 'react-router-dom'
import EstadoAnimal from './EstadoAnimal.jsx'
import { TIPOS_PESAJE, etiquetaIdentificador, etiquetaRaza, etiquetaSexo, resumenPesos } from '../animales.js'
import { UMBRAL_APGAR, datosNacimiento, vitalidad } from '../datosDemo.js'
import { edadTexto } from '../edad.js'
import { formatearDia } from '../sanidad.js'

const kg = (valor) => `${valor.toLocaleString('es-MX', { maximumFractionDigits: 1 })} kg`

function Pariente({ id, animales }) {
  if (!id) return 'no registrado'
  const pariente = animales.find((a) => a.id === id)
  return pariente ? etiquetaIdentificador(pariente) : 'de otro rancho'
}

// Datos de registro de UN animal: quién es, cuántos años tiene, cuánto pesó al nacer y cuánto pesa
// ahora. La usan "Leer chip" y el buscador del login. No incluye alimento ni calendario de salud.
//   pesajes: lista de pesajes del animal, o null si no se pudieron leer.
//   soloRegistro: consulta pública (sin sesión): no muestra salud ni enlace a la ficha.
export default function TarjetaAnimal({ animal, animales, pesajes, hoy, enlaceFicha = true, soloRegistro = false }) {
  const nacimiento = datosNacimiento(animal.id)
  const { alNacer, actual } = resumenPesos(pesajes)
  const historial = pesajes ? [...pesajes].reverse() : []

  return (
    <article className="chip-tarjeta" aria-live="polite">
      <h2>{etiquetaIdentificador(animal)}</h2>
      <p>
        <span className={`etiqueta ${animal.sexo === 'H' ? 'etiqueta--hembra' : 'etiqueta--macho'}`}>
          {etiquetaSexo(animal.sexo)}
        </span>{' '}
        · {animal.tipo !== etiquetaSexo(animal.sexo) && <>{animal.tipo} · </>}
        {animal.razaNombre ?? etiquetaRaza(animal.razaId)} · <EstadoAnimal animal={animal} soloRegistro={soloRegistro} />
      </p>

      <ul>
        <li>
          Edad: <strong>{edadTexto(animal.fechaNacimiento, hoy)}</strong>
        </li>
        <li>Nació el: {animal.fechaNacimiento ? formatearDia(animal.fechaNacimiento) : 'no registrado'}</li>
        {!soloRegistro && (
          <>
            <li>
              Peso al nacer:{' '}
              <strong>{alNacer ? kg(alNacer.peso) : pesajes === null ? 'no se pudo leer' : 'no registrado'}</strong>
            </li>
            <li>
              Peso actual:{' '}
              <strong>{actual ? `${kg(actual.peso)}` : pesajes === null ? 'no se pudo leer' : 'sin pesajes'}</strong>
              {actual && <> (pesado el {formatearDia(actual.fecha)})</>}
              {actual?.gdp != null && <> · ganancia {Math.round(actual.gdp * 1000)} g por día</>}
            </li>
          </>
        )}
        <li>Identificadores: {animal.identificadores.map((i) => `${i.tipo} ${i.valor}`).join(', ') || 'ninguno'}</li>
        <li>
          Madre: <Pariente id={animal.madreId} animales={animales} /> · Padre:{' '}
          <Pariente id={animal.padreId} animales={animales} />
        </li>
        <li>Crías registradas: {animal.criasTotal ?? animal.crias.length}</li>
        {animal.baja && (
          <li>
            Baja: <strong>{animal.baja.motivo}</strong> el {formatearDia(animal.baja.fecha)}
          </li>
        )}
        <li>
          Apgar: {nacimiento.apgar.alNacer} al nacer ({vitalidad(nacimiento.apgar.alNacer)}),{' '}
          {nacimiento.apgar.min5} a los 5 min, {nacimiento.apgar.min60} a los 60 min
          {nacimiento.apgar.alNacer < UMBRAL_APGAR && ' · nació con vitalidad baja'}
        </li>
      </ul>

      {!soloRegistro && historial.length > 0 && (
        <details>
          <summary>Todos los pesajes ({historial.length})</summary>
          <ul>
            {historial.map((p) => (
              <li key={`${p.fecha}-${p.tipo}`}>
                {formatearDia(p.fecha)} · {TIPOS_PESAJE[p.tipo] ?? p.tipo} · {kg(p.peso)}
              </li>
            ))}
          </ul>
        </details>
      )}

      {enlaceFicha && (
        <p>
          <Link to={`/animales/${animal.id}`}>Ver ficha completa</Link>
        </p>
      )}
      <p className="nota">
        {soloRegistro
          ? 'El Apgar es un dato de demostración. La consulta sin sesión solo muestra datos de registro; los pesos y el rancho se ven al iniciar sesión.'
          : 'El Apgar es un dato de demostración. Los pesos sí vienen de los pesajes registrados.'}
      </p>
    </article>
  )
}
