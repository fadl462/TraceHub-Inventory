import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const loadMe = useCallback(async () => {
    setLoading(true);
    setAuthError('');
    let accessToken = localStorage.getItem('th_access_token');
    const refreshToken = localStorage.getItem('th_refresh_token');

    try {
      // A refresh token can outlive the short-lived access token. Restore it
      // before deciding that the user has been signed out.
      if (!accessToken && refreshToken) {
        const { data } = await client.post('/auth/refresh', { refreshToken });
        accessToken = data.accessToken;
        if (!accessToken) throw new Error('The session refresh did not return an access token.');
        localStorage.setItem('th_access_token', accessToken);
      }

      if (!accessToken) {
        setUser(null);
        setCompany(null);
        return null;
      }

      const { data } = await client.get('/auth/me');
      setUser(data.user);
      setCompany(data.company || null);
      return data.user;
    } catch (error) {
      const status = error?.response?.status;
      // Only a definitive authentication failure should clear a session.
      // Network failures and server errors must not sign users out or change routes.
      if (status === 401 || status === 403) {
        localStorage.removeItem('th_access_token');
        localStorage.removeItem('th_refresh_token');
        setUser(null);
        setCompany(null);
      } else {
        setAuthError('We could not verify your session because the service is temporarily unavailable. Your sign-in details have been kept. Please retry.');
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadMe(); }, [loadMe]);

  const storeSession = async (data) => {
    localStorage.setItem('th_access_token', data.accessToken);
    localStorage.setItem('th_refresh_token', data.refreshToken);
    setUser(data.user);
    setCompany(data.company || null);
    setAuthError('');
    // Do not make login depend on a second /me request. The login response
    // already contains the authenticated user and avoids a route bounce.
    return data.user;
  };

  const login = async (email, password) => {
    const { data } = await client.post('/auth/login', { email, password });
    if (data.requiresTwoFactor) return { requiresTwoFactor: true, twoFactorToken: data.twoFactorToken };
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
    setCompany(data.company || null);
    setAuthError('');
    return data;
  };

  const logout = () => {
    localStorage.removeItem('th_access_token');
    localStorage.removeItem('th_refresh_token');
    setUser(null);
    setCompany(null);
    setAuthError('');
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, company, loading, authError, login, verifyTwoFactor, register, logout, refresh: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
