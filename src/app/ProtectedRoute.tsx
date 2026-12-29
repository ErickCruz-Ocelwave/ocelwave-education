import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './providers/AuthProvider';

export function ProtectedRoute() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <div className="route-status" role="status">Comprobando sesión…</div>;
  }

  return status === 'authenticated' ? <Outlet /> : <Navigate to="/login" replace />;
}
