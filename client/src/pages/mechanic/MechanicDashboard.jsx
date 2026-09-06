import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { getBrowserLocation, reverseGeocode } from '../../services/location';
import {
  Wrench,
  Radio,
  Navigation,
  CheckCircle2,
  XCircle,
  Clock,
  Car,
  MapPin,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Star,
  Settings,
  Phone,
  User,
  Search,
  Truck,
  ArrowRight
} from 'lucide-react';

export const MechanicDashboard = () => {
  const { user, profile } = useAuth();

  const [mechProfile, setMechProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Profile edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    workshop_name: '',
    workshop_address: '',
    specialization: 'General Auto & Electrical Repair',
    phone: ''
  });

  const loadMechanicData = async () => {
    try {
      const [profRes, reqsRes] = await Promise.all([
        api.get('/mechanics/profile'),
        api.get('/mechanics/requests')
      ]);

      if (profRes.success && profRes.data) {
        setMechProfile(profRes.data);
        setEditForm({
          workshop_name: profRes.data.workshop_name || '',
          workshop_address: profRes.data.workshop_address || '',
          specialization: profRes.data.specialization || 'General Auto Repair',
          phone: profRes.data.phone || ''
        });
      }

      if (reqsRes.success) {
        setRequests(reqsRes.data || []);
      }
    } catch (err) {
      console.error('Error loading mechanic dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMechanicData();
    const interval = setInterval(loadMechanicData, 6000); // 6s polling for incoming requests
    return () => clearInterval(interval);
  }, []);

  // 1. Toggle Online / Offline Availability
  const handleToggleAvailability = async () => {
    if (!mechProfile) return;
    setTogglingAvailability(true);
    setStatusMessage('');
    try {
      const newStatus = !mechProfile.availability;
      const res = await api.patch('/mechanics/availability', { availability: newStatus });
      if (res.success) {
        setMechProfile(prev => ({ ...prev, availability: newStatus }));
        setStatusMessage(`You are now ${newStatus ? 'ONLINE & receiving requests' : 'OFFLINE'}.`);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update availability.');
    } finally {
      setTogglingAvailability(false);
    }
  };

  // 2. Update GPS Location automatically
  const handleUpdateLocation = async () => {
    setUpdatingLocation(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const coords = await getBrowserLocation();
      const readableAddress = await reverseGeocode(coords.latitude, coords.longitude);

      const res = await api.patch('/mechanics/location', {
        latitude: coords.latitude,
        longitude: coords.longitude
      });

      if (res.success) {
        setMechProfile(prev => ({
          ...prev,
          latitude: coords.latitude,
          longitude: coords.longitude
        }));
        setStatusMessage(`Location updated: ${readableAddress}`);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not update location. Please enable GPS permissions.');
    } finally {
      setUpdatingLocation(false);
    }
  };

  // 3. Accept incoming request
  const handleAcceptRequest = async (assignmentId) => {
    setActionLoadingId(assignmentId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.post(`/mechanics/requests/${assignmentId}/accept`);
      if (res.success) {
        setStatusMessage('Breakdown request accepted! Preparing dispatch.');
        loadMechanicData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to accept request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // 4. Reject incoming request
  const handleRejectRequest = async (assignmentId) => {
    if (!window.confirm('Are you sure you want to decline this request?')) return;
    setActionLoadingId(assignmentId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.post(`/mechanics/requests/${assignmentId}/reject`, {
        reason: 'Mechanic busy or unavailable'
      });
      if (res.success) {
        setStatusMessage('Request declined.');
        loadMechanicData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to decline request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // 5. Update service status (Lifecycle state machine)
  const handleUpdateServiceStatus = async (assignmentId, targetStatus) => {
    setActionLoadingId(assignmentId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.patch(`/mechanics/requests/${assignmentId}/status`, {
        status: targetStatus
      });
      if (res.success) {
        setStatusMessage(`Service updated: ${targetStatus.replace(/_/g, ' ')}`);
        loadMechanicData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update service status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // 6. Save profile edits
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/mechanics/profile', editForm);
      if (res.success) {
        setMechProfile(res.data);
        setShowEditModal(false);
        setStatusMessage('Workshop profile updated successfully.');
      }
    } catch (err) {
      alert(err.message || 'Failed to update profile');
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading mechanic workspace...</p>
      </div>
    );
  }

  const isOnline = mechProfile?.availability ?? true;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header Banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>
              {mechProfile?.workshop_name || 'Mechanic Partner Dashboard'}
            </h1>
            {mechProfile?.verified && <ShieldCheck size={22} color="var(--primary)" title="Verified Partner" />}
          </div>
          <p style={{ color: 'var(--text-secondary)' }}>
            Logged in as <strong>{profile?.name || user?.email}</strong> ({mechProfile?.specialization || 'Auto Specialist'})
          </p>
        </div>

        {/* Online / Offline Switch */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            onClick={handleToggleAvailability}
            disabled={togglingAvailability}
            className="btn"
            style={{
              padding: '0.65rem 1.25rem',
              fontWeight: 700,
              fontSize: '0.95rem',
              background: isOnline ? '#10b981' : '#64748b',
              color: 'white',
              boxShadow: isOnline ? '0 4px 12px rgba(16, 185, 129, 0.3)' : 'none'
            }}
          >
            <Radio size={18} className={isOnline ? 'spin' : ''} />
            <span>{isOnline ? 'ONLINE (Accepting Calls)' : 'OFFLINE (Unavailable)'}</span>
          </button>
        </div>
      </div>

      {/* Status Notifications */}
      {statusMessage && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="alert alert-danger">
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Grid: Workshop Status & GPS Tools */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="card-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Wrench size={18} color="var(--primary)" />
              <span>Workshop Details</span>
            </h3>
            <button onClick={() => setShowEditModal(true)} className="btn btn-secondary btn-sm" style={{ padding: '0.3rem 0.6rem' }}>
              <Settings size={14} />
              <span>Edit Profile</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.9rem' }}>
            <div><strong>Workshop:</strong> {mechProfile?.workshop_name || 'Not configured'}</div>
            <div><strong>Address:</strong> {mechProfile?.workshop_address || 'Not configured'}</div>
            <div><strong>Specialization:</strong> {mechProfile?.specialization || 'General Auto Repair'}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <strong>Rating:</strong>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: 'var(--bg-subtle)', padding: '0.15rem 0.45rem', borderRadius: 'var(--radius-sm)', fontWeight: 700 }}>
                <Star size={13} color="#f59e0b" fill="#f59e0b" />
                <span>{parseFloat(mechProfile?.rating || 4.8).toFixed(1)}</span>
                <span style={{ color: 'var(--text-muted)' }}>({mechProfile?.total_ratings || 0})</span>
              </span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Navigation size={18} color="var(--accent)" />
              <span>Mechanic Live GPS</span>
            </h3>
            <p className="card-subtitle">Broadcast your current GPS position for accurate matching</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ padding: '0.75rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem' }}>
              {mechProfile?.latitude && mechProfile?.longitude ? (
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--success)' }}>📍 GPS Location Active</div>
                  <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>
                    Coordinates: {mechProfile.latitude.toFixed(4)}, {mechProfile.longitude.toFixed(4)}
                  </div>
                </div>
              ) : (
                <div style={{ color: 'var(--text-secondary)' }}>No live GPS coordinates updated yet.</div>
              )}
            </div>

            <button
              onClick={handleUpdateLocation}
              disabled={updatingLocation}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '6px', width: 'fit-content' }}
            >
              <RefreshCw size={14} className={updatingLocation ? 'spin' : ''} />
              <span>{updatingLocation ? 'Acquiring GPS...' : 'Update My Live Location'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Incoming Breakdown Requests Feed */}
      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 className="card-title" style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Navigation size={20} color="var(--primary)" />
              <span>Incoming Breakdown Requests ({requests.length})</span>
            </h3>
            <p className="card-subtitle">Service assignments matched and dispatched to your workshop</p>
          </div>

          <button onClick={loadMechanicData} className="btn btn-secondary btn-sm" style={{ padding: '0.3rem 0.6rem' }}>
            <RefreshCw size={14} />
            <span>Refresh Feed</span>
          </button>
        </div>

        {requests.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
            <Wrench size={36} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
            <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>No active requests</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {isOnline
                ? 'Your status is ONLINE. When vehicle owners in your zone request help, they will appear here.'
                : 'You are currently OFFLINE. Toggle ONLINE above to receive customer requests.'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.75rem' }}>
            {requests.map(assignment => {
              const req = assignment.breakdown_requests || {};
              const vehicle = req?.vehicle_profiles || (req?.vehicle_brand ? {
                vehicle_type: req.vehicle_type,
                brand: req.vehicle_brand,
                model: req.vehicle_model,
                registration_number: req.vehicle_registration_number
              } : null);
              const customerName = req?.customer_name || req?.customer_username || req?.username || 'Customer';
              const isAccepted = assignment.status === 'ACCEPTED';
              const isActing = actionLoadingId === assignment.id;
              const requestId = req?.id || assignment.request_id || assignment.id;

              return (
                <div
                  key={assignment.id}
                  style={{
                    padding: '1.5rem',
                    border: isAccepted ? '2px solid #10b981' : '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    background: isAccepted ? '#f0fdf4' : 'var(--bg-card)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1.25rem',
                    boxShadow: 'var(--shadow-sm)'
                  }}
                >
                  {/* Card Header: Request ID, Status badge, and Time */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.01em' }}>
                          Request #{requestId.slice(0, 8).toUpperCase()}
                        </span>
                        <span className={`status-badge ${isAccepted ? 'status-active' : 'status-pending'}`}>
                          {assignment.status || req?.status || 'ASSIGNED'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={13} />
                        <span>Created: {new Date(req?.created_at || assignment.created_at).toLocaleString()}</span>
                      </div>
                    </div>

                    {/* Customer Quick Tag */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'var(--bg-subtle)',
                      padding: '0.35rem 0.75rem',
                      borderRadius: 'var(--radius-full)',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)'
                    }}>
                      <User size={15} color="var(--primary)" />
                      <span>{customerName}</span>
                    </div>
                  </div>

                  {/* 2-Column Info Grid: Customer, Vehicle, Location, Problem */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: '1rem',
                    background: 'var(--bg-subtle)',
                    padding: '1.1rem',
                    borderRadius: 'var(--radius-md)'
                  }}>
                    {/* 1. Customer Details */}
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.35rem', letterSpacing: '0.05em' }}>
                        Customer
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                        {customerName}
                      </div>
                      {req?.customer_phone && req?.customer_phone !== 'N/A' && (
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '3px' }}>
                          <Phone size={13} color="var(--primary)" />
                          <span>{req.customer_phone}</span>
                        </div>
                      )}
                    </div>

                    {/* 2. Vehicle Details */}
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.35rem', letterSpacing: '0.05em' }}>
                        Vehicle
                      </div>
                      {vehicle && (vehicle.brand || vehicle.model || vehicle.registration_number) ? (
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Car size={16} color="var(--primary)" />
                            <span>{vehicle.vehicle_type || 'Vehicle'} • {vehicle.brand} {vehicle.model}</span>
                          </div>
                          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Reg: <strong style={{ color: 'var(--text-primary)' }}>{vehicle.registration_number || 'N/A'}</strong>
                          </div>
                        </div>
                      ) : (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                          Standard Vehicle (No profile attached)
                        </div>
                      )}
                    </div>

                    {/* 3. Location */}
                    <div style={{ gridColumn: 'span 1' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.35rem', letterSpacing: '0.05em' }}>
                        Location
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                        <MapPin size={15} color="var(--primary)" style={{ marginTop: '2px', flexShrink: 0 }} />
                        <span>{req?.location_text || (req?.latitude && req?.longitude ? `${req.latitude.toFixed(4)}, ${req.longitude.toFixed(4)}` : 'Location available on dispatch')}</span>
                      </div>
                    </div>

                    {/* 4. Problem Description */}
                    <div style={{ gridColumn: 'span 1' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.35rem', letterSpacing: '0.05em' }}>
                        Problem Description
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                        <Wrench size={15} color="var(--accent)" style={{ marginTop: '2px', flexShrink: 0 }} />
                        <span>{req?.problem_description || 'Assistance requested'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions & Lifecycle Controls for Mechanic */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.25rem' }}>
                    {/* 1. Initial Assignment Pending Acceptance */}
                    {assignment.status === 'ASSIGNED' && (
                      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button
                          onClick={() => handleRejectRequest(assignment.id)}
                          disabled={isActing}
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                        >
                          <XCircle size={16} />
                          <span>Decline</span>
                        </button>

                        <button
                          onClick={() => handleAcceptRequest(assignment.id)}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ background: '#10b981', borderColor: '#10b981' }}
                        >
                          <CheckCircle2 size={16} />
                          <span>{isActing ? 'Accepting...' : 'Accept Service Request'}</span>
                        </button>
                      </div>
                    )}

                    {/* 2. Accepted -> Ready to Start Journey */}
                    {(assignment.status === 'ACCEPTED' || req?.status === 'MECHANIC_ACCEPTED' || (assignment.status === 'ACCEPTED' && req?.status === 'MECHANIC_ASSIGNED')) && req?.status !== 'MECHANIC_ON_THE_WAY' && req?.status !== 'MECHANIC_ARRIVED' && req?.status !== 'DIAGNOSING' && req?.status !== 'REPAIRING' && req?.status !== 'COMPLETED' && req?.status !== 'TOWING_REQUIRED' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bbf7d0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 700, fontSize: '0.875rem' }}>
                          <CheckCircle2 size={18} />
                          <span>Request Accepted — Ready for dispatch</span>
                        </div>
                        <button
                          onClick={() => handleUpdateServiceStatus(assignment.id, 'MECHANIC_ON_THE_WAY')}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Navigation size={16} />
                          <span>{isActing ? 'Updating...' : 'Start Journey'}</span>
                        </button>
                      </div>
                    )}

                    {/* 3. On the Way -> Mark Arrived */}
                    {req?.status === 'MECHANIC_ON_THE_WAY' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#eef2ff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #c7d2fe' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#4338ca', fontWeight: 700, fontSize: '0.875rem' }}>
                          <Navigation size={18} className="spin" />
                          <span>En route to breakdown location</span>
                        </div>
                        <button
                          onClick={() => handleUpdateServiceStatus(assignment.id, 'MECHANIC_ARRIVED')}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#d97706', borderColor: '#d97706' }}
                        >
                          <MapPin size={16} />
                          <span>{isActing ? 'Updating...' : 'Mark Arrived'}</span>
                        </button>
                      </div>
                    )}

                    {/* 4. Arrived -> Start Diagnosis */}
                    {req?.status === 'MECHANIC_ARRIVED' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#fffbeb', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #fde68a' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#b45309', fontWeight: 700, fontSize: '0.875rem' }}>
                          <MapPin size={18} />
                          <span>Arrived on site with customer</span>
                        </div>
                        <button
                          onClick={() => handleUpdateServiceStatus(assignment.id, 'DIAGNOSING')}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#7e22ce', borderColor: '#7e22ce' }}
                        >
                          <Search size={16} />
                          <span>{isActing ? 'Updating...' : 'Start Diagnosis'}</span>
                        </button>
                      </div>
                    )}

                    {/* 5. Diagnosing -> Start Repair OR Towing Required */}
                    {req?.status === 'DIAGNOSING' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#faf5ff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #e9d5ff' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#7e22ce', fontWeight: 700, fontSize: '0.875rem' }}>
                          <Search size={18} />
                          <span>Diagnosing vehicle & fault finding</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            onClick={() => handleUpdateServiceStatus(assignment.id, 'TOWING_REQUIRED')}
                            disabled={isActing}
                            className="btn btn-secondary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#b91c1c', borderColor: '#fca5a5' }}
                          >
                            <Truck size={16} />
                            <span>{isActing ? 'Updating...' : 'Towing Required'}</span>
                          </button>

                          <button
                            onClick={() => handleUpdateServiceStatus(assignment.id, 'REPAIRING')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ea580c', borderColor: '#ea580c' }}
                          >
                            <Wrench size={16} />
                            <span>{isActing ? 'Updating...' : 'Start Repair'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 6. Repairing -> Complete Service */}
                    {req?.status === 'REPAIRING' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#fff7ed', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #fed7aa' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#c2410c', fontWeight: 700, fontSize: '0.875rem' }}>
                          <Wrench size={18} />
                          <span>Roadside repairs in progress</span>
                        </div>
                        <button
                          onClick={() => handleUpdateServiceStatus(assignment.id, 'COMPLETED')}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#10b981', borderColor: '#10b981' }}
                        >
                          <CheckCircle2 size={16} />
                          <span>{isActing ? 'Updating...' : 'Complete Service'}</span>
                        </button>
                      </div>
                    )}

                    {/* 7. Completed */}
                    {req?.status === 'COMPLETED' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 700, fontSize: '0.9rem', background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bbf7d0' }}>
                        <CheckCircle2 size={18} />
                        <span>Service Completed! Roadside assistance finished successfully.</span>
                      </div>
                    )}

                    {/* 8. Towing Required */}
                    {req?.status === 'TOWING_REQUIRED' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#b91c1c', fontWeight: 700, fontSize: '0.9rem', background: '#fef2f2', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #fecaca' }}>
                        <Truck size={18} />
                        <span>Towing Required — Vehicle flagged for recovery transport.</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '500px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 className="card-title" style={{ marginBottom: '1rem' }}>Edit Workshop Profile</h3>
            <form onSubmit={handleSaveProfile}>
              <div className="form-group">
                <label className="form-label">Workshop / Business Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.workshop_name}
                  onChange={(e) => setEditForm({ ...editForm, workshop_name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Workshop Address</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.workshop_address}
                  onChange={(e) => setEditForm({ ...editForm, workshop_address: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Specialization</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.specialization}
                  onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Contact Phone</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
                <button type="button" onClick={() => setShowEditModal(false)} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
