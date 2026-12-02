import { useCallback, useEffect, useMemo, useState } from 'react'
import { obtenerRanchos, ranchosDelUsuario } from '../ranchos.js'
import { useConsulta } from '../useConsulta.js'
import { SesionContext } from './contexto.js'

const SIN_RANCHOS = []

// Guarda la sesión en localStorage para no pedir login en cada recarga.
// Es una comodidad del navegador; la API sigue validando el token.
const CLAVE = 'ovium.sesion'

function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE))
  } catch {
    return null
  }
}

function guardarSesion(sesion) {
  try {
    if (sesion) localStorage.setItem(CLAVE, JSON.stringify(sesion))
    else localStorage.removeItem(CLAVE)
  } catch {
    // Sin localStorage (modo privado, etc.) la sesión solo dura mientras la página esté abierta.
  }
}

export function SesionProvider({ children }) {
  const [sesion, setSesion] = useState(leerSesion)

  useEffect(() => {
    guardarSesion(sesion)
  }, [sesion])

  // Los ranchos dependen del token: cambiar de rancho activo no vuelve a pedirlos.
  const {
    datos: todosLosRanchos,
    cargando: cargandoRanchos,
    error: errorRanchos,
    recargar: recargarRanchos,
  } = useConsulta(sesion ? sesion.token : null, () => obtenerRanchos(sesion.token))

  const ranchos = useMemo(
    () => (todosLosRanchos ? ranchosDelUsuario(todosLosRanchos, sesion.usuario) : SIN_RANCHOS),
    [todosLosRanchos, sesion],
  )

  const iniciarSesion = useCallback(({ token, usuario }) => {
    setSesion({ token, usuario, ranchoActivoId: null })
  }, [])

  const cerrarSesion = useCallback(() => {
    setSesion(null)
  }, [])

  const setRanchoActivo = useCallback((id) => {
    setSesion((actual) => (actual ? { ...actual, ranchoActivoId: String(id) } : actual))
  }, [])

  const valor = useMemo(() => {
    // Si no hay rancho elegido (o ya no existe), se usa el primero de la lista.
    const ranchoActivo =
      ranchos.find((r) => String(r.id) === String(sesion?.ranchoActivoId)) ?? ranchos[0] ?? null
    return {
      sesion,
      usuario: sesion?.usuario ?? null,
      ranchos,
      ranchoActivo,
      cargandoRanchos,
      errorRanchos,
      iniciarSesion,
      cerrarSesion,
      setRanchoActivo,
      recargarRanchos,
    }
  }, [sesion, ranchos, cargandoRanchos, errorRanchos, iniciarSesion, cerrarSesion, setRanchoActivo, recargarRanchos])

  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>
}
