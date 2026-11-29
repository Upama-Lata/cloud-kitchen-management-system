import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const ROLE_HOME_ROUTES = {
  customer: '/customer',
  kitchen_manager: '/manager',
  kitchen_staff: '/staff',
  delivery_personnel: '/delivery',
  system_admin: '/admin',
};

export const ROLE_LABELS = {
  customer: 'Customer',
  kitchen_manager: 'Kitchen Manager',
  kitchen_staff: 'Kitchen Staff',
  delivery_personnel: 'Delivery Personnel',
  system_admin: 'System Admin',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ckms_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const persistSession = useCallback((token, userData) => {
    localStorage.setItem('ckms_token', token);
    localStorage.setItem('ckms_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem('ckms_token');
    localStorage.removeItem('ckms_user');
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('ckms_token');
    if (!token) {
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get('/auth/me');
      localStorage.setItem('ckms_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    persistSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    persistSession(data.token, data.user);
    return data.user;
  };

  const demoLogin = async (role) => {
    const { data } = await api.post('/auth/demo-login', { role });
    persistSession(data.token, data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during logout
    } finally {
      clearSession();
    }
  };

  const updateUser = (nextUser) => {
    localStorage.setItem('ckms_user', JSON.stringify(nextUser));
    setUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        demoLogin,
        logout,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
