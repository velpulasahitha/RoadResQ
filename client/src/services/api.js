import { supabase } from './supabase';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

/**
 * Robust token resolver that checks Supabase session, session refresh, and localStorage.
 */
export const getAuthToken = async () => {
  let token = null;

  try {
    const { data } = await supabase.auth.getSession();
    token = data?.session?.access_token;

    if (!token) {
      // Attempt to refresh session if available
      const { data: refreshData } = await supabase.auth.refreshSession();
      token = refreshData?.session?.access_token;
    }
  } catch (err) {
    console.warn('Error reading Supabase session:', err);
  }

  // Fallback: Check localStorage if supabase client hasn't loaded yet
  if (!token && typeof window !== 'undefined' && window.localStorage) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
          const item = JSON.parse(localStorage.getItem(key) || '{}');
          if (item?.access_token) {
            token = item.access_token;
            break;
          }
        }
      }
    } catch (e) {}
  }

  return token;
};

export const apiClient = async (endpoint, options = {}) => {
  const token = await getAuthToken();

  const isPublicEndpoint =
    endpoint === '/health' ||
    endpoint.startsWith('/auth/login') ||
    endpoint.startsWith('/auth/register');

  if (!token && !isPublicEndpoint && !options.skipAuth) {
    console.warn(`[apiClient] Unauthenticated request attempted on protected route: ${endpoint}`);
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.message || `Server responded with status ${response.status}`;
      console.error(`API Error [${options.method || 'GET'} ${endpoint}]:`, errorMsg, data);
      throw new Error(errorMsg);
    }

    return data;
  } catch (fetchError) {
    console.error(`Network/Fetch Error [${options.method || 'GET'} ${endpoint}]:`, fetchError);
    if (fetchError.message && !fetchError.message.includes('Failed to fetch')) {
      throw fetchError;
    }
    throw new Error(`Cannot connect to ROADRESQ backend at ${API_BASE_URL}. Ensure the backend server is running.`);
  }
};

export const api = {
  get: (endpoint, options) => apiClient(endpoint, { method: 'GET', ...options }),
  post: (endpoint, body, options) => apiClient(endpoint, { method: 'POST', body: JSON.stringify(body), ...options }),
  put: (endpoint, body, options) => apiClient(endpoint, { method: 'PUT', body: JSON.stringify(body), ...options }),
  patch: (endpoint, body, options) => apiClient(endpoint, { method: 'PATCH', body: JSON.stringify(body), ...options }),
  delete: (endpoint, options) => apiClient(endpoint, { method: 'DELETE', ...options })
};
