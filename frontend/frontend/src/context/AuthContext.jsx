// src/context/AuthContext.jsx
import { useEffect, useState } from 'react';
import api from '../api/axios';
import { AuthContext } from './auth-context';

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        const token = localStorage.getItem('access_token');
        const role = localStorage.getItem('user_role');
        const username = localStorage.getItem('username');
        return token ? { token, role, username } : null;
    });

    useEffect(() => {
        const handleExpiredSession = () => setUser(null);
        window.addEventListener('stockroom:session-expired', handleExpiredSession);
        return () => window.removeEventListener('stockroom:session-expired', handleExpiredSession);
    }, []);

    const login = async (username, password, expectedRole) => {
        const res = await api.post('auth/login/', { username, password });
        // Keep staff and buyer sessions in their own parts of the app.
        if (res.data.role !== expectedRole) {
            throw new Error('This account does not have access to this portal.');
        }

        // Persist the session so it survives a page refresh.
        localStorage.setItem('access_token', res.data.access);
        localStorage.setItem('refresh_token', res.data.refresh);
        localStorage.setItem('user_role', res.data.role);
        localStorage.setItem('username', res.data.username);
        setUser({ token: res.data.access, role: res.data.role, username: res.data.username });
    };

    const logout = () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user_role');
        localStorage.removeItem('username');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};