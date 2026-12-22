import React, { useEffect, useMemo, useState } from 'react';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../utils/authApi';
import { AuthContext } from './authContext';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetchCurrentUser()
      .then(({ user: restoredUser }) => {
        if (isMounted) setUser(restoredUser);
      })
      .catch((error) => {
        if (isMounted) {
          setUser(null);
          if (error?.status !== 401) {
            setSessionError(
              'Unable to restore your session. Check that the backend is running, then sign in.'
            );
          }
        }
      })
      .finally(() => {
        if (isMounted) setIsAuthLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const register = async (credentials) => {
    const data = await registerUser(credentials);
    setUser(data.user);
    setSessionError('');
    return data.user;
  };

  const login = async (credentials) => {
    const data = await loginUser(credentials);
    setUser(data.user);
    setSessionError('');
    return data.user;
  };

  const logout = async () => {
    await logoutUser();
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, isAuthLoading, sessionError, register, login, logout }),
    [user, isAuthLoading, sessionError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
