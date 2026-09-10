import { supabase } from '../config/supabase.js';

/**
 * Helper to calculate Haversine distance in kilometers between two coordinates
 */
export const calcHaversineKm = (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
};

/**
 * Helper to calculate direction similarity score (0 to 20)
 * Evaluates whether agent's intended destination aligns with the pickup -> drop direction
 */
const calcDirectionScore = (agentLat, agentLon, destLat, destLon, pickupLat, pickupLon, dropLat, dropLon) => {
  if (agentLat == null || agentLon == null || destLat == null || destLon == null) {
    return 10; // Neutral fallback when agent has no active travel destination
  }
  const agentVecX = destLon - agentLon;
  const agentVecY = destLat - agentLat;
  const targetDropLat = dropLat ?? pickupLat;
  const targetDropLon = dropLon ?? pickupLon;
  const jobVecX = targetDropLon - agentLon;
  const jobVecY = targetDropLat - agentLat;

  const magAgent = Math.sqrt(agentVecX * agentVecX + agentVecY * agentVecY);
  const magJob = Math.sqrt(jobVecX * jobVecX + jobVecY * jobVecY);

  if (magAgent === 0 || magJob === 0) return 10;

  const dot = (agentVecX * jobVecX + agentVecY * jobVecY) / (magAgent * magJob);
  // Normalize dot (-1 to 1) into a 0 - 20 score
  return Math.round(((dot + 1) / 2) * 20);
};

/**
 * Calculate estimated earning for prototype based on job type and distance
 */
export const estimateEarnings = (type, distanceKm) => {
  const dist = distanceKm || 5;
  switch (type) {
    case 'SPARE_PART_DELIVERY':
      return Math.round(Math.max(80, 60 + dist * 12));
    case 'MECHANIC_TRANSFER':
      return Math.round(Math.max(120, 100 + dist * 18));
    case 'VEHICLE_TOWING':
    case 'TOWING':
      return Math.round(Math.max(350, 250 + dist * 25));
    default:
      return Math.round(Math.max(100, 80 + dist * 15));
  }
};

/**
 * Normalize capability strings
 */
const normalizeType = (type) => {
  if (type === 'TOWING') return 'VEHICLE_TOWING';
  return type || 'VEHICLE_TOWING';
};

/**
 * Get or auto-init transport agent profile for logged-in TRANSPORT user
 */
