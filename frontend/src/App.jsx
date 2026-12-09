import React, { useCallback, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import SplashScreen from './components/SplashScreen';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CartCheckoutPage from './pages/CartCheckoutPage';
import CustomerOrdersPage from './pages/CustomerOrdersPage';
import ShopkeeperDashboard from './pages/ShopkeeperDashboard';
import AdminDashboard from './pages/AdminDashboard';
import CustomerProfilePage from './pages/CustomerProfilePage';
import CustomerTokensPage from './pages/CustomerTokensPage';
import MyKhataPage from './pages/MyKhataPage';
import MyRationPage from './pages/MyRationPage';
import ProductDetailPage from './pages/ProductDetailPage';
import OrderSuccessPage from './pages/OrderSuccessPage';

export default function App() {
  const location = useLocation();
  const [showSplash, setShowSplash] = useState(() => location.pathname === '/');
  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  return (
    <div className="min-h-screen flex flex-col">
      {showSplash && <SplashScreen onDone={handleSplashDone} />}
      <Navbar />
      <main className="flex-1">
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/cart" element={<CartCheckoutPage />} />
          <Route
            path="/order-success"
            element={
              <ProtectedRoute roles={['customer', 'admin']}>
                <OrderSuccessPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute roles={['customer', 'admin']}>
                <CustomerOrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute roles={['customer', 'admin']}>
                <CustomerProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tokens"
            element={
              <ProtectedRoute roles={['customer', 'admin']}>
                <CustomerTokensPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/khata"
            element={
              <ProtectedRoute roles={['customer', 'admin']}>
                <MyKhataPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ration"
            element={
              <ProtectedRoute roles={['customer', 'admin']}>
                <MyRationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shopkeeper"
            element={
              <ProtectedRoute roles={['shopkeeper']}>
                <ShopkeeperDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}
