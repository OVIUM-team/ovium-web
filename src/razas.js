// Catálogo de razas que carga el backend (`python -m app.seed --demo`).
// Los IDs son fijos: el seed los genera con uuid5 a partir del nombre, así que son
// los mismos en Docker local y en AWS.
// Pendiente: cuando exista GET /razas en la API, leerlas de ahí en vez de este arreglo.
export const RAZAS = [
  { id: 'eadf6aed-76cc-5c3e-873b-2a08cd8806fc', nombre: 'Pelibuey' },
  { id: 'b860176f-f58a-5ec4-977f-1d7fd1c9b971', nombre: 'Dorper' },
  { id: '435b2adb-e343-586f-a2ca-ff7a598f3db3', nombre: 'Katahdin' },
  { id: '93e06da6-71a0-534f-93cb-1e449b96137e', nombre: 'Suffolk' },
  { id: 'bef5f109-0e53-5623-ae6e-175dff7e4faa', nombre: 'Rambouillet' },
  { id: '24a86f40-92a2-542a-8db0-3383481ee4ed', nombre: 'Cruza' },
]

const NOMBRES = new Map(RAZAS.map((raza) => [raza.id, raza.nombre]))

export function nombreRaza(razaId) {
  if (!razaId) return null
  return NOMBRES.get(String(razaId).toLowerCase()) ?? null
}
