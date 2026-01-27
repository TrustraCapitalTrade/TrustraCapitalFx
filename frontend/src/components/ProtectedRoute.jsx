import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import Spinner from '@/components/Spinner'

export default function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) return <Spinner fullScreen />

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />
}
