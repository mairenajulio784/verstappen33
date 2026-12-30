import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ConfigProvider } from './context/ConfigContext'
import { CarritoProvider } from './context/CartContext'
import Layout, { MasPage } from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import ProductosPage from './pages/ProductosPage'
import ProductoFormPage from './pages/ProductoFormPage'
import EscanearPage from './pages/EscanearPage'
import NuevaVentaPage from './pages/NuevaVentaPage'
import TicketPage from './pages/TicketPage'
import VentasPage from './pages/VentasPage'
import InventarioPage from './pages/InventarioPage'
import ReportesPage from './pages/ReportesPage'
import ConfiguracionPage from './pages/ConfiguracionPage'

export default function App() {
  return (
    <AuthProvider>
      <ConfigProvider>
        <CarritoProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<Layout />}>
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/vender"
                  element={
                    <ProtectedRoute>
                      <NuevaVentaPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/escanear"
                  element={
                    <ProtectedRoute>
                      <EscanearPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/productos"
                  element={
                    <ProtectedRoute>
                      <ProductosPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/productos/nuevo"
                  element={
                    <ProtectedRoute soloAdmin>
                      <ProductoFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/productos/:id"
                  element={
                    <ProtectedRoute soloAdmin>
                      <ProductoFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/ventas"
                  element={
                    <ProtectedRoute>
                      <VentasPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/ventas/:id"
                  element={
                    <ProtectedRoute>
                      <TicketPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/inventario"
                  element={
                    <ProtectedRoute>
                      <InventarioPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reportes"
                  element={
                    <ProtectedRoute soloAdmin>
                      <ReportesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/configuracion"
                  element={
                    <ProtectedRoute soloAdmin>
                      <ConfiguracionPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/mas"
                  element={
                    <ProtectedRoute>
                      <MasPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </CarritoProvider>
      </ConfigProvider>
    </AuthProvider>
  )
}
