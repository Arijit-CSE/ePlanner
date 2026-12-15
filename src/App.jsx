import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AdminShell, AppShell, RequireAdmin, RequireOrg } from './components/Layout.jsx';
import { Skeleton } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import { Login, Register, AdminLogin } from './pages/Auth.jsx';
import PublicEvent from './pages/PublicEvent.jsx';
import Confirmation from './pages/Confirmation.jsx';
import NotFound from './pages/NotFound.jsx';

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Events = lazy(() => import('./pages/Events.jsx'));
const EventWizard = lazy(() => import('./pages/EventWizard.jsx'));
const EventManage = lazy(() => import('./pages/EventManage.jsx'));
const Builder = lazy(() => import('./pages/Builder.jsx'));
const Preview = lazy(() => import('./pages/Preview.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));

const Fallback = () => (<div className="stack" style={{ padding: 28 }} aria-busy="true"><Skeleton w="30%" h={30} /><Skeleton h={120} r={14} /><Skeleton h={220} r={14} /></div>);

function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0); }, [pathname]); return null; }

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/event/:slug" element={<PublicEvent />} />
        <Route path="/registration/:code" element={<Confirmation />} />

        <Route element={<RequireOrg />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/new" element={<EventWizard />} />
            <Route path="/events/:id/setup" element={<EventWizard />} />
            <Route path="/events/:id" element={<EventManage />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route path="/events/:id/builder" element={<Builder />} />
          <Route path="/events/:id/preview" element={<Preview />} />
        </Route>

        <Route element={<RequireAdmin />}><Route element={<AdminShell />}><Route path="/admin" element={<Admin />} /></Route></Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
