import { useSesion } from '../sesion/contexto.js'

// Selector de rancho activo. Se muestra en la barra superior mientras hay sesión.
export default function SelectorRancho() {
  const { ranchos, ranchoActivo, setRanchoActivo, cargandoRanchos } = useSesion()

  return (
    <label className="selector-rancho">
      <span>Rancho</span>
      <select
        value={ranchoActivo ? String(ranchoActivo.id) : ''}
        onChange={(evento) => setRanchoActivo(evento.target.value)}
        disabled={cargandoRanchos || ranchos.length === 0}
      >
        {ranchos.length === 0 && <option value="">{cargandoRanchos ? 'Cargando…' : 'Sin ranchos'}</option>}
        {ranchos.map((rancho) => (
          <option key={rancho.id} value={String(rancho.id)}>
            {rancho.nombre}
          </option>
        ))}
      </select>
    </label>
  )
}
