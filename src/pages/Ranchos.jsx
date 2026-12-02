import { Link } from 'react-router-dom'
import Tabla from '../components/Tabla.jsx'
import { useSesion } from '../sesion/contexto.js'

export default function Ranchos() {
  const { sesion, ranchos, ranchoActivo, cargandoRanchos, errorRanchos, setRanchoActivo } =
    useSesion()

  if (!sesion) {
    return (
      <section>
        <h1>Ranchos</h1>
        <p>
          Inicia sesión para ver tus ranchos. <Link to="/login">Ir a login</Link>
        </p>
      </section>
    )
  }

  return (
    <section>
      <h1>Ranchos</h1>
      {cargandoRanchos && <p>Cargando ranchos…</p>}
      {errorRanchos && (
        <p className="estado estado--error" role="alert">
          {errorRanchos}
        </p>
      )}
      {!cargandoRanchos && !errorRanchos && (
        <Tabla
          clavefila="id"
          vacio="No tienes ranchos asignados."
          datos={ranchos}
          columnas={[
            { clave: 'nombre', titulo: 'Rancho' },
            { clave: 'productor', titulo: 'Productor' },
            { clave: 'animales', titulo: 'Animales' },
            {
              clave: 'activo',
              titulo: 'Rancho activo',
              render: (fila) =>
                ranchoActivo?.id === fila.id ? (
                  <strong>Activo</strong>
                ) : (
                  <button
                    type="button"
                    className="boton-pequeno"
                    onClick={() => setRanchoActivo(fila.id)}
                  >
                    Usar este
                  </button>
                ),
            },
          ]}
        />
      )}
    </section>
  )
}
