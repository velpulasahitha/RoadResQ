import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, Wrench, Store, Truck, MapPin, CheckCircle2, ArrowRight } from 'lucide-react';
import { api } from '../services/api';

export const Home = () => {
  const { isAuthenticated, role } = useAuth();
  const [backendStatus, setBackendStatus] = useState({ loading: true, online: false, db: '' });

  useEffect(() => {
    api.get('/health')
      .then(res => {
        setBackendStatus({ loading: false, online: true, db: res.database || 'CONNECTED' });
      })
      .catch(err => {
        setBackendStatus({ loading: false, online: false, db: err.message });
      });
  }, []);

  const getDashboardPath = () => {
    switch (role) {
      case 'MECHANIC': return '/mechanic';
      case 'STORE': return '/store';
      case 'TRANSPORT': return '/transport';
      case 'ADMIN': return '/admin';
      default: return '/dashboard';
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section style={{ textAlign: 'center', padding: '3rem 1rem 2rem 1rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.35rem 0.85rem', borderRadius: 'var(--radius-full)', fontWeight: 700, fontSize: '0.85rem', marginBottom: '1.25rem' }}>
          <ShieldAlert size={16} />
          <span>Smart Roadside Assistance & Vehicle Recovery</span>
        </div>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2, marginBottom: '1rem', maxWidth: '800px', margin: '0 auto 1rem auto' }}>
          Instant Emergency Help When Your Vehicle Breaks Down
        </h1>
        <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', maxWidth: '650px', margin: '0 auto 2rem auto' }}>
          Automatic GPS location detection, smart nearby mechanic matching, spare-part delivery, and on-demand vehicle towing.
        </p>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          {isAuthenticated ? (
            <Link to={getDashboardPath()} className="btn btn-primary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem' }}>
              <span>Go to Your Dashboard</span>
              <ArrowRight size={18} />
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn btn-primary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem' }}>
                <span>Get Started</span>
                <ArrowRight size={18} />
              </Link>
              <Link to="/login" className="btn btn-secondary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem' }}>
                <span>Sign In</span>
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Ecosystem Pillars */}
      <section style={{ marginTop: '3rem' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 700, textAlign: 'center', marginBottom: '1.5rem' }}>
          The Four Connected Ecosystems
        </h2>

        <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          <div className="card">
            <MapPin size={28} color="var(--primary)" style={{ marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.35rem' }}>Vehicle Owners</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              1-click GPS detection, immediate mechanic dispatch, and real-time repair tracking.
            </p>
          </div>

          <div className="card">
            <Wrench size={28} color="var(--accent)" style={{ marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.35rem' }}>Verified Mechanics</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Receive nearby breakdown calls, navigate to site, diagnose, and request parts or towing.
            </p>
          </div>

          <div className="card">
            <Store size={28} color="var(--success)" style={{ marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.35rem' }}>Spare-Part Stores</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Provide fast parts fulfillment for on-site mechanics with integrated inventory management.
            </p>
          </div>

          <div className="card">
            <Truck size={28} color="#8b5cf6" style={{ marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.35rem' }}>Transport & Towing</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Tow truck recovery to workshops and express courier delivery of emergency spare parts.
            </p>
          </div>
        </div>
      </section>

      {/* System Status Banner */}
      <section style={{ marginTop: '3rem' }}>
        <div className="card" style={{ background: 'var(--bg-subtle)', borderStyle: 'dashed' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <CheckCircle2 size={22} color={backendStatus.online ? 'var(--success)' : 'var(--warning)'} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  Platform Foundation Status: {backendStatus.loading ? 'Checking...' : backendStatus.online ? 'Online & Healthy' : 'Connecting...'}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Backend API: {backendStatus.online ? 'http://localhost:5000/api/v1' : 'Waiting...'} | Database: {backendStatus.db || 'Checking Supabase...'}
                </div>
              </div>
            </div>
            <span className={`status-badge ${backendStatus.online ? 'status-active' : 'status-pending'}`}>
              Phase 1 Active
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
