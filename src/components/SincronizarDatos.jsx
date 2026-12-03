import { useEffect } from 'react'
import { avisarError, fijarContexto, registrarRecarga } from '../contextoRancho.js'
import { aplicarDatosRancho, cargarDatosRancho, vaciarDatosRancho } from '../datosRancho.js'
import { useSesion } from '../sesion/contexto.js'
import { useConsulta } from '../useConsulta.js'

// No pinta nada. Con sesión y rancho elegido: le dice a los módulos de datos qué sesión y rancho
// usar y baja de la API (base de datos) la salud, los recordatorios, los intervalos, los corrales,
// los sensores y los aretes GPS. Al cambiar de rancho o cerrar sesión vacía lo que había.
export default function SincronizarDatos() {
  const { sesion, ranchoActivo } = useSesion()
  const token = sesion?.token ?? null
  const ranchoId = ranchoActivo?.id ?? null

  const { datos, error, recargar } = useConsulta(
    token && ranchoId ? `datos|${token}|${ranchoId}` : null,
    () => {
      fijarContexto(token, ranchoId)
      return cargarDatosRancho()
    },
  )

  useEffect(() => {
    fijarContexto(token, ranchoId)
  }, [token, ranchoId])

  useEffect(() => registrarRecarga(recargar), [recargar])

  useEffect(() => {
    vaciarDatosRancho()
  }, [token, ranchoId])

  useEffect(() => {
    if (datos) aplicarDatosRancho(datos)
  }, [datos])

  useEffect(() => {
    if (error) avisarError(`No se pudieron cargar los datos del rancho. ${error}`)
  }, [error])

  return null
}
