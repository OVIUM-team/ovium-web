import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import RedirigirInicio from './components/RedirigirInicio.jsx'
import Almacenaje from './pages/Almacenaje.jsx'
import Animales from './pages/Animales.jsx'
import CalendarioSalud from './pages/CalendarioSalud.jsx'
import FichaAnimal from './pages/FichaAnimal.jsx'
import LeerChip from './pages/LeerChip.jsx'
import Login from './pages/Login.jsx'
import Ranchos from './pages/Ranchos.jsx'
import Resumen from './pages/Resumen.jsx'
import Recordatorios from './pages/Recordatorios.jsx'
import RegistrarOvinos from './pages/RegistrarOvinos.jsx'
import Ubicacion from './pages/Ubicacion.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<RedirigirInicio />} />
        <Route path="/login" element={<Login />} />
        <Route path="/resumen" element={<Resumen />} />
        <Route path="/ranchos" element={<Ranchos />} />
        <Route path="/animales" element={<Animales />} />
        <Route path="/animales/:animalId" element={<FichaAnimal />} />
        <Route path="/ovinos/nuevo" element={<RegistrarOvinos />} />
        <Route path="/salud" element={<CalendarioSalud />} />
        <Route path="/chip" element={<LeerChip />} />
        <Route path="/recordatorios" element={<Recordatorios />} />
        <Route path="/ubicacion" element={<Ubicacion />} />
        <Route path="/almacenaje" element={<Almacenaje />} />
        <Route path="*" element={<RedirigirInicio />} />
      </Route>
    </Routes>
  )
}
