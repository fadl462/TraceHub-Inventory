import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const token = localStorage.getItem('th_access_token');
    if (!token) { setLoading(false); return; }
    try {
      const { data } = await client.get('/auth/me');
      setUser(data.user);
      setCompany(data.company);
    } catch {
      localStorage.removeItem('th_access_token');
      localStorage.removeItem('th_refresh_token');
      setUser(null);
      setCompany(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadMe(); }, [loadMe]);

  const storeSession = async (data) => {
    localStorage.setItem('th_access_token', data.accessToken);
    localStorage.setItem('th_refresh_token', data.refreshToken);
    setUser(data.user);
    await loadMe();
    return data.user;
  };

  const login = async (email, password) => {
    const { data } = await client.post('/auth/login', { email, password });
    if (data.requiresTwoFactor) {
      return { requiresTwoFactor: true, twoFactorToken: data.twoFactorToken };
    }
    return storeSession(data);
  };

  const verifyTwoFactor = async (twoFactorToken, token) => {
    const { data } = await client.post('/auth/login/verify-2fa', { twoFactorToken, token });
    return storeSession(data);
  };

  const register = async (payload) => {
    const { data } = await client.post('/auth/register', payload);
    localStorage.setItem('th_access_token', data.accessToken);
    localStorage.setItem('th_refresh_token', data.refreshToken);
    setUser(data.user);
    setCompany(data.company);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('th_access_token');
    localStorage.removeItem('th_refresh_token');
    setUser(null);
    setCompany(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, company, loading, login, verifyTwoFactor, register, logout, refresh: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
