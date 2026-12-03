import { crearAlmacen } from './almacenLocal.js'
import { guardarEnServidor, llamar } from './contextoRancho.js'

// Recordatorios del usuario (alimentar, vacunar, lo que quiera). Se guardan en la base de datos
// (son personales: cada usuario ve los suyos). Pero SOLO suenan mientras el portal esté abierto
// en una pestaña: no hay servidor que avise.
//
// Cada uno: { id, texto, venceEn (ms), estado: 'pendiente' | 'sonando' | 'hecho', tipo, creadoEn }

export const TEMPORIZADORES = [
  { minutos: 1, texto: '1 minuto' },
  { minutos: 2, texto: '2 minutos' },
  { minutos: 3, texto: '3 minutos' },
  { minutos: 4, texto: '4 minutos' },
  { minutos: 5, texto: '5 minutos' },
  { minutos: 10, texto: '10 minutos' },
  { minutos: 15, texto: '15 minutos' },
  { minutos: 30, texto: '30 minutos' },
  { minutos: 60, texto: '1 hora' },
]

export const almacenRecordatorios = crearAlmacen('ovium.recordatorios', [], { persistir: false })

// La API manda las fechas como texto ISO en UTC; en el portal se trabaja con milisegundos.
export function recordatorioDeApi(r) {
  return {
    id: r.id,
    texto: r.texto,
    venceEn: Date.parse(r.vence_en),
    estado: r.estado,
    tipo: r.tipo,
    creadoEn: Date.parse(r.creado_en),
  }
}

export function crearTemporizador(texto, minutos, ahora = Date.now()) {
  return agregar({ texto, venceEn: ahora + minutos * 60_000, tipo: `Temporizador de ${minutos} min` })
}

// `fechaHora` viene de <input type="datetime-local"> (hora local, "AAAA-MM-DDTHH:MM") o ya como ISO.
export function crearParaFecha(texto, fechaHora) {
  return agregar({ texto, venceEn: new Date(fechaHora).getTime(), tipo: 'Fecha y hora' })
}

async function agregar({ texto, venceEn, tipo }) {
  const creado = await guardarEnServidor('guardar el recordatorio', () =>
    llamar('post', '/recordatorios', { texto: texto.trim(), vence_en: new Date(venceEn).toISOString(), tipo }),
  )
  if (creado) almacenRecordatorios.actualizar((lista) => [...lista, recordatorioDeApi(creado)])
}

export function eliminarRecordatorio(id) {
  almacenRecordatorios.actualizar((lista) => lista.filter((r) => r.id !== id))
  return guardarEnServidor('borrar el recordatorio', () => llamar('delete', `/recordatorios/${id}`))
}

export function marcarHecho(id) {
  almacenRecordatorios.actualizar((lista) =>
    lista.map((r) => (r.id === id ? { ...r, estado: 'hecho' } : r)),
  )
  return guardarEnServidor('guardar el recordatorio', () =>
    llamar('patch', `/recordatorios/${id}`, { estado: 'hecho' }),
  )
}

export function posponer(id, minutos = 5, ahora = Date.now()) {
  const venceEn = ahora + minutos * 60_000
  almacenRecordatorios.actualizar((lista) =>
    lista.map((r) => (r.id === id ? { ...r, estado: 'pendiente', venceEn } : r)),
  )
  return guardarEnServidor('posponer el recordatorio', () =>
    llamar('patch', `/recordatorios/${id}`, { estado: 'pendiente', vence_en: new Date(venceEn).toISOString() }),
  )
}

// Pasa a 'sonando' los pendientes que ya vencieron. Devuelve los que sonaron ahora.
// El cambio también se manda al servidor, pero sin avisar si falla: es un detalle que el siguiente
// guardado corrige y esta función corre cada segundo.
export function revisarVencidos(ahora = Date.now()) {
  const vencidos = almacenRecordatorios
    .obtener()
    .filter((r) => r.estado === 'pendiente' && r.venceEn <= ahora)
  if (!vencidos.length) return []
  const ids = new Set(vencidos.map((r) => r.id))
  almacenRecordatorios.actualizar((lista) =>
    lista.map((r) => (ids.has(r.id) ? { ...r, estado: 'sonando' } : r)),
  )
  for (const { id } of vencidos) llamar('patch', `/recordatorios/${id}`, { estado: 'sonando' }).catch(() => {})
  return vencidos
}

// "mm:ss" o "h:mm:ss" que falta para `venceEn`.
export function formatearFalta(venceEn, ahora) {
  const total = Math.max(0, Math.ceil((venceEn - ahora) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const dos = (n) => String(n).padStart(2, '0')
  if (h >= 24) return `${Math.floor(h / 24)} d ${h % 24} h`
  return h ? `${h}:${dos(m)}:${dos(s)}` : `${dos(m)}:${dos(s)}`
}

export function formatearFecha(ms) {
  return new Date(ms).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
}

// --- Sonido y notificación del navegador -------------------------------------------------
let contextoAudio = null

// Hay que llamarla desde una interacción del usuario: los navegadores no dejan sonar sin eso.
export function prepararAudio() {
  try {
    contextoAudio ??= new (window.AudioContext || window.webkitAudioContext)()
    contextoAudio.resume?.()
  } catch {
    // Sin audio disponible: el aviso en pantalla sigue funcionando.
  }
}

// Al crear un recordatorio: deja listo el audio y pide permiso para notificar.
export function prepararAvisos() {
  prepararAudio()
  try {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  } catch {
    // Algunos navegadores no permiten notificaciones.
  }
}

export function sonarAlarma() {
  if (!contextoAudio) return
  try {
    const t0 = contextoAudio.currentTime
    for (let i = 0; i < 3; i += 1) {
      const osc = contextoAudio.createOscillator()
      const ganancia = contextoAudio.createGain()
      osc.type = 'sine'
      osc.frequency.value = i % 2 ? 660 : 880
      ganancia.gain.setValueAtTime(0.0001, t0 + i * 0.22)
      ganancia.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.22 + 0.02)
      ganancia.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.22 + 0.2)
      osc.connect(ganancia).connect(contextoAudio.destination)
      osc.start(t0 + i * 0.22)
      osc.stop(t0 + i * 0.22 + 0.21)
    }
  } catch {
    // Ignorar: no es crítico.
  }
}

export function notificarNavegador(recordatorio) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Recordatorio Ovium', { body: recordatorio.texto })
    }
  } catch {
    // Ignorar.
  }
}
