import { useEffect } from 'react'
import { useAhora } from '../ahora.js'
import { useAlmacen } from '../almacenLocal.js'
import {
  almacenRecordatorios,
  marcarHecho,
  notificarNavegador,
  posponer,
  prepararAudio,
  revisarVencidos,
  sonarAlarma,
} from '../recordatorios.js'

// Se monta una vez en Layout (con sesión iniciada): revisa cada segundo si algún recordatorio
// venció, lo marca como "sonando", suena y muestra el aviso encima de cualquier pantalla.
export default function MotorRecordatorios() {
  const ahora = useAhora()
  const lista = useAlmacen(almacenRecordatorios)
  const sonando = lista.filter((r) => r.estado === 'sonando')
  const haySonando = sonando.length > 0

  useEffect(() => {
    for (const recordatorio of revisarVencidos(ahora)) notificarNavegador(recordatorio)
  }, [ahora])

  // Tras recargar, el navegador no deja sonar hasta que el usuario toque la página.
  useEffect(() => {
    const eventos = ['pointerdown', 'keydown']
    const preparar = () => {
      prepararAudio()
      eventos.forEach((e) => window.removeEventListener(e, preparar))
    }
    eventos.forEach((e) => window.addEventListener(e, preparar))
    return () => eventos.forEach((e) => window.removeEventListener(e, preparar))
  }, [])

  useEffect(() => {
    if (!haySonando) return
    sonarAlarma()
    const intervalo = setInterval(sonarAlarma, 2000)
    return () => clearInterval(intervalo)
  }, [haySonando])

  if (!haySonando) return null

  return (
    <div className="aviso-recordatorio" role="alertdialog" aria-label="Recordatorio">
      <div className="aviso-recordatorio__caja">
        <h2>⏰ Recordatorio</h2>
        <ul>
          {sonando.map((r) => (
            <li key={r.id}>
              <p className="aviso-recordatorio__texto">{r.texto}</p>
              <div className="acciones">
                <button type="button" className="boton" onClick={() => marcarHecho(r.id)}>
                  Listo
                </button>
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={() => posponer(r.id, 5)}
                >
                  Posponer 5 min
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
