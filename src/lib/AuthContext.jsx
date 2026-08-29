import React, { createContext, useState, useContext, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import { isObserverUser } from '@/lib/roles';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState(null); // Contains only { id, public_settings }

  const isProfileComplete = (userObj) => {
    if (!userObj) return false;
    return (
      userObj.first_name &&
      userObj.last_name &&
      userObj.school &&
      userObj.school_email &&
      userObj.major &&
      userObj.reason_for_access &&
      userObj.profile_warning_accepted
    );
  };

  useEffect(() => {
    checkAppState();
  }, []);

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setIsLoadingAuth(true);
      setAuthError(null);
      
      const fetchPublicSettings = async () => {
        const headers = { 'X-App-Id': appParams.appId };
        if (appParams.token) headers['Authorization'] = `Bearer ${appParams.token}`;

        const response = await fetch(
          `${appParams.serverUrl}/api/apps/public/prod/public-settings/by-id/${appParams.appId}`,
          { headers }
        );

        if (!response.ok) {
          const error = new Error(`Failed to load app settings (${response.status})`);
          error.status = response.status;
          error.data = await response.json().catch(() => null);
          throw error;
        }

        return response.json();
      };

      // Run both in parallel
      const [publicSettingsResult, authResult] = await Promise.allSettled([
        fetchPublicSettings(),
        appParams.token ? base44.auth.me() : Promise.resolve(null)
      ]);
      
      // Handle public settings
      if (publicSettingsResult.status === 'fulfilled') {
        setAppPublicSettings(publicSettingsResult.value);
        setIsLoadingPublicSettings(false);
      } else {
        const appError = publicSettingsResult.reason;
        console.error('App state check failed:', appError);
        
        if (appError.status === 403 && appError.data?.extra_data?.reason === 'user_not_registered') {
          setAuthError({
            type: 'user_not_registered',
            message: 'User not registered for this app'
          });
        } else {
          setAuthError({
            type: 'unknown',
            message: appError.message || 'Failed to load app'
          });
        }
        setIsLoadingPublicSettings(false);
      }
      
      // Handle user auth
      if (authResult.status === 'fulfilled' && authResult.value) {
        const user = authResult.value;
        // Auto-assign researcher role on first login if not already set
        if (!user.role || user.role === '') {
          try {
            await base44.auth.updateMe({ role: 'researcher' });
            user.role = 'researcher';
          } catch (err) {
            console.error('Failed to auto-assign researcher role:', err);
          }
        }
        setUser(user);
        setIsAuthenticated(true);
      } else if (authResult.status === 'rejected') {
        console.error('User auth check failed:', authResult.reason);
        setIsAuthenticated(false);
        if (!authError) {
          const err = authResult.reason;
          if (err.status === 401 || err.status === 403) {
            setAuthError({
              type: 'auth_required',
              message: 'Authentication required'
            });
          }
        }
      } else {
        setIsAuthenticated(false);
      }
      setIsLoadingAuth(false);
    } catch (error) {
      console.error('Unexpected error:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred'
      });
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
    }
  };

  const logout = (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    
    if (shouldRedirect) {
      // Use the SDK's logout method which handles token cleanup and redirect
      base44.auth.logout(window.location.href);
    } else {
      // Just remove the token without redirect
      base44.auth.logout();
    }
  };

  const navigateToLogin = () => {
    // Use the SDK's redirectToLogin method
    base44.auth.redirectToLogin(window.location.href);
  };

  const refreshUser = async () => {
    try {
      const updated = await base44.auth.me();
      setUser(updated);
      return updated;
    } catch (e) {
      console.error('Failed to refresh user:', e);
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated, 
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      logout,
      navigateToLogin,
      checkAppState,
      refreshUser,
      isObserver: isObserverUser(user),
      isProfileComplete: isProfileComplete(user),
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};