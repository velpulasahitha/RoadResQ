import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Truck, Navigation, CheckCircle2 } from 'lucide-react';

export const TransportDashboard = () => {
  const { profile } = useAuth();

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Transport & Towing Dashboard</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Welcome, {profile?.name || 'Driver'}! Receive towing and spare-part delivery assignments.
        </p>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Truck size={20} color="var(--primary)" />
              <span>Vehicle & Availability</span>
            </h3>
            <p className="card-subtitle">Tow Truck / Delivery Van setup</p>
          </div>
          <div style={{ padding: '1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Transport vehicle setup ready for Phase 7.
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Navigation size={20} color="var(--accent)" />
              <span>Assigned Trips</span>
            </h3>
            <p className="card-subtitle">Active towing and delivery jobs</p>
          </div>
          <div style={{ padding: '1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            No active transport jobs.
          </div>
        </div>
      </div>
    </div>
  );
};
