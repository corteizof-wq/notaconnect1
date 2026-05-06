import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { ToastProvider } from './hooks/useToast'
import AuthPage from './pages/AuthPage'
import DashboardNotaire from './pages/DashboardNotaire'
import DashboardAgent from './pages/DashboardAgent'
import DashboardAdmin from './pages/DashboardAdmin'
import './styles/global.css'

function AppRouter() {
  const { user, profile, loading } = useAuth()
  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--ink)' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ width:44, height:44, background:'var(--gold)', borderRadius:11, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:"'Playfair Display',serif", fontSize:22, color:'var(--ink)', fontWeight:600, margin:'0 auto 16px' }}>N</div>
        <div className="spinner" style={{ margin:'0 auto' }} />
      </div>
    </div>
  )
  return (
    <Routes>
      <Route path="/login" element={!user ? <AuthPage /> : <Navigate to="/app" replace />} />
      <Route path="/app" element={
        !user ? <Navigate to="/login" replace /> :
        profile?.role === 'notaire' ? <DashboardNotaire /> :
        profile?.role === 'agent' ? <DashboardAgent /> :
        profile?.role === 'admin' ? <DashboardAdmin /> :
        <div style={{ padding:40, textAlign:'center' }}>
          <p style={{ fontFamily:"'Playfair Display',serif", fontSize:20, marginBottom:12 }}>Activation du compte en cours…</p>
          <button onClick={() => window.location.reload()} style={{ padding:'8px 16px', background:'var(--gold)', border:'none', borderRadius:8, cursor:'pointer' }}>Recharger</button>
        </div>
      } />
      <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRouter />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
