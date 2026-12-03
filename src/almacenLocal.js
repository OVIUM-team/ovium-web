import { useSyncExternalStore } from 'react'

// Almacén pequeño que React puede observar. Se usa con useAlmacen(almacen) y se cambia con
// almacen.actualizar((actual) => nuevo).
// Con `persistir: false` (el caso de los datos del rancho) vive solo en memoria: la fuente de
// verdad es la base de datos y lo llena SincronizarDatos desde la API. Con `persistir: true`
// (por defecto) se guarda también en localStorage de este navegador.
export function crearAlmacen(clave, inicial, { persistir = true } = {}) {
  const oyentes = new Set()

  function leer() {
    if (!persistir) return inicial
    try {
      const texto = localStorage.getItem(clave)
      return texto ? JSON.parse(texto) : inicial
    } catch {
      return inicial
    }
  }

  let actual = leer()

  return {
    obtener: () => actual,
    suscribir(oyente) {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    actualizar(cambio) {
      actual = cambio(actual)
      if (persistir) {
        try {
          localStorage.setItem(clave, JSON.stringify(actual))
        } catch {
          // Sin localStorage (modo privado) los datos duran mientras la página esté abierta.
        }
      }
      oyentes.forEach((oyente) => oyente())
    },
  }
}

export function useAlmacen(almacen) {
  return useSyncExternalStore(almacen.suscribir, almacen.obtener)
}

let contadorId = 0
export function nuevoId() {
  contadorId += 1
  return `${Date.now().toString(36)}-${contadorId}`
}
