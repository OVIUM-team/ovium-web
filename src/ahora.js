import { useSyncExternalStore } from 'react'

// Reloj de 1 segundo compartido: useAhora() devuelve la hora actual (ms) y se refresca
// cada segundo mientras haya algún componente que lo use.
let ahora = Date.now()
let intervalo = null
const oyentes = new Set()

function suscribir(oyente) {
  oyentes.add(oyente)
  ahora = Date.now()
  if (!intervalo) {
    intervalo = setInterval(() => {
      ahora = Date.now()
      oyentes.forEach((f) => f())
    }, 1000)
  }
  return () => {
    oyentes.delete(oyente)
    if (!oyentes.size) {
      clearInterval(intervalo)
      intervalo = null
    }
  }
}

export function useAhora() {
  return useSyncExternalStore(suscribir, () => ahora)
}
