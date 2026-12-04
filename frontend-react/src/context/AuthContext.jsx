import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient from '../api/client';
import { DEMO_USERS } from '../data/demo';

const AuthContext = createContext(null);
const DEMO_KEY = 'utc_demo_user';

const readDemoUser = () => {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readDemoUser());
  const [token, setToken] = useState(localStorage.getItem('utc_token'));
  const [loading, setLoading] = useState(!readDemoUser() && Boolean(localStorage.getItem('utc_token')));

  useEffect(() => {
    const demo = readDemoUser();
    if (demo || !token) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    apiClient
      .get('/api/auth/me')
      .then((res) => !cancelled && setUser(res.data))
      .catch(() => !cancelled && logout())
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const login = (jwtToken, userData) => {
    localStorage.setItem('utc_token', jwtToken);
    localStorage.removeItem(DEMO_KEY);
    setToken(jwtToken);
    setUser(userData);
  };

  /** Demo personas exist so role rules can be reviewed without six real accounts. */
  const loginDemo = (demoUser) => {
    localStorage.setItem(DEMO_KEY, JSON.stringify(demoUser));
    localStorage.removeItem('utc_token');
    setToken(null);
    setUser(demoUser);
  };

  const logout = useCallback(() => {
    localStorage.removeItem('utc_token');
    localStorage.removeItem(DEMO_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const switchDemoUser = (id) => {
    const next = DEMO_USERS.find((u) => String(u.id) === String(id));
    if (next) loginDemo(next);
  };

  const isDemo = Boolean(user && DEMO_USERS.some((u) => u.email === user.email));

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, loginDemo, switchDemoUser, isDemo }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
