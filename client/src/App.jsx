import { useAuth } from './context/AuthContext.jsx';
import Auth from './pages/Auth.jsx';
import Studio from './pages/Studio.jsx';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="center-screen">Loading…</div>;
  }
  return user ? <Studio /> : <Auth />;
}
