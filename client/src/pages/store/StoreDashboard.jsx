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
  DollarSign,
  ArrowRight,
  ShieldCheck,
  Send,
  Navigation,
  Check,
  X,
  Plus,
  Edit3,
  Trash2,
  Search,
  Tag,
  Sliders,
  Layers,
  AlertTriangle
} from 'lucide-react';

export const StoreDashboard = () => {
  const { profile } = useAuth();

  const [storeProfile, setStoreProfile] = useState(null);
  const [masterCatalog, setMasterCatalog] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' or 'inventory'

  // Dispatch Transport Modal State
  const [dispatchModalOrder, setDispatchModalOrder] = useState(null);
  const [dispatching, setDispatching] = useState(false);

  // Inventory Modals State
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [inventorySearch, setInventorySearch] = useState('');
  const [isSavingInventory, setIsSavingInventory] = useState(false);

  // Add Part Form State
  const [addForm, setAddForm] = useState({
    selectedMasterPartId: '',
    part_name: '',
    part_number: '',
    sku_number: '',
    brand: 'OEM Grade',
    category: 'Brakes & Suspension',
    vehicle_type: 'CAR',
    stock_quantity: 10,
    unit_price: 1500,
    description: '',
    is_available: true
  });

  const loadStoreData = async () => {
    try {
      const [profRes, catalogRes, inventoryRes, ordersRes] = await Promise.all([
        api.get('/spare-parts/store/profile').catch(() => ({ success: false })),
        api.get('/spare-parts').catch(() => ({ success: false, data: [] })),
        api.get('/spare-parts/inventory').catch(() => ({ success: false, data: [] })),
        api.get('/spare-parts/orders').catch(() => ({ success: false, data: [] }))
      ]);

      if (profRes.success && profRes.data) {
        setStoreProfile(profRes.data);
      }
      if (catalogRes.success) {
        setMasterCatalog(catalogRes.data || []);
      }
      if (inventoryRes.success) {
        setInventory(inventoryRes.data || []);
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
    const interval = setInterval(loadStoreData, 5000); // 5s auto-polling
    return () => clearInterval(interval);
  }, []);

  // 1. Store Accepts Order (ORDERED -> ACCEPTED)
  const handleAcceptOrder = async (orderId) => {
    setActionLoadingId(orderId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.patch(`/spare-parts/orders/${orderId}/status`, {
        status: 'ACCEPTED'
      });
      if (res.success) {
        setStatusMessage('Order accepted! Click "Dispatch Order" when ready to deliver.');
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to accept order.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // 2. Open Dispatch Modal
  const handleOpenDispatchModal = (order) => {
    setDispatchModalOrder(order);
  };

  // 3. Confirm Dispatch & Request Transport Agent
  const handleConfirmDispatchTransport = async () => {
    if (!dispatchModalOrder) return;
    setDispatching(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.post(`/spare-parts/orders/${dispatchModalOrder.id}/dispatch`);
      if (res.success) {
        setDispatchModalOrder(null);
        setStatusMessage('Order dispatched! Transport delivery request broadcasted across transport agent network.');
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to dispatch order.');
    } finally {
      setDispatching(false);
    }
  };

  // 4. Mark as Delivered (Direct or backup)
  const handleMarkDelivered = async (orderId) => {
    setActionLoadingId(orderId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await api.patch(`/spare-parts/orders/${orderId}/status`, {
        status: 'DELIVERED'
      });
      if (res.success) {
        setStatusMessage('Order marked as delivered. Mechanic notified.');
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update order status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Inventory Management Handlers
  const handleOpenAddModal = () => {
    setAddForm({
      selectedMasterPartId: '',
      part_name: '',
      part_number: '',
      sku_number: '',
      brand: 'OEM Grade',
      category: 'Brakes & Suspension',
      vehicle_type: 'CAR',
      stock_quantity: 10,
      unit_price: 1500,
      description: '',
      is_available: true
    });
    setShowAddModal(true);
  };

  const handleSelectMasterPart = (partId) => {
    if (!partId) {
      setAddForm(prev => ({
        ...prev,
        selectedMasterPartId: '',
        part_name: '',
        part_number: '',
        sku_number: '',
        brand: 'OEM Grade',
        vehicle_type: 'CAR',
        unit_price: 1500
      }));
      return;
    }

    const matched = masterCatalog.find(p => p.id === partId);
    if (matched) {
      setAddForm(prev => ({
        ...prev,
        selectedMasterPartId: matched.id,
        part_name: matched.name,
        part_number: matched.part_number || matched.sku_number || `PRT-${matched.id.slice(0, 6).toUpperCase()}`,
        sku_number: matched.sku_number || matched.part_number || `SKU-${matched.id.slice(0, 6).toUpperCase()}`,
        brand: matched.brand || 'OEM Grade',
        category: matched.category || 'General',
        vehicle_type: matched.vehicle_type || 'CAR',
        unit_price: matched.price || 1500,
        description: matched.description || ''
      }));
    }
  };

  const handleAddInventorySubmit = async (e) => {
    e.preventDefault();
    setIsSavingInventory(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const payload = {
        part_id: addForm.selectedMasterPartId || undefined,
        name: addForm.part_name,
        part_name: addForm.part_name,
        part_number: addForm.part_number,
        sku_number: addForm.sku_number,
        brand: addForm.brand,
        category: addForm.category,
        vehicle_type: addForm.vehicle_type,
        stock_quantity: parseInt(addForm.stock_quantity, 10) || 0,
        unit_price: parseFloat(addForm.unit_price) || 0,
        description: addForm.description,
        is_available: addForm.is_available
      };

      const res = await api.post('/spare-parts/inventory', payload);
      if (res.success) {
        setStatusMessage(`"${addForm.part_name}" successfully added to your store inventory!`);
        setShowAddModal(false);
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to add item to inventory.');
    } finally {
      setIsSavingInventory(false);
    }
  };

  const handleOpenEditModal = (item) => {
    setEditingItem({
      id: item.id,
      part_name: item.part_name,
      part_number: item.part_number,
      sku_number: item.sku_number,
      stock_quantity: item.stock_quantity,
      unit_price: item.unit_price,
      is_available: item.is_available !== false
    });
    setShowEditModal(true);
  };

  const handleSaveEditInventory = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setIsSavingInventory(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const payload = {
        stock_quantity: parseInt(editingItem.stock_quantity, 10) || 0,
        unit_price: parseFloat(editingItem.unit_price) || 0,
        is_available: editingItem.is_available
      };

      const res = await api.patch(`/spare-parts/inventory/${editingItem.id}`, payload);
      if (res.success) {
        setStatusMessage(`Stock and pricing updated for "${editingItem.part_name}".`);
        setShowEditModal(false);
        setEditingItem(null);
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update inventory item.');
    } finally {
      setIsSavingInventory(false);
    }
  };

  const handleToggleAvailability = async (item) => {
    setActionLoadingId(item.id);
    try {
      const newStatus = !item.is_available;
      const res = await api.patch(`/spare-parts/inventory/${item.id}`, {
        is_available: newStatus
      });
      if (res.success) {
        setStatusMessage(`"${item.part_name}" marked as ${newStatus ? 'IN STOCK / AVAILABLE' : 'UNAVAILABLE'}.`);
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to toggle availability.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteInventoryItem = async (item) => {
    if (!window.confirm(`Are you sure you want to remove "${item.part_name}" from your store inventory?`)) {
      return;
    }
    setActionLoadingId(item.id);
    try {
      const res = await api.delete(`/spare-parts/inventory/${item.id}`);
      if (res.success) {
        setStatusMessage(`"${item.part_name}" removed from inventory.`);
        loadStoreData();
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete inventory item.');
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

  // Filtered inventory items for Tab 2
  const filteredInventory = inventory.filter(item => {
    if (!inventorySearch.trim()) return true;
    const q = inventorySearch.toLowerCase();
    return (
      (item.part_name && item.part_name.toLowerCase().includes(q)) ||
      (item.part_number && item.part_number.toLowerCase().includes(q)) ||
      (item.sku_number && item.sku_number.toLowerCase().includes(q)) ||
      (item.brand && item.brand.toLowerCase().includes(q)) ||
      (item.category && item.category.toLowerCase().includes(q))
    );
  });

  const inStockCount = inventory.filter(i => i.is_available && i.stock_quantity > 0).length;
  const lowStockCount = inventory.filter(i => i.is_available && i.stock_quantity > 0 && i.stock_quantity <= 3).length;
  const outOfStockCount = inventory.filter(i => !i.is_available || i.stock_quantity === 0).length;

  const getOrderStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
      case 'ORDERED':
        return <span className="status-badge status-pending">PENDING</span>;
      case 'ACCEPTED':
      case 'CONFIRMED':
        return <span className="status-badge" style={{ background: '#dbeafe', color: '#1d4ed8' }}>ACCEPTED</span>;
      case 'DISPATCHED':
        return <span className="status-badge" style={{ background: '#fef3c7', color: '#b45309' }}>DISPATCHED</span>;
      case 'DELIVERED':
        return <span className="status-badge status-active">DELIVERED</span>;
      default:
        return <span className="status-badge status-pending">{status}</span>;
    }
  };

  const getInventoryStatusBadge = (item) => {
    if (!item.is_available || item.stock_quantity === 0) {
      return <span className="status-badge status-cancelled" style={{ background: '#fee2e2', color: '#b91c1c' }}>OUT OF STOCK</span>;
    }
    if (item.stock_quantity <= 3) {
      return <span className="status-badge status-pending" style={{ background: '#fef3c7', color: '#b45309' }}>LOW STOCK ({item.stock_quantity})</span>;
    }
    return <span className="status-badge status-active" style={{ background: '#dcfce7', color: '#15803d' }}>IN STOCK</span>;
  };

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
            Logged in as <strong>{profile?.name || 'Store Manager'}</strong> • 📍 {storeProfile?.address || 'Madhapur, Hyderabad'}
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
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={18} />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
          <span>Store Inventory ({inventory.length} items)</span>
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
                When mechanics diagnose vehicles and request spare parts, they will appear here with full product and delivery details.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.75rem' }}>
              {orders.map(order => {
                const isActing = actionLoadingId === order.id;
                const isDelivered = order.status === 'DELIVERED';
                const isAccepted = order.status === 'ACCEPTED' || order.status === 'CONFIRMED';
                const isOrdered = order.status === 'ORDERED' || order.status === 'PENDING';
                const isDispatched = order.status === 'DISPATCHED';

                const unitPrice = parseFloat(order.unit_price || order.price || 0);
                const qty = parseInt(order.quantity, 10) || 1;
                const totalItemPrice = unitPrice * qty;

                const mechanicName = order.mechanic_name || 'Raj Kumar';
                const workshopName = order.mechanic_workshop || 'ABC Auto Works';
                const mechanicPhone = order.mechanic_phone && order.mechanic_phone !== 'N/A' ? order.mechanic_phone : null;

                const pickupAddress = order.pickup_location || `${storeProfile?.store_name || 'Store'}, ${storeProfile?.address || 'Hyderabad'}`;
                const deliveryAddress = order.delivery_location || 'Breakdown Location';

                const transport = order.transport || null;

                return (
                  <div
                    key={order.id}
                    style={{
                      padding: '1.35rem',
                      border: isDelivered ? '1px solid var(--border)' : isDispatched ? '2px solid #f59e0b' : isAccepted ? '2px solid #3b82f6' : '2px solid var(--primary)',
                      borderRadius: 'var(--radius-lg)',
                      background: isDelivered ? 'var(--bg-subtle)' : 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.15rem',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                  >
                    {/* Header: Order ID, Status, Timestamp, Total Price */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 800, fontSize: '1.2rem', letterSpacing: '-0.01em' }}>
                            Order #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                          {getOrderStatusBadge(order.status)}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={13} />
                          <span>Requested {new Date(order.created_at).toLocaleString()}</span>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                          Order Total
                        </div>
                        <div style={{ fontWeight: 800, fontSize: '1.25rem', color: 'var(--primary)' }}>
                          {totalItemPrice > 0 ? `₹${totalItemPrice.toLocaleString()}` : 'Quotation on delivery'}
                        </div>
                      </div>
                    </div>

                    {/* Section 1: Requested Item Details */}
                    <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            <Package size={18} color="var(--primary)" />
                            <span>{order.product_name || order.part_name}</span>
                            <span style={{ color: 'var(--primary)', fontWeight: 800 }}>× {qty}</span>
                          </div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Brand: <strong>{order.product_brand || 'OEM Grade'}</strong> • SKU: <code>{order.product_sku || 'PRT-OEM'}</code>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', fontSize: '0.9rem' }}>
                          <div style={{ color: 'var(--text-secondary)' }}>
                            Unit Price: <strong>₹{unitPrice.toLocaleString()}</strong>
                          </div>
                          <div style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                            Total Item: <strong>₹{totalItemPrice.toLocaleString()}</strong>
                          </div>
                        </div>
                      </div>

                      {order.notes && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem', paddingTop: '0.35rem', borderTop: '1px solid #e2e8f0' }}>
                          <strong>Notes:</strong> {order.notes}
                        </div>
                      )}
                    </div>

                    {/* Section 2: Mechanic & Delivery Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', background: 'var(--bg-subtle)', padding: '1rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem' }}>
                      {/* Mechanic Details */}
                      <div>
                        <div style={{ color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.72rem', letterSpacing: '0.04em', marginBottom: '0.3rem' }}>
                          Requested By (Mechanic)
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                          {mechanicName}
                        </div>
                        <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {workshopName}
                        </div>
                        {mechanicPhone && (
                          <div style={{ color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                            <Phone size={13} />
                            <span>{mechanicPhone}</span>
                          </div>
                        )}
                      </div>

                      {/* Pickup Location */}
                      <div>
                        <div style={{ color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.72rem', letterSpacing: '0.04em', marginBottom: '0.3rem' }}>
                          📍 Pickup Location (Store)
                        </div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {pickupAddress}
                        </div>
                      </div>

                      {/* Delivery Destination */}
                      <div>
                        <div style={{ color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.72rem', letterSpacing: '0.04em', marginBottom: '0.3rem' }}>
                          🏁 Delivery Destination
                        </div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {deliveryAddress}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Vehicle: {order.vehicle_info || 'Customer Vehicle'}
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Transport Agent Status (When Dispatched or In Transit) */}
                    {transport && (
                      <div style={{ background: '#eff6ff', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #bfdbfe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Truck size={18} color="#2563eb" />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.875rem', color: '#1e40af' }}>
                              Transport Delivery: <span className="status-badge status-active">{transport.status}</span>
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#3b82f6', marginTop: '2px' }}>
                              {transport.provider ? (
                                <>Agent: <strong>{transport.provider.name}</strong> • {transport.provider.vehicle_type} ({transport.provider.vehicle_number || 'N/A'}) {transport.provider.phone ? `• Ph: ${transport.provider.phone}` : ''}</>
                              ) : (
                                <span>Broadcasting to nearby transport agents...</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Section 4: Store Action Buttons */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
                      {/* Step 1: Accept Order (when ORDERED / PENDING) */}
                      {isOrdered && (
                        <button
                          onClick={() => handleAcceptOrder(order.id)}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, padding: '0.5rem 1.25rem' }}
                        >
                          <CheckCircle2 size={16} />
                          <span>{isActing ? 'Accepting...' : 'Accept Order'}</span>
                        </button>
                      )}

                      {/* Step 2: Dispatch Order (when ACCEPTED) */}
                      {isAccepted && (
                        <button
                          onClick={() => handleOpenDispatchModal(order)}
                          disabled={isActing}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, background: '#2563eb', borderColor: '#2563eb', padding: '0.5rem 1.25rem' }}
                        >
                          <Truck size={16} />
                          <span>Dispatch Order</span>
                        </button>
                      )}

                      {/* Step 3: When Dispatched / In Transit -> Option to mark delivered */}
                      {isDispatched && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', color: '#b45309', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Navigation size={14} className="spin" />
                            <span>Delivery in Progress</span>
                          </span>
                          <button
                            onClick={() => handleMarkDelivered(order.id)}
                            disabled={isActing}
                            className="btn btn-secondary btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#15803d', borderColor: '#86efac', background: '#f0fdf4' }}
                          >
                            <Check size={14} />
                            <span>Confirm Delivered On-Site</span>
                          </button>
                        </div>
                      )}

                      {isDelivered && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 700, fontSize: '0.9rem' }}>
                          <CheckCircle2 size={18} />
                          <span>Delivered to mechanic on-site</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STORE INVENTORY MANAGEMENT */}
      {activeTab === 'inventory' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Header & Quick Action */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.25rem' }}>
                  <Package size={20} color="var(--primary)" />
                  <span>Store Inventory Management</span>
                </h3>
                <p className="card-subtitle" style={{ marginTop: '0.2rem' }}>
                  Manage your on-demand parts stock, unit selling prices, and real-time availability for roadside mechanics.
                </p>
              </div>

              <button
                onClick={handleOpenAddModal}
                className="btn btn-primary"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}
              >
                <Plus size={18} />
                <span>Add Part to Inventory</span>
              </button>
            </div>

            {/* Metric Summary Counters */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
              <div style={{ background: '#f8fafc', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Stocked</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>{inventory.length}</div>
              </div>
              <div style={{ background: '#f0fdf4', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>In Stock</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#15803d' }}>{inStockCount}</div>
              </div>
              <div style={{ background: '#fffbeb', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #fde68a' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#92400e', textTransform: 'uppercase' }}>Low Stock (≤3)</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#b45309' }}>{lowStockCount}</div>
              </div>
              <div style={{ background: '#fef2f2', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #fecaca' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#991b1b', textTransform: 'uppercase' }}>Out of Stock</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#b91c1c' }}>{outOfStockCount}</div>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Search by part name, SKU, part number, brand..."
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '36px' }}
                />
              </div>
            </div>
          </div>

          {/* Inventory Items List */}
          {filteredInventory.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
              <Package size={48} color="var(--text-muted)" style={{ marginBottom: '0.75rem' }} />
              <h4 style={{ fontWeight: 700, fontSize: '1.1rem' }}>No parts found in inventory</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '400px', margin: '0.5rem auto 1.25rem' }}>
                {inventory.length === 0
                  ? 'Your store inventory is currently empty. Click "Add Part to Inventory" to stock items with custom pricing and quantities.'
                  : 'No inventory items match your search filter.'}
              </p>
              {inventory.length === 0 && (
                <button onClick={handleOpenAddModal} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Plus size={16} />
                  <span>Add First Part</span>
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
              {filteredInventory.map(item => {
                const isActing = actionLoadingId === item.id;
                const isAvailable = item.is_available && item.stock_quantity > 0;

                return (
                  <div
                    key={item.id}
                    className="card"
                    style={{
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.85rem',
                      opacity: item.is_available ? 1 : 0.7,
                      border: !item.is_available ? '1px dashed #cbd5e1' : undefined
                    }}
                  >
                    {/* Header: Name & Status */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                          {item.part_name}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Brand: <strong>{item.brand || 'OEM Grade'}</strong> • Category: {item.category || 'General'}
                        </div>
                      </div>
                      {getInventoryStatusBadge(item)}
                    </div>

                    {/* Part Details Spec Box */}
                    <div style={{ background: 'var(--bg-subtle)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Part Number / SKU:</span>
                        <code style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{item.part_number || item.sku_number || 'N/A'}</code>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Available Stock:</span>
                        <strong style={{ color: item.stock_quantity === 0 ? '#dc2626' : 'var(--text-primary)', fontSize: '0.95rem' }}>
                          {item.stock_quantity} units
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Unit Selling Price:</span>
                        <strong style={{ color: 'var(--primary)', fontSize: '1.05rem', fontWeight: 800 }}>
                          ₹{parseFloat(item.unit_price).toLocaleString()}
                        </strong>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                      <button
                        onClick={() => handleToggleAvailability(item)}
                        disabled={isActing}
                        className="btn btn-sm btn-secondary"
                        style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem', color: item.is_available ? '#b45309' : '#15803d' }}
                        title={item.is_available ? 'Mark as Out of Stock' : 'Mark as In Stock'}
                      >
                        {item.is_available ? 'Set Out of Stock' : 'Set Available'}
                      </button>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => handleOpenEditModal(item)}
                          disabled={isActing}
                          className="btn btn-sm btn-secondary"
                          style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', padding: '0.35rem 0.65rem' }}
                        >
                          <Edit3 size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteInventoryItem(item)}
                          disabled={isActing}
                          className="btn btn-sm btn-secondary"
                          style={{ color: '#dc2626', borderColor: '#fecaca', padding: '0.35rem 0.65rem' }}
                          title="Remove item from inventory"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADD PART TO INVENTORY MODAL */}
      {showAddModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '580px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem', color: 'var(--primary)' }}>
                <Plus size={20} />
                <span>Add Part to Store Inventory</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddInventorySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Option to pick from Master Catalog */}
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 700 }}>
                  Select from Master Catalog (Optional)
                </label>
                <select
                  className="form-control"
                  value={addForm.selectedMasterPartId}
                  onChange={(e) => handleSelectMasterPart(e.target.value)}
                >
                  <option value="">-- Choose existing product or enter custom below --</option>
                  {masterCatalog.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.brand || 'OEM'}) - Baseline ₹{p.price}
                    </option>
                  ))}
                </select>
                <small style={{ color: 'var(--text-muted)' }}>Auto-fills product specifications if selecting standard parts.</small>
              </div>

              {/* Product Name */}
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 700 }}>
                  Product / Spare Part Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Brake Pad Set, Alternator Belt, Exide Battery"
                  className="form-control"
                  value={addForm.part_name}
                  onChange={(e) => setAddForm(prev => ({ ...prev, part_name: e.target.value }))}
                />
              </div>

              {/* SKU & Brand Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Part Number / SKU
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BP-001, SK-8849"
                    className="form-control"
                    value={addForm.part_number}
                    onChange={(e) => setAddForm(prev => ({ ...prev, part_number: e.target.value, sku_number: e.target.value }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Brand / Manufacturer
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bosch, Brembo, OEM"
                    className="form-control"
                    value={addForm.brand}
                    onChange={(e) => setAddForm(prev => ({ ...prev, brand: e.target.value }))}
                  />
                </div>
              </div>

              {/* Category & Vehicle Type Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Category
                  </label>
                  <select
                    className="form-control"
                    value={addForm.category}
                    onChange={(e) => setAddForm(prev => ({ ...prev, category: e.target.value }))}
                  >
                    <option value="Brakes & Suspension">Brakes & Suspension</option>
                    <option value="Electrical & Battery">Electrical & Battery</option>
                    <option value="Engine & Transmission">Engine & Transmission</option>
                    <option value="Cooling & Fluids">Cooling & Fluids</option>
                    <option value="Tyres & Wheels">Tyres & Wheels</option>
                    <option value="General">General Maintenance</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Vehicle Compatibility
                  </label>
                  <select
                    className="form-control"
                    value={addForm.vehicle_type}
                    onChange={(e) => setAddForm(prev => ({ ...prev, vehicle_type: e.target.value }))}
                  >
                    <option value="CAR">Car</option>
                    <option value="BIKE">Two-Wheeler / Bike</option>
                    <option value="TRUCK">Commercial / Truck</option>
                    <option value="ALL">All Vehicles</option>
                  </select>
                </div>
              </div>

              {/* Stock Quantity & Unit Price Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', background: '#f8fafc', padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                    Initial Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="e.g. 12"
                    className="form-control"
                    value={addForm.stock_quantity}
                    onChange={(e) => setAddForm(prev => ({ ...prev, stock_quantity: e.target.value }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                    Unit Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 1850"
                    className="form-control"
                    value={addForm.unit_price}
                    onChange={(e) => setAddForm(prev => ({ ...prev, unit_price: e.target.value }))}
                  />
                </div>
              </div>

              {/* In Stock / Available Toggle */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  id="addAvailableCheck"
                  checked={addForm.is_available}
                  onChange={(e) => setAddForm(prev => ({ ...prev, is_available: e.target.checked }))}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="addAvailableCheck" style={{ fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
                  Mark item as active and available for mechanic orders
                </label>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={isSavingInventory}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingInventory}
                  className="btn btn-primary"
                  style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Plus size={16} />
                  <span>{isSavingInventory ? 'Adding...' : 'Add to Inventory'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT INVENTORY ITEM MODAL */}
      {showEditModal && editingItem && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '480px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem', color: 'var(--primary)' }}>
                <Edit3 size={18} />
                <span>Edit Stock & Unit Price</span>
              </h3>
              <button
                type="button"
                onClick={() => { setShowEditModal(false); setEditingItem(null); }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEditInventory} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ background: 'var(--bg-subtle)', padding: '0.85rem', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  {editingItem.part_name}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  SKU / Part #: <code>{editingItem.part_number || editingItem.sku_number || 'PRT-OEM'}</code>
                </div>
              </div>

              {/* Stock Quantity */}
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 800 }}>
                  Available Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  className="form-control"
                  value={editingItem.stock_quantity}
                  onChange={(e) => setEditingItem(prev => ({ ...prev, stock_quantity: e.target.value }))}
                />
                <small style={{ color: 'var(--text-muted)' }}>Setting to 0 will automatically mark the item as out of stock.</small>
              </div>

              {/* Unit Price */}
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                  Unit Selling Price (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  className="form-control"
                  value={editingItem.unit_price}
                  onChange={(e) => setEditingItem(prev => ({ ...prev, unit_price: e.target.value }))}
                />
              </div>

              {/* Active / In Stock Checkbox */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  id="editAvailableCheck"
                  checked={editingItem.is_available}
                  onChange={(e) => setEditingItem(prev => ({ ...prev, is_available: e.target.checked }))}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="editAvailableCheck" style={{ fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
                  Part is actively in stock and available to order
                </label>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => { setShowEditModal(false); setEditingItem(null); }}
                  disabled={isSavingInventory}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingInventory}
                  className="btn btn-primary"
                  style={{ fontWeight: 800 }}
                >
                  {isSavingInventory ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DISPATCH ORDER & REQUEST TRANSPORT MODAL */}
      {dispatchModalOrder && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '520px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem', color: 'var(--primary)' }}>
                <Truck size={20} />
                <span>Dispatch Order — Delivery Required</span>
              </h3>
              <button
                type="button"
                onClick={() => setDispatchModalOrder(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    Product
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                    {dispatchModalOrder.product_name || dispatchModalOrder.part_name} × {dispatchModalOrder.quantity || 1}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    Order Value
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--primary)' }}>
                    ₹{((parseFloat(dispatchModalOrder.unit_price || dispatchModalOrder.price) || 0) * (dispatchModalOrder.quantity || 1)).toLocaleString()}
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    📍 Pickup Location (Store)
                  </div>
                  <div style={{ fontWeight: 600 }}>
                    {dispatchModalOrder.pickup_location || `${storeProfile?.store_name}, ${storeProfile?.address || 'Hyderabad'}`}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    🏁 Delivery Destination (Mechanic / Breakdown)
                  </div>
                  <div style={{ fontWeight: 600 }}>
                    {dispatchModalOrder.delivery_location || 'Customer Breakdown Scene'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Recipient: {dispatchModalOrder.mechanic_name} ({dispatchModalOrder.mechanic_workshop})
                  </div>
                </div>
              </div>

              <div style={{ background: '#eff6ff', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid #bfdbfe', fontSize: '0.85rem', color: '#1e40af' }}>
                ℹ️ Clicking <strong>Request Transport</strong> will broadcast this delivery job to the ROADRESQ transport agent fleet with live tracking.
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setDispatchModalOrder(null)}
                  disabled={dispatching}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDispatchTransport}
                  disabled={dispatching}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, background: '#2563eb', borderColor: '#2563eb' }}
                >
                  <Truck size={16} />
                  <span>{dispatching ? 'Broadcasting...' : 'Request Transport'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
