import { useCallback, useEffect, useState } from 'react'

// Ejecuta `consultar()` (una función async) cada vez que cambia `clave`.
// - clave === null: no consulta (por ejemplo, sin sesión o sin rancho elegido).
// - `cargando` se deduce: hay clave y todavía no llegó el resultado de esa clave.
//   Así el efecto no llama setState de forma síncrona y nunca se muestran
//   datos de una consulta anterior (otro rancho, otro animal).
// - `recargar()` repite la consulta con la misma clave.
// `consultar` no se incluye en las dependencias a propósito: solo `clave` decide cuándo consultar.
export function useConsulta(clave, consultar) {
  const [version, setVersion] = useState(0)
  const [resultado, setResultado] = useState(null)
  const claveCompleta = clave === null ? null : `${clave}#${version}`

  useEffect(() => {
    if (claveCompleta === null) return
    let cancelado = false
    consultar()
      .then((datos) => {
        if (!cancelado) setResultado({ clave: claveCompleta, datos, error: null })
      })
      .catch((err) => {
        if (!cancelado) setResultado({ clave: claveCompleta, datos: null, error: err.message })
      })
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveCompleta])

  const recargar = useCallback(() => setVersion((v) => v + 1), [])

  const vigente = resultado?.clave === claveCompleta ? resultado : null
  return {
    datos: vigente?.datos ?? null,
    error: vigente?.error ?? null,
    cargando: claveCompleta !== null && vigente === null,
    recargar,
  }
}
