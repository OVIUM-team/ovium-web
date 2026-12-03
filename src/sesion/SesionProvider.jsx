import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { alVencerSesion } from '../api.js'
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
  const navigate = useNavigate()
  const [sesion, setSesion] = useState(leerSesion)
  const tokenActual = useRef(null)

  useEffect(() => {
    guardarSesion(sesion)
    tokenActual.current = sesion?.token ?? null
  }, [sesion])

  // El token dura 30 minutos. Si la API responde 401 a una petición con token, la sesión
  // venció: se cierra y se manda al login. Se ignoran los 401 de un token que ya no es el
  // actual (peticiones viejas) y los repetidos cuando varias peticiones fallan a la vez.
  useEffect(
    () =>
      alVencerSesion((token) => {
        if (token !== tokenActual.current) return
        tokenActual.current = null
        setSesion(null)
        navigate('/login', { replace: true, state: { sesionVencida: true } })
      }),
    [navigate],
  )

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

  // Salir cierra la sesión y lleva al login, que es lo único que se ve sin sesión.
  const cerrarSesion = useCallback(() => {
    setSesion(null)
    navigate('/login', { replace: true })
  }, [navigate])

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
