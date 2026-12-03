import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Animales from './pages/Animales.jsx'
import FichaAnimal from './pages/FichaAnimal.jsx'
import Login from './pages/Login.jsx'
import Ranchos from './pages/Ranchos.jsx'
import RegistrarOvinos from './pages/RegistrarOvinos.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/ranchos" element={<Ranchos />} />
        <Route path="/animales" element={<Animales />} />
        <Route path="/animales/:animalId" element={<FichaAnimal />} />
        <Route path="/ovinos/nuevo" element={<RegistrarOvinos />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Route>
    </Routes>
  )
}
