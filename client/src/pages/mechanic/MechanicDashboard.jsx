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
  ArrowRight,
  Package,
  Store,
  Check,
  Tag,
  AlertTriangle,
  Info
} from 'lucide-react';

export const MechanicDashboard = () => {
  const { user, profile } = useAuth();

  const [mechProfile, setMechProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [catalogParts, setCatalogParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Estimate state per assignment
  const [estimateForms, setEstimateForms] = useState({});

  // Profile edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    workshop_name: '',
    workshop_address: '',
    specialization: 'General Auto & Electrical Repair',
    phone: ''
  });

  // Spare part order modal state
  const [showPartModal, setShowPartModal] = useState(false);
  const [availableStores, setAvailableStores] = useState([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [partOrderForm, setPartOrderForm] = useState({
    request_id: null,
    part_id: '',
    part_name: '',
    quantity: 1,
    price: 0,
    store_id: '',
    notes: ''
  });

  // Towing modal state
  const [showTowingModal, setShowTowingModal] = useState(false);
  const [towingForm, setTowingForm] = useState({
    request_id: null,
    drop_location: '',
    notes: ''
  });

  // Mechanic Transit modal state
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({
    request_id: null,
    pickup_location: '',
    drop_location: '',
    notes: ''
  });

  const handleEstimateChange = (assignmentId, field, value) => {
    setEstimateForms(prev => ({
      ...prev,
      [assignmentId]: {
        ...(prev[assignmentId] || {}),
        [field]: value
      }
    }));
  };

  const handleSaveEstimate = async (assignmentId) => {
    setActionLoadingId(assignmentId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const form = estimateForms[assignmentId] || {};
      const res = await api.patch(`/mechanics/requests/${assignmentId}/estimate`, {
        estimated_labor_cost: form.labor || 0,
        estimated_parts_cost: form.parts || 0,
        estimate_notes: form.notes || ''
      });
      if (res.success) {
        setStatusMessage('Repair estimate saved and sent to vehicle owner timeline.');
        loadMechanicData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save repair estimate.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const fetchAvailableStores = async (partId, partName, quantity) => {
    setLoadingStores(true);
    try {
      const params = new URLSearchParams();
      if (partId) params.append('part_id', partId);
      if (partName) params.append('part_name', partName);
      if (quantity) params.append('quantity', quantity);
      if (mechProfile?.latitude && mechProfile?.longitude) {
        params.append('latitude', mechProfile.latitude);
        params.append('longitude', mechProfile.longitude);
      }
      const res = await api.get(`/spare-parts/stores/available?${params.toString()}`);
      if (res.success) {
        const stores = res.data || [];
        setAvailableStores(stores);

        // If previously selected store is no longer selectable with the updated quantity, reset selection
        if (partOrderForm.store_id) {
          const matched = stores.find(s => s.store_id === partOrderForm.store_id);
          if (matched && !matched.is_selectable) {
            setPartOrderForm(prev => ({ ...prev, store_id: '', store_name: '' }));
          }
        }
      }
    } catch (err) {
      console.error('Error fetching available stores:', err);
    } finally {
      setLoadingStores(false);
    }
  };

  const handleOpenPartModal = (requestId) => {
    setPartOrderForm({
      request_id: requestId,
      part_id: '',
      part_name: '',
      part_number: '',
      brand: '',
      quantity: 1,
      price: 0,
      store_id: '',
      store_name: '',
      notes: ''
    });
    setAvailableStores([]);
    setShowPartModal(true);
    fetchAvailableStores('', '', 1);
  };

  const handleSelectCatalogPart = (e) => {
    const selectedId = e.target.value;
    if (!selectedId) {
      setPartOrderForm(prev => ({ ...prev, part_id: '', part_name: '', part_number: '', brand: '', price: 0, store_id: '', store_name: '' }));
      fetchAvailableStores('', '', partOrderForm.quantity);
      return;
    }
    const part = catalogParts.find(p => p.id === selectedId);
    if (part) {
      setPartOrderForm(prev => ({
        ...prev,
        part_id: part.id,
        part_name: part.name,
        part_number: part.part_number || part.sku_number || '',
        brand: part.brand || '',
        price: parseFloat(part.price) || 0,
        store_id: '',
        store_name: ''
      }));
      fetchAvailableStores(part.id, part.name, partOrderForm.quantity);
    }
  };

  const handlePartNameInput = (nameVal) => {
    setPartOrderForm(prev => ({
      ...prev,
      part_name: nameVal,
      part_id: '',
      store_id: '',
      store_name: ''
    }));
  };

  const handleSearchStores = () => {
    fetchAvailableStores(partOrderForm.part_id, partOrderForm.part_name, partOrderForm.quantity);
  };

  const handleSelectStore = (store) => {
    if (!store.is_selectable) {
      alert(`Cannot select ${store.store_name}: Insufficient stock. Store only has ${store.stock_quantity} units available.`);
      return;
    }
    setPartOrderForm(prev => ({
      ...prev,
      store_id: store.store_id,
      store_name: store.store_name,
      price: store.unit_price || store.price || prev.price,
      part_id: store.part_id || prev.part_id,
      part_name: store.part_name || prev.part_name,
      part_number: store.part_number || store.sku_number || prev.part_number,
      brand: store.brand || prev.brand
    }));
  };

  const handleSubmitPartOrder = async (e) => {
    e.preventDefault();
    if (!partOrderForm.part_name.trim()) {
      alert('Please enter or select a spare part name.');
      return;
    }
    if (!partOrderForm.store_id) {
      alert('Please select an available store with sufficient stock from the recommendations below.');
      return;
    }
    setActionLoadingId(partOrderForm.request_id);
    try {
      const res = await api.post('/spare-parts/orders', partOrderForm);
      if (res.success) {
        setShowPartModal(false);
        const selectedStore = availableStores.find(s => s.store_id === partOrderForm.store_id);
        setStatusMessage(`Spare part ordered: ${partOrderForm.part_name} (${partOrderForm.quantity}x) from ${selectedStore?.store_name || 'Store'}. Dispatched to partner store.`);
        loadMechanicData();
      }
    } catch (err) {
      alert(err.message || 'Failed to order spare part.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenTowingModal = (requestId) => {
    setTowingForm({
      request_id: requestId,
      drop_location: mechProfile?.workshop_address || 'Service Workshop Hub, Hitech City',
      notes: 'Vehicle requires towing transport to workshop'
    });
    setShowTowingModal(true);
  };

  const handleSubmitTowing = async (e) => {
    e.preventDefault();
    setActionLoadingId(towingForm.request_id);
    try {
      const res = await api.post('/transport/towing', towingForm);
      if (res.success) {
        setShowTowingModal(false);
        setStatusMessage('Towing recovery requested! Transport fleet notified.');
        loadMechanicData();
      }
    } catch (err) {
      alert(err.message || 'Failed to request towing.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenTransferModal = (requestId, dropLocation) => {
    setTransferForm({
      request_id: requestId,
      pickup_location: mechProfile?.workshop_address || 'Mechanic Current Location',
      drop_location: dropLocation || 'Breakdown Scene',
      notes: 'Mechanic requires transport transit to customer location'
    });
    setShowTransferModal(true);
  };

  const handleSubmitTransfer = async (e) => {
    e.preventDefault();
    setActionLoadingId(transferForm.request_id);
    try {
      const res = await api.post('/transport/mechanic-transfer', transferForm);
      if (res.success) {
        setShowTransferModal(false);
        setStatusMessage('Mechanic transit requested! Transport agent network notified.');
        loadMechanicData();
      }
    } catch (err) {
      alert(err.message || 'Failed to request transit.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const loadMechanicData = async () => {
    try {
      const [profRes, reqsRes, partsRes] = await Promise.all([
        api.get('/mechanics/profile'),
        api.get('/mechanics/requests'),
        api.get('/spare-parts').catch(() => ({ success: false, data: [] }))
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

      if (partsRes.success) {
        setCatalogParts(partsRes.data || []);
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
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 600 }}>{req?.location_text || 'Location available'}</span>
                          {req?.latitude && req?.longitude && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              GPS: {parseFloat(req.latitude).toFixed(4)}, {parseFloat(req.longitude).toFixed(4)}
                            </span>
                          )}
                        </div>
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

                      {/* 2. Accepted -> Start Journey */}
                      {assignment.status === 'ACCEPTED' && ['MECHANIC_ASSIGNED', 'ACCEPTED', 'MECHANIC_ACCEPTED'].includes(req?.status || assignment.status) && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#eff6ff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bfdbfe' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1d4ed8', fontWeight: 700, fontSize: '0.875rem' }}>
                            <CheckCircle2 size={18} />
                            <span>Request Accepted — Ready to depart for breakdown</span>
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                              onClick={() => handleOpenTransferModal(requestId, req?.location_text)}
                              disabled={isActing}
                              className="btn btn-secondary btn-sm"
                              style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#7e22ce', borderColor: '#d8b4fe', background: '#faf5ff' }}
                            >
                              <Truck size={14} />
                              <span>Request Transit</span>
                            </button>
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
                        </div>
                      )}

                      {/* 3. On the Way -> Mark Arrived */}
                      {(req?.status === 'MECHANIC_ON_THE_WAY' || assignment.status === 'MECHANIC_ON_THE_WAY') && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#eef2ff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #c7d2fe' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#4338ca', fontWeight: 700, fontSize: '0.875rem' }}>
                            <Navigation size={18} className="spin" />
                            <span>En route to breakdown location</span>
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                              onClick={() => handleOpenTransferModal(requestId, req?.location_text)}
                              disabled={isActing}
                              className="btn btn-secondary btn-sm"
                              style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#7e22ce', borderColor: '#d8b4fe', background: '#faf5ff' }}
                            >
                              <Truck size={14} />
                              <span>Request Transit</span>
                            </button>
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
                        </div>
                      )}

                      {/* 4. Arrived -> Start Diagnosis */}
                      {(req?.status === 'MECHANIC_ARRIVED' || assignment.status === 'MECHANIC_ARRIVED') && (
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

                      {/* 5. Diagnosing -> Show Estimate + Repair/Spare-Part/Towing Choices */}
                      {(req?.status === 'DIAGNOSING' || assignment.status === 'DIAGNOSING') && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: '#faf5ff', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid #e9d5ff' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#7e22ce', fontWeight: 800, fontSize: '0.95rem' }}>
                            <Search size={18} />
                            <span>Vehicle Diagnosis in Progress</span>
                          </div>

                          {/* Minimal Repair Estimate Form */}
                          <div style={{ background: '#ffffff', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #d8b4fe' }}>
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#6b21a8', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <Wrench size={15} />
                              <span>Give Repair Estimate (Optional)</span>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.65rem' }}>
                              <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>
                                  Labor Cost (₹)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  className="form-input"
                                  placeholder="e.g. 500"
                                  value={estimateForms[assignment.id]?.labor ?? assignment.estimated_labor_cost ?? ''}
                                  onChange={(e) => handleEstimateChange(assignment.id, 'labor', e.target.value)}
                                  style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
                                />
                              </div>
                              <div>
                                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>
                                  Parts Cost (₹)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  className="form-input"
                                  placeholder="e.g. 1200"
                                  value={estimateForms[assignment.id]?.parts ?? assignment.estimated_parts_cost ?? ''}
                                  onChange={(e) => handleEstimateChange(assignment.id, 'parts', e.target.value)}
                                  style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
                                />
                              </div>
                              <div style={{ gridColumn: 'span 2' }}>
                                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>
                                  Diagnostic / Work Notes
                                </label>
                                <input
                                  type="text"
                                  className="form-input"
                                  placeholder="e.g. Battery terminal loose, alternator belt worn"
                                  value={estimateForms[assignment.id]?.notes ?? assignment.estimate_notes ?? ''}
                                  onChange={(e) => handleEstimateChange(assignment.id, 'notes', e.target.value)}
                                  style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
                                />
                              </div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.65rem' }}>
                              <button
                                type="button"
                                onClick={() => handleSaveEstimate(assignment.id)}
                                disabled={isActing}
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.65rem' }}
                              >
                                Save Estimate
                              </button>
                            </div>
                          </div>

                          {/* 3 Distinct Action Choices */}
                          <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                              Select Resolution Path:
                            </div>
                            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button
                                onClick={() => handleOpenPartModal(requestId)}
                                disabled={isActing}
                                className="btn btn-secondary btn-sm"
                                style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#2563eb', borderColor: '#93c5fd', background: '#eff6ff', fontWeight: 700 }}
                              >
                                <Package size={16} />
                                <span>Spare Part Required</span>
                              </button>

                              <button
                                onClick={() => handleOpenTowingModal(requestId)}
                                disabled={isActing}
                                className="btn btn-secondary btn-sm"
                                style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#b91c1c', borderColor: '#fca5a5', background: '#fef2f2', fontWeight: 700 }}
                              >
                                <Truck size={16} />
                                <span>Towing Required</span>
                              </button>

                              <button
                                onClick={() => handleUpdateServiceStatus(assignment.id, 'REPAIRING')}
                                disabled={isActing}
                                className="btn btn-primary btn-sm"
                                style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ea580c', borderColor: '#ea580c', fontWeight: 700 }}
                              >
                                <Wrench size={16} />
                                <span>Repair Possible (Start Repair)</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 6. Spare Part Order Info & Status Display */}
                      {req?.spare_part_orders && req.spare_part_orders.length > 0 && (
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.4rem' }}>
                            <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                              Ordered Spare Parts ({req.spare_part_orders.length})
                            </div>
                          </div>
                          {req.spare_part_orders.map(order => {
                            const unitPrice = order.spare_parts?.price || (order.quantity > 0 ? (order.price / order.quantity) : order.price);
                            const sku = order.spare_parts?.sku_number || order.spare_parts?.part_number || '';
                            const store = order.spare_part_stores || {};

                            return (
                              <div key={order.id} style={{ background: 'white', padding: '0.85rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                                  <div>
                                    <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                                      {order.part_name} <span style={{ color: 'var(--primary)', fontWeight: 700 }}>(×{order.quantity})</span>
                                    </div>
                                    {sku && (
                                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                        SKU / Part #: <strong>{sku}</strong>
                                      </div>
                                    )}
                                  </div>
                                  <span className={`status-badge ${order.status === 'DELIVERED' ? 'status-active' : order.status === 'DISPATCHED' ? 'status-in-progress' : 'status-pending'}`}>
                                    {order.status === 'DISPATCHED' ? 'DISPATCHED / EN ROUTE' : `ORDER ${order.status}`}
                                  </span>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.5rem', background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: '4px', fontSize: '0.8rem' }}>
                                  <div>
                                    <span style={{ color: 'var(--text-secondary)' }}>Store:</span> <strong>{store.store_name || 'Partner Auto Store'}</strong>
                                    {store.address && (
                                      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '2px' }}>
                                        📍 {store.address}
                                      </div>
                                    )}
                                    {store.phone && (
                                      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                                        📞 {store.phone}
                                      </div>
                                    )}
                                  </div>
                                  <div>
                                    <div style={{ color: 'var(--text-secondary)' }}>
                                      Unit Price: <strong>₹{unitPrice}</strong>
                                    </div>
                                    <div style={{ color: 'var(--text-primary)', fontWeight: 700, marginTop: '2px' }}>
                                      Total: ₹{order.price}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* 6b. Transport Agent & Delivery Tracking Display */}
                      {req?.transport_requests && req.transport_requests.length > 0 && (
                        <div style={{ background: '#f8fafc', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                            Transport Agent Network Activity
                          </div>
                          {req.transport_requests.map(tReq => (
                            <div key={tReq.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', background: 'white', padding: '0.65rem 0.85rem', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>
                                  {tReq.type === 'SPARE_PART_DELIVERY' && '📦 Spare Part Delivery'}
                                  {tReq.type === 'MECHANIC_TRANSFER' && '👨🔧 Mechanic Transit'}
                                  {(tReq.type === 'VEHICLE_TOWING' || tReq.type === 'TOWING') && '🚗 Vehicle Towing'}
                                </div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                  {tReq.transport_providers ? (
                                    <>Agent: <strong>{tReq.transport_providers.provider_name}</strong> • {tReq.transport_providers.vehicle_type} ({tReq.transport_providers.vehicle_number || ''}) {tReq.transport_providers.phone ? `• Ph: ${tReq.transport_providers.phone}` : ''}</>
                                  ) : (
                                    <span style={{ color: '#d97706' }}>Broadcasting to nearby transport agents...</span>
                                  )}
                                </div>
                              </div>
                              <span className={`status-badge ${tReq.status === 'DELIVERED' || tReq.status === 'COMPLETED' ? 'status-active' : 'status-pending'}`}>
                                {tReq.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 7. Spare Part Required / Ordered -> Waiting for Store Delivery */}
                      {(req?.status === 'PART_REQUIRED' || req?.status === 'PART_ORDERED' || assignment.status === 'PART_REQUIRED' || assignment.status === 'PART_ORDERED') && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#eff6ff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bfdbfe' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1d4ed8', fontWeight: 700, fontSize: '0.875rem' }}>
                            <Package size={18} className="spin" />
                            <span>Spare Part Ordered — Waiting for store delivery</span>
                          </div>
                          <button
                            onClick={() => handleUpdateServiceStatus(assignment.id, 'REPAIRING')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ea580c', borderColor: '#ea580c' }}
                          >
                            <Wrench size={16} />
                            <span>Resume Repair</span>
                          </button>
                        </div>
                      )}

                      {/* 8. Spare Part Delivered -> Ready to Resume */}
                      {(req?.status === 'PART_DELIVERED' || assignment.status === 'PART_DELIVERED') && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bbf7d0' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 700, fontSize: '0.875rem' }}>
                            <CheckCircle2 size={18} />
                            <span>Spare Part Delivered on site! Ready to fit & repair.</span>
                          </div>
                          <button
                            onClick={() => handleUpdateServiceStatus(assignment.id, 'REPAIRING')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ea580c', borderColor: '#ea580c' }}
                          >
                            <Wrench size={16} />
                            <span>Resume Repair</span>
                          </button>
                        </div>
                      )}

                      {/* 9. Towing Statuses */}
                      {(req?.status === 'TOWING_REQUIRED' || assignment.status === 'TOWING_REQUIRED') && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#b91c1c', fontWeight: 700, fontSize: '0.9rem', background: '#fef2f2', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #fecaca' }}>
                          <Truck size={18} />
                          <span>Towing Requested — Waiting for recovery provider assignment.</span>
                        </div>
                      )}

                      {(req?.status === 'TOWING' || assignment.status === 'TOWING') && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#4338ca', fontWeight: 700, fontSize: '0.9rem', background: '#eef2ff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #c7d2fe' }}>
                          <Truck size={18} className="spin" />
                          <span>Towing in Progress — Vehicle en route to service workshop.</span>
                        </div>
                      )}

                      {(req?.status === 'WORKSHOP' || assignment.status === 'WORKSHOP') && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', background: '#faf5ff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #e9d5ff' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#7e22ce', fontWeight: 700, fontSize: '0.875rem' }}>
                            <Wrench size={18} />
                            <span>Vehicle safely arrived at workshop.</span>
                          </div>
                          <button
                            onClick={() => handleUpdateServiceStatus(assignment.id, 'REPAIRING')}
                            disabled={isActing}
                            className="btn btn-primary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ea580c', borderColor: '#ea580c' }}
                          >
                            <Wrench size={16} />
                            <span>Start Workshop Repair</span>
                          </button>
                        </div>
                      )}

                      {/* 10. Repairing -> Complete Service */}
                      {(req?.status === 'REPAIRING' || assignment.status === 'REPAIRING') && (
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

                      {/* 11. Completed */}
                      {(req?.status === 'COMPLETED' || assignment.status === 'COMPLETED') && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 700, fontSize: '0.9rem', background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bbf7d0' }}>
                          <CheckCircle2 size={18} />
                          <span>Service Completed! Roadside assistance finished successfully.</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
        )}
      </div>

      {/* Spare Part Order Modal */}
      {showPartModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '640px', width: '100%', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.25rem', color: 'var(--primary)' }}>
                <Package size={20} />
                <span>Order Spare Part — Store Suggestions</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPartModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitPartOrder} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Step 1: Product & Quantity Selection */}
              <div style={{ background: 'var(--bg-subtle)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                    Quick Select from Catalog (Optional)
                  </label>
                  <select className="form-input" onChange={handleSelectCatalogPart} value={partOrderForm.part_id}>
                    <option value="">-- Choose master product or enter custom name below --</option>
                    {catalogParts.map(part => (
                      <option key={part.id} value={part.id}>
                        {part.name} ({part.brand || 'OEM'}) — ₹{part.price}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ marginBottom: 0, fontWeight: 700, fontSize: '0.85rem' }}>
                      Product Name or SKU / Part # *
                    </label>
                    <button
                      type="button"
                      onClick={handleSearchStores}
                      disabled={loadingStores}
                      style={{ fontSize: '0.78rem', color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '3px' }}
                    >
                      <Search size={13} />
                      <span>Search Stores</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Brake Pad Set, Alternator Belt, BP-001, Exide 45Ah"
                    value={partOrderForm.part_name}
                    onChange={(e) => handlePartNameInput(e.target.value)}
                    onBlur={handleSearchStores}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                      Requested Quantity *
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const newQty = Math.max(1, (parseInt(partOrderForm.quantity, 10) || 1) - 1);
                          setPartOrderForm(prev => ({ ...prev, quantity: newQty }));
                          fetchAvailableStores(partOrderForm.part_id, partOrderForm.part_name, newQty);
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '0.4rem 0.75rem', fontWeight: 800 }}
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="1"
                        className="form-input"
                        style={{ textAlign: 'center', fontWeight: 800 }}
                        value={partOrderForm.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, parseInt(e.target.value, 10) || 1);
                          setPartOrderForm(prev => ({ ...prev, quantity: qty }));
                          fetchAvailableStores(partOrderForm.part_id, partOrderForm.part_name, qty);
                        }}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const newQty = (parseInt(partOrderForm.quantity, 10) || 1) + 1;
                          setPartOrderForm(prev => ({ ...prev, quantity: newQty }));
                          fetchAvailableStores(partOrderForm.part_id, partOrderForm.part_name, newQty);
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '0.4rem 0.75rem', fontWeight: 800 }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                      Estimated Unit Price
                    </label>
                    <div style={{ height: '38px', display: 'flex', alignItems: 'center', padding: '0 0.75rem', background: 'white', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', fontWeight: 800, color: 'var(--primary)', fontSize: '1.05rem' }}>
                      {partOrderForm.price > 0 ? `₹${parseFloat(partOrderForm.price).toLocaleString()}` : 'From store'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Intelligent Store Suggestions */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                  <label className="form-label" style={{ fontWeight: 800, marginBottom: 0, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                    Suggested Stores & Real-Time Stock ({availableStores.length})
                  </label>
                  {loadingStores && (
                    <span style={{ fontSize: '0.78rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                      <RefreshCw size={12} className="spin" /> Checking inventory & distances...
                    </span>
                  )}
                </div>

                {availableStores.length === 0 && !loadingStores ? (
                  <div style={{ padding: '1.25rem', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', color: '#92400e', textAlign: 'center' }}>
                    <Package size={28} style={{ margin: '0 auto 0.5rem', opacity: 0.8 }} />
                    <p style={{ fontWeight: 700 }}>No stocked stores found for "{partOrderForm.part_name || 'this item'}"</p>
                    <p style={{ fontSize: '0.8rem', color: '#b45309', marginTop: '2px' }}>
                      Try selecting a part from the catalog dropdown or typing a standard item name (e.g. Brake Pad Set).
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '280px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                    {availableStores.map(store => {
                      const isSelected = partOrderForm.store_id === store.store_id;
                      const isSelectable = store.is_selectable !== false && store.has_sufficient_stock !== false;
                      const unitPrice = store.unit_price || store.price || 0;
                      const orderTotal = unitPrice * (parseInt(partOrderForm.quantity, 10) || 1);

                      let badgeBg = '#e0e7ff';
                      let badgeColor = '#3730a3';
                      if (store.badge === 'Nearest') {
                        badgeBg = '#dcfce7';
                        badgeColor = '#166534';
                      } else if (store.badge === 'Lowest price') {
                        badgeBg = '#fef3c7';
                        badgeColor = '#92400e';
                      } else if (!isSelectable) {
                        badgeBg = '#fee2e2';
                        badgeColor = '#991b1b';
                      }

                      return (
                        <div
                          key={store.store_id}
                          onClick={() => {
                            if (isSelectable) handleSelectStore(store);
                          }}
                          style={{
                            padding: '0.9rem 1rem',
                            border: isSelected
                              ? '2px solid #2563eb'
                              : !isSelectable
                                ? '1px dashed #cbd5e1'
                                : '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            background: isSelected ? '#eff6ff' : !isSelectable ? '#f8fafc' : 'var(--bg-card)',
                            opacity: isSelectable ? 1 : 0.65,
                            cursor: isSelectable ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.75rem',
                            transition: 'all 0.15s ease',
                            boxShadow: isSelected ? '0 0 0 1px #2563eb' : 'none'
                          }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1 }}>
                            {/* Store Header & Badges */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                                {store.store_name}
                              </span>
                              {store.verified && <ShieldCheck size={14} color="var(--primary)" />}
                              
                              {store.badge && (
                                <span
                                  style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    padding: '0.15rem 0.45rem',
                                    borderRadius: '4px',
                                    background: badgeBg,
                                    color: badgeColor,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.02em'
                                  }}
                                >
                                  {store.badge}
                                </span>
                              )}

                              {store.distance_km !== null && (
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', background: 'white', padding: '0.1rem 0.35rem', borderRadius: '4px', border: '1px solid var(--border)' }}>
                                  📍 {store.distance_km} km away
                                </span>
                              )}
                            </div>

                            {/* Address & Part SKU */}
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              📍 {store.address || 'Hyderabad'} • SKU: <code>{store.part_number || store.sku_number || 'PRT-OEM'}</code>
                            </div>

                            {/* Real-time Stock Status */}
                            <div style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {isSelectable ? (
                                <span style={{ color: '#16a34a', fontWeight: 700 }}>
                                  ✓ Stock: {store.stock_quantity} units available
                                </span>
                              ) : (
                                <span style={{ color: '#dc2626', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <AlertTriangle size={13} />
                                  <span>Insufficient Stock ({store.stock_quantity || 0} in stock, need {partOrderForm.quantity})</span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Pricing & Selection Action */}
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem', minWidth: '120px' }}>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--primary)' }}>
                                ₹{unitPrice.toLocaleString()}<span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-muted)' }}>/unit</span>
                              </div>
                              {orderTotal > 0 && (
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                  Total: ₹{orderTotal.toLocaleString()}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={!isSelectable}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isSelectable) handleSelectStore(store);
                              }}
                              className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                              style={{
                                padding: '0.35rem 0.75rem',
                                fontSize: '0.8rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontWeight: 700
                              }}
                            >
                              {isSelected ? (
                                <>
                                  <Check size={13} />
                                  <span>Selected</span>
                                </>
                              ) : isSelectable ? (
                                <span>Select</span>
                              ) : (
                                <span>Out of Stock</span>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 3: Selected Order Review Confirmation */}
              {partOrderForm.store_id && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ fontWeight: 800, color: '#166534', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={16} />
                    <span>Order Confirmation Summary</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#14532d', fontSize: '0.85rem' }}>
                    <span>Part: <strong>{partOrderForm.part_name}</strong> × {partOrderForm.quantity}</span>
                    <span>Store: <strong>{partOrderForm.store_name || 'Selected Partner Store'}</strong></span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#14532d', fontSize: '0.9rem', fontWeight: 800, borderTop: '1px solid #dcfce7', paddingTop: '0.35rem', marginTop: '0.2rem' }}>
                    <span>Order Total:</span>
                    <span style={{ color: 'var(--primary)', fontSize: '1.05rem' }}>
                      ₹{((parseFloat(partOrderForm.price) || 0) * (parseInt(partOrderForm.quantity, 10) || 1)).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Step 4: Mechanic Notes */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                  Mechanic Notes / Urgency (Optional)
                </label>
                <textarea
                  className="form-input"
                  rows="2"
                  placeholder="e.g. Urgent on-road breakdown on NH-65, bring with mounting bracket"
                  value={partOrderForm.notes}
                  onChange={(e) => setPartOrderForm({ ...partOrderForm, notes: e.target.value })}
                />
              </div>

              {/* Step 5: Modal Footer Actions */}
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', alignItems: 'center', marginTop: '0.5rem', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
                <button type="button" onClick={() => setShowPartModal(false)} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!partOrderForm.store_id || actionLoadingId === partOrderForm.request_id}
                  className="btn btn-primary btn-sm"
                  style={{
                    background: partOrderForm.store_id ? '#2563eb' : '#94a3b8',
                    borderColor: partOrderForm.store_id ? '#2563eb' : '#94a3b8',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 800,
                    padding: '0.5rem 1.25rem'
                  }}
                >
                  <Package size={16} />
                  <span>{actionLoadingId === partOrderForm.request_id ? 'Placing Order...' : 'Place Part Order'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Towing Request Modal */}
      {showTowingModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '520px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 className="card-title" style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Truck size={20} color="var(--danger)" />
              <span>Request Towing & Vehicle Recovery</span>
            </h3>
            <form onSubmit={handleSubmitTowing}>
              <div className="form-group">
                <label className="form-label">Destination / Drop Workshop Address *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Supreme Auto Garage, Plot 42, Hitech City"
                  value={towingForm.drop_location}
                  onChange={(e) => setTowingForm({ ...towingForm, drop_location: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Towing Notes / Vehicle Condition</label>
                <textarea
                  className="form-input"
                  rows="3"
                  placeholder="e.g. Front axle locked, requires flatbed tow truck"
                  value={towingForm.notes}
                  onChange={(e) => setTowingForm({ ...towingForm, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
                <button type="button" onClick={() => setShowTowingModal(false)} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#dc2626', borderColor: '#dc2626' }}>
                  Dispatch Towing Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mechanic Transfer Modal */}
      {showTransferModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '520px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 className="card-title" style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Truck size={20} color="var(--primary)" />
              <span>Request Mechanic Transit to Breakdown</span>
            </h3>
            <form onSubmit={handleSubmitTransfer}>
              <div className="form-group">
                <label className="form-label">Pickup Location (Mechanic)</label>
                <input
                  type="text"
                  className="form-input"
                  value={transferForm.pickup_location}
                  onChange={(e) => setTransferForm({ ...transferForm, pickup_location: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Destination Location (Breakdown Scene)</label>
                <input
                  type="text"
                  className="form-input"
                  value={transferForm.drop_location}
                  onChange={(e) => setTransferForm({ ...transferForm, drop_location: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Transit Notes (Optional)</label>
                <textarea
                  className="form-input"
                  rows="2"
                  placeholder="e.g. Carrying heavy tool kit, rapid transit needed"
                  value={transferForm.notes}
                  onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
                <button type="button" onClick={() => setShowTransferModal(false)} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#7e22ce', borderColor: '#7e22ce' }}>
                  Broadcast Transit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
