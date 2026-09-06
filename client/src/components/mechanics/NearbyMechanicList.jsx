import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  Wrench,
  Star,
  MapPin,
  Clock,
  ShieldCheck,
  Check,
  AlertCircle,
  Radio,
  ChevronRight
} from 'lucide-react';

export const NearbyMechanicList = ({ requestId, latitude, longitude, vehicleType, problemDescription, onMechanicAssigned }) => {
  const [mechanics, setMechanics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState(null);
  const [error, setError] = useState('');

  const fetchNearbyMechanics = async () => {
    setLoading(true);
    setError('');
    try {
      const queryParams = new URLSearchParams({
        latitude: latitude || '',
        longitude: longitude || '',
        vehicle_type: vehicleType || '',
        problem_description: problemDescription || '',
        request_id: requestId || ''
      });

      const res = await api.get(`/mechanics/nearby?${queryParams.toString()}`);
      if (res.success) {
        setMechanics(res.data || []);
      }
    } catch (err) {
      setError(err.message || 'Could not fetch nearby mechanics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNearbyMechanics();
  }, [requestId, latitude, longitude]);

  const handleSelectMechanic = async (mechanicId) => {
    setAssigningId(mechanicId);
    setError('');
    try {
      const res = await api.post(`/requests/${requestId}/assign`, {
        mechanic_id: mechanicId
      });

      if (res.success) {
        if (onMechanicAssigned) {
          onMechanicAssigned(res.data);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to select mechanic. Please try another provider.');
    } finally {
      setAssigningId(null);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--primary)', fontWeight: 600 }}>
          <Radio size={20} className="spin" />
          <span>Searching & ranking nearby available mechanics...</span>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
          Evaluating distance, specializations, ratings, and active duty status
        </p>
      </div>
    );
  }

  return (
    <div className="card" style={{ borderColor: 'var(--primary)', boxShadow: 'var(--shadow-md)' }}>
      <div className="card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem' }}>
              <Wrench size={20} color="var(--primary)" />
              <span>Available Nearby Mechanics ({mechanics.length})</span>
            </h3>
            <p className="card-subtitle">Ranked by proximity, verified rating, and problem specialization</p>
          </div>
          <button onClick={fetchNearbyMechanics} className="btn btn-secondary btn-sm" style={{ padding: '0.3rem 0.6rem' }}>
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginTop: '1rem', marginBottom: '1rem' }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {mechanics.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-secondary)' }}>
          <Wrench size={36} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
          <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No online verified mechanics found nearby</p>
          <p style={{ fontSize: '0.85rem' }}>
            Mechanics in your zone might currently be busy or offline. Click refresh to scan again.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
          {mechanics.map((mech, index) => {
            const isTopMatch = index === 0;
            const isAssigning = assigningId === mech.id;

            return (
              <div
                key={mech.id}
                style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-md)',
                  border: isTopMatch ? '2px solid var(--primary)' : '1px solid var(--border)',
                  background: isTopMatch ? 'var(--primary-light)' : 'var(--bg-card)',
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  transition: 'all 0.15s ease'
                }}
              >
                {isTopMatch && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '-10px',
                      left: '16px',
                      background: 'var(--primary)',
                      color: 'white',
                      padding: '0.15rem 0.65rem',
                      borderRadius: 'var(--radius-full)',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase'
                    }}
                  >
                    ★ Recommended Match
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginTop: isTopMatch ? '0.25rem' : 0 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <h4 style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                        {mech.workshop_name}
                      </h4>
                      {mech.verified && (
                        <span title="Verified Partner" style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--primary)' }}>
                          <ShieldCheck size={18} />
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      {mech.specialization}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px', background: 'var(--bg-subtle)', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-sm)', fontWeight: 700, fontSize: '0.85rem' }}>
                      <Star size={14} color="#f59e0b" fill="#f59e0b" />
                      <span>{parseFloat(mech.rating).toFixed(1)}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>({mech.total_ratings})</span>
                    </div>
                  </div>
                </div>

                {/* Key Metrics: Distance & ETA */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <MapPin size={15} color="var(--primary)" />
                    <span><strong>{mech.distanceKm} km</strong> away</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={15} color="var(--accent)" />
                    <span><strong>~{mech.etaMinutes} mins</strong> ETA</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span className="status-badge status-active" style={{ fontSize: '0.65rem' }}>Available</span>
                  </div>
                </div>

                {/* Why this mechanic is recommended */}
                {mech.recommendationReasons && mech.recommendationReasons.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {mech.recommendationReasons.map((r, i) => (
                      <span
                        key={i}
                        style={{
                          background: isTopMatch ? 'rgba(37, 99, 235, 0.12)' : 'var(--bg-subtle)',
                          color: isTopMatch ? 'var(--primary)' : 'var(--text-secondary)',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          padding: '0.15rem 0.5rem',
                          borderRadius: 'var(--radius-sm)'
                        }}
                      >
                        ✓ {r}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action button */}
                <button
                  type="button"
                  onClick={() => handleSelectMechanic(mech.id)}
                  disabled={isAssigning}
                  className="btn btn-primary btn-block"
                  style={{ marginTop: '0.25rem', padding: '0.65rem' }}
                >
                  <Check size={16} />
                  <span>{isAssigning ? 'Assigning Mechanic...' : `Select ${mech.workshop_name.split(' ')[0]}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
