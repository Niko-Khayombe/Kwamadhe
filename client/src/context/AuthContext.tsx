import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User } from '../types';
import {
  loginUser, registerUser, logoutUser, fetchCurrentUser,
  type LoginPayload, type RegisterPayload,
} from '../services/authService';

const TOKEN_KEY = 'kwamadhe_token';
interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (user: User) => void;
}
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) { setIsLoading(false); return; }
    fetchCurrentUser().then(setUser).catch(() => localStorage.removeItem(TOKEN_KEY)).finally(() => setIsLoading(false));
  }, []);
  async function login(payload: LoginPayload) {
    const result = await loginUser(payload);
    localStorage.setItem(TOKEN_KEY, result.accessToken);
    setUser(result.user);
  }
  async function register(payload: RegisterPayload) {
    const result = await registerUser(payload);
    localStorage.setItem(TOKEN_KEY, result.accessToken);
    setUser(result.user);
  }
  async function logout() {
    try { await logoutUser(); }
    finally { localStorage.removeItem(TOKEN_KEY); setUser(null); }
  }
  function updateProfile(updatedUser: User) { setUser(updatedUser); }
  return <AuthContext.Provider value={{ user, isLoading, login, register, logout, updateProfile }}>{children}</AuthContext.Provider>;
}
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
