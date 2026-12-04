import { createContext, useContext } from 'react';
import type { IUserProfile } from '../api/types.js';

export interface AuthContextValue {
  user: IUserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; name: string; timezone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updatePreferences: (data: {
    name?: string;
    timezone?: string;
    preferences?: Partial<IUserProfile['preferences']>;
  }) => Promise<IUserProfile>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
