import { supabase } from '../config/supabase.js';

/**
 * List available spare parts filterable by vehicle type, store, or search keyword
 */
/**
 * List available spare parts filterable by vehicle type, store, or search keyword
 */
export const getSpareParts = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { vehicle_type, store_id, q } = req.query;

    let query = db
      .from('spare_parts')
      .select('*, spare_part_stores(id, store_name, address, phone, latitude, longitude, verified)')
      .eq('availability', true);

    if (vehicle_type) {
      query = query.or(`vehicle_type.eq.${vehicle_type},vehicle_type.eq.ALL`);
    }
    if (store_id) {
      query = query.eq('store_id', store_id);
    }
    if (q) {
      query = query.ilike('name', `%${q}%`);
    }

    const { data: parts, error } = await query.order('name');
    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: parts || []
    });
  } catch (error) {
    next(error);
  }
};

/**
 * List verified spare-part stores
 */
export const getStores = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { data: stores, error } = await db
      .from('spare_part_stores')
      .select('*')
      .eq('verified', true)
      .order('store_name');

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: stores || []
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Find available stores with stock for a requested spare part or general inventory
 */
export const getAvailableStoresForPart = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { part_id, part_name, quantity = 1, latitude, longitude } = req.query;
    const minQty = parseInt(quantity, 10) || 1;
    const userLat = latitude ? parseFloat(latitude) : null;
    const userLng = longitude ? parseFloat(longitude) : null;

    let availableStores = [];

    // Helper to calculate Haversine distance in km
    const calcDistance = (lat, lng) => {
      if (!userLat || !userLng || !lat || !lng) return null;
      const R = 6371; // km
      const dLat = (lat - userLat) * (Math.PI / 180);
      const dLon = (lng - userLng) * (Math.PI / 180);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(userLat * (Math.PI / 180)) * Math.cos(lat * (Math.PI / 180)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return parseFloat((R * c).toFixed(1));
    };

    // 1. If part_id or part_name is provided, search spare_parts inventory across stores
    let inventoryQuery = db
      .from('spare_parts')
      .select(`
        id,
        name,
        brand,
        price,
        stock_quantity,
        availability,
        spare_part_stores (
          id,
          store_name,
          address,
          latitude,
          longitude,
          phone,
          verified
        )
      `)
      .eq('availability', true)
      .gt('stock_quantity', 0);

    if (part_id) {
      // Find the base part name first to allow finding other stores carrying this item
      const { data: basePart } = await db
        .from('spare_parts')
        .select('name')
        .eq('id', part_id)
        .maybeSingle();

      const searchName = basePart?.name || '';
      if (searchName) {
        inventoryQuery = inventoryQuery.ilike('name', `%${searchName}%`);
      } else {
        inventoryQuery = inventoryQuery.eq('id', part_id);
      }
    } else if (part_name && part_name.trim()) {
      inventoryQuery = inventoryQuery.ilike('name', `%${part_name.trim()}%`);
    }

    const { data: matchedParts, error: invErr } = await inventoryQuery;
    if (invErr) throw invErr;

    if (matchedParts && matchedParts.length > 0) {
      availableStores = matchedParts
        .filter(p => p.spare_part_stores && p.spare_part_stores.verified !== false)
        .map(p => {
          const store = p.spare_part_stores;
          const dist = calcDistance(store.latitude, store.longitude);
          const hasSufficientStock = p.stock_quantity >= minQty;

          return {
            store_id: store.id,
            store_name: store.store_name,
            address: store.address || 'Hyderabad',
            phone: store.phone || '',
            latitude: store.latitude,
            longitude: store.longitude,
            verified: store.verified ?? true,
            part_id: p.id,
            part_name: p.name,
            brand: p.brand || 'OE Grade',
            price: parseFloat(p.price) || 0,
            stock_quantity: p.stock_quantity,
            has_sufficient_stock: hasSufficientStock,
            in_stock: true,
            distance_km: dist
          };
        });
    }

    // 2. Fallback: if no specific inventory rows matched (e.g. custom typed part), provide verified stores
    if (availableStores.length === 0) {
      const { data: allStores, error: storesErr } = await db
        .from('spare_part_stores')
        .select('id, store_name, address, latitude, longitude, phone, verified')
        .eq('verified', true)
        .order('store_name');

      if (storesErr) throw storesErr;

      availableStores = (allStores || []).map(store => {
        const dist = calcDistance(store.latitude, store.longitude);
        return {
          store_id: store.id,
          store_name: store.store_name,
          address: store.address || 'Hyderabad',
          phone: store.phone || '',
          latitude: store.latitude,
          longitude: store.longitude,
          verified: store.verified ?? true,
          part_id: null,
          part_name: part_name || 'Custom Spare Part',
          brand: 'Verified Store Inventory',
          price: 0,
          stock_quantity: 'On Demand / Available to order',
          has_sufficient_stock: true,
          in_stock: true,
          distance_km: dist
        };
      });
    }

    // Sort by distance if available, then by price
    availableStores.sort((a, b) => {
      if (a.distance_km !== null && b.distance_km !== null) {
        return a.distance_km - b.distance_km;
      }
      return a.price - b.price;
    });

    return res.status(200).json({
      success: true,
      data: availableStores
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get or auto-init store profile for logged-in STORE user
 */
export const getStoreProfile = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    let { data: store, error } = await db
      .from('spare_part_stores')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;

    if (!store) {
      const defaultName = req.user.name ? `${req.user.name}'s Auto Spares` : 'Prime Auto Spares';
      const { data: newStore, error: createError } = await db
        .from('spare_part_stores')
        .insert({
          user_id: userId,
          store_name: defaultName,
          address: 'Madhapur, Hyderabad',
          phone: req.user.phone || '+91 98888 12345',
          latitude: 17.4485,
          longitude: 78.3908,
          verified: true
        })
        .select()
        .single();

      if (createError) {
        console.warn('Auto-create store profile notice:', createError.message);
      }
      store = newStore;
    }

    return res.status(200).json({
      success: true,
      data: store || null
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update store profile
 */
export const updateStoreProfile = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { store_name, address, phone, latitude, longitude } = req.body;

    const { data: existing } = await db
      .from('spare_part_stores')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    const payload = {
      user_id: userId,
      store_name: store_name || 'Prime Auto Spares',
      address: address || 'Hyderabad',
      phone: phone || '',
      latitude: latitude ? parseFloat(latitude) : 17.4485,
      longitude: longitude ? parseFloat(longitude) : 78.3908,
      verified: true,
      updated_at: new Date().toISOString()
    };

    let updated;
    if (existing) {
      const { data, error } = await db
        .from('spare_part_stores')
        .update(payload)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;
      updated = data;
    } else {
      const { data, error } = await db
        .from('spare_part_stores')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      updated = data;
    }

    return res.status(200).json({
      success: true,
      message: 'Store profile updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mechanic creates a spare part order for an active breakdown request
 */
export const createPartOrder = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const {
      request_id,
      part_id,
      part_name,
      quantity = 1,
      price = 0,
      store_id,
      notes = ''
    } = req.body;

    if (!request_id || !part_name) {
      return res.status(400).json({
        success: false,
        message: 'request_id and part_name are required.'
      });
    }

    if (!store_id) {
      return res.status(400).json({
        success: false,
        message: 'Please select an available store to fulfill your spare part order.'
      });
    }

    // 1. Verify mechanic profile exists
    const { data: mech, error: mechErr } = await db
      .from('mechanics')
      .select('id, workshop_name')
      .eq('user_id', userId)
      .maybeSingle();

    if (mechErr || !mech) {
      return res.status(403).json({
        success: false,
        message: 'Only registered mechanics can place spare part orders.'
      });
    }

    // 2. Verify mechanic is assigned to this service request
    const { data: assignment, error: assignErr } = await db
      .from('service_assignments')
      .select('id, mechanic_id, request_id')
      .eq('request_id', request_id)
      .eq('mechanic_id', mech.id)
      .maybeSingle();

    if (assignErr || !assignment) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to this breakdown service request.'
      });
    }

    // 3. Verify store exists
    const { data: store, error: storeErr } = await db
      .from('spare_part_stores')
      .select('id, store_name, address, phone, latitude, longitude')
      .eq('id', store_id)
      .maybeSingle();

    if (storeErr || !store) {
      return res.status(404).json({
        success: false,
        message: 'Selected spare part store not found.'
      });
    }

    const qty = parseInt(quantity, 10) || 1;
    const unitPrice = parseFloat(price) || 0;

    // 4. Create spare part order
    const { data: order, error: orderErr } = await db
      .from('spare_part_orders')
      .insert({
        request_id,
        mechanic_id: mech.id,
        store_id: store.id,
        part_id: part_id || null,
        part_name: part_name.trim(),
        quantity: qty,
        price: unitPrice,
        status: 'ORDERED',
        delivery_required: true,
        notes: notes || 'Urgent breakdown requirement'
      })
      .select('*, spare_part_stores(id, store_name, phone, address, latitude, longitude)')
      .single();

    if (orderErr) throw orderErr;

    // 5. Automatically create transport request for spare-part delivery
    const { data: br } = await db
      .from('breakdown_requests')
      .select('location_text, latitude, longitude')
      .eq('id', request_id)
      .maybeSingle();

    const storeLat = store.latitude || 17.4485;
    const storeLng = store.longitude || 78.3908;
    const brLat = br?.latitude || 17.4485;
    const brLng = br?.longitude || 78.3908;

    const dLat = (brLat - storeLat) * (Math.PI / 180);
    const dLon = (brLng - storeLng) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(storeLat * (Math.PI / 180)) * Math.cos(brLat * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const distKm = parseFloat((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
    const estEarning = Math.round(Math.max(80, 60 + distKm * 12));

    await db.from('transport_requests').insert({
      request_id,
      spare_part_order_id: order.id,
      mechanic_id: mech.id,
      type: 'SPARE_PART_DELIVERY',
      pickup_location: `${store.store_name}, ${store.address || 'Hyderabad'}`,
      pickup_latitude: storeLat,
      pickup_longitude: storeLng,
      drop_location: br?.location_text || 'Breakdown Location',
      drop_latitude: brLat,
      drop_longitude: brLng,
      status: 'REQUESTED',
      notes: `Part: ${part_name.trim()} (Qty: ${qty})`,
      estimated_earning: estEarning
    });

    // 6. Update breakdown request status to PART_REQUIRED
    await db
      .from('breakdown_requests')
      .update({
        status: 'PART_REQUIRED',
        updated_at: new Date().toISOString()
      })
      .eq('id', request_id);

    // 7. Update service assignment status
    await db
      .from('service_assignments')
      .update({
        status: 'PART_REQUIRED',
        updated_at: new Date().toISOString()
      })
      .eq('request_id', request_id)
      .eq('mechanic_id', mech.id);

    // 8. Record timeline update
    await db
      .from('service_updates')
      .insert({
        request_id,
        updated_by: userId,
        status: 'PART_REQUIRED',
        message: `Spare part ordered: ${part_name.trim()} (Qty: ${qty}) from ${store.store_name}. Delivery requested across transport agent network.`
      });

    return res.status(201).json({
      success: true,
      message: 'Spare part order placed and delivery requested.',
      data: order
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Store views incoming orders assigned specifically to their store
 */
export const getStoreOrders = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    // Identify store belonging to this logged in STORE user
    const { data: store } = await db
      .from('spare_part_stores')
      .select('id, store_name')
      .eq('user_id', userId)
      .maybeSingle();

    if (!store) {
      return res.status(200).json({
        success: true,
        data: []
      });
    }

    const { data: orders, error } = await db
      .from('spare_part_orders')
      .select(`
        *,
        spare_part_stores (id, store_name, address, phone),
        mechanics (id, workshop_name, phone),
        breakdown_requests (
          id,
          username,
          problem_description,
          location_text,
          latitude,
          longitude,
          status,
          created_at,
          users (id, name, phone, email),
          vehicle_profiles (brand, model, registration_number, vehicle_type)
        )
      `)
      .eq('store_id', store.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: orders || []
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get orders for a specific breakdown request
 */
export const getRequestPartOrders = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { requestId } = req.params;

    const { data: orders, error } = await db
      .from('spare_part_orders')
      .select('*, spare_part_stores(id, store_name, phone, address), mechanics(workshop_name, phone)')
      .eq('request_id', requestId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: orders || []
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Store updates part order status (CONFIRMED / DISPATCHED / DELIVERED)
 */
export const updateOrderStatus = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: orderId } = req.params;
    const { status: targetStatus } = req.body;

    if (!targetStatus) {
      return res.status(400).json({
        success: false,
        message: 'status is required (CONFIRMED, DISPATCHED, DELIVERED).'
      });
    }

    // Verify this order belongs to the authenticated store user
    const { data: store } = await db
      .from('spare_part_stores')
      .select('id, store_name')
      .eq('user_id', userId)
      .maybeSingle();

    if (!store) {
      return res.status(403).json({
        success: false,
        message: 'Store profile not found for authenticated user.'
      });
    }

    const { data: existingOrder } = await db
      .from('spare_part_orders')
      .select('id, store_id, request_id, part_name')
      .eq('id', orderId)
      .maybeSingle();

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: 'Spare part order not found.'
      });
    }

    if (existingOrder.store_id && existingOrder.store_id !== store.id) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update orders for another store.'
      });
    }

    // Update order
    const { data: updatedOrder, error: updateErr } = await db
      .from('spare_part_orders')
      .update({
        status: targetStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select('*, spare_part_stores(store_name), mechanics(workshop_name)')
      .single();

    if (updateErr || !updatedOrder) {
      return res.status(404).json({
        success: false,
        message: 'Spare part order not found.'
      });
    }

    // When marked DELIVERED, update breakdown request to PART_DELIVERED
    if (targetStatus === 'DELIVERED') {
      await db
        .from('breakdown_requests')
        .update({
          status: 'PART_DELIVERED',
          updated_at: new Date().toISOString()
        })
        .eq('id', updatedOrder.request_id);

      await db
        .from('service_assignments')
        .update({
          status: 'PART_DELIVERED',
          updated_at: new Date().toISOString()
        })
        .eq('request_id', updatedOrder.request_id);

      await db
        .from('service_updates')
        .insert({
          request_id: updatedOrder.request_id,
          updated_by: userId,
          status: 'PART_DELIVERED',
          message: `Spare part (${updatedOrder.part_name}) delivered by ${store.store_name}. Mechanic can now resume vehicle repairs.`
        });
    } else if (targetStatus === 'CONFIRMED' || targetStatus === 'DISPATCHED') {
      await db
        .from('service_updates')
        .insert({
          request_id: updatedOrder.request_id,
          updated_by: userId,
          status: targetStatus === 'DISPATCHED' ? 'PART_DISPATCHED' : 'PART_CONFIRMED',
          message: targetStatus === 'DISPATCHED'
            ? `${store.store_name} dispatched ${updatedOrder.part_name} for on-site delivery.`
            : `${store.store_name} confirmed order for ${updatedOrder.part_name}. Preparing package.`
        });
    }

    return res.status(200).json({
      success: true,
      message: `Part order status updated to ${targetStatus}.`,
      data: updatedOrder
    });
  } catch (error) {
    next(error);
  }
};
