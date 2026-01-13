import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    
    if (token && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
      } catch (e) {
        // JSON parse hatası - localStorage'ı temizle
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
      }
    }
    setLoading(false);
  }, []);

  const adminLogin = async (username, password) => {
    const response = await authAPI.adminLogin({ username, password });
    const { token, accessToken, refreshToken, user: userData } = response.data;
    
    // Token'ları kaydet (accessToken veya token - geriye uyumluluk)
    const finalToken = accessToken || token;
    localStorage.setItem('token', finalToken);
    if (refreshToken) {
      localStorage.setItem('refreshToken', refreshToken);
    }
    localStorage.setItem('user', JSON.stringify({ ...userData, role: 'admin' }));
    setUser({ ...userData, role: 'admin' });
    
    return response.data;
  };

  const userLogin = async (username, password) => {
    const response = await authAPI.userLogin({ username, password });
    const { token, accessToken, refreshToken, user: userData } = response.data;
    
    // Token'ları kaydet (accessToken veya token - geriye uyumluluk)
    const finalToken = accessToken || token;
    localStorage.setItem('token', finalToken);
    if (refreshToken) {
      localStorage.setItem('refreshToken', refreshToken);
    }
    localStorage.setItem('user', JSON.stringify({ ...userData, role: 'user' }));
    setUser({ ...userData, role: 'user' });
    
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    setUser(null);
  };

  const value = {
    user,
    loading,
    adminLogin,
    userLogin,
    logout,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

