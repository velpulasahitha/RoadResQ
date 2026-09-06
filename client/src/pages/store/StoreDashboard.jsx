import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Store, Package, ShoppingCart } from 'lucide-react';

export const StoreDashboard = () => {
  const { profile } = useAuth();

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Spare-Part Store Dashboard</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Welcome, {profile?.name || 'Store Manager'}! Manage parts inventory, fulfill mechanic orders, and schedule deliveries.
        </p>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Package size={20} color="var(--primary)" />
              <span>Inventory Catalog</span>
            </h3>
            <p className="card-subtitle">Manage available spare parts and stock levels</p>
          </div>
          <div style={{ padding: '1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Inventory manager ready for Phase 6.
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShoppingCart size={20} color="var(--accent)" />
              <span>Pending Orders</span>
            </h3>
            <p className="card-subtitle">Orders requested by mechanics on active breakdown repairs</p>
          </div>
          <div style={{ padding: '1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            No pending part orders.
          </div>
        </div>
      </div>
    </div>
  );
};
