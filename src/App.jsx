import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './lib/auth';
import { CountsProvider } from './lib/data';
import { ThemeProvider } from './lib/theme';
import { ConfirmProvider, Spinner, ToastProvider } from './lib/ui';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Notes from './pages/Notes';
import NoteView from './pages/NoteView';
import Editor from './pages/Editor';
import Archive from './pages/Archive';
import Trash from './pages/Trash';
import Dashboard from './pages/Dashboard';
import Kanban from './pages/Kanban';
import Planner from './pages/Planner';
import Calendar from './pages/Calendar';
import Assistant from './pages/Assistant';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex items-center gap-2 text-sm text-[var(--nf-ink-soft)]">
        <Spinner size={22} /> Loading NoteFlow…
      </div>
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <CountsProvider>
              <Routes>
                <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
                <Route path="/signup" element={<PublicOnly><Signup /></PublicOnly>} />
                <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
                  <Route index element={<Notes />} />
                  <Route path="notes/:id" element={<NoteView />} />
                  <Route path="notes/:id/edit" element={<Editor />} />
                  <Route path="new" element={<Editor />} />
                  <Route path="archive" element={<Archive />} />
                  <Route path="trash" element={<Trash />} />
                  <Route path="dashboard" element={<Dashboard />} />
                  <Route path="kanban" element={<Kanban />} />
                  <Route path="planner" element={<Planner />} />
                  <Route path="calendar" element={<Calendar />} />
                  <Route path="assistant" element={<Assistant />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="profile" element={<Profile />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </CountsProvider>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
