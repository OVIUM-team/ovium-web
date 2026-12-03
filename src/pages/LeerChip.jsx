import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import TarjetaAnimal from '../components/TarjetaAnimal.jsx'
import { useAhora } from '../ahora.js'
import { obtenerAnimales, obtenerPesajes } from '../animales.js'
import { buscarPorChip, numeroDelChip } from '../chip.js'
import { fechaLocal } from '../sanidad.js'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'

const SIN_ANIMALES = []

export default function LeerChip() {
  const { sesion, ranchoActivo } = useSesion()
  const ahora = useAhora()
  const hoy = fechaLocal(ahora)
  const campo = useRef(null)
  const [texto, setTexto] = useState('')
  const [leido, setLeido] = useState(null) // { codigo, animalId | null }

  const token = sesion?.token
  const ranchoId = ranchoActivo?.id

  const { datos, cargando, error } = useConsulta(
    token && ranchoId ? `chip|${token}|${ranchoId}` : null,
    () => obtenerAnimales(token, ranchoId),
  )
  const animales = datos ?? SIN_ANIMALES
  const animal = useMemo(
    () => (leido?.animalId ? (animales.find((a) => a.id === leido.animalId) ?? null) : null),
    [animales, leido],
  )

  const { datos: pesosDatos } = useConsulta(
    animal ? `chip-pesos|${token}|${ranchoId}|${animal.id}` : null,
    () => obtenerPesajes(token, ranchoId, animal.id).then((lista) => ({ lista })),
  )

  // El cursor siempre queda en el campo para que el lector pueda "teclear" sin tocar la pantalla.
  useEffect(() => {
    if (!cargando) campo.current?.focus()
  }, [cargando, leido])

  if (!sesion) {
    return (
      <section>
        <h1>Leer chip</h1>
        <p>
          Inicia sesión para leer chips. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  if (!ranchoActivo) {
    return (
      <section>
        <h1>Leer chip</h1>
        <p>Elige un rancho en el selector de la barra superior.</p>
      </section>
    )
  }

  function leer(codigo) {
    const encontrado = buscarPorChip(animales, codigo)
    setLeido({ codigo: codigo.trim(), animalId: encontrado?.id ?? null })
    setTexto('')
  }

  function enviar(evento) {
    evento.preventDefault()
    if (texto.trim()) leer(texto)
  }

  return (
    <section>
      <h1>Leer chip RFID</h1>
      <p>
        El chip del arete solo guarda el número del animal. Al leerlo, Ovium busca ese número y muestra todos sus
        datos.
      </p>

      {cargando && <p>Cargando animales…</p>}
      {error && (
        <p className="estado estado--error" role="alert">
          {error}
        </p>
      )}

      {!cargando && !error && (
        <>
          <form className="formulario formulario--salud" onSubmit={enviar}>
            <label>
              Número leído del chip
              <input
                ref={campo}
                type="text"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="Acerca el lector al arete, o escribe el número"
              />
            </label>
            <button type="submit">Buscar</button>
          </form>
          <p className="nota">
            Un lector RFID de bastón, Bluetooth o USB escribe el número aquí y pulsa Enter solo.
          </p>

          <div className="chips" role="group" aria-label="Simular lectura">
            <span>Probar sin lector:</span>
            {animales
              .filter((a) => a.estado !== 'baja' && numeroDelChip(a))
              .map((a) => (
                <button key={a.id} type="button" className="chip" onClick={() => leer(numeroDelChip(a))}>
                  {numeroDelChip(a)}
                </button>
              ))}
          </div>

          {leido && !animal && (
            <p className="estado estado--error" role="alert">
              El chip {leido.codigo} no está registrado en este rancho.
            </p>
          )}
          {animal && <TarjetaAnimal animal={animal} animales={animales} pesajes={pesosDatos ? pesosDatos.lista : []} hoy={hoy} />}
        </>
      )}
    </section>
  )
}
