import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getBrowserLocation, getNetworkLocation, reverseGeocode } from '../../services/location';
import { api } from '../../services/api';
import {
  MapPin,
  Car,
  AlertTriangle,
  RefreshCw,
  Send,
  AlertCircle,
  CheckCircle2,
  Globe,
  Info
} from 'lucide-react';

const COMMON_PROBLEMS = [
  'Engine will not start',
  'Flat tyre / Puncture',
  'Dead battery / Jumpstart required',
  'Brake failure / Noise',
  'Engine overheating & smoke',
  'Clutch / Transmission failure',
  'Electrical failure / Lights off',
  'Out of fuel'
];

export const RequestAssistance = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [problemDescription, setProblemDescription] = useState('');

  // Location state
  const [locationState, setLocationState] = useState({
    loading: true,
    latitude: null,
    longitude: null,
    locationText: '',
    source: '',
    error: '',
    isPermissionDenied: false
  });

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const acquireLocation = async (forceNetwork = false) => {
    setLocationState(prev => ({ ...prev, loading: true, error: '', isPermissionDenied: false }));
    try {
      let coords;
      if (forceNetwork) {
        coords = await getNetworkLocation();
      } else {
        coords = await getBrowserLocation();
      }

      const readableAddress = await reverseGeocode(
        coords.latitude,
        coords.longitude,
        coords.city ? `${coords.city}, ${coords.region || coords.country_name || ''}` : ''
      );

      setLocationState({
        loading: false,
        latitude: coords.latitude,
        longitude: coords.longitude,
        locationText: readableAddress,
        source: coords.source === 'network_ip' ? 'Network Detected' : 'Browser GPS',
        error: '',
        isPermissionDenied: false
      });
    } catch (err) {
      console.warn('Location detection error:', err);
      setLocationState(prev => ({
        ...prev,
        loading: false,
        error: err.message || 'Could not acquire GPS position.',
        isPermissionDenied: !!err.isPermissionDenied
      }));
    }
  };

  useEffect(() => {
    // 1. Fetch user's registered vehicles
    api.get('/users/vehicles')
      .then(res => {
        if (res.data && res.data.length > 0) {
          setVehicles(res.data);
          setSelectedVehicleId(res.data[0].id);
        }
      })
      .catch(err => console.error('Error fetching vehicles:', err));

    // 2. Automatically acquire location on load
    acquireLocation();
  }, []);

  const handleSelectProblemTag = (tag) => {
    if (problemDescription.includes(tag)) {
      setProblemDescription(prev => prev.replace(tag, '').replace(/,\s*,/, ',').trim());
    } else {
      setProblemDescription(prev => (prev ? `${prev}, ${tag}` : tag));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!locationState.latitude || !locationState.longitude) {
      setFormError('Location is required. Please click "Retry GPS" or "Auto-Detect Location" below.');
      return;
    }

    if (!problemDescription.trim()) {
      setFormError('Please select or describe the problem with your vehicle.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        vehicle_id: selectedVehicleId || null,
        problem_description: problemDescription.trim(),
        latitude: locationState.latitude,
        longitude: locationState.longitude,
        location_text: locationState.locationText
      };

      const res = await api.post('/requests', payload);

      if (res.success && res.data) {
        navigate(`/requests/${res.data.id}`);
      } else {
        throw new Error(res.message || 'Failed to submit request');
      }
    } catch (err) {
      setFormError(err.message || 'Failed to submit breakdown request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertTriangle color="var(--accent)" />
          <span>Request Roadside Assistance</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Emergency dispatch will match the nearest available verified mechanic to your location.
        </p>
      </div>

      {formError && (
        <div className="alert alert-danger" style={{ marginBottom: '1.5rem' }}>
          <AlertCircle size={18} />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        {/* 1. AUTOMATIC GPS LOCATION CARD */}
        <div style={{ background: 'var(--bg-subtle)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <label className="form-label" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MapPin size={18} color="var(--primary)" />
              <span>Breakdown Location (Auto-Detected)</span>
            </label>

            <button
              type="button"
              onClick={() => acquireLocation(false)}
              disabled={locationState.loading}
              className="btn btn-secondary btn-sm"
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem' }}
            >
              <RefreshCw size={14} className={locationState.loading ? 'spin' : ''} />
              <span>Refresh GPS</span>
            </button>
          </div>

          {locationState.loading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', fontSize: '0.9rem', padding: '0.5rem 0' }}>
              <RefreshCw size={16} className="spin" />
              <span>Detecting your breakdown location automatically...</span>
            </div>
          ) : locationState.error ? (
            <div style={{ background: '#fef2f2', border: '1px solid #fee2e2', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <div style={{ color: 'var(--danger)', fontSize: '0.9rem', marginBottom: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{locationState.error}</span>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => acquireLocation(false)}
                >
                  <RefreshCw size={14} />
                  <span>Retry Browser GPS</span>
                </button>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => acquireLocation(true)}
                  style={{ background: 'var(--secondary)' }}
                >
                  <Globe size={14} />
                  <span>Auto-Detect via Network/IP</span>
                </button>
              </div>

              {locationState.isPermissionDenied && (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.65rem' }}>
                  💡 Tip: Look at your browser address bar (top left), click the site permissions / lock icon, and set <strong>Location</strong> to <strong>Allow</strong>.
                </p>
              )}
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', fontWeight: 700, fontSize: '0.95rem' }}>
                  <CheckCircle2 size={18} />
                  <span>{locationState.locationText}</span>
                </div>
                <span className="status-badge status-active" style={{ fontSize: '0.7rem' }}>
                  {locationState.source}
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                Coordinates: {locationState.latitude?.toFixed(5)}, {locationState.longitude?.toFixed(5)} (Stored automatically)
              </div>
            </div>
          )}
        </div>

        {/* 2. SELECT VEHICLE */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Car size={18} color="var(--primary)" />
            <span>Select Vehicle</span>
          </label>

          {vehicles.length > 0 ? (
            <select
              className="form-select"
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
            >
              {vehicles.map(v => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.model} ({v.registration_number}) — {v.vehicle_type}
                </option>
              ))}
            </select>
          ) : (
            <div style={{ padding: '0.85rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', fontSize: '0.9rem' }}>
              No registered vehicles found.{' '}
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                style={{ color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
              >
                Add a vehicle on your Dashboard
              </button>{' '}
              or submit emergency call directly.
            </div>
          )}
        </div>

        {/* 3. PROBLEM DESCRIPTION */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Common Symptoms (Click to add)</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
            {COMMON_PROBLEMS.map(prob => {
              const selected = problemDescription.includes(prob);
              return (
                <button
                  key={prob}
                  type="button"
                  onClick={() => handleSelectProblemTag(prob)}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: selected ? '1px solid var(--primary)' : '1px solid var(--border)',
                    background: selected ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: selected ? 'var(--primary)' : 'var(--text-secondary)'
                  }}
                >
                  {selected ? '✓ ' : '+ '}{prob}
                </button>
              );
            })}
          </div>

          <label className="form-label" htmlFor="problem_description">Detailed Problem Description</label>
          <textarea
            id="problem_description"
            className="form-textarea"
            rows={3}
            placeholder="Describe what happened (e.g. Car won't crank, clicking sound from battery, stopped near highway exit)..."
            value={problemDescription}
            onChange={(e) => setProblemDescription(e.target.value)}
            required
          />
        </div>

        {/* SUBMIT BUTTON */}
        <button
          type="submit"
          className="btn btn-primary btn-block"
          style={{ padding: '0.85rem', fontSize: '1rem', background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)' }}
          disabled={submitting || locationState.loading || !locationState.latitude}
        >
          <Send size={18} />
          <span>{submitting ? 'Dispatching Breakdown Request...' : 'Send Emergency Request Now'}</span>
        </button>
      </form>
    </div>
  );
};
