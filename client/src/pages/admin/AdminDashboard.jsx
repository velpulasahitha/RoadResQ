import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { ShieldCheck, Users, Activity, CheckSquare } from 'lucide-react';

export const AdminDashboard = () => {
  const { profile } = useAuth();

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Platform Administration</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Welcome, {profile?.name || 'Administrator'}! Oversee provider verifications, users, and overall service platform metrics.
        </p>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={20} color="var(--success)" />
              <span>Provider Verifications</span>
            </h3>
            <p className="card-subtitle">Review and verify mechanics, stores, and towing providers</p>
          </div>
          <div style={{ padding: '1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Provider verification queue ready for Phase 9.
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={20} color="var(--primary)" />
              <span>System Activity</span>
            </h3>
            <p className="card-subtitle">Platform health and request monitoring</p>
          </div>
          <div style={{ padding: '1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Monitoring ready for Phase 9.
          </div>
        </div>
      </div>
    </div>
  );
};
