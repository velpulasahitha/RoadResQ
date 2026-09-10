import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { getBrowserLocation, reverseGeocode } from '../../services/location';
import {
  Truck,
  Navigation,
  CheckCircle2,
  MapPin,
  Clock,
  Car,
  Phone,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Package,
  UserCheck,
  Star,
  Settings,
  DollarSign,
  Compass,
  Radio,
  Check,
  Send
} from 'lucide-react';

const CAPABILITY_OPTIONS = [
  { id: 'SPARE_PART_DELIVERY', label: 'Spare Part Delivery', icon: Package, desc: 'Deliver spare parts from auto stores to mechanics on site' },
  { id: 'MECHANIC_TRANSFER', label: 'Mechanic Transfer', icon: UserCheck, desc: 'Transport mechanics to breakdown locations' },
  { id: 'VEHICLE_TOWING', label: 'Vehicle Towing', icon: Truck, desc: 'Recover and tow disabled vehicles to service workshops' }
];

export const TransportDashboard = () => {
  const { profile } = useAuth();

  const [providerProfile, setProviderProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Location and destination state
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({
    provider_name: '',
    vehicle_type: 'VAN',
    vehicle_number: '',
    phone: '',
    capabilities: ['SPARE_PART_DELIVERY', 'MECHANIC_TRANSFER', 'VEHICLE_TOWING'],
    destination_address: '',
    destination_latitude: null,
    destination_longitude: null
  });

  const loadTransportData = async () => {
    try {
      const [profRes, reqsRes] = await Promise.all([
        api.get('/transport/profile').catch(() => ({ success: false })),
        api.get('/transport/requests').catch(() => ({ success: false, data: [] }))
      ]);

      if (profRes.success && profRes.data) {
        setProviderProfile(profRes.data);
        setProfileForm({
          provider_name: profRes.data.provider_name || '',
          vehicle_type: profRes.data.vehicle_type || 'VAN',
          vehicle_number: profRes.data.vehicle_number || '',
          phone: profRes.data.phone || '',
          capabilities: profRes.data.capabilities || ['SPARE_PART_DELIVERY', 'MECHANIC_TRANSFER', 'VEHICLE_TOWING'],
          destination_address: profRes.data.destination_address || '',
          destination_latitude: profRes.data.destination_latitude || null,
          destination_longitude: profRes.data.destination_longitude || null
        });
      }
      if (reqsRes.success) {
        setRequests(reqsRes.data || []);
      }
    } catch (err) {
      console.error('Error loading transport dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransportData();
    const interval = setInterval(loadTransportData, 5000); // 5s auto-polling
    return () => clearInterval(interval);
  }, []);

  // 1. Toggle Online / Offline Availability
  const handleToggleAvailability = async () => {
    if (!providerProfile) return;
    setStatusMessage('');
    setErrorMessage('');
    const newStatus = !providerProfile.availability;
    try {
      const res = await api.put('/transport/profile', {
        ...providerProfile,
        availability: newStatus
      });
      if (res.success) {
        setProviderProfile(prev => ({ ...prev, availability: newStatus }));
        setStatusMessage(`You are now ${newStatus ? 'ONLINE & visible for transport jobs' : 'OFFLINE'}.`);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update availability.');
    }
  };

  // 2. Update Live GPS Location using Browser Geolocation API
  const handleUpdateLocation = async () => {
    setUpdatingLocation(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const coords = await getBrowserLocation();
      const readableAddress = await reverseGeocode(coords.latitude, coords.longitude);

      const res = await api.patch('/transport/location', {
        latitude: coords.latitude,
        longitude: coords.longitude
      });

      if (res.success) {
        setProviderProfile(prev => ({
          ...prev,
          latitude: coords.latitude,
          longitude: coords.longitude
        }));
        setStatusMessage(`Live GPS updated: ${readableAddress}`);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not obtain GPS location. Please allow browser location access.');
    } finally {
      setUpdatingLocation(false);
    }
  };

  // 3. Save Profile & Capabilities Edits
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileForm.capabilities.length === 0) {
      alert('Please select at least one capability.');
      return;
    }
    try {
      const res = await api.put('/transport/profile', profileForm);
      if (res.success) {
        setProviderProfile(res.data);
        setShowProfileModal(false);
        setStatusMessage('Transport agent profile and capabilities updated successfully.');
        loadTransportData();
      }
    } catch (err) {
      alert(err.message || 'Failed to update profile.');
    }
  };

  // Capability toggle helper
  const handleToggleCapability = (capId) => {
    setProfileForm(prev => {
      const exists = prev.capabilities.includes(capId);
      const updated = exists ? prev.capabilities.filter(c => c !== capId) : [...prev.capabilities, capId];
      return { ...prev, capabilities: updated };
    });
  };

  // 4. Accept Transport Job
  const handleAcceptRequest = async (transportReqId) => {
    setActionLoadingId(transportReqId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.post(`/transport/requests/${transportReqId}/accept`);
      if (res.success) {
        setStatusMessage('Transport job accepted successfully! Navigate to pickup location.');
        loadTransportData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to accept job. It may have already been accepted.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // 5. Update Status Lifecycle
  const handleUpdateStatus = async (transportReqId, targetStatus) => {
    setActionLoadingId(transportReqId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.patch(`/transport/requests/${transportReqId}/status`, {
        status: targetStatus
      });
      if (res.success) {
        setStatusMessage(`Transport status updated: ${targetStatus.replace(/_/g, ' ')}`);
        loadTransportData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update transport status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading Transport Agent Network...</p>
      </div>
    );
  }

  const isOnline = providerProfile?.availability ?? true;
  const activeJobs = requests.filter(r => r.is_assigned_to_me && r.status !== 'COMPLETED' && r.status !== 'DELIVERED');
  const openJobs = requests.filter(r => !r.is_assigned_to_me && r.status === 'REQUESTED');
  const pastJobs = requests.filter(r => r.is_assigned_to_me && (r.status === 'COMPLETED' || r.status === 'DELIVERED'));

  const totalEstimatedEarnings = requests
    .filter(r => r.is_assigned_to_me && (r.status === 'COMPLETED' || r.status === 'DELIVERED'))
    .reduce((sum, r) => sum + (parseFloat(r.estimated_earning) || 0), 0);

  const getJobBadge = (type) => {
    switch (type) {
      case 'SPARE_PART_DELIVERY':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#eff6ff', color: '#1d4ed8', padding: '0.2rem 0.55rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.8rem', border: '1px solid #bfdbfe' }}>
            <Package size={13} /> Spare Part Delivery
          </span>
        );
      case 'MECHANIC_TRANSFER':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#faf5ff', color: '#7e22ce', padding: '0.2rem 0.55rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.8rem', border: '1px solid #e9d5ff' }}>
            <UserCheck size={13} /> Mechanic Transfer
          </span>
        );
      case 'VEHICLE_TOWING':
      case 'TOWING':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fef2f2', color: '#b91c1c', padding: '0.2rem 0.55rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.8rem', border: '1px solid #fecaca' }}>
            <Truck size={13} /> Vehicle Towing
          </span>
        );
      default:
        return <span className="status-badge status-pending">{type}</span>;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header Banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>
              {providerProfile?.provider_name || 'Transport Agent Hub'}
            </h1>
            {providerProfile?.verified && <ShieldCheck size={22} color="var(--primary)" title="Verified Transport Partner" />}
          </div>
          <p style={{ color: 'var(--text-secondary)' }}>
            Logged in as <strong>{profile?.name || 'Agent'}</strong> • Vehicle: <strong>{providerProfile?.vehicle_type || 'VAN'} ({providerProfile?.vehicle_number || 'TS 09 EQ 8888'})</strong>
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Online/Offline Toggle */}
          <button
            onClick={handleToggleAvailability}
            className="btn"
            style={{
              padding: '0.6rem 1.15rem',
              fontWeight: 700,
              fontSize: '0.9rem',
              background: isOnline ? '#10b981' : '#64748b',
              color: 'white',
              boxShadow: isOnline ? '0 4px 12px rgba(16, 185, 129, 0.3)' : 'none'
            }}
          >
            <Radio size={16} className={isOnline ? 'spin' : ''} />
            <span>{isOnline ? 'ONLINE (Ready for Tasks)' : 'OFFLINE'}</span>
          </button>

          <button onClick={loadTransportData} className="btn btn-secondary btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <RefreshCw size={14} />
            <span>Refresh</span>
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

      {/* Grid: Agent Capabilities & Live Route Summary */}
      <div className="grid-2">
        {/* Capabilities Card */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="card-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Truck size={18} color="var(--primary)" />
              <span>Agent Capabilities & Profile</span>
            </h3>
            <button onClick={() => setShowProfileModal(true)} className="btn btn-secondary btn-sm" style={{ padding: '0.3rem 0.6rem' }}>
              <Settings size={14} />
              <span>Configure</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.9rem' }}>
            <div>
              <strong style={{ color: 'var(--text-secondary)' }}>Configured Capabilities:</strong>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                {(providerProfile?.capabilities || ['SPARE_PART_DELIVERY', 'MECHANIC_TRANSFER', 'VEHICLE_TOWING']).map(cap => (
                  <span key={cap} style={{ background: 'var(--bg-subtle)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 600, border: '1px solid var(--border)' }}>
                    {cap === 'SPARE_PART_DELIVERY' && '📦 Spare Parts'}
                    {cap === 'MECHANIC_TRANSFER' && '👨🔧 Mechanic Transit'}
                    {cap === 'VEHICLE_TOWING' && '🚗 Vehicle Towing'}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Star size={14} color="#f59e0b" fill="#f59e0b" />
                <strong>Rating: {parseFloat(providerProfile?.rating || 4.8).toFixed(1)}</strong>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Trips Completed: <strong>{providerProfile?.completed_trips || 0}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* GPS & Direction Routing Card */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="card-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Compass size={18} color="var(--primary)" />
              <span>GPS & Route Awareness</span>
            </h3>
            <button
              onClick={handleUpdateLocation}
              disabled={updatingLocation}
              className="btn btn-primary btn-sm"
              style={{ padding: '0.3rem 0.6rem', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Navigation size={13} className={updatingLocation ? 'spin' : ''} />
              <span>{updatingLocation ? 'Locating...' : 'Update Live GPS'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MapPin size={15} color="var(--primary)" />
              <span>
                Current GPS: <strong>{providerProfile?.latitude?.toFixed(4)}, {providerProfile?.longitude?.toFixed(4)}</strong>
              </span>
            </div>

            <div style={{ background: 'var(--bg-subtle)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                Target Travel Destination (Optional Route Matching)
              </div>
              <div style={{ fontWeight: 600, fontSize: '0.85rem', marginTop: '2px', color: providerProfile?.destination_address ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                {providerProfile?.destination_address || 'No destination active (Accepting all nearby jobs)'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ACTIVE TRANSPORT JOBS SECTION */}
      {activeJobs.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--primary)', boxShadow: '0 4px 14px rgba(37, 99, 235, 0.1)' }}>
          <div className="card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.25rem', color: 'var(--primary)' }}>
              <Navigation size={22} className="spin" />
              <span>Active Job in Progress ({activeJobs.length})</span>
            </h3>
            <p className="card-subtitle">Execute the transport lifecycle steps to complete your delivery</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '1rem' }}>
            {activeJobs.map(job => {
              const isActing = actionLoadingId === job.id;
              const reqData = job.breakdown_requests || {};
              const customer = reqData.users || {};
              const vehicle = reqData.vehicle_profiles || {};
              const partOrder = job.spare_part_orders || {};
              const partStore = partOrder.spare_part_stores || {};
              const mech = job.mechanics || {};

              return (
                <div
                  key={job.id}
                  style={{
                    background: 'var(--bg-card)',
                    border: '1.5px solid var(--primary)',
                    borderRadius: 'var(--radius-md)',
                    padding: '1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {getJobBadge(job.type)}
                        <span style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                          Job #{job.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span className="status-badge status-active">{job.status}</span>
                      </div>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#16a34a' }}>
                      Est. Earning: ₹{job.estimated_earning || 120}
                    </div>
                  </div>

                  {/* Route information */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', background: 'var(--bg-subtle)', padding: '0.9rem', borderRadius: 'var(--radius-sm)' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        📍 Pickup Point
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: '2px' }}>
                        {job.pickup_location || 'Location available'}
                      </div>
                      {job.type === 'SPARE_PART_DELIVERY' && partStore.phone && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Store Contact: {partStore.phone}
                        </div>
                      )}
                    </div>

                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        🏁 Destination Drop
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: '2px' }}>
                        {job.drop_location || 'Location available'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        {customer.name ? `Customer: ${customer.name} (${customer.phone || 'N/A'})` : ''}
                        {mech.workshop_name ? ` • Mechanic: ${mech.workshop_name}` : ''}
                      </div>
                    </div>
                  </div>

                  {/* Context notes */}
                  {job.type === 'SPARE_PART_DELIVERY' && (
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-primary)', background: '#eff6ff', padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bfdbfe' }}>
                      📦 <strong>Package:</strong> {partOrder.part_name || job.notes} (Qty: {partOrder.quantity || 1})
                    </div>
                  )}

                  {job.type === 'VEHICLE_TOWING' && vehicle.brand && (
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-primary)', background: '#fef2f2', padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-sm)', border: '1px solid #fecaca' }}>
                      🚗 <strong>Vehicle:</strong> {vehicle.brand} {vehicle.model} ({vehicle.registration_number}) — {vehicle.vehicle_type}
                    </div>
                  )}

                  {/* Lifecycle Action Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
                    {/* SPARE_PART_DELIVERY LIFECYCLE */}
                    {job.type === 'SPARE_PART_DELIVERY' && (
                      <>
                        {job.status === 'ACCEPTED' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'ARRIVING_PICKUP')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                          >
                            <Navigation size={14} />
                            <span>{isActing ? 'Updating...' : 'Arriving at Store'}</span>
                          </button>
                        )}
                        {job.status === 'ARRIVING_PICKUP' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'PICKED_UP')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#d97706', borderColor: '#d97706' }}
                          >
                            <Package size={14} />
                            <span>{isActing ? 'Updating...' : 'Picked Up Part from Store'}</span>
                          </button>
                        )}
                        {job.status === 'PICKED_UP' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'IN_TRANSIT')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#2563eb', borderColor: '#2563eb' }}
                          >
                            <Navigation size={14} />
                            <span>{isActing ? 'Updating...' : 'Start Transit to Mechanic'}</span>
                          </button>
                        )}
                        {job.status === 'IN_TRANSIT' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'DELIVERED')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#10b981', borderColor: '#10b981' }}
                          >
                            <CheckCircle2 size={14} />
                            <span>{isActing ? 'Updating...' : 'Delivered to Mechanic On-Site'}</span>
                          </button>
                        )}
                      </>
                    )}

                    {/* MECHANIC_TRANSFER LIFECYCLE */}
                    {job.type === 'MECHANIC_TRANSFER' && (
                      <>
                        {job.status === 'ACCEPTED' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'ARRIVING_PICKUP')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                          >
                            <Navigation size={14} />
                            <span>{isActing ? 'Updating...' : 'Arriving at Pickup'}</span>
                          </button>
                        )}
                        {job.status === 'ARRIVING_PICKUP' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'MECHANIC_PICKED_UP')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#d97706', borderColor: '#d97706' }}
                          >
                            <UserCheck size={14} />
                            <span>{isActing ? 'Updating...' : 'Mechanic Onboard'}</span>
                          </button>
                        )}
                        {(job.status === 'MECHANIC_PICKED_UP' || job.status === 'PICKED_UP') && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'IN_TRANSIT')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#2563eb', borderColor: '#2563eb' }}
                          >
                            <Navigation size={14} />
                            <span>{isActing ? 'Updating...' : 'In Transit to Destination'}</span>
                          </button>
                        )}
                        {job.status === 'IN_TRANSIT' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'DELIVERED')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#10b981', borderColor: '#10b981' }}
                          >
                            <CheckCircle2 size={14} />
                            <span>{isActing ? 'Updating...' : 'Delivered to Breakdown Location'}</span>
                          </button>
                        )}
                      </>
                    )}

                    {/* VEHICLE_TOWING LIFECYCLE */}
                    {(job.type === 'VEHICLE_TOWING' || job.type === 'TOWING') && (
                      <>
                        {job.status === 'ACCEPTED' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'ARRIVING_PICKUP')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                          >
                            <Navigation size={14} />
                            <span>{isActing ? 'Updating...' : 'Arriving at Breakdown'}</span>
                          </button>
                        )}
                        {job.status === 'ARRIVING_PICKUP' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'VEHICLE_PICKED_UP')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#d97706', borderColor: '#d97706' }}
                          >
                            <Truck size={14} />
                            <span>{isActing ? 'Updating...' : 'Vehicle Hooked / Picked Up'}</span>
                          </button>
                        )}
                        {(job.status === 'VEHICLE_PICKED_UP' || job.status === 'PICKED_UP') && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'TOWING')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#2563eb', borderColor: '#2563eb' }}
                          >
                            <Navigation size={14} />
                            <span>{isActing ? 'Updating...' : 'Start Towing to Workshop'}</span>
                          </button>
                        )}
                        {job.status === 'TOWING' && (
                          <button
                            onClick={() => handleUpdateStatus(job.id, 'WORKSHOP')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ background: '#10b981', borderColor: '#10b981' }}
                          >
                            <CheckCircle2 size={14} />
                            <span>{isActing ? 'Updating...' : 'Delivered to Workshop'}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* AVAILABLE TRANSPORT REQUESTS FEED */}
      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem' }}>
              <Compass size={20} color="var(--primary)" />
              <span>Available Transport Requests ({openJobs.length})</span>
            </h3>
            <p className="card-subtitle">
              Jobs matched to your vehicle capabilities and proximity (Haversine ranked)
            </p>
          </div>
        </div>

        {openJobs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
            <Truck size={36} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
            <p style={{ fontWeight: 700 }}>No open transport jobs matching your capabilities</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              When mechanics request spare parts, transit, or vehicle recovery, available jobs will appear here in real-time.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.75rem' }}>
            {openJobs.map(job => {
              const isActing = actionLoadingId === job.id;
              const reqData = job.breakdown_requests || {};
              const vehicle = reqData.vehicle_profiles || {};
              const partOrder = job.spare_part_orders || {};
              const partStore = partOrder.spare_part_stores || {};
              const mech = job.mechanics || partOrder.mechanics || {};
              const isSparePart = job.type === 'SPARE_PART_DELIVERY';
              const partName = partOrder.part_name || job.notes?.replace('Part: ', '').split(' (Qty')[0] || 'Spare Part';
              const partQty = partOrder.quantity || 1;
              const partPrice = parseFloat(partOrder.price || 0) * partQty;

              return (
                <div
                  key={job.id}
                  style={{
                    padding: '1.25rem',
                    border: '1.5px solid var(--accent)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-card)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                  }}
                >
                  {/* Card Header: Type Badge, Order / Job ID, Distance, Earnings */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {getJobBadge(job.type)}
                      <span style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                        {isSparePart && partOrder.id ? `Order #${partOrder.id.slice(0, 8).toUpperCase()}` : `Job #${job.id.slice(0, 8).toUpperCase()}`}
                      </span>
                      <span className="status-badge status-pending">OPEN</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {job.distance_km !== null && (
                        <span style={{ fontSize: '0.8rem', background: 'var(--bg-subtle)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
                          📍 {job.distance_km} km away
                        </span>
                      )}
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block' }}>
                          Est. Earnings
                        </span>
                        <span style={{ fontWeight: 800, fontSize: '1.15rem', color: '#16a34a' }}>
                          ₹{job.estimated_earning || 120}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Product Details Section (For Spare Part Delivery) */}
                  {isSparePart && (
                    <div style={{ background: '#f8fafc', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Package size={18} color="var(--primary)" />
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                            Product: {partName} <span style={{ color: 'var(--primary)' }}>× {partQty}</span>
                          </div>
                          {partStore.store_name && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                              Store: <strong>{partStore.store_name}</strong>
                            </div>
                          )}
                        </div>
                      </div>

                      {partPrice > 0 && (
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          Order Value: <strong style={{ color: 'var(--text-primary)' }}>₹{partPrice.toLocaleString()}</strong>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Route: Pickup -> Destination */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', background: 'var(--bg-subtle)', padding: '0.85rem', borderRadius: 'var(--radius-sm)' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        📍 Pickup Location
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '0.875rem', marginTop: '2px' }}>
                        {job.pickup_location || 'Location available'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        🏁 Deliver To
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '0.875rem', marginTop: '2px' }}>
                        {job.drop_location || 'Location available'}
                      </div>
                      {mech.workshop_name && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Recipient: {mech.workshop_name}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Vehicle Context Preview for Towing */}
                  {job.type === 'VEHICLE_TOWING' && vehicle.brand && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', background: '#fef2f2', padding: '0.5rem 0.75rem', borderRadius: '4px', border: '1px solid #fecaca' }}>
                      🚗 <strong>Vehicle to Recover:</strong> {vehicle.brand} {vehicle.model} ({vehicle.registration_number}) — {vehicle.vehicle_type}
                    </div>
                  )}

                  {/* Accept Button */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                    <button
                      onClick={() => handleAcceptRequest(job.id)}
                      disabled={isActing}
                      className="btn btn-primary btn-sm"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, padding: '0.5rem 1.25rem' }}
                    >
                      <CheckCircle2 size={16} />
                      <span>{isActing ? 'Accepting...' : 'Accept Job'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Profile & Capabilities Modal */}
      {showProfileModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '560px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 className="card-title" style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Settings size={20} color="var(--primary)" />
              <span>Configure Transport Capabilities</span>
            </h3>

            <form onSubmit={handleSaveProfile}>
              <div className="form-group">
                <label className="form-label">Agent / Fleet Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={profileForm.provider_name}
                  onChange={(e) => setProfileForm({ ...profileForm, provider_name: e.target.value })}
                  required
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Vehicle Type</label>
                  <select
                    className="form-input"
                    value={profileForm.vehicle_type}
                    onChange={(e) => setProfileForm({ ...profileForm, vehicle_type: e.target.value })}
                  >
                    <option value="BIKE">Bike / Two-Wheeler (Fast Parts Delivery)</option>
                    <option value="AUTO">Auto / Three-Wheeler</option>
                    <option value="CAR">Car / Hatchback / Sedan</option>
                    <option value="VAN">Van / Utility (Bolero, Omni)</option>
                    <option value="TOW_TRUCK">Flatbed Tow Truck (Vehicle Recovery)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Vehicle Number</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="TS 09 EQ 8888"
                    value={profileForm.vehicle_number}
                    onChange={(e) => setProfileForm({ ...profileForm, vehicle_number: e.target.value })}
                    required
                  />
                </div>
              </div>

              {/* Capabilities Checkboxes */}
              <div className="form-group" style={{ marginTop: '0.5rem' }}>
                <label className="form-label" style={{ fontWeight: 800 }}>
                  Active Service Capabilities (Select what you are willing to deliver)
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {CAPABILITY_OPTIONS.map(opt => {
                    const Icon = opt.icon;
                    const isChecked = profileForm.capabilities.includes(opt.id);

                    return (
                      <div
                        key={opt.id}
                        onClick={() => handleToggleCapability(opt.id)}
                        style={{
                          padding: '0.75rem',
                          border: isChecked ? '2px solid var(--primary)' : '1px solid var(--border)',
                          borderRadius: 'var(--radius-sm)',
                          background: isChecked ? 'var(--primary-light)' : 'var(--bg-subtle)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.75rem'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          style={{ marginTop: '3px', cursor: 'pointer' }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Icon size={16} color="var(--primary)" />
                            <span>{opt.label}</span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {opt.desc}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Destination Route */}
              <div className="form-group" style={{ marginTop: '0.75rem' }}>
                <label className="form-label">Intended Direction / Destination (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Electronic City, Madhapur, Hitech City"
                  value={profileForm.destination_address}
                  onChange={(e) => setProfileForm({ ...profileForm, destination_address: e.target.value })}
                />
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                  If you are travelling along a route, jobs in your direction will be prioritized on your dashboard.
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="button" onClick={() => setShowProfileModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Capabilities
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
