import api from './api.js'

// Contrato real de la API (ovium-backend, /ranchos/{id}/animales):
//   GET .../animales                   -> [{ id, sexo, raza_id, estado, fecha_nacimiento }]
//   GET .../animales/{animal_id}       -> { madre_id, padre_id, identificadores, madre, padre, ... }
//   GET .../animales/{animal_id}/baja  -> { fecha, motivo, ... } (404 si el animal no tiene baja)
// La lista no trae padres, así que se pide el detalle de cada animal y de ahí salen las crías.
// Es suficiente para el prototipo; con muchos animales conviene un filtro madre_id/padre_id en la API.

// La API guarda el sexo como texto libre y hoy devuelve "hembra" y "macho".
// En la interfaz se trabaja con H = hembra y M = macho; esta función normaliza el valor
// (acepta "hembra", "macho", "H" y "M", sin importar mayúsculas). Otros valores se dejan igual.
export function normalizarSexo(sexo) {
  const valor = String(sexo ?? '').trim().toLowerCase()
  if (valor === 'hembra' || valor === 'h') return 'H'
  if (valor === 'macho' || valor === 'm') return 'M'
  return sexo
}

export function etiquetaSexo(sexo) {
  if (sexo === 'H') return 'Hembra'
  if (sexo === 'M') return 'Macho'
  return sexo ?? '—'
}

const ORDEN_IDENTIFICADORES = ['arete', 'SINIIGA', 'folio', 'folio UNO']

// Muestra el identificador oficial primero (arete o SINIIGA), luego folio.
export function etiquetaIdentificador(animal) {
  const principal = [...animal.identificadores].sort(
    (a, b) => ORDEN_IDENTIFICADORES.indexOf(a.tipo) - ORDEN_IDENTIFICADORES.indexOf(b.tipo),
  )[0]
  return principal ? `${principal.tipo} ${principal.valor}` : 'Sin identificador'
}

// La API todavía no tiene un endpoint de razas (solo guarda raza_id). Mientras tanto, estas son las
// razas que carga el seed de ovium-backend: sus ids son fijos (uuid5), así que valen en cualquier
// base sembrada con él. Una raza que no esté aquí se muestra con un fragmento de su id.
const RAZAS_CONOCIDAS = {
  'eadf6aed-76cc-5c3e-873b-2a08cd8806fc': 'Pelibuey',
  'b860176f-f58a-5ec4-977f-1d7fd1c9b971': 'Dorper',
  '435b2adb-e343-586f-a2ca-ff7a598f3db3': 'Katahdin',
  '93e06da6-71a0-534f-93cb-1e449b96137e': 'Suffolk',
  'bef5f109-0e53-5623-ae6e-175dff7e4faa': 'Rambouillet',
  '24a86f40-92a2-542a-8db0-3383481ee4ed': 'Cruza',
}

export function etiquetaRaza(razaId) {
  if (!razaId) return 'Sin raza'
  return RAZAS_CONOCIDAS[razaId] ?? `Raza …${razaId.slice(-4)}`
}

// Devuelve todos los animales del rancho (activos y dados de baja), ya con padres y crías calculados.
export async function obtenerAnimales(token, rancho_id) {
  const encabezados = { Authorization: `Bearer ${token}` }
  const base = `/ranchos/${rancho_id}/animales`
  const lista = await api.get(base, { headers: encabezados })

  const detalles = await Promise.allSettled(
    lista.map((animal) => api.get(`${base}/${animal.id}`, { headers: encabezados })),
  )

  const animales = lista.map((animal, indice) => {
    const detalle = detalles[indice].status === 'fulfilled' ? detalles[indice].value : null
    return {
      id: animal.id,
      sexo: normalizarSexo(animal.sexo),
      razaId: animal.raza_id,
      estado: animal.estado,
      etapaVida: detalle?.etapa_vida ?? null,
      estadoReproductivo: detalle?.estado_reproductivo ?? null,
      fechaNacimiento: animal.fecha_nacimiento,
      madreId: detalle?.madre_id ?? null,
      padreId: detalle?.padre_id ?? null,
      identificadores: detalle?.identificadores ?? [],
      detalleOk: detalle !== null,
      crias: [],
      tipo: '',
    }
  })

  for (const animal of animales) {
    animal.crias = animales
      .filter((otro) => otro.madreId === animal.id || otro.padreId === animal.id)
      .map((otro) => otro.id)

    if (!animal.detalleOk) animal.tipo = 'Sin datos'
    else if (animal.madreId || animal.padreId) animal.tipo = 'Cría'
    else if (animal.sexo === 'M') animal.tipo = 'Semental'
    else animal.tipo = etiquetaSexo(animal.sexo)
  }

  return animales
}

