import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { NearbyMechanicList } from '../../components/mechanics/NearbyMechanicList';
import {
  MapPin,
  Car,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  XCircle,
  Wrench,
  Radio,
  Phone,
  ShieldCheck,
  Star,
  Activity,
  Navigation,
  Search,
  Truck,
  RefreshCw,
  Check,
  Package
} from 'lucide-react';

const STEPS = [
  { key: 'ASSIGNED', label: 'Assigned', icon: Clock },
  { key: 'ON_THE_WAY', label: 'On the Way', icon: Navigation },
  { key: 'ARRIVED', label: 'Arrived', icon: MapPin },
  { key: 'DIAGNOSING', label: 'Diagnosing', icon: Search },
  { key: 'REPAIRING', label: 'Repairing', icon: Wrench },
  { key: 'COMPLETED', label: 'Completed', icon: CheckCircle2 }
];

const getStepIndex = (status) => {
  switch (status) {
    case 'FINDING_MECHANIC':
      return -1;
    case 'ASSIGNED':
    case 'MECHANIC_ASSIGNED':
    case 'ACCEPTED':
    case 'MECHANIC_ACCEPTED':
      return 0;
    case 'MECHANIC_ON_THE_WAY':
      return 1;
    case 'MECHANIC_ARRIVED':
      return 2;
    case 'DIAGNOSING':
      return 3;
    case 'PART_REQUIRED':
    case 'PART_ORDERED':
    case 'PART_DELIVERED':
    case 'TOWING_REQUIRED':
    case 'TOWING':
    case 'WORKSHOP':
    case 'REPAIRING':
      return 4;
    case 'COMPLETED':
      return 5;
    default:
      return 0;
  }
};

