import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';
import { apiRequest } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('authToken'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const clearSession = useCallback(() => {
    localStorage.removeItem('authToken');
    setToken(null);
    setUser(null);
    setSessionError('');
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setUser(null);
      return undefined;
    }

    let active = true;
    setLoading(true);
    apiRequest('/auth/me', { token, onUnauthorized: clearSession })
      .then((response) => {
        if (active) {
          setUser(response.user);
          setSessionError('');
          setLoading(false);
        }
      })
      .catch((error) => {
        if (active && error.status !== 401) {
          setSessionError(error.message);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token, clearSession, retryKey]);

  const establishSession = useCallback((response) => {
    localStorage.setItem('authToken', response.token);
    setToken(response.token);
    setUser(response.user);
    setSessionError('');
    setLoading(false);
  }, []);

  const login = useCallback(async (email, password) => {
    const response = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    establishSession(response);
  }, [establishSession]);

  const register = useCallback(async (name, email, password) => {
    const response = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password }
    });
    establishSession(response);
  }, [establishSession]);

  const logout = useCallback(async () => {
    try {
      if (token) {
        await apiRequest('/auth/logout', { method: 'POST', token, onUnauthorized: clearSession });
      }
    } finally {
      clearSession();
    }
  }, [clearSession, token]);

  const retrySession = useCallback(() => {
    setSessionError('');
    setRetryKey((current) => current + 1);
  }, []);

  const value = useMemo(() => ({
    token,
    user,
    loading,
    sessionError,
    login,
    register,
    logout,
    retrySession,
    clearSession
  }), [
    token,
    user,
    loading,
    sessionError,
    login,
    register,
    logout,
    retrySession,
    clearSession
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