// Baja del animal, o null si no tiene (la API responde 404 en ese caso).
export async function obtenerBaja(token, rancho_id, animal_id) {
  try {
    return await api.get(`/ranchos/${rancho_id}/animales/${animal_id}/baja`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch (error) {
    if (error.status === 404) return null
    throw error
  }
}

export const TIPOS_PESAJE = {
  nacimiento: 'Nacimiento',
  destete: 'Destete',
  '120_d': '120 días',
  '150_d': '150 días',
  evaluacion: 'Evaluación',
}

// Pesajes del animal, del más antiguo al más reciente: [{ fecha, tipo, peso (kg), gdp_kg_dia }].
// Si la API no los entrega devuelve null (así la ficha se muestra igual).
export async function obtenerPesajes(token, rancho_id, animal_id) {
  try {
    const respuesta = await api.get(`/ranchos/${rancho_id}/animales/${animal_id}/pesajes`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    return mapearPesajes(respuesta.pesajes)
  } catch {
    return null
  }
}

function mapearPesajes(lista) {
  return lista.map((p) => ({
    fecha: p.fecha,
    tipo: p.tipo,
    peso: Number(p.peso),
    gdp: p.gdp_kg_dia == null ? null : Number(p.gdp_kg_dia),
  }))
}

// Consulta pública de UN animal por su código (arete, SINIIGA, folio o número de chip), sin sesión:
// GET /publico/animales/{codigo}. Solo trae datos de registro. Devuelve lo que necesita
// TarjetaAnimal: { animal, animales (los papás, para mostrarlos), pesajes, rancho }.
// Lanza ApiError: 404 no existe, 409 el código coincide con varios, 429 demasiadas consultas.
export async function buscarAnimalPublico(codigo) {
  // El servidor ignora guiones y espacios; se mandan solo letras y números para que la ruta sea segura.
  const d = await api.get(`/publico/animales/${encodeURIComponent(codigo.toUpperCase().replace(/[^A-Z0-9]/g, ''))}`)
  const sexo = normalizarSexo(d.sexo)
  const papa = (id, datos) => (datos ? { id, identificadores: datos.identificadores } : null)
  const madre = papa('madre', d.madre)
  const padre = papa('padre', d.padre)
  return {
    animal: {
      id: d.id,
      sexo,
      razaId: null,
      razaNombre: d.raza,
      estado: d.estado,
      estadoReproductivo: d.estado_reproductivo,
      fechaNacimiento: d.fecha_nacimiento,
      madreId: madre?.id ?? null,
      padreId: padre?.id ?? null,
      identificadores: d.identificadores,
      crias: [],
      criasTotal: d.crias,
      baja: d.baja,
      tipo: etiquetaSexo(sexo),
    },
    animales: [madre, padre].filter(Boolean),
    pesajes: mapearPesajes(d.pesajes),
    rancho: d.rancho,
  }
}

// Pesajes de todos los animales que siguen en el rancho: { [animalId]: pesaje[] | null }.
export async function obtenerPesajesDelRancho(token, rancho_id, animales) {
  const vivos = animales.filter((a) => a.estado !== 'baja')
  const listas = await Promise.all(vivos.map((a) => obtenerPesajes(token, rancho_id, a.id)))
  return Object.fromEntries(vivos.map((a, i) => [a.id, listas[i]]))
}

// Peso al nacer (el pesaje de tipo "nacimiento") y peso actual (el más reciente), en kg.
export function resumenPesos(pesajes) {
  if (!pesajes?.length) return { alNacer: null, actual: null }
  const alNacer = pesajes.find((p) => p.tipo === 'nacimiento') ?? null
  const actual = [...pesajes].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1)
  return { alNacer, actual }
}
