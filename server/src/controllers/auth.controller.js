import { supabase } from '../config/supabase.js';

const VALID_ROLES = ['USER', 'MECHANIC', 'STORE', 'TRANSPORT', 'ADMIN'];

export const register = async (req, res, next) => {
  try {
    const { email, password, role = 'USER', name, phone } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const formattedRole = role.toUpperCase();
    if (!VALID_ROLES.includes(formattedRole)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Must be one of: ${VALID_ROLES.join(', ')}`
      });
    }

    const userName = name || email.split('@')[0];

    // Sign up with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: formattedRole,
          name: userName,
          phone: phone || ''
        }
      }
    });

    if (authError) {
      return res.status(400).json({
        success: false,
        message: authError.message
      });
    }

    const user = authData.user;
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Failed to create user.'
      });
    }

    // Ensure public.users profile is present
    const { data: profile, error: profileError } = await supabase
      .from('users')
      .upsert({
        id: user.id,
        email: user.email,
        role: formattedRole,
        name: userName,
        phone: phone || '',
        status: 'ACTIVE'
      })
      .select()
      .single();

    if (profileError) {
      console.warn('Profile upsert note:', profileError.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: {
        user: profile || {
          id: user.id,
          email: user.email,
          role: formattedRole,
          name: userName,
          phone: phone || ''
        },
        session: authData.session
      }
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) {
      return res.status(401).json({
        success: false,
        message: authError.message
      });
    }

    const user = authData.user;

    // Fetch profile
    let { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!profile) {
      // Auto-heal profile if missing
      const fallbackRole = user.user_metadata?.role || 'USER';
      const fallbackName = user.user_metadata?.name || user.email?.split('@')[0];
      const fallbackPhone = user.user_metadata?.phone || '';

      const { data: newProfile } = await supabase
        .from('users')
        .insert({
          id: user.id,
          email: user.email,
          role: fallbackRole,
          name: fallbackName,
          phone: fallbackPhone
        })
        .select()
        .single();

      profile = newProfile || {
        id: user.id,
        email: user.email,
        role: fallbackRole,
        name: fallbackName,
        phone: fallbackPhone
      };
    }

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        user: profile,
        session: authData.session
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      data: {
        user: req.user
      }
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
  } catch (error) {
    next(error);
  }
};