export const RequestDetails = () => {
  const { id } = useParams();

  const [request, setRequest] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [partOrders, setPartOrders] = useState([]);
  const [transportJobs, setTransportJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');

  const fetchRequest = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [reqRes, timeRes, partsRes, transRes] = await Promise.all([
        api.get(`/requests/${id}`),
        api.get(`/requests/${id}/timeline`).catch(() => ({ success: false, data: [] })),
        api.get(`/spare-parts/requests/${id}/orders`).catch(() => ({ success: false, data: [] })),
        api.get(`/transport/requests/breakdown/${id}`).catch(() => ({ success: false, data: [] }))
      ]);

      if (reqRes.success) {
        setRequest(reqRes.data);
      }
      if (timeRes.success) {
        setTimeline(timeRes.data || []);
      }
      if (partsRes.success) {
        setPartOrders(partsRes.data || []);
      }
      if (transRes.success) {
        setTransportJobs(transRes.data || []);
      }
    } catch (err) {
      setError(err.message || 'Failed to load request details');
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRequest();
    const interval = setInterval(() => fetchRequest(false), 5000); // 5s auto-polling
    return () => clearInterval(interval);
  }, [id]);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this breakdown request?')) return;
    setCancelling(true);
    try {
      const res = await api.patch(`/requests/${id}/cancel`);
      if (res.success) {
        setRequest(res.data);
        fetchRequest();
      }
    } catch (err) {
      alert(err.message || 'Failed to cancel request');
    } finally {
      setCancelling(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'FINDING_MECHANIC':
        return (
          <span className="status-badge status-pending" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Radio size={12} className="spin" /> Finding Mechanic
          </span>
        );
      case 'ASSIGNED':
      case 'MECHANIC_ASSIGNED':
        return (
          <span className="status-badge" style={{ background: '#dbeafe', color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Clock size={12} /> Mechanic Assigned
          </span>
        );
      case 'MECHANIC_ACCEPTED':
      case 'ACCEPTED':
        return (
          <span className="status-badge status-active" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <CheckCircle2 size={12} /> Mechanic Accepted
          </span>
        );
      case 'MECHANIC_ON_THE_WAY':
        return (
          <span className="status-badge" style={{ background: '#e0e7ff', color: '#4338ca', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Navigation size={12} /> Mechanic En Route
          </span>
        );
      case 'MECHANIC_ARRIVED':
        return (
          <span className="status-badge" style={{ background: '#fef3c7', color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <MapPin size={12} /> Mechanic Arrived
          </span>
        );
      case 'DIAGNOSING':
        return (
          <span className="status-badge" style={{ background: '#f3e8ff', color: '#7e22ce', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Search size={12} /> Diagnosing Vehicle
          </span>
        );
      case 'PART_REQUIRED':
      case 'PART_ORDERED':
        return (
          <span className="status-badge" style={{ background: '#dbeafe', color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Package size={12} /> Spare Part Ordered
          </span>
        );
      case 'PART_DELIVERED':
        return (
          <span className="status-badge" style={{ background: '#dcfce7', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Package size={12} /> Part Delivered On-Site
          </span>
        );
      case 'TOWING_REQUIRED':
        return (
          <span className="status-badge" style={{ background: '#fee2e2', color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Truck size={12} /> Towing Requested
          </span>
        );
      case 'TOWING':
        return (
          <span className="status-badge" style={{ background: '#e0e7ff', color: '#4338ca', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Truck size={12} /> Towing in Progress
          </span>
        );
      case 'WORKSHOP':
        return (
          <span className="status-badge" style={{ background: '#f3e8ff', color: '#7e22ce', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Wrench size={12} /> Arrived at Workshop
          </span>
        );
      case 'REPAIRING':
        return (
          <span className="status-badge" style={{ background: '#ffedd5', color: '#c2410c', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Wrench size={12} /> Repair in Progress
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="status-badge status-active" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <CheckCircle2 size={12} /> Service Completed
          </span>
        );
      case 'CANCELLED':
        return <span className="status-badge" style={{ background: '#fee2e2', color: '#b91c1c' }}>Cancelled</span>;
      default:
        return <span className="status-badge status-pending">{status}</span>;
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading request status...</p>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
        <AlertCircle size={40} color="var(--danger)" style={{ marginBottom: '1rem' }} />
        <h3>Request Not Found</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>{error || 'Unable to retrieve breakdown request.'}</p>
        <Link to="/dashboard" className="btn btn-secondary">
          Back to Dashboard
        </Link>
      </div>
    );
  }

    const assignedAssignment = request.service_assignments?.[0];
  const assignedMechanic = assignedAssignment?.mechanics;
  const currentStepIdx = getStepIndex(request.status);
  const isTowing = request.status === 'TOWING_REQUIRED';

  return (
    <div style={{ maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Navigation & Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <Link to="/dashboard" className="btn btn-secondary btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <ArrowLeft size={16} />
          <span>Dashboard</span>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => fetchRequest(true)}
            disabled={refreshing}
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
            title="Refresh Status"
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
          <div>{getStatusBadge(request.status)}</div>
        </div>
      </div>

      {/* 1. VISUAL PROGRESS STEPPER (When Mechanic is Assigned) */}
      {request.status !== 'CANCELLED' && request.status !== 'FINDING_MECHANIC' && (
        <div className="card" style={{ padding: '1.25rem 1.5rem', background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              Service Status Lifecycle
            </h3>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
              {isTowing ? 'Special Handling: Towing Required' : `Step ${Math.min(currentStepIdx + 1, 6)} of 6`}
            </span>
          </div>

          {/* Stepper Steps */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
            gap: '0.5rem',
            position: 'relative'
          }}>
            {STEPS.map((step, idx) => {
              const StepIcon = (isTowing && idx === 4) ? Truck : step.icon;
              const stepLabel = (isTowing && idx === 4) ? 'Towing Req.' : step.label;
              const isCompleted = currentStepIdx > idx || (currentStepIdx === 5 && idx === 5);
              const isCurrent = currentStepIdx === idx && (currentStepIdx !== 5 || idx === 5);

              let iconBg = 'var(--bg-subtle)';
              let iconColor = 'var(--text-muted)';
              let borderColor = 'var(--border)';

              if (isCompleted) {
                iconBg = '#10b981';
                iconColor = '#ffffff';
                borderColor = '#10b981';
              } else if (isCurrent) {
                iconBg = isTowing ? '#ef4444' : 'var(--primary)';
                iconColor = '#ffffff';
                borderColor = isTowing ? '#ef4444' : 'var(--primary)';
              }

              return (
                <div
                  key={step.key}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    padding: '0.5rem 0.25rem',
                    borderRadius: 'var(--radius-md)',
                    background: isCurrent ? 'var(--primary-light)' : 'transparent',
                    border: isCurrent ? '1px solid var(--primary)' : '1px solid transparent',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: iconBg,
                      color: iconColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '0.4rem',
                      boxShadow: isCurrent ? '0 0 0 3px rgba(37, 99, 235, 0.2)' : 'none'
                    }}
                  >
                    {isCompleted && idx !== currentStepIdx ? <Check size={18} strokeWidth={3} /> : <StepIcon size={18} />}
                  </div>
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: isCurrent ? 800 : 600,
                    color: isCurrent ? 'var(--primary)' : isCompleted ? 'var(--text-primary)' : 'var(--text-muted)'
                  }}>
                    {stepLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Request Summary Card */}
      <div className="card">
        <div className="card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '1rem' }}>
          <h2 className="card-title" style={{ fontSize: '1.35rem' }}>
            Breakdown Assistance #{request.id.slice(0, 8).toUpperCase()}
          </h2>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Clock size={14} />
            <span>Requested on {new Date(request.created_at).toLocaleString()}</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.25rem' }}>
          {/* Location details */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <MapPin size={20} color="var(--primary)" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Breakdown Location</div>
              <div style={{ color: 'var(--text-primary)', marginTop: '0.15rem' }}>{request.location_text || 'Location available'}</div>
              {request.latitude && request.longitude && (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  GPS: {request.latitude.toFixed(5)}, {request.longitude.toFixed(5)}
                </div>
              )}
            </div>
          </div>

          {/* Problem description */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <Wrench size={20} color="var(--accent)" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Reported Problem</div>
              <div style={{ color: 'var(--text-primary)', marginTop: '0.15rem' }}>{request.problem_description}</div>
            </div>
          </div>

          {/* Vehicle Details */}
          {request.vehicle_profiles && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <Car size={20} color="var(--primary)" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Vehicle</div>
                <div style={{ color: 'var(--text-primary)', marginTop: '0.15rem' }}>
                  {request.vehicle_profiles.brand} {request.vehicle_profiles.model} ({request.vehicle_profiles.registration_number}) — {request.vehicle_profiles.vehicle_type}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ASSIGNED MECHANIC CARD (If Mechanic Assigned) */}
      {assignedMechanic && (
        <div className="card" style={{ borderColor: '#3b82f6', background: 'var(--primary-light)' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.15rem', color: 'var(--primary)' }}>
              <Wrench size={20} />
              <span>Assigned Mechanic Partner</span>
            </h3>
            <span className="status-badge status-active">
              {assignedAssignment.status}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>{assignedMechanic.workshop_name}</span>
                  {assignedMechanic.verified && <ShieldCheck size={18} color="var(--primary)" />}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  {assignedMechanic.specialization}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', background: 'white', padding: '0.25rem 0.6rem', borderRadius: 'var(--radius-sm)', fontWeight: 700, fontSize: '0.85rem' }}>
                <Star size={14} color="#f59e0b" fill="#f59e0b" />
                <span>{parseFloat(assignedMechanic.rating).toFixed(1)}</span>
              </div>
            </div>

            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} color="var(--primary)" />
                <span>{assignedMechanic.workshop_address}</span>
              </div>
              {assignedMechanic.phone && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Phone size={15} color="var(--success)" />
                  <span><strong>Contact:</strong> {assignedMechanic.phone}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REPAIR ESTIMATE CARD (If mechanic provided estimate) */}
      {assignedAssignment && (assignedAssignment.estimated_labor_cost > 0 || assignedAssignment.estimated_parts_cost > 0 || assignedAssignment.estimate_notes) && (
        <div className="card" style={{ borderColor: '#c084fc', background: '#faf5ff' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1rem', color: '#7e22ce' }}>
              <Wrench size={18} />
              <span>Diagnostic Repair Estimate</span>
            </h3>
            <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#6b21a8' }}>
              Total: ₹{(parseFloat(assignedAssignment.estimated_labor_cost) || 0) + (parseFloat(assignedAssignment.estimated_parts_cost) || 0)}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.875rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
              <span>Estimated Labor:</span>
              <strong>₹{assignedAssignment.estimated_labor_cost || 0}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
              <span>Estimated Parts:</span>
              <strong>₹{assignedAssignment.estimated_parts_cost || 0}</strong>
            </div>
            {assignedAssignment.estimate_notes && (
              <div style={{ marginTop: '0.35rem', paddingTop: '0.35rem', borderTop: '1px solid #e9d5ff', color: 'var(--text-primary)', fontStyle: 'italic' }}>
                Note: "{assignedAssignment.estimate_notes}"
              </div>
            )}
          </div>
        </div>
      )}

      {/* SPARE PART ORDERS CARD (If parts were ordered for this breakdown) */}
      {partOrders.length > 0 && (
        <div className="card" style={{ borderColor: '#60a5fa', background: '#eff6ff' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1rem', color: '#1d4ed8' }}>
              <Package size={20} />
              <span>Spare Part Delivery ({partOrders.length})</span>
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {partOrders.map(order => {
              const unitPrice = order.spare_parts?.price || (order.quantity > 0 ? (order.price / order.quantity) : order.price);
              const sku = order.spare_parts?.sku_number || order.spare_parts?.part_number || '';
              const store = order.spare_part_stores || {};

              return (
                <div key={order.id} style={{ background: 'white', padding: '0.9rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                        {order.part_name} <span style={{ color: 'var(--primary)', fontWeight: 700 }}>(×{order.quantity})</span>
                      </div>
                      {sku && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          SKU: <strong>{sku}</strong>
                        </div>
                      )}
                    </div>
                    <span className={`status-badge ${order.status === 'DELIVERED' ? 'status-active' : order.status === 'DISPATCHED' ? 'status-in-progress' : 'status-pending'}`}>
                      {order.status === 'DISPATCHED' ? 'DISPATCHED / IN TRANSIT' : `ORDER ${order.status}`}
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
        </div>
      )}

      {/* TRANSPORT AGENT NETWORK ACTIVITY (If towing, transit, or parts delivery requested) */}
      {transportJobs.length > 0 && (
        <div className="card" style={{ borderColor: '#60a5fa', background: '#eff6ff' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1rem', color: '#1d4ed8' }}>
              <Truck size={20} />
              <span>Transport Agent Network Activity ({transportJobs.length})</span>
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {transportJobs.map(job => {
              const isTowingJob = job.type === 'VEHICLE_TOWING' || job.type === 'TOWING';
              const isPartJob = job.type === 'SPARE_PART_DELIVERY';
              const isTransferJob = job.type === 'MECHANIC_TRANSFER';

              return (
                <div key={job.id} style={{ background: 'white', padding: '0.9rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                        {isPartJob && '📦 Spare Part Delivery'}
                        {isTransferJob && '👨🔧 Mechanic Transit'}
                        {isTowingJob && '🚗 Vehicle Towing & Recovery'}
                      </span>
                    </div>
                    <span className={`status-badge ${job.status === 'COMPLETED' || job.status === 'DELIVERED' ? 'status-active' : 'status-pending'}`}>
                      {job.status}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div><strong>Pickup:</strong> {job.pickup_location}</div>
                    <div><strong>Destination:</strong> {job.drop_location}</div>
                    {job.transport_providers ? (
                      <div style={{ marginTop: '0.2rem', paddingTop: '0.35rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <div>
                          Agent: <strong>{job.transport_providers.provider_name}</strong> • {job.transport_providers.vehicle_type} ({job.transport_providers.vehicle_number || 'N/A'})
                        </div>
                        {job.transport_providers.phone && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--primary)', fontWeight: 600 }}>
                            <Phone size={13} /> {job.transport_providers.phone}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ color: '#d97706', fontSize: '0.8rem', fontStyle: 'italic', marginTop: '0.2rem' }}>
                        Broadcasting to verified transport agents nearby...
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* NEARBY MECHANIC MATCHING (If status is FINDING_MECHANIC) */}
      {request.status === 'FINDING_MECHANIC' && (
        <NearbyMechanicList
          requestId={request.id}
          latitude={request.latitude}
          longitude={request.longitude}
          vehicleType={request.vehicle_profiles?.vehicle_type || 'CAR'}
          problemDescription={request.problem_description}
          onMechanicAssigned={() => fetchRequest()}
        />
      )}

      {/* LIVE SERVICE TIMELINE */}
      {timeline.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.15rem' }}>
              <Activity size={18} color="var(--primary)" />
              <span>Service Progress Timeline ({timeline.length})</span>
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
            {timeline.map((event, i) => (
              <div key={event.id || i} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                <div style={{ marginTop: '3px', background: 'var(--primary-light)', padding: '0.3rem', borderRadius: '50%', color: 'var(--primary)' }}>
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{event.message}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {new Date(event.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {new Date(event.created_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cancel Request Action */}
      {request.status !== 'CANCELLED' && request.status !== 'COMPLETED' && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.5rem' }}>
          <button
            onClick={handleCancel}
            disabled={cancelling}
            className="btn btn-danger btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <XCircle size={16} />
            <span>{cancelling ? 'Cancelling...' : 'Cancel Request'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
