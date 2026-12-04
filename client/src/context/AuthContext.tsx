import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client.js';
import type { IUserProfile } from '../api/types.js';
import { AuthContext } from './authContextStore.js';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<IUserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.getMe();
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    await api.login(email, password);
    const me = await api.getMe();
    setUser(me.user);
  };

  const register = async (data: { email: string; password: string; name: string; timezone?: string }) => {
    await api.register(data);
    const me = await api.getMe();
    setUser(me.user);
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  };

  const updatePreferences = async (data: {
    name?: string;
    timezone?: string;
    preferences?: Partial<IUserProfile['preferences']>;
  }) => {
    const res = await api.updateMe(data);
    setUser(res.user);
    return res.user;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
};
