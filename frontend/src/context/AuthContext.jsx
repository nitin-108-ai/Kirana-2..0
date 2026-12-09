import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('kirana_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [shop, setShop] = useState(() => {
    const saved = localStorage.getItem('kirana_shop');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('kirana_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        setShop(res.data.shop || null);
        localStorage.setItem('kirana_user', JSON.stringify(res.data.user));
        if (res.data.shop) localStorage.setItem('kirana_shop', JSON.stringify(res.data.shop));
        else localStorage.removeItem('kirana_shop');
      })
      .catch(() => {
        logout();
      })
      .finally(() => setLoading(false));
  }, []);

  const login = (token, userData, shopData = null) => {
    localStorage.setItem('kirana_token', token);
    localStorage.setItem('kirana_user', JSON.stringify(userData));
    if (shopData) localStorage.setItem('kirana_shop', JSON.stringify(shopData));
    else localStorage.removeItem('kirana_shop');
    setUser(userData);
    setShop(shopData);
  };

  const logout = () => {
    localStorage.removeItem('kirana_token');
    localStorage.removeItem('kirana_user');
    localStorage.removeItem('kirana_shop');
    setUser(null);
    setShop(null);
  };

  return (
    <AuthContext.Provider value={{ user, shop, loading, login, logout, setUser, setShop }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
