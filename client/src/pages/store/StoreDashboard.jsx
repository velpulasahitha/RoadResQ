import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Store,
  Package,
  ShoppingCart,
  CheckCircle2,
  Clock,
  MapPin,
  Car,
  User,
  Phone,
  RefreshCw,
  AlertCircle,
  Truck,
  DollarSign
} from 'lucide-react';

export const StoreDashboard = () => {
  const { profile } = useAuth();

  const [storeProfile, setStoreProfile] = useState(null);
  const [parts, setParts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' or 'inventory'

  const loadStoreData = async () => {
    try {
      const [profRes, partsRes, ordersRes] = await Promise.all([
        api.get('/spare-parts/store/profile').catch(() => ({ success: false })),
        api.get('/spare-parts').catch(() => ({ success: false, data: [] })),
        api.get('/spare-parts/orders').catch(() => ({ success: false, data: [] }))
      ]);

      if (profRes.success && profRes.data) {
        setStoreProfile(profRes.data);
      }
      if (partsRes.success) {
        setParts(partsRes.data || []);
      }
      if (ordersRes.success) {
        setOrders(ordersRes.data || []);
      }
    } catch (err) {
      console.error('Error loading store data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStoreData();
    const interval = setInterval(loadStoreData, 6000); // 6s polling
    return () => clearInterval(interval);
  }, []);

  const handleUpdateOrderStatus = async (orderId, targetStatus) => {
    setActionLoadingId(orderId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.patch(`/spare-parts/orders/${orderId}/status`, {
        status: targetStatus
      });
      if (res.success) {
        setStatusMessage(`Order updated to: ${targetStatus}`);
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update order status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading Spare-Part Store Workspace...</p>
      </div>
    );
  }

  const pendingOrders = orders.filter(o => o.status !== 'DELIVERED');
  const deliveredOrders = orders.filter(o => o.status === 'DELIVERED');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header Banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>
              {storeProfile?.store_name || 'Spare-Part Store Partner'}
            </h1>
            <span className="status-badge status-active">Verified Store</span>
          </div>
          <p style={{ color: 'var(--text-secondary)' }}>
            Logged in as <strong>{profile?.name || 'Store Manager'}</strong> • {storeProfile?.address || 'Madhapur, Hyderabad'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button onClick={loadStoreData} className="btn btn-secondary btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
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

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.75rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
        <button
          onClick={() => setActiveTab('orders')}
          className={`btn btn-sm ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <ShoppingCart size={15} />
          <span>Mechanic Orders ({pendingOrders.length} active)</span>
        </button>
        <button
          onClick={() => setActiveTab('inventory')}
          className={`btn btn-sm ${activeTab === 'inventory' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Package size={15} />
          <span>Parts Catalog ({parts.length})</span>
        </button>
      </div>

      {/* TAB 1: INCOMING & ACTIVE ORDERS */}
      {activeTab === 'orders' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem' }}>
              <ShoppingCart size={18} color="var(--primary)" />
              <span>Incoming Mechanic Part Orders ({orders.length})</span>
            </h3>
            <p className="card-subtitle">Orders requested on active emergency breakdowns by mechanics</p>
          </div>

          {orders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
              <Package size={36} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
              <p style={{ fontWeight: 700 }}>No part orders yet</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                When mechanics diagnose vehicles and request spare parts, they will appear here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.75rem' }}>
              {orders.map(order => {
                const isActing = actionLoadingId === order.id;
                const isDelivered = order.status === 'DELIVERED';
                const isConfirmed = order.status === 'CONFIRMED';
                const reqData = order.breakdown_requests || {};
                const customer = reqData.users || {};
                const vehicle = reqData.vehicle_profiles || {};

                return (
                  <div
                    key={order.id}
                    style={{
                      padding: '1.25rem',
                      border: isDelivered ? '1px solid var(--border)' : '2px solid var(--primary)',
                      borderRadius: 'var(--radius-md)',
                      background: isDelivered ? 'var(--bg-subtle)' : 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem'
                    }}
                  >
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                            Order #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                          <span className={`status-badge ${isDelivered ? 'status-active' : 'status-pending'}`}>
                            {order.status}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={13} />
                          <span>Ordered {new Date(order.created_at).toLocaleString()}</span>
                        </div>
                      </div>

                      <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--primary)' }}>
                        {order.price > 0 ? `₹${order.price.toFixed(2)}` : 'Quotation on delivery'}
                      </div>
                    </div>

                    {/* Order Item Details */}
                    <div style={{ background: 'var(--bg-subtle)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.95rem', fontWeight: 700 }}>
                        <Package size={16} color="var(--primary)" />
                        <span>Part: {order.part_name} (Qty: {order.quantity})</span>
                      </div>

                      {order.notes && (
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          <strong>Notes:</strong> {order.notes}
                        </div>
                      )}
                    </div>

                    {/* Customer & Breakdown Location Info */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', fontSize: '0.85rem' }}>
                      <div>
                        <div style={{ color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.75rem' }}>Customer</div>
                        <div style={{ fontWeight: 600 }}>{customer.name || reqData.username || 'Customer'}</div>
                        {customer.phone && <div style={{ color: 'var(--text-secondary)' }}>{customer.phone}</div>}
                      </div>

                      <div>
                        <div style={{ color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.75rem' }}>Vehicle</div>
                        <div style={{ fontWeight: 600 }}>{vehicle.brand || 'Car'} {vehicle.model || ''}</div>
                        <div style={{ color: 'var(--text-secondary)' }}>{vehicle.registration_number || 'N/A'}</div>
                      </div>

                      <div>
                        <div style={{ color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.75rem' }}>Delivery Location</div>
                        <div style={{ color: 'var(--text-primary)' }}>{reqData.location_text || 'Location available'}</div>
                      </div>
                    </div>

                    {/* Store Actions */}
                    {!isDelivered && (
                      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                        {order.status === 'ORDERED' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'CONFIRMED')}
                            disabled={isActing}
                            className="btn btn-secondary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <CheckCircle2 size={15} />
                            <span>{isActing ? 'Confirming...' : 'Confirm Order'}</span>
                          </button>
                        )}

                        {order.status === 'CONFIRMED' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'DISPATCHED')}
                            disabled={isActing}
                            className="btn btn-secondary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Truck size={15} />
                            <span>{isActing ? 'Dispatching...' : 'Dispatch Part'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'DELIVERED')}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#10b981', borderColor: '#10b981' }}
                        >
                          <Truck size={15} />
                          <span>{isActing ? 'Updating...' : 'Mark as Delivered On-Site'}</span>
                        </button>
                      </div>
                    )}

                    {isDelivered && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 700, fontSize: '0.875rem' }}>
                        <CheckCircle2 size={16} />
                        <span>Delivered to mechanic on-site!</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INVENTORY CATALOG */}
      {activeTab === 'inventory' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem' }}>
              <Package size={18} color="var(--primary)" />
              <span>Available Spare Parts Inventory</span>
            </h3>
            <p className="card-subtitle">Common replacement parts seeded for on-demand emergency delivery</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
            {parts.map(part => (
              <div
                key={part.id}
                style={{
                  padding: '1rem',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{part.name}</div>
                  <span className="status-badge status-active">{part.vehicle_type}</span>
                </div>

                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Brand: <strong>{part.brand || 'OEM'}</strong> • Stock: <strong>{part.stock_quantity} units</strong>
                </div>

                <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                    ₹{parseFloat(part.price).toFixed(2)}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 700 }}>In Stock</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
