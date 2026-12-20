import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getSession, setSession } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [session, setS] = useState(() => {
    const s = getSession();
    return s && (!s.expiresAt || new Date(s.expiresAt + (/[zZ]|[+-]\d\d:\d\d$/.test(s.expiresAt) ? '' : 'Z')) > new Date()) ? s : null;
  });
  const [expired, setExpired] = useState(false);
  const save = useCallback((s) => { setSession(s); setS(s); }, []);

  const loginOrg = async (email, password) => {
    const r = await api.post('/api/auth/login', { email, password }, { auth: false });
    save({ role: 'Organization', token: r.token, expiresAt: r.expiresAt, org: r.organization }); setExpired(false);
  };
  const registerOrg = async (formData) => {
    const r = await api.form('POST', '/api/auth/register', formData, { auth: false });
    save({ role: 'Organization', token: r.token, expiresAt: r.expiresAt, org: r.organization }); setExpired(false);
  };
  const loginAdmin = async (email, password) => {
    const r = await api.post('/api/auth/admin/login', { email, password }, { auth: false });
    save({ role: 'Admin', token: r.token, expiresAt: r.expiresAt, email: r.email }); setExpired(false);
  };
  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout'); } catch { /* token may already be invalid */ }
    save(null);
  }, [save]);
  const updateOrg = (org) => save({ ...getSession(), org });

  // Any 401 on an authenticated call (expired / revoked token, deactivated account) ends the session.
  useEffect(() => {
    const h = () => { save(null); setExpired(true); };
    window.addEventListener('eplanner:unauthorized', h);
    return () => window.removeEventListener('eplanner:unauthorized', h);
  }, [save]);

  const value = useMemo(() => ({
    session, role: session?.role, org: session?.org, expired, clearExpired: () => setExpired(false),
    isOrg: session?.role === 'Organization', isAdmin: session?.role === 'Admin',
    loginOrg, registerOrg, loginAdmin, logout, updateOrg,
  }), [session, expired]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
