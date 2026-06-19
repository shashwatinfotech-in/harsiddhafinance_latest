import React, { createContext, useState, useEffect, ReactNode } from 'react';
import type { UserResponse, LoginRequest } from '@/contracts/user.contract';
import { login as apiLogin, logout as apiLogout, getCurrentUser } from '@/services/auth.service';

interface AuthContextType {
  user: UserResponse | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          // Verify token is still valid
          const userData = await getCurrentUser();
          setUser(userData);
          // Sync localStorage just in case it got out of sync
          localStorage.setItem('user_id', String(userData.user_id));
          localStorage.setItem('full_name', userData.full_name);
          localStorage.setItem('username', userData.username);
          localStorage.setItem('role', userData.role);
        } catch (error) {
          console.error('Failed to fetch user', error);
          handleLogoutCleanup();
        }
      } else {
        // If there's no token on load, try to rebuild from localStorage
        const lsUserId = localStorage.getItem('user_id');
        if (lsUserId) {
           // Not recommended for strict security, but requested by user to keep these fields in local storage
           // In reality, we must rely on token + getCurrentUser. If no token, user is logged out.
           handleLogoutCleanup();
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, [token]);

  const handleLogoutCleanup = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user_id');
    localStorage.removeItem('full_name');
    localStorage.removeItem('username');
    localStorage.removeItem('role');
  }

  const login = async (credentials: LoginRequest) => {
    const response = await apiLogin(credentials);
    setToken(response.access_token);
    setUser(response.user);
    
    // Store exact fields requested by user
    localStorage.setItem('token', response.access_token);
    localStorage.setItem('user_id', String(response.user.user_id));
    localStorage.setItem('full_name', response.user.full_name);
    localStorage.setItem('username', response.user.username);
    localStorage.setItem('role', response.user.role);
  };

  const logout = async () => {
    try {
      await apiLogout();
    } catch (e) {
      console.warn("Logout endpoint failed, ignoring", e);
    } finally {
      handleLogoutCleanup();
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isLoading,
      isAuthenticated: !!user && !!token,
      login,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}