export const getTransportProfile = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    let { data: provider, error } = await db
      .from('transport_providers')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;

    if (!provider) {
      const defaultName = req.user.name ? `${req.user.name} (Transport Agent)` : 'ROADRESQ Transport Agent';
      const { data: newProvider, error: createError } = await db
        .from('transport_providers')
        .insert({
          user_id: userId,
          provider_name: defaultName,
          vehicle_type: 'VAN',
          vehicle_number: 'TS 09 EQ 8888',
          phone: req.user.phone || '+91 97777 12345',
          latitude: 17.4485,
          longitude: 78.3908,
          availability: true,
          verified: true,
          capabilities: ['SPARE_PART_DELIVERY', 'MECHANIC_TRANSFER', 'VEHICLE_TOWING'],
          rating: 4.8,
          completed_trips: 0
        })
        .select()
        .single();

      if (createError) {
        console.warn('Auto-create transport profile notice:', createError.message);
      }
      provider = newProvider;
    }

    return res.status(200).json({
      success: true,
      data: provider || null
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update transport agent profile (capabilities, vehicle info, destination, availability)
 */
export const updateTransportProfile = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const {
      provider_name,
      vehicle_type,
      vehicle_number,
      phone,
      availability,
      capabilities,
      destination_latitude,
      destination_longitude,
      destination_address
    } = req.body;

    const { data: existing } = await db
      .from('transport_providers')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    const updatePayload = {
      user_id: userId,
      provider_name: provider_name || 'ROADRESQ Transport Agent',
      vehicle_type: vehicle_type || 'VAN',
      vehicle_number: vehicle_number || 'TS 09 EQ 8888',
      phone: phone || '',
      availability: typeof availability === 'boolean' ? availability : true,
      verified: true,
      updated_at: new Date().toISOString()
    };

    if (Array.isArray(capabilities)) {
      updatePayload.capabilities = capabilities;
    }
    if (destination_latitude !== undefined) updatePayload.destination_latitude = destination_latitude;
    if (destination_longitude !== undefined) updatePayload.destination_longitude = destination_longitude;
    if (destination_address !== undefined) updatePayload.destination_address = destination_address;

    let updated;
    if (existing) {
      const { data, error } = await db
        .from('transport_providers')
        .update(updatePayload)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;
      updated = data;
    } else {
      const { data, error } = await db
        .from('transport_providers')
        .insert({
          ...updatePayload,
          rating: 4.8,
          completed_trips: 0
        })
        .select()
        .single();

      if (error) throw error;
      updated = data;
    }

    return res.status(200).json({
      success: true,
      message: 'Transport agent profile updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update agent's live GPS location
 */
export const updateAgentLocation = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { latitude, longitude } = req.body;

    if (latitude == null || longitude == null) {
      return res.status(400).json({
        success: false,
        message: 'latitude and longitude are required.'
      });
    }

    const { data: updated, error } = await db
      .from('transport_providers')
      .update({
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId)
      .select()
      .maybeSingle();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Agent location updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mechanic creates a Vehicle Towing request
 */
export const createTowingRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const {
      request_id,
      drop_location,
      notes = ''
    } = req.body;

    if (!request_id) {
      return res.status(400).json({
        success: false,
        message: 'request_id is required.'
      });
    }

    // 1. Verify mechanic
    const { data: mech } = await db
      .from('mechanics')
      .select('id, workshop_name, workshop_address, latitude, longitude')
      .eq('user_id', userId)
      .single();

    // 2. Fetch breakdown request details for pickup location
    const { data: brRequest } = await db
      .from('breakdown_requests')
      .select('*, vehicle_profiles(*)')
      .eq('id', request_id)
      .single();

    if (!brRequest) {
      return res.status(404).json({
        success: false,
        message: 'Breakdown request not found.'
      });
    }

    const targetDropLocation = drop_location || mech?.workshop_address || 'Partner Workshop Hub, Hitech City';
    const dropLat = mech?.latitude || 17.4485;
    const dropLng = mech?.longitude || 78.3908;
    const distKm = calcHaversineKm(brRequest.latitude, brRequest.longitude, dropLat, dropLng);
    const estEarning = estimateEarnings('VEHICLE_TOWING', distKm);

    // 3. Create transport request
    const { data: transportReq, error: createErr } = await db
      .from('transport_requests')
      .insert({
        request_id,
        mechanic_id: mech?.id || null,
        type: 'VEHICLE_TOWING',
        pickup_location: brRequest.location_text || 'Breakdown Scene',
        pickup_latitude: brRequest.latitude,
        pickup_longitude: brRequest.longitude,
        drop_location: targetDropLocation,
        drop_latitude: dropLat,
        drop_longitude: dropLng,
        status: 'REQUESTED',
        notes: notes || 'Vehicle requires flatbed towing to workshop',
        estimated_earning: estEarning
      })
      .select()
      .single();

    if (createErr) throw createErr;

    // 4. Update breakdown request status to TOWING_REQUIRED
    await db
      .from('breakdown_requests')
      .update({
        status: 'TOWING_REQUIRED',
        updated_at: new Date().toISOString()
      })
      .eq('id', request_id);

    // 5. Update service assignment
    if (mech) {
      await db
        .from('service_assignments')
        .update({
          status: 'TOWING_REQUIRED',
          updated_at: new Date().toISOString()
        })
        .eq('request_id', request_id)
        .eq('mechanic_id', mech.id);
    }

    // 6. Record timeline update
    await db
      .from('service_updates')
      .insert({
        request_id,
        updated_by: userId,
        status: 'TOWING_REQUIRED',
        message: `Vehicle on-site repair not possible. Towing requested to ${targetDropLocation}.`
      });

    return res.status(201).json({
      success: true,
      message: 'Towing request created and broadcast to transport agent network.',
      data: transportReq
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mechanic creates a Mechanic Transfer transport request
 */
export const createMechanicTransferRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const {
      request_id,
      pickup_location,
      pickup_latitude,
      pickup_longitude,
      drop_location,
      drop_latitude,
      drop_longitude,
      notes = ''
    } = req.body;

    // 1. Verify mechanic
    const { data: mech } = await db
      .from('mechanics')
      .select('id, workshop_name, workshop_address, latitude, longitude')
      .eq('user_id', userId)
      .single();

    let finalPickupLoc = pickup_location || mech?.workshop_address || 'Mechanic Workshop Hub';
    let finalPickupLat = pickup_latitude != null ? parseFloat(pickup_latitude) : (mech?.latitude || 17.4485);
    let finalPickupLng = pickup_longitude != null ? parseFloat(pickup_longitude) : (mech?.longitude || 78.3908);

    let finalDropLoc = drop_location;
    let finalDropLat = drop_latitude != null ? parseFloat(drop_latitude) : null;
    let finalDropLng = drop_longitude != null ? parseFloat(drop_longitude) : null;

    if (request_id && (!finalDropLoc || !finalDropLat)) {
      const { data: br } = await db
        .from('breakdown_requests')
        .select('location_text, latitude, longitude')
        .eq('id', request_id)
        .maybeSingle();

      if (br) {
        finalDropLoc = finalDropLoc || br.location_text || 'Breakdown Scene';
        finalDropLat = finalDropLat ?? br.latitude;
        finalDropLng = finalDropLng ?? br.longitude;
      }
    }

    if (!finalDropLoc) {
      finalDropLoc = 'Assistance Destination';
      finalDropLat = finalDropLat ?? 17.4385;
      finalDropLng = finalDropLng ?? 78.3808;
    }

    const distKm = calcHaversineKm(finalPickupLat, finalPickupLng, finalDropLat, finalDropLng);
    const estEarning = estimateEarnings('MECHANIC_TRANSFER', distKm);

    const { data: transportReq, error: createErr } = await db
      .from('transport_requests')
      .insert({
        request_id: request_id || null,
        mechanic_id: mech?.id || null,
        type: 'MECHANIC_TRANSFER',
        pickup_location: finalPickupLoc,
        pickup_latitude: finalPickupLat,
        pickup_longitude: finalPickupLng,
        drop_location: finalDropLoc,
        drop_latitude: finalDropLat,
        drop_longitude: finalDropLng,
        status: 'REQUESTED',
        notes: notes || `Mechanic transfer for ${mech?.workshop_name || 'Mechanic'}`,
        estimated_earning: estEarning
      })
      .select()
      .single();

    if (createErr) throw createErr;

    if (request_id) {
      await db
        .from('service_updates')
        .insert({
          request_id,
          updated_by: userId,
          status: 'MECHANIC_TRANSFER_REQUESTED',
          message: `Mechanic requested transport agent transit to ${finalDropLoc}.`
        });
    }

    return res.status(201).json({
      success: true,
      message: 'Mechanic transfer request broadcast to transport agents.',
      data: transportReq
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a Spare Part Delivery transport request
 */
export const createSparePartDeliveryRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const {
      spare_part_order_id,
      request_id,
      pickup_location,
      pickup_latitude,
      pickup_longitude,
      drop_location,
      drop_latitude,
      drop_longitude,
      notes = ''
    } = req.body;

    if (!spare_part_order_id) {
      return res.status(400).json({
        success: false,
        message: 'spare_part_order_id is required.'
      });
    }

    // Fetch order details
    const { data: order, error: orderErr } = await db
      .from('spare_part_orders')
      .select('*, spare_part_stores(*), mechanics(*)')
      .eq('id', spare_part_order_id)
      .single();

    if (orderErr || !order) {
      return res.status(404).json({
        success: false,
        message: 'Spare part order not found.'
      });
    }

    const store = order.spare_part_stores || {};
    const finalPickupLoc = pickup_location || `${store.store_name || 'Store'}, ${store.address || 'Hyderabad'}`;
    const finalPickupLat = pickup_latitude != null ? parseFloat(pickup_latitude) : (store.latitude || 17.4485);
    const finalPickupLng = pickup_longitude != null ? parseFloat(pickup_longitude) : (store.longitude || 78.3908);

    let finalDropLoc = drop_location;
    let finalDropLat = drop_latitude != null ? parseFloat(drop_latitude) : null;
    let finalDropLng = drop_longitude != null ? parseFloat(drop_longitude) : null;

    const targetReqId = request_id || order.request_id;

    if (targetReqId && (!finalDropLoc || !finalDropLat)) {
      const { data: br } = await db
        .from('breakdown_requests')
        .select('location_text, latitude, longitude')
        .eq('id', targetReqId)
        .maybeSingle();

      if (br) {
        finalDropLoc = finalDropLoc || br.location_text || 'Breakdown Scene';
        finalDropLat = finalDropLat ?? br.latitude;
        finalDropLng = finalDropLng ?? br.longitude;
      }
    }

    const distKm = calcHaversineKm(finalPickupLat, finalPickupLng, finalDropLat, finalDropLng);
    const estEarning = estimateEarnings('SPARE_PART_DELIVERY', distKm);

    const { data: transportReq, error: createErr } = await db
      .from('transport_requests')
      .insert({
        request_id: targetReqId || null,
        spare_part_order_id,
        mechanic_id: order.mechanic_id || null,
        type: 'SPARE_PART_DELIVERY',
        pickup_location: finalPickupLoc,
        pickup_latitude: finalPickupLat,
        pickup_longitude: finalPickupLng,
        drop_location: finalDropLoc || 'Service Location',
        drop_latitude: finalDropLat || 17.4485,
        drop_longitude: finalDropLng || 78.3908,
        status: 'REQUESTED',
        notes: notes || `Part: ${order.part_name} (Qty: ${order.quantity})`,
        estimated_earning: estEarning
      })
      .select()
      .single();

    if (createErr) throw createErr;

    if (targetReqId) {
      await db
        .from('service_updates')
        .insert({
          request_id: targetReqId,
          updated_by: userId,
          status: 'PART_DELIVERY_REQUESTED',
          message: `Transport delivery dispatched for ${order.part_name} from ${store.store_name || 'Store'}.`
        });
    }

    return res.status(201).json({
      success: true,
      message: 'Spare part delivery request created.',
      data: transportReq
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Transport Agent views available and assigned transport jobs
 * Filters by agent capabilities, calculates Haversine proximity & direction ranking
 */
export const getTransportRequests = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    // Identify agent profile
    const { data: provider } = await db
      .from('transport_providers')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    const agentCapabilities = provider?.capabilities || ['SPARE_PART_DELIVERY', 'MECHANIC_TRANSFER', 'VEHICLE_TOWING'];
    const agentLat = provider?.latitude ?? 17.4485;
    const agentLng = provider?.longitude ?? 78.3908;
    const destLat = provider?.destination_latitude ?? null;
    const destLng = provider?.destination_longitude ?? null;
    const isAvailable = provider?.availability ?? true;

    // Query transport requests with related objects
    let query = db
      .from('transport_requests')
      .select(`
        *,
        transport_providers (id, provider_name, vehicle_type, vehicle_number, phone, rating),
        mechanics (id, workshop_name, workshop_address, phone, users(id, name, phone)),
        spare_part_orders (
          id,
          part_name,
          quantity,
          price,
          status,
          notes,
          spare_parts (id, name, brand, price, vehicle_type),
          spare_part_stores (id, store_name, address, phone, latitude, longitude),
          mechanics (id, workshop_name, workshop_address, phone, users(id, name, phone))
        ),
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
      .order('created_at', { ascending: false });

    // Include assigned jobs to this agent OR open jobs (REQUESTED)
    if (provider) {
      query = query.or(`transport_provider_id.eq.${provider.id},status.eq.REQUESTED`);
    } else {
      query = query.eq('status', 'REQUESTED');
    }

    const { data: rawRequests, error } = await query;
    if (error) throw error;

    // Filter and score requests
    const filteredAndRanked = (rawRequests || [])
      .filter(reqItem => {
        // If assigned to this agent, always keep
        if (provider && reqItem.transport_provider_id === provider.id) {
          return true;
        }

        // If open request, agent must be available and have matching capability
        if (!isAvailable) return false;

        const normalized = normalizeType(reqItem.type);
        return agentCapabilities.includes(normalized);
      })
      .map(reqItem => {
        const isAssignedToMe = provider && reqItem.transport_provider_id === provider.id;
        const normalized = normalizeType(reqItem.type);

        // Calculate pickup distance
        const distanceKm = calcHaversineKm(
          agentLat,
          agentLng,
          reqItem.pickup_latitude,
          reqItem.pickup_longitude
        );

        // Direction score (0 - 20)
        const dirScore = calcDirectionScore(
          agentLat,
          agentLng,
          destLat,
          destLng,
          reqItem.pickup_latitude,
          reqItem.pickup_longitude,
          reqItem.drop_latitude,
          reqItem.drop_longitude
        );

        // Proximity score (0 - 40)
        const proximityScore = distanceKm != null ? Math.max(0, 40 - distanceKm * 2) : 20;

        // Rating & completed trips score (0 - 40)
        const ratingScore = ((provider?.rating || 4.8) / 5) * 20;
        const tripsScore = Math.min(20, ((provider?.completed_trips || 0) / 50) * 20);

        const totalRankingScore = proximityScore + dirScore + ratingScore + tripsScore;

        const estEarning = reqItem.estimated_earning
          ? parseFloat(reqItem.estimated_earning)
          : estimateEarnings(normalized, distanceKm);

        const partOrder = reqItem.spare_part_orders || null;
        const partCatalog = partOrder?.spare_parts || null;
        const partStore = partOrder?.spare_part_stores || null;

        return {
          ...reqItem,
          type: normalized,
          distance_km: distanceKm,
          estimated_earning: estEarning,
          ranking_score: Math.round(totalRankingScore),
          is_assigned_to_me: isAssignedToMe,
          product_name: partOrder?.part_name || partCatalog?.name || null,
          product_quantity: partOrder?.quantity || 1,
          product_price: partOrder?.price || partCatalog?.price || 0,
          store_name: partStore?.store_name || null,
          store_address: partStore?.address || null,
          store_phone: partStore?.phone || null
        };
      });

    // Sort: assigned active first, then open sorted by ranking score descending
    filteredAndRanked.sort((a, b) => {
      if (a.is_assigned_to_me && !b.is_assigned_to_me) return -1;
      if (!a.is_assigned_to_me && b.is_assigned_to_me) return 1;
      return (b.ranking_score || 0) - (a.ranking_score || 0);
    });

    return res.status(200).json({
      success: true,
      data: filteredAndRanked
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get transport requests for a specific breakdown request
 */
export const getRequestTransport = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { requestId } = req.params;

    const { data: requests, error } = await db
      .from('transport_requests')
      .select('*, transport_providers(provider_name, vehicle_type, vehicle_number, phone, rating), spare_part_orders(*)')
      .eq('request_id', requestId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: requests || []
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Transport agent accepts a transport request atomically
 * Protects against race conditions (prevents double acceptance)
 */
export const acceptTransportRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: transportReqId } = req.params;

    // 1. Verify agent
    const { data: provider, error: provErr } = await db
      .from('transport_providers')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (provErr || !provider) {
      return res.status(403).json({
        success: false,
        message: 'Only registered transport agents can accept jobs.'
      });
    }

    // 2. Fetch existing request to verify capability match
    const { data: targetReq, error: fetchErr } = await db
      .from('transport_requests')
      .select('*')
      .eq('id', transportReqId)
      .maybeSingle();

    if (fetchErr || !targetReq) {
      return res.status(404).json({
        success: false,
        message: 'Transport request not found.'
      });
    }

    const normalized = normalizeType(targetReq.type);
    const agentCapabilities = provider.capabilities || ['SPARE_PART_DELIVERY', 'MECHANIC_TRANSFER', 'VEHICLE_TOWING'];

    if (!agentCapabilities.includes(normalized)) {
      return res.status(403).json({
        success: false,
        message: `Your transport profile does not have capability for ${normalized}.`
      });
    }

    // 3. ATOMIC ACCEPTANCE: Update only if still REQUESTED and transport_provider_id IS NULL
    const { data: updatedReq, error: updateErr } = await db
      .from('transport_requests')
      .update({
        transport_provider_id: provider.id,
        status: 'ACCEPTED',
        updated_at: new Date().toISOString()
      })
      .eq('id', transportReqId)
      .eq('status', 'REQUESTED')
      .is('transport_provider_id', null)
      .select('*, breakdown_requests(*), spare_part_orders(*)')
      .maybeSingle();

    if (updateErr) throw updateErr;

    if (!updatedReq) {
      return res.status(409).json({
        success: false,
        message: 'Request is no longer available or was already accepted by another agent.'
      });
    }

    // 4. Emit appropriate timeline status update if linked to breakdown_request
    if (updatedReq.request_id) {
      let timelineMsg = `Transport agent (${provider.provider_name} • ${provider.vehicle_number}) accepted the job.`;
      if (normalized === 'SPARE_PART_DELIVERY') {
        timelineMsg = `Transport agent (${provider.provider_name}) accepted spare part delivery dispatch.`;
      } else if (normalized === 'MECHANIC_TRANSFER') {
        timelineMsg = `Transport agent (${provider.provider_name}) accepted mechanic transfer.`;
      } else if (normalized === 'VEHICLE_TOWING') {
        timelineMsg = `Towing service (${provider.provider_name} • ${provider.vehicle_number}) accepted vehicle recovery request.`;
      }

      await db
        .from('service_updates')
        .insert({
          request_id: updatedReq.request_id,
          updated_by: userId,
          status: 'TRANSPORT_ACCEPTED',
          message: timelineMsg
        });
    }

    return res.status(200).json({
      success: true,
      message: 'Transport job accepted successfully.',
      data: updatedReq
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Transport agent updates status according to task lifecycle
 * Supported Lifecycles:
 * SPARE_PART_DELIVERY: ACCEPTED -> ARRIVING_PICKUP -> PICKED_UP -> IN_TRANSIT -> DELIVERED
 * MECHANIC_TRANSFER:   ACCEPTED -> ARRIVING_PICKUP -> MECHANIC_PICKED_UP -> IN_TRANSIT -> DELIVERED
 * VEHICLE_TOWING:      ACCEPTED -> ARRIVING_PICKUP -> VEHICLE_PICKED_UP -> TOWING -> WORKSHOP / COMPLETED
 */
export const updateTransportStatus = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: transportReqId } = req.params;
    const { status: targetStatus } = req.body;

    if (!targetStatus) {
      return res.status(400).json({
        success: false,
        message: 'status is required.'
      });
    }

    // Verify agent
    const { data: provider } = await db
      .from('transport_providers')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (!provider) {
      return res.status(403).json({
        success: false,
        message: 'Only registered transport agents can update jobs.'
      });
    }

    const { data: transportReq, error: findErr } = await db
      .from('transport_requests')
      .select('*, spare_part_orders(*)')
      .eq('id', transportReqId)
      .single();

    if (findErr || !transportReq) {
      return res.status(404).json({
        success: false,
        message: 'Transport request not found.'
      });
    }

    if (transportReq.transport_provider_id && transportReq.transport_provider_id !== provider.id) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update jobs assigned to another agent.'
      });
    }

    const reqType = normalizeType(transportReq.type);
    const isFinalDelivery = targetStatus === 'DELIVERED' || targetStatus === 'WORKSHOP' || targetStatus === 'COMPLETED';

    // 1. Update transport_requests table
    const reqUpdatePayload = {
      status: targetStatus,
      updated_at: new Date().toISOString()
    };
    if (isFinalDelivery) {
      reqUpdatePayload.completed_at = new Date().toISOString();
    }

    await db
      .from('transport_requests')
      .update(reqUpdatePayload)
      .eq('id', transportReqId);

    // 2. Increment completed_trips for agent if finished
    if (isFinalDelivery) {
      await db
        .from('transport_providers')
        .update({
          completed_trips: (provider.completed_trips || 0) + 1,
          updated_at: new Date().toISOString()
        })
        .eq('id', provider.id);
    }

    // 3. Workflow specific parent updates & timeline messages
    const targetReqId = transportReq.request_id;

    if (reqType === 'SPARE_PART_DELIVERY') {
      const partName = transportReq.spare_part_orders?.part_name || 'Spare part';

      if (targetStatus === 'ARRIVING_PICKUP') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'ARRIVING_PICKUP',
            message: `Transport agent (${provider.provider_name}) arriving at store for pickup.`
          });
        }
      } else if (targetStatus === 'PICKED_UP') {
        if (transportReq.spare_part_order_id) {
          await db
            .from('spare_part_orders')
            .update({ status: 'DISPATCHED', updated_at: new Date().toISOString() })
            .eq('id', transportReq.spare_part_order_id);
        }
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'PART_PICKED_UP',
            message: `Transport agent picked up ${partName} from store. Dispatched to mechanic.`
          });
        }
      } else if (targetStatus === 'IN_TRANSIT') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'IN_TRANSIT',
            message: `Transport agent en route with ${partName} to service location.`
          });
        }
      } else if (targetStatus === 'DELIVERED') {
        if (transportReq.spare_part_order_id) {
          await db
            .from('spare_part_orders')
            .update({ status: 'DELIVERED', updated_at: new Date().toISOString() })
            .eq('id', transportReq.spare_part_order_id);
        }
        if (targetReqId) {
          await db
            .from('breakdown_requests')
            .update({ status: 'PART_DELIVERED', updated_at: new Date().toISOString() })
            .eq('id', targetReqId);

          await db
            .from('service_assignments')
            .update({ status: 'PART_DELIVERED', updated_at: new Date().toISOString() })
            .eq('request_id', targetReqId);

          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'PART_DELIVERED',
            message: `Transport agent delivered ${partName} on-site. Mechanic can now resume vehicle repairs.`
          });
        }
      }
    } else if (reqType === 'MECHANIC_TRANSFER') {
      if (targetStatus === 'ARRIVING_PICKUP') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'ARRIVING_PICKUP',
            message: `Transport agent arriving to pick up mechanic at ${transportReq.pickup_location}.`
          });
        }
      } else if (targetStatus === 'MECHANIC_PICKED_UP' || targetStatus === 'PICKED_UP') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'MECHANIC_PICKED_UP',
            message: `Mechanic onboard with transport agent (${provider.provider_name}). Travelling to breakdown site.`
          });
        }
      } else if (targetStatus === 'IN_TRANSIT') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'IN_TRANSIT',
            message: `Transport agent in transit with mechanic.`
          });
        }
      } else if (targetStatus === 'DELIVERED') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'MECHANIC_ARRIVED',
            message: `Mechanic arrived safely at ${transportReq.drop_location}.`
          });
        }
      }
    } else if (reqType === 'VEHICLE_TOWING') {
      if (targetStatus === 'ARRIVING_PICKUP') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'ARRIVING_PICKUP',
            message: `Towing truck arriving at breakdown location.`
          });
        }
      } else if (targetStatus === 'VEHICLE_PICKED_UP' || targetStatus === 'PICKED_UP') {
        if (targetReqId) {
          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'VEHICLE_PICKED_UP',
            message: `Vehicle securely loaded onto recovery truck.`
          });
        }
      } else if (targetStatus === 'TOWING') {
        if (targetReqId) {
          await db
            .from('breakdown_requests')
            .update({ status: 'TOWING', updated_at: new Date().toISOString() })
            .eq('id', targetReqId);

          await db
            .from('service_assignments')
            .update({ status: 'TOWING', updated_at: new Date().toISOString() })
            .eq('request_id', targetReqId);

          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'TOWING',
            message: `Vehicle towing in progress to workshop (${transportReq.drop_location}).`
          });
        }
      } else if (targetStatus === 'WORKSHOP' || targetStatus === 'COMPLETED') {
        if (targetReqId) {
          await db
            .from('breakdown_requests')
            .update({ status: 'WORKSHOP', updated_at: new Date().toISOString() })
            .eq('id', targetReqId);

          await db
            .from('service_assignments')
            .update({ status: 'WORKSHOP', updated_at: new Date().toISOString() })
            .eq('request_id', targetReqId);

          await db.from('service_updates').insert({
            request_id: targetReqId,
            updated_by: userId,
            status: 'WORKSHOP',
            message: `Vehicle safely delivered to workshop (${transportReq.drop_location}). Mechanic can proceed with garage repair.`
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: `Transport status updated to ${targetStatus}.`,
      data: { status: targetStatus }
    });
  } catch (error) {
    next(error);
  }
};

// Backwards compatibility alias for acceptTowingRequest / updateTowingStatus
export const acceptTowingRequest = acceptTransportRequest;
export const updateTowingStatus = updateTransportStatus;
