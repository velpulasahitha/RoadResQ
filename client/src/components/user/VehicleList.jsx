import React, { useState } from 'react';
import { Car, Plus, Trash2, Shield, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

const VEHICLE_TYPES = ['CAR', 'BIKE', 'SUV', 'TRUCK', 'VAN', 'OTHER'];

export const VehicleList = ({ vehicles, onVehicleAdded, onVehicleDeleted, loading }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    vehicle_type: 'CAR',
    brand: '',
    model: '',
    registration_number: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await api.post('/users/vehicles', formData);
      if (res.success) {
        onVehicleAdded(res.data);
        setFormData({
          vehicle_type: 'CAR',
          brand: '',
          model: '',
          registration_number: ''
        });
        setShowAddForm(false);
      }
    } catch (err) {
      setError(err.message || 'Failed to add vehicle');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to remove this vehicle?')) return;
    try {
      await api.delete(`/users/vehicles/${id}`);
      onVehicleDeleted(id);
    } catch (err) {
      alert(err.message || 'Failed to delete vehicle');
    }
  };

  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Car size={20} color="var(--primary)" />
            <span>My Registered Vehicles</span>
          </h3>
          <p className="card-subtitle">Saved vehicles for rapid 1-click emergency dispatch</p>
        </div>
        {!showAddForm && (
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowAddForm(true)}
          >
            <Plus size={16} />
            <span>Add Vehicle</span>
          </button>
        )}
      </div>

      {showAddForm && (
        <div style={{ background: 'var(--bg-subtle)', padding: '1.25rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem', border: '1px solid var(--border)' }}>
          <h4 style={{ fontWeight: 700, marginBottom: '1rem', fontSize: '1rem' }}>Add New Vehicle</h4>

          {error && (
            <div className="alert alert-danger">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAddSubmit}>
            <div className="grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Vehicle Type</label>
                <select
                  name="vehicle_type"
                  className="form-select"
                  value={formData.vehicle_type}
                  onChange={handleChange}
                >
                  {VEHICLE_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Brand / Make</label>
                <input
                  name="brand"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Honda, Hyundai, Tata"
                  value={formData.brand}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Model</label>
                <input
                  name="model"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Activa 6G, i20, Nexon"
                  value={formData.model}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Registration / Number Plate</label>
                <input
                  name="registration_number"
                  type="text"
                  className="form-input"
                  placeholder="e.g. TS 09 AB 1234"
                  value={formData.registration_number}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAddForm(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={submitting}
              >
                {submitting ? 'Saving...' : 'Save Vehicle'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>
          Loading vehicles...
        </div>
      ) : vehicles.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem 1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
          <Car size={36} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
          <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No vehicles saved yet</p>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            Add your vehicle now so you can request roadside help with 1 click during emergencies.
          </p>
          <button className="btn btn-primary btn-sm" onClick={() => setShowAddForm(true)}>
            <Plus size={16} />
            <span>Add Your First Vehicle</span>
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {vehicles.map(v => (
            <div
              key={v.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1rem',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-card)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div style={{ background: 'var(--primary-light)', padding: '0.6rem', borderRadius: 'var(--radius-md)', color: 'var(--primary)' }}>
                  <Car size={22} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {v.brand} {v.model}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span style={{ background: 'var(--bg-subtle)', padding: '0.1rem 0.4rem', borderRadius: 'var(--radius-sm)', fontWeight: 600 }}>
                      {v.registration_number}
                    </span>
                    <span>•</span>
                    <span>{v.vehicle_type}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleDelete(v.id)}
                className="btn btn-danger btn-sm"
                title="Remove vehicle"
                style={{ padding: '0.4rem' }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
