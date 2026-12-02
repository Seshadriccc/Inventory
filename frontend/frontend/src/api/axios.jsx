// src/api/axios.js
import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/',
});

let refreshRequest = null; // Reuse one refresh call when multiple requests expire together.

const isPublicAuthRequest = (url = '') =>
    /(^|\/)auth\/(login|buyer\/register|refresh)\/?$/.test(url);

const clearStoredSession = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('username');
    window.dispatchEvent(new Event('stockroom:session-expired'));
};

// Request interceptor to attach JWT token
api.interceptors.request.use(
    (config) => {
        // Public login/register calls must work even when an old JWT is stored.
        if (isPublicAuthRequest(config.url)) {
            return config;
        }

        const token = localStorage.getItem('access_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const request = error.config;
        if (error.response?.status !== 401 || !request || isPublicAuthRequest(request.url)) {
            return Promise.reject(error);
        }

        if (request._retry) {
            clearStoredSession();
            return Promise.reject(error);
        }

        request._retry = true;
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
            clearStoredSession();
            return Promise.reject(error);
        }

        if (!refreshRequest) {
            refreshRequest = api.post('auth/refresh/', { refresh: refreshToken })
                .then((response) => {
                    localStorage.setItem('access_token', response.data.access);
                    if (response.data.refresh) {
                        localStorage.setItem('refresh_token', response.data.refresh);
                    }
                    return response.data.access;
                })
                .catch((refreshError) => {
                    if ([400, 401, 403].includes(refreshError.response?.status)) {
                        clearStoredSession();
                    }
                    throw refreshError;
                })
                .finally(() => {
                    refreshRequest = null;
                });
        }

        try {
            const accessToken = await refreshRequest;
            request.headers = request.headers || {};
            request.headers.Authorization = `Bearer ${accessToken}`;
            return api(request);
        } catch (refreshError) {
            return Promise.reject(refreshError);
        }
    }
);

export default api;