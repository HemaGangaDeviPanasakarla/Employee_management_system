import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Employee, RegisterData } from '../types';
import { getEmployeeByIdApi, loginApi, registerApi } from '../services/apis';
import { TOKEN_STORAGE_KEY } from '../services/client';

interface AuthContextType {
  currentUser: Employee | null;
  loading: boolean;
  login: (email: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>;
  updateCurrentUser: (user: Employee) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'emp_mgmt_logged_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<Employee | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const clearSession = () => {
    setCurrentUser(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  };

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (saved && token) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed?.id) {
          // Verify token and user with database
          getEmployeeByIdApi(parsed.id)
            .then((verifiedEmp) => {
              setCurrentUser(verifiedEmp);
              localStorage.setItem(STORAGE_KEY, JSON.stringify(verifiedEmp));
            })
            .catch((err) => {
              const status = err?.response?.status;
              if (status === 401 || status === 403 || status === 404) {
                clearSession();
              } else {
                console.warn('Session verification fallback to stored user:', err);
                setCurrentUser(parsed);
              }
            })
            .finally(() => {
              setLoading(false);
            });
          return;
        }
      } catch {
        clearSession();
      }
    } else if (saved || token) {
      // Clear incomplete legacy session so user re-authenticates with a signed token
      clearSession();
    }
    setLoading(false);
  }, []);

  const login = async (email: string, password?: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await loginApi(email, password);
      const { access_token, token_type: _tokenType, ...employee } = response;
      localStorage.setItem(TOKEN_STORAGE_KEY, access_token);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(employee));
      setCurrentUser(employee);
      return { success: true };
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Invalid email or password. Please try again.';
      return { success: false, error: msg };
    }
  };

  const register = async (data: RegisterData): Promise<{ success: boolean; error?: string }> => {
    try {
      await registerApi(data);
      return { success: true };
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Registration failed. Please try again.';
      return { success: false, error: msg };
    }
  };

  const updateCurrentUser = (user: Employee) => {
    setCurrentUser(user);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  };

  const logout = () => {
    clearSession();
  };

  return (
    <AuthContext.Provider value={{ currentUser, loading, login, register, updateCurrentUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
