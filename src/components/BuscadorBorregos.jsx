import { useRef, useState } from 'react'
import TarjetaAnimal from './TarjetaAnimal.jsx'
import { useAhora } from '../ahora.js'
import { buscarAnimalPublico } from '../animales.js'
import { normalizarCodigo } from '../chip.js'
import { fechaLocal } from '../sanidad.js'

function mensajeDeError(error) {
  if (error.name !== 'ApiError') return 'No se pudo consultar. Revisa tu conexión e intenta de nuevo.'
  if (error.status === 404) return 'No encontré ningún animal con ese código.'
  if (error.status === 409) return 'Ese código coincide con más de un animal. Escribe el arete o el SINIIGA completo.'
  if (error.status === 429) return 'Demasiadas consultas seguidas. Espera un minuto e intenta de nuevo.'
  return 'No se pudo consultar. Intenta de nuevo.'
}

// Buscador de la pantalla de login: se escribe (o se lee con el lector de chip) el código del
// animal y salen sus datos de registro, sin iniciar sesión. Consulta la base de datos por la API
// pública (GET /publico/animales/{codigo}); no guarda nada en este equipo.
export default function BuscadorBorregos() {
  const hoy = fechaLocal(useAhora())
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState({ fase: 'inicio' }) // inicio | buscando | ok | error
  const consulta = useRef(0)

  async function buscar(evento) {
    evento.preventDefault()
    const codigo = texto.trim()
    if (!normalizarCodigo(codigo)) {
      setEstado({ fase: 'error', mensaje: 'Escribe el código del animal.' })
      return
    }
    const numero = (consulta.current += 1)
    setEstado({ fase: 'buscando' })
    try {
      const resultado = await buscarAnimalPublico(codigo)
      if (numero === consulta.current) setEstado({ fase: 'ok', resultado, codigo })
    } catch (error) {
      if (numero === consulta.current) setEstado({ fase: 'error', mensaje: mensajeDeError(error) })
    }
  }

  const { fase, resultado } = estado

  return (
    <section className="buscador" aria-labelledby="titulo-buscador">
      <h2 id="titulo-buscador">Buscar un borrego</h2>
      <p>Escribe el código del arete, o acerca el lector de chip, y te muestro sus datos de registro.</p>
      <form className="formulario formulario--salud" onSubmit={buscar}>
        <label>
          Código del animal
          <input
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="Ej. A-1001"
          />
        </label>
        <button type="submit" disabled={fase === 'buscando'}>
          {fase === 'buscando' ? 'Buscando…' : 'Buscar'}
        </button>
      </form>

      {fase === 'error' && (
        <p className="estado estado--error" role="alert">
          {estado.mensaje}
        </p>
      )}
      {fase === 'ok' && (
        <>
          <TarjetaAnimal
            animal={resultado.animal}
            animales={resultado.animales}
            pesajes={resultado.pesajes}
            hoy={hoy}
            enlaceFicha={false}
            soloRegistro
          />
          <p className="nota">Datos del rancho {resultado.rancho}, tomados en este momento de la base de datos.</p>
        </>
      )}
    </section>
  )
}
