import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Unauthorized = () => {
  const { role } = useAuth();

  return (
    <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
      <ShieldX size={64} color="var(--danger)" style={{ marginBottom: '1rem' }} />
      <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>Access Denied</h1>
      <p style={{ color: 'var(--text-secondary)', maxWidth: '460px', margin: '0 auto 1.5rem auto' }}>
        You do not have permission to view this page with your current role (<strong>{role}</strong>).
      </p>
      <Link to="/" className="btn btn-primary">
        Return to Home
      </Link>
    </div>
  );
};
