import api from './api.js'
import { crearAlmacen } from './almacenLocal.js'

// Puente entre los módulos de datos (salud, recordatorios, corrales…) y la API del rancho activo.
// SincronizarDatos fija aquí la sesión y el rancho; los módulos solo llaman a `llamar`.

let contexto = { token: null, ranchoId: null }

export function fijarContexto(token, ranchoId) {
  contexto = { token: token ?? null, ranchoId: ranchoId ?? null }
}

// llamar('post', '/corrales', cuerpo) -> POST /ranchos/{id}/corrales con el token de la sesión.
export function llamar(metodo, ruta, cuerpo) {
  const { token, ranchoId } = contexto
  if (!token || !ranchoId) return Promise.reject(new Error('Inicia sesión y elige un rancho.'))
  const opciones = { headers: { Authorization: `Bearer ${token}` } }
  const url = `/ranchos/${ranchoId}${ruta}`
  return cuerpo === undefined ? api[metodo](url, opciones) : api[metodo](url, cuerpo, opciones)
}

// Mensaje de error que ve la persona (Layout lo muestra arriba hasta que lo cierre).
export const almacenAviso = crearAlmacen('ovium.aviso', null, { persistir: false })

export function avisarError(texto) {
  almacenAviso.actualizar(() => texto)
}

export function cerrarAviso() {
  almacenAviso.actualizar(() => null)
}

function detalle(error) {
  const texto = error?.data?.detail
  if (typeof texto === 'string') return texto
  if (error?.name === 'ApiError') return `La API respondió con error ${error.status}.`
  return error?.message || 'Revisa tu conexión.'
}

// Si el servidor rechaza un cambio, los datos del portal se vuelven a pedir para no mostrar algo
// que no quedó guardado. SincronizarDatos registra aquí cómo recargar.
let recargar = null

export function registrarRecarga(funcion) {
  recargar = funcion
  return () => {
    if (recargar === funcion) recargar = null
  }
}

// Ejecuta `accion` (una llamada a la API). Si falla, avisa, recarga y devuelve undefined.
export async function guardarEnServidor(descripcion, accion) {
  try {
    return await accion()
  } catch (error) {
    avisarError(`No se pudo ${descripcion}. ${detalle(error)}`)
    recargar?.()
    return undefined
  }
}
