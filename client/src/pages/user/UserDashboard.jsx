import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { VehicleList } from '../../components/user/VehicleList';
import { api } from '../../services/api';
import {
  Car,
  AlertTriangle,
  Clock,
  ArrowRight,
  ShieldCheck,
  MapPin,
  Radio,
  FileText
} from 'lucide-react';

export const UserDashboard = () => {
  const { profile, user } = useAuth();

  const [vehicles, setVehicles] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);

  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  const loadDashboardData = async () => {
    try {
      const [vRes, rRes] = await Promise.allSettled([
        api.get('/users/vehicles'),
        api.get('/requests')
      ]);

      if (vRes.status === 'fulfilled' && vRes.value?.success) {
        setVehicles(vRes.value.data || []);
      }
      if (rRes.status === 'fulfilled' && rRes.value?.success) {
        setRequests(rRes.value.data || []);
      }
    } catch (err) {
      console.error('Error loading user dashboard data:', err);
    } finally {
      setLoadingVehicles(false);
      setLoadingRequests(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [user?.id]);

  const handleVehicleAdded = (newVehicle) => {
    setVehicles(prev => [newVehicle, ...prev]);
  };

  const handleVehicleDeleted = (deletedId) => {
    setVehicles(prev => prev.filter(v => v.id !== deletedId));
  };

  const activeRequests = (requests || []).filter(r => r && r.status !== 'COMPLETED' && r.status !== 'CANCELLED');
  const pastRequests = (requests || []).filter(r => r && (r.status === 'COMPLETED' || r.status === 'CANCELLED'));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Welcome & Quick Action Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Vehicle Owner Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Welcome back, <strong>{profile?.name || user?.email}</strong>!
          </p>
        </div>

        <Link
          to="/request-assistance"
          className="btn btn-primary"
          style={{ padding: '0.75rem 1.5rem', fontSize: '1rem', background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)' }}
        >
          <AlertTriangle size={20} />
          <span>Request Roadside Assistance</span>
        </Link>
      </div>

      {/* Active Requests Alert Banner */}
      {activeRequests.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--accent)', background: '#fffbeb' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Radio size={24} color="var(--accent)" className="spin" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#92400e' }}>
                  Active Breakdown Request in Progress
                </div>
                <div style={{ fontSize: '0.85rem', color: '#b45309' }}>
                  {activeRequests[0]?.problem_description || 'Roadside assistance in progress'} • {activeRequests[0]?.location_text || 'Location available'}
                </div>
              </div>
            </div>

            <Link
              to={`/requests/${activeRequests[0]?.id}`}
              className="btn btn-sm"
              style={{ background: '#f59e0b', color: 'white' }}
            >
              <span>View Live Status</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      {/* Main Grid: Vehicles & Request History */}
      <div className="grid-2">
        {/* Vehicles Section */}
        <VehicleList
          vehicles={vehicles}
          loading={loadingVehicles}
          onVehicleAdded={handleVehicleAdded}
          onVehicleDeleted={handleVehicleDeleted}
        />

        {/* Requests Section */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={20} color="var(--primary)" />
              <span>Breakdown Request History</span>
            </h3>
            <p className="card-subtitle">Your past and present roadside assistance calls</p>
          </div>

          {loadingRequests ? (
            <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>
              Loading requests...
            </div>
          ) : requests.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem 1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
              <FileText size={36} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
              <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No requests yet</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                When you request roadside help, your service status and mechanic updates will appear here.
              </p>
              <Link to="/request-assistance" className="btn btn-secondary btn-sm">
                <span>Request Help</span>
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {requests.map(req => {
                const desc = req?.problem_description || 'Assistance Request';
                const descShort = desc.length > 35 ? `${desc.slice(0, 35)}...` : desc;
                const locationShort = req?.location_text ? req.location_text.split(',')[0] : 'Location available';
                const dateStr = req?.created_at ? new Date(req.created_at).toLocaleDateString() : 'Recent';
                const statusStr = (req?.status || 'PENDING').replace(/_/g, ' ');

                return (
                  <Link
                    key={req.id}
                    to={`/requests/${req.id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 1rem',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-card)',
                      transition: 'border-color 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ background: req.status === 'CANCELLED' ? '#fee2e2' : 'var(--primary-light)', padding: '0.5rem', borderRadius: 'var(--radius-md)' }}>
                        <AlertTriangle size={18} color={req.status === 'CANCELLED' ? 'var(--danger)' : 'var(--primary)'} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                          {descShort}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{locationShort}</span>
                          <span>•</span>
                          <span>{dateStr}</span>
                        </div>
                      </div>
                    </div>

                    <span className={`status-badge ${req.status === 'COMPLETED' ? 'status-active' : req.status === 'CANCELLED' ? '' : 'status-pending'}`} style={req.status === 'CANCELLED' ? { background: '#fee2e2', color: '#b91c1c' } : {}}>
                      {statusStr}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
