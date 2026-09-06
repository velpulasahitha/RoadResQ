import { supabase, getScopedSupabaseClient } from '../config/supabase.js';

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. No token provided.'
      });
    }

    const token = authHeader.split(' ')[1];
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired authentication token.'
      });
    }

    // Attach user-scoped client so all database operations respect RLS auth.uid()
    req.supabase = getScopedSupabaseClient(token);

    // Fetch user details & role from public.users table
    const { data: profile, error: profileError } = await req.supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      // Fallback to auth metadata if profile query fails
      req.user = {
        id: user.id,
        email: user.email,
        role: user.user_metadata?.role || 'USER',
        name: user.user_metadata?.name || user.email?.split('@')[0],
        phone: user.user_metadata?.phone || '',
        status: 'ACTIVE'
      };
    } else {
      req.user = profile;
    }

    req.token = token;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication.'
    });
  }
};

export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    const userRole = req.user.role?.toUpperCase();
    const normalizedAllowedRoles = allowedRoles.map(r => r.toUpperCase());

    if (!normalizedAllowedRoles.includes(userRole) && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted to roles: [${allowedRoles.join(', ')}]. Current role: ${userRole}`
      });
    }

    next();
  };
};
