// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthProvider } from './context/AuthContext';
import { AuthContext } from './context/auth-context';
import { CartProvider } from './context/CartContext';
import Login from './pages/login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ProductForm from './pages/ProductForm';
import BuyerShop from './pages/BuyerShop';
import BuyerCart from './pages/BuyerCart';

const ProtectedRoute = ({ children, role = 'staff' }) => {
    const { user } = useContext(AuthContext);
    if (!user) {
        return <Navigate to={role === 'buyer' ? '/buyer/login' : '/login'} replace />;
    }
    if (user.role === role) {
        return children;
    }

    // Older saved sessions may have no role; send them to sign in instead of looping.
    const home = user.role === 'buyer' ? '/shop' : user.role === 'staff' ? '/dashboard' : null;
    return <Navigate to={home || (role === 'buyer' ? '/buyer/login' : '/login')} replace />;
};

const HomeRedirect = () => {
    const { user } = useContext(AuthContext);
    const home = user?.role === 'buyer' ? '/shop' : user?.role === 'staff' ? '/dashboard' : '/login';
    return <Navigate to={home} replace />;
};

function AppRoutes() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<ProtectedRoute role="staff"><Register /></ProtectedRoute>} />
            <Route path="/buyer/login" element={<Login buyer />} />
            <Route path="/buyer/register" element={<Register buyer />} />
            <Route path="/dashboard" element={<ProtectedRoute role="staff"><Dashboard /></ProtectedRoute>} />
            <Route path="/add-product" element={<ProtectedRoute role="staff"><ProductForm /></ProtectedRoute>} />
            <Route path="/edit-product/:id" element={<ProtectedRoute role="staff"><ProductForm /></ProtectedRoute>} />
            <Route path="/shop" element={<ProtectedRoute role="buyer"><BuyerShop /></ProtectedRoute>} />
            <Route path="/cart" element={<ProtectedRoute role="buyer"><BuyerCart /></ProtectedRoute>} />
            <Route path="/" element={<HomeRedirect />} />
            <Route path="*" element={<HomeRedirect />} />
        </Routes>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <CartProvider>
                <BrowserRouter>
                    <AppRoutes />
                </BrowserRouter>
            </CartProvider>
        </AuthProvider>
    );
}