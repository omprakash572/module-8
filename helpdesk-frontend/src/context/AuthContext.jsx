import { createContext, useContext, useState, useEffect, useLayoutEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [accessToken, setAccessToken] = useState(null);

    // Set the token in axios headers whenever it changes
    useLayoutEffect(() => {
        const authInterceptor = api.interceptors.request.use((config) => {
            config.headers.Authorization = !accessToken ? undefined : `Bearer ${accessToken}`;
            return config;
        });

        return () => {
            api.interceptors.request.eject(authInterceptor);
        }
    }, [accessToken]);


    // Check if user is logged in (e.g. on refresh) by trying to refresh the token using the cookie
    useEffect(() => {
        const checkAuth = async () => {
            try {
                // Try getting a new access token using the refresh token cookie
                const { data } = await api.post('/auth/refresh-token');
                setAccessToken(data.token);

                // Identify user
                const userRes = await api.get('/auth/me'); // Header will be set by interceptor in next render, but here we might need to force it or correct sequence.
                // Actually, since setAccessToken is async state update, we might need to rely on the refresh response data.
                // Based on our backend: refresh returns { token, data: { id, role } }
                // BUT me returns full user.

                // Let's manually set header for this immediate request if needed, or just rely on the fact that 
                // we have the data from refresh-token response already?
                // Refresh token response: { success: true, token: '...', data: { id, role } }

                // Better: allow 'me' call to fail or just use the data from refresh.
                // Let's fetch 'me' to be sure we have full profile.

                // Wait for state to settle? No, better to pass token explicitly if needed.
                // api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`; 

                // Let's just use the data from refresh for now to be fast, or do a second call.
                // We'll do a second call with the token explicit in header to avoid race condition.
                const meRes = await api.get('/auth/me', {
                    headers: { Authorization: `Bearer ${data.token}` }
                });
                setUser(meRes.data.data);

            } catch (error) {
                // Not logged in
                setUser(null);
                setAccessToken(null);
            } finally {
                setLoading(false);
            }
        };

        checkAuth();
    }, []);

    const login = async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        setAccessToken(data.token);
        setUser(data.data); // Backend returns { user: ... } inside data
        return data;
    };

    const register = async (firstName, lastName, email, password) => {
        const { data } = await api.post('/auth/register', { firstName, lastName, email, password });
        setAccessToken(data.token);
        setUser(data.data);
        return data;
    };

    const logout = async () => {
        try {
            await api.post('/auth/logout');
        } catch (e) {
            console.error(e);
        }
        setUser(null);
        setAccessToken(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, register, logout, loading, isAuthenticated: !!user }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
