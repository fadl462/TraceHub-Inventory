import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner, Button } from './ui';
import SetPasswordScreen from '../pages/SetPasswordScreen';

export default function ProtectedRoute({ children, roles }) {
  const { user, loading, authError, refresh } = useAuth();
  const location = useLocation();

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner size={32} /></div>;

  if (!user && authError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface p-6">
        <div className="w-full max-w-md rounded-2xl border border-primary-100 bg-white p-7 text-center shadow-card">
          <h1 className="text-lg font-semibold text-ink">Your session is still saved</h1>
          <p className="mt-2 text-sm leading-6 text-ink/60">{authError}</p>
          <Button className="mt-5 w-full" onClick={refresh}>Retry session check</Button>
        </div>
      </div>
    );
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }
  if (user.mustChangePassword) return <SetPasswordScreen />;
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role === 'super_admin' ? '/admin' : '/dashboard'} replace />;
  return children;
}
