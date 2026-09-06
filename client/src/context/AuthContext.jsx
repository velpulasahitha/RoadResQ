import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../services/supabase';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        console.warn('Could not fetch user profile from DB:', error.message);
        return null;
      }
      return data;
    } catch (err) {
      console.error('Fetch profile error:', err);
      return null;
    }
  };

  const handleSessionChange = async (sessionUser) => {
    if (!sessionUser) {
      setUser(null);
      setProfile(null);
      setRole(null);
      setLoading(false);
      return;
    }

    setUser(sessionUser);
    let userProfile = await fetchProfile(sessionUser.id);

    if (!userProfile) {
      // Fallback from auth metadata
      userProfile = {
        id: sessionUser.id,
        email: sessionUser.email,
        role: sessionUser.user_metadata?.role || 'USER',
        name: sessionUser.user_metadata?.name || sessionUser.email?.split('@')[0],
        phone: sessionUser.user_metadata?.phone || '',
        status: 'ACTIVE'
      };
    }

    setProfile(userProfile);
    setRole(userProfile.role?.toUpperCase() || 'USER');
    setLoading(false);
  };

  useEffect(() => {
    // Initial session load
    supabase.auth.getSession().then(({ data: { session } }) => {
      handleSessionChange(session?.user || null);
    });

    // Auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        handleSessionChange(session?.user || null);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    if (error) throw error;

    if (data.session) {
      await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token
      });
    }

    await handleSessionChange(data.user);
    return data;
  };

  const register = async (email, password, userRole = 'USER', name = '', phone = '') => {
    const formattedRole = userRole.toUpperCase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: formattedRole,
          name: name || email.split('@')[0],
          phone
        }
      }
    });

    if (error) throw error;

    let session = data.session;
    // Guarantee active session if signUp didn't return one directly
    if (!session) {
      try {
        const signInResult = await supabase.auth.signInWithPassword({
          email,
          password
        });
        session = signInResult.data?.session;
      } catch (e) {
        console.warn('Auto sign-in note:', e.message);
      }
    }

    if (session) {
      await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token
      });
    }

    if (data.user) {
      // Upsert profile in DB
      await supabase.from('users').upsert({
        id: data.user.id,
        email: data.user.email,
        role: formattedRole,
        name: name || email.split('@')[0],
        phone: phone || '',
        status: 'ACTIVE'
      });
      await handleSessionChange(data.user);
    }
    return data;
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.warn('Signout warning:', e);
    }
    setUser(null);
    setProfile(null);
    setRole(null);
  };

  const value = {
    user,
    profile,
    role,
    loading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    refreshProfile: () => user && handleSessionChange(user)
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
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
