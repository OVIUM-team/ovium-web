import { crearAlmacen } from './almacenLocal.js'
import { guardarEnServidor, llamar } from './contextoRancho.js'

// Almacenaje de alimento por corral y sensores de agua. Los corrales y los sensores se guardan
// en la base de datos; todavía no hay sensores reales conectados, así que la lectura de agua de
// un sensor nuevo es simulada.
//
// Dietas de REFERENCIA, en kg de alimento "tal como se ofrece" por animal y por día.
// Se calcularon a partir de tablas de requerimientos de ovinos (NRC 1985/2007 vía extensión de
// Oregon State, Penn State y New Mexico State): el consumo de materia seca va de ~2.4 % del
// peso corporal en mantenimiento a ~4.8 % en lactancia con mellizos; el forraje trae ~85-90 %
// de materia seca. Son orientativas: un nutriólogo debe ajustarlas al rebaño.

export const ALIMENTOS = [
  { id: 'forraje', nombre: 'Forraje', ejemplo: 'heno, alfalfa, pastura, rastrojo', color: '#6b9b37', capacidadBase: 1000 },
  { id: 'concentrado', nombre: 'Concentrado', ejemplo: 'maíz, sorgo, pasta de soya, alimento comercial', color: '#d9a21b', capacidadBase: 500 },
  { id: 'mineral', nombre: 'Sal mineral', ejemplo: 'calcio, fósforo, sal y vitaminas A y E', color: '#4a8fb5', capacidadBase: 50 },
]

export const DIETAS = [
  {
    id: 'mantenimiento',
    nombre: 'Mantenimiento',
    descripcion: 'Adultos en reposo o secos. Casi todo forraje.',
    consumo: { forraje: 1.4, concentrado: 0, mineral: 0.01 },
  },
  {
    id: 'gestacion-temprana',
    nombre: 'Gestación temprana',
    descripcion: 'Primeros 3 meses de gestación. Buen forraje y poco grano.',
    consumo: { forraje: 1.5, concentrado: 0.1, mineral: 0.015 },
  },
  {
    id: 'gestacion-tardia',
    nombre: 'Gestación tardía',
    descripcion: 'Últimas 4–6 semanas: más energía y proteína (≈59–65 % TDN, 10.5–11.5 % PC).',
    consumo: { forraje: 1.7, concentrado: 0.4, mineral: 0.02 },
  },
  {
    id: 'lactancia',
    nombre: 'Lactancia',
    descripcion: 'Borregas criando: la etapa que más consume, sobre todo con mellizos.',
    consumo: { forraje: 2.0, concentrado: 0.6, mineral: 0.025 },
  },
  {
    id: 'engorda',
    nombre: 'Corderos en engorda',
    descripcion: 'Corderos de 25–40 kg: mucho concentrado y algo de forraje fibroso.',
    consumo: { forraje: 0.4, concentrado: 1.0, mineral: 0.01 },
  },
]

export function dietaPorId(id) {
  return DIETAS.find((d) => d.id === id) ?? DIETAS[0]
}

// Datos de un corral nuevo; el servidor le pone el id.
function corralBase(numero) {
  return {
    nombre: `Corral ${numero}`,
    animales: 10,
    dieta: 'mantenimiento',
    alimentos: Object.fromEntries(
      ALIMENTOS.map((a) => [a.id, { kg: Math.round(a.capacidadBase * 0.6), capacidad: a.capacidadBase }]),
    ),
  }
}

const inicial = { corrales: [], sensores: [] }

export const almacenAlimento = crearAlmacen('ovium.almacenaje', inicial, { persistir: false })

// El corral cambia en pantalla al instante; al servidor se manda una sola vez, un momento después
// de la última modificación (para no mandar una petición por cada tecla o movimiento del control).
const ESPERA_GUARDADO_MS = 700
const pendientes = new Map()

function cuerpoDeCorral(corral) {
  const nombre = corral.nombre.trim()
  if (!nombre) return null // todavía lo están escribiendo
  const alimento = (id) => ({
    kg: Math.max(0, Number(corral.alimentos[id].kg) || 0),
    capacidad: Math.max(1, Number(corral.alimentos[id].capacidad) || 1),
  })
  return {
    nombre,
    animales: Math.max(0, Math.floor(Number(corral.animales) || 0)),
    dieta: corral.dieta,
    alimentos: Object.fromEntries(ALIMENTOS.map((a) => [a.id, alimento(a.id)])),
  }
}

export function actualizarCorral(id, cambio) {
  almacenAlimento.actualizar((estado) => ({
    ...estado,
    corrales: estado.corrales.map((c) => (c.id === id ? cambio(c) : c)),
  }))
  clearTimeout(pendientes.get(id))
  pendientes.set(
    id,
    setTimeout(() => {
      pendientes.delete(id)
      const corral = almacenAlimento.obtener().corrales.find((c) => c.id === id)
      const cuerpo = corral && cuerpoDeCorral(corral)
      if (cuerpo) guardarEnServidor('guardar el corral', () => llamar('put', `/corrales/${id}`, cuerpo))
    }, ESPERA_GUARDADO_MS),
  )
}

export async function agregarCorral() {
  const numero = siguienteNumero(almacenAlimento.obtener().corrales)
  const creado = await guardarEnServidor('agregar el corral', () =>
    llamar('post', '/corrales', corralBase(numero)),
  )
  if (creado) almacenAlimento.actualizar((estado) => ({ ...estado, corrales: [...estado.corrales, creado] }))
}

function siguienteNumero(corrales) {
  const numeros = corrales.map((c) => Number(c.nombre.replace(/\D/g, '')) || 0)
  return Math.max(0, ...numeros) + 1
}

export function quitarCorral(id) {
  clearTimeout(pendientes.get(id))
  pendientes.delete(id)
  almacenAlimento.actualizar((estado) => ({
    ...estado,
    corrales: estado.corrales.filter((c) => c.id !== id),
  }))
  return guardarEnServidor('quitar el corral', () => llamar('delete', `/corrales/${id}`))
}

// Sin sensor real, la lectura de un sensor nuevo se simula entre 25 % y 95 % del depósito.
export async function agregarSensor({ nombre, corral }) {
  const capacidad = 200
  const litros = Math.round(capacidad * (0.25 + Math.random() * 0.7))
  const creado = await guardarEnServidor('agregar el sensor', () =>
    llamar('post', '/sensores-agua', { nombre: nombre.trim(), corral, litros, capacidad }),
  )
  if (creado) almacenAlimento.actualizar((estado) => ({ ...estado, sensores: [...estado.sensores, creado] }))
}

export function quitarSensor(id) {
  almacenAlimento.actualizar((estado) => ({
    ...estado,
    sensores: estado.sensores.filter((s) => s.id !== id),
  }))
  return guardarEnServidor('quitar el sensor', () => llamar('delete', `/sensores-agua/${id}`))
}

// Nivel 0..1 del depósito (acotado).
export function nivel(kg, capacidad) {
  if (!capacidad || capacidad <= 0) return 0
  return Math.min(1, Math.max(0, kg / capacidad))
}

export function claseNivel(valor) {
  if (valor < 0.2) return 'nivel--bajo'
  if (valor < 0.5) return 'nivel--medio'
  return 'nivel--alto'
}

// Días que alcanza el alimento con el consumo de la dieta del corral. null si no se consume.
export function diasQueAlcanza(corral, alimentoId) {
  const porDia = corral.animales * dietaPorId(corral.dieta).consumo[alimentoId]
  if (!(porDia > 0)) return null
  return corral.alimentos[alimentoId].kg / porDia
}
