import { useEffect, useState } from 'react'

const DURACION_MS = 2800

// Pantalla de bienvenida: aparece justo después de iniciar sesión y se quita sola.
// `onTermina` avisa al padre para que la desmonte.
export default function Bienvenida({ onTermina }) {
  const [saliendo, setSaliendo] = useState(false)

  useEffect(() => {
    const salir = setTimeout(() => setSaliendo(true), DURACION_MS - 500)
    const fin = setTimeout(onTermina, DURACION_MS)
    return () => {
      clearTimeout(salir)
      clearTimeout(fin)
    }
  }, [onTermina])

  return (
    <div
      className={saliendo ? 'bienvenida bienvenida--sale' : 'bienvenida'}
      role="status"
      onClick={onTermina}
    >
      <p className="bienvenida__oveja" aria-hidden="true">
        🐑
      </p>
      <p className="bienvenida__texto">Bienvenido patrón</p>
    </div>
  )
}
