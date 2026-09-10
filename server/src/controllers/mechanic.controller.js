import { supabase } from '../config/supabase.js';
import { rankMechanics } from '../services/matching.service.js';

export const getNearbyMechanics = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { latitude, longitude, vehicle_type, problem_description, request_id } = req.query;

    let targetLat = parseFloat(latitude);
    let targetLng = parseFloat(longitude);
    let targetVehicleType = vehicle_type;
    let targetProblem = problem_description || '';

    // If request_id is passed, retrieve details from breakdown_request
    if (request_id && (!targetLat || !targetLng)) {
      const { data: requestData, error: reqError } = await db
        .from('breakdown_requests')
        .select('*, vehicle_profiles(*)')
        .eq('id', request_id)
        .single();

      if (!reqError && requestData) {
        targetLat = requestData.latitude;
        targetLng = requestData.longitude;
        targetVehicleType = requestData.vehicle_profiles?.vehicle_type || targetVehicleType;
        targetProblem = requestData.problem_description || targetProblem;
      }
    }

    if (isNaN(targetLat) || isNaN(targetLng)) {
      return res.status(400).json({
        success: false,
        message: 'Valid latitude and longitude coordinates are required for nearby matching.'
      });
    }

    // Fetch verified mechanics from Supabase
    const { data: mechanics, error: mechError } = await db
      .from('mechanics')
      .select('id, user_id, specialization, supported_vehicles, workshop_name, workshop_address, latitude, longitude, availability, rating, total_ratings, verified, phone');

    if (mechError) throw mechError;

    // Apply multi-factor filtering & ranking
    const rankedMechanics = rankMechanics(
      mechanics || [],
      targetLat,
      targetLng,
      targetVehicleType,
      targetProblem
    );

    return res.status(200).json({
      success: true,
      data: rankedMechanics,
      meta: {
        totalFound: rankedMechanics.length,
        searchCoordinates: { latitude: targetLat, longitude: targetLng },
        vehicleType: targetVehicleType
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMechanicProfile = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    let { data: profile, error } = await db
      .from('mechanics')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;

    // If no mechanic profile exists yet, initialize a default profile
    if (!profile) {
      const defaultName = req.user.name ? `${req.user.name}'s Auto Care` : 'Express Auto Care';
      const { data: newProfile, error: createError } = await db
        .from('mechanics')
        .upsert({
          user_id: userId,
          workshop_name: defaultName,
          workshop_address: 'Hyderabad',
          specialization: 'General Auto & Electrical Repair',
          supported_vehicles: ['CAR', 'BIKE', 'SUV', 'TRUCK', 'VAN'],
          availability: true,
          verified: true,
          rating: 4.80,
          total_ratings: 5,
          phone: req.user.phone || ''
        }, { onConflict: 'user_id' })
        .select()
        .single();

      if (createError) {
        console.warn('Auto-create mechanic profile warning:', createError.message);
      }
      profile = newProfile;
    }

    return res.status(200).json({
      success: true,
      data: profile || null
    });
  } catch (error) {
    next(error);
  }
};

export const updateMechanicProfile = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const {
      workshop_name,
      workshop_address,
      specialization,
      supported_vehicles,
      phone
    } = req.body;

    if (!workshop_name || !workshop_address) {
      return res.status(400).json({
        success: false,
        message: 'Workshop name and address are required.'
      });
    }

    const { data: updated, error } = await db
      .from('mechanics')
      .upsert({
        user_id: userId,
        workshop_name: workshop_name.trim(),
        workshop_address: workshop_address.trim(),
        specialization: specialization || 'General Auto Repair',
        supported_vehicles: Array.isArray(supported_vehicles) && supported_vehicles.length > 0
          ? supported_vehicles
          : ['CAR', 'BIKE', 'SUV', 'TRUCK', 'VAN'],
        phone: phone || req.user.phone || '',
        verified: true,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' })
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Mechanic profile updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

export const updateAvailability = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const availability = req.body.availability !== undefined ? req.body.availability : req.body.is_available;

    if (typeof availability !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Availability must be a boolean (true for online, false for offline).'
      });
    }

    // Check if profile exists first
    const { data: existing } = await db
      .from('mechanics')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    let updated = null;

    if (existing) {
      const { data, error } = await db
        .from('mechanics')
        .update({
          availability,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;
      updated = data;
    } else {
      const defaultName = req.user.name ? `${req.user.name}'s Auto Care` : 'Express Auto Care';
      const { data, error } = await db
        .from('mechanics')
        .insert({
          user_id: userId,
          workshop_name: defaultName,
          workshop_address: 'Hyderabad',
          specialization: 'General Auto Repair',
          supported_vehicles: ['CAR', 'BIKE', 'SUV', 'TRUCK', 'VAN'],
          availability,
          verified: true
        })
        .select()
        .single();

      if (error) throw error;
      updated = data;
    }

    return res.status(200).json({
      success: true,
      message: `Mechanic is now ${availability ? 'ONLINE' : 'OFFLINE'}.`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

export const updateLocation = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { latitude, longitude } = req.body;

    if (latitude === undefined || longitude === undefined || latitude === null || longitude === null) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude coordinates are required.'
      });
    }

    // Check if profile exists first
    const { data: existing } = await db
      .from('mechanics')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    let updated = null;

    if (existing) {
      const { data, error } = await db
        .from('mechanics')
        .update({
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;
      updated = data;
    } else {
      const defaultName = req.user.name ? `${req.user.name}'s Auto Care` : 'Express Auto Care';
      const { data, error } = await db
        .from('mechanics')
        .insert({
          user_id: userId,
          workshop_name: defaultName,
          workshop_address: 'Hyderabad',
          specialization: 'General Auto Repair',
          supported_vehicles: ['CAR', 'BIKE', 'SUV', 'TRUCK', 'VAN'],
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          availability: true,
          verified: true
        })
        .select()
        .single();

      if (error) throw error;
      updated = data;
    }

    return res.status(200).json({
      success: true,
      message: 'Mechanic GPS location updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

export const getMechanicRequests = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    // First find mechanic record id
    const { data: mech, error: mechErr } = await db
      .from('mechanics')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!mech) {
      return res.status(200).json({
        success: true,
        data: []
      });
    }

    // Fetch assignments for this mechanic with related breakdown request, vehicle, customer profile, spare part orders, and transport requests
    const { data: assignments, error: assignErr } = await db
      .from('service_assignments')
      .select('*, breakdown_requests(*, vehicle_profiles(*), users(*), spare_part_orders(*, spare_parts(*), spare_part_stores(id, store_name, address, phone)), transport_requests(*, transport_providers(provider_name, vehicle_type, vehicle_number, phone, rating)))')
      .eq('mechanic_id', mech.id)
      .order('created_at', { ascending: false });

    if (assignErr) throw assignErr;

    // Normalize response payload to ensure consistent customer, vehicle, location, and estimate data
    const formattedAssignments = (assignments || []).map(assignment => {
      const reqData = assignment.breakdown_requests || {};
      const vehicle = reqData.vehicle_profiles || null;
      const customer = reqData.users || null;

      const customerName = customer?.name || reqData.username || 'Customer';
      const customerUsername = reqData.username || customer?.name || 'Customer';

      // Ensure a readable location display text
      let displayLocation = reqData.location_text;
      if (!displayLocation || displayLocation === 'Detected Location' || displayLocation.includes('Coordinates:') || displayLocation.includes('Location near')) {
        displayLocation = reqData.location_text && !reqData.location_text.includes('Coordinates:') && !reqData.location_text.includes('Location near')
          ? reqData.location_text
          : 'Location available';
      }

      return {
        ...assignment,
        estimated_labor_cost: assignment.estimated_labor_cost || 0,
        estimated_parts_cost: assignment.estimated_parts_cost || 0,
        estimate_notes: assignment.estimate_notes || '',
        breakdown_requests: {
          ...reqData,
          location_text: displayLocation,
          customer_name: customerName,
          customer_username: customerUsername,
          customer_phone: customer?.phone || 'N/A',
          customer_email: customer?.email || 'N/A',
          vehicle_profiles: vehicle ? {
            id: vehicle.id,
            vehicle_type: vehicle.vehicle_type || 'Vehicle',
            brand: vehicle.brand || '',
            model: vehicle.model || '',
            registration_number: vehicle.registration_number || 'N/A'
          } : null,
          vehicle_type: vehicle?.vehicle_type || 'Vehicle',
          vehicle_brand: vehicle?.brand || 'N/A',
          vehicle_model: vehicle?.model || 'N/A',
          vehicle_registration_number: vehicle?.registration_number || 'N/A',
          spare_part_orders: reqData.spare_part_orders || [],
          transport_requests: reqData.transport_requests || []
        }
      };
    });

    return res.status(200).json({
      success: true,
      data: formattedAssignments
    });
  } catch (error) {
    next(error);
  }
};

export const acceptRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: assignmentOrRequestId } = req.params;

    // Identify mechanic
    const { data: mech, error: mechErr } = await db
      .from('mechanics')
      .select('id, workshop_name')
      .eq('user_id', userId)
      .single();

    if (mechErr || !mech) {
      return res.status(403).json({
        success: false,
        message: 'Only registered mechanics can accept service requests.'
      });
    }

    // Find assignment by ID or request_id
    const { data: assignment, error: findErr } = await db
      .from('service_assignments')
      .select('*')
      .or(`id.eq.${assignmentOrRequestId},request_id.eq.${assignmentOrRequestId}`)
      .eq('mechanic_id', mech.id)
      .single();

    if (findErr || !assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found or not assigned to this mechanic.'
      });
    }

    // Update assignment status
    const { data: updatedAssignment, error: updateErr } = await db
      .from('service_assignments')
      .update({
        status: 'ACCEPTED',
        accepted_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', assignment.id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    // Update breakdown request status
    await db
      .from('breakdown_requests')
      .update({
        status: 'MECHANIC_ASSIGNED',
        updated_at: new Date().toISOString()
      })
      .eq('id', assignment.request_id);

    // Create service_updates timeline entry
    await db
      .from('service_updates')
      .insert({
        request_id: assignment.request_id,
        updated_by: userId,
        status: 'MECHANIC_ACCEPTED',
        message: `Mechanic (${mech.workshop_name}) accepted your request and is preparing for dispatch.`
      });

    return res.status(200).json({
      success: true,
      message: 'Request accepted successfully.',
      data: updatedAssignment
    });
  } catch (error) {
    next(error);
  }
};

export const rejectRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: assignmentOrRequestId } = req.params;
    const { reason = 'Mechanic currently unavailable' } = req.body;

    const { data: mech } = await db
      .from('mechanics')
      .select('id, workshop_name')
      .eq('user_id', userId)
      .single();

    if (!mech) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const { data: assignment } = await db
      .from('service_assignments')
      .select('*')
      .or(`id.eq.${assignmentOrRequestId},request_id.eq.${assignmentOrRequestId}`)
      .eq('mechanic_id', mech.id)
      .single();

    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    // Update assignment to REJECTED
    await db
      .from('service_assignments')
      .update({
        status: 'REJECTED',
        updated_at: new Date().toISOString()
      })
      .eq('id', assignment.id);

    // Reset breakdown request to FINDING_MECHANIC so user can pick another mechanic
    await db
      .from('breakdown_requests')
      .update({
        status: 'FINDING_MECHANIC',
        updated_at: new Date().toISOString()
      })
      .eq('id', assignment.request_id);

    // Add timeline update
    await db
      .from('service_updates')
      .insert({
        request_id: assignment.request_id,
        updated_by: userId,
        status: 'MECHANIC_REJECTED',
        message: `Mechanic (${mech.workshop_name}) declined: ${reason}. Searching for alternative mechanics.`
      });

    return res.status(200).json({
      success: true,
      message: 'Request rejected. Request returned to matching pool.'
    });
  } catch (error) {
    next(error);
  }
};

// State transition rules for Service Lifecycle
const VALID_TRANSITIONS = {
  ASSIGNED: ['ACCEPTED', 'MECHANIC_ON_THE_WAY', 'NAVIGATING'],
  ACCEPTED: ['MECHANIC_ON_THE_WAY', 'NAVIGATING', 'MECHANIC_ARRIVED', 'ARRIVED'],
  MECHANIC_ACCEPTED: ['MECHANIC_ON_THE_WAY', 'NAVIGATING', 'MECHANIC_ARRIVED', 'ARRIVED'],
  MECHANIC_ASSIGNED: ['ACCEPTED', 'MECHANIC_ON_THE_WAY', 'NAVIGATING', 'MECHANIC_ARRIVED', 'ARRIVED'],
  MECHANIC_ON_THE_WAY: ['MECHANIC_ARRIVED', 'ARRIVED'],
  NAVIGATING: ['MECHANIC_ARRIVED', 'ARRIVED'],
  MECHANIC_ARRIVED: ['DIAGNOSING', 'REPAIRING', 'PART_REQUIRED', 'PART_ORDERED', 'TOWING_REQUIRED'],
  ARRIVED: ['DIAGNOSING', 'REPAIRING', 'PART_REQUIRED', 'PART_ORDERED', 'TOWING_REQUIRED'],
  DIAGNOSING: ['REPAIRING', 'PART_REQUIRED', 'PART_ORDERED', 'TOWING_REQUIRED'],
  PART_REQUIRED: ['PART_ORDERED', 'PART_DELIVERED', 'REPAIRING'],
  PART_ORDERED: ['PART_DELIVERED', 'REPAIRING'],
  PART_DELIVERED: ['REPAIRING'],
  TOWING_REQUIRED: ['TOWING', 'WORKSHOP'],
  TOWING: ['WORKSHOP'],
  WORKSHOP: ['REPAIRING', 'COMPLETED'],
  REPAIRING: ['COMPLETED']
};

const DEFAULT_STATUS_MESSAGES = {
  MECHANIC_ON_THE_WAY: 'Mechanic is on the way to your breakdown location.',
  NAVIGATING: 'Mechanic is on the way to your breakdown location.',
  MECHANIC_ARRIVED: 'Mechanic has arrived at your breakdown location.',
  ARRIVED: 'Mechanic has arrived at your breakdown location.',
  DIAGNOSING: 'Mechanic has started vehicle diagnosis and inspection.',
  PART_REQUIRED: 'Spare part required for repair. Order placed with partner store.',
  PART_ORDERED: 'Spare part order confirmed and in preparation.',
  PART_DELIVERED: 'Spare parts delivered on-site. Ready to resume vehicle repair.',
  TOWING_REQUIRED: 'On-site repair is not possible. Towing assistance requested.',
  TOWING: 'Vehicle is currently being towed to the service workshop.',
  WORKSHOP: 'Vehicle arrived at the workshop. Ready to proceed with garage repair.',
  REPAIRING: 'Mechanic has started active repairs.',
  COMPLETED: 'Vehicle repairs completed successfully. Roadside assistance finished.'
};

export const updateServiceStatus = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: assignmentOrRequestId } = req.params;
    const {
      status: rawTargetStatus,
      message: customMessage,
      estimated_labor_cost,
      estimated_parts_cost,
      estimate_notes
    } = req.body;

    if (!rawTargetStatus) {
      return res.status(400).json({
        success: false,
        message: 'Status field is required.'
      });
    }

    let targetStatus = rawTargetStatus.toUpperCase();
    if (targetStatus === 'NAVIGATING' || targetStatus === 'ON_THE_WAY') targetStatus = 'MECHANIC_ON_THE_WAY';
    if (targetStatus === 'ARRIVED') targetStatus = 'MECHANIC_ARRIVED';

    // 1. Identify mechanic
    const { data: mech, error: mechErr } = await db
      .from('mechanics')
      .select('id, workshop_name')
      .eq('user_id', userId)
      .single();

    if (mechErr || !mech) {
      return res.status(403).json({
        success: false,
        message: 'Only registered mechanics can update service status.'
      });
    }

    // 2. Find service assignment
    const { data: assignment, error: assignErr } = await db
      .from('service_assignments')
      .select('*, breakdown_requests(*)')
      .or(`id.eq.${assignmentOrRequestId},request_id.eq.${assignmentOrRequestId}`)
      .eq('mechanic_id', mech.id)
      .single();

    if (assignErr || !assignment) {
      return res.status(404).json({
        success: false,
        message: 'Service assignment not found or not assigned to this mechanic.'
      });
    }

    const currentStatus = assignment.breakdown_requests?.status || assignment.status;

    if (currentStatus === 'COMPLETED' || currentStatus === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        message: `Cannot update a service that is already ${currentStatus}.`
      });
    }

    // 3. Validate state transition
    const allowedNextStatuses = VALID_TRANSITIONS[currentStatus] || VALID_TRANSITIONS[assignment.status] || [];
    if (!allowedNextStatuses.includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${currentStatus}' to '${targetStatus}'. Allowed next status(es): ${allowedNextStatuses.join(', ') || 'None'}`
      });
    }

    // 4. Update assignment
    const assignmentUpdates = {
      status: targetStatus,
      updated_at: new Date().toISOString()
    };
    if (targetStatus === 'MECHANIC_ARRIVED') {
      assignmentUpdates.arrived_at = new Date().toISOString();
    }
    if (targetStatus === 'COMPLETED') {
      assignmentUpdates.completed_at = new Date().toISOString();
    }
    if (estimated_labor_cost !== undefined) {
      assignmentUpdates.estimated_labor_cost = parseFloat(estimated_labor_cost) || 0;
    }
    if (estimated_parts_cost !== undefined) {
      assignmentUpdates.estimated_parts_cost = parseFloat(estimated_parts_cost) || 0;
    }
    if (estimate_notes !== undefined) {
      assignmentUpdates.estimate_notes = estimate_notes;
    }

    const { data: updatedAssignment, error: updateAssignErr } = await db
      .from('service_assignments')
      .update(assignmentUpdates)
      .eq('id', assignment.id)
      .select()
      .single();

    if (updateAssignErr) throw updateAssignErr;

    // 5. Update breakdown request
    const { data: updatedRequest, error: updateReqErr } = await db
      .from('breakdown_requests')
      .update({
        status: targetStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', assignment.request_id)
      .select()
      .single();

    if (updateReqErr) throw updateReqErr;

    // 6. Record timeline update in service_updates
    const eventMessage = customMessage || DEFAULT_STATUS_MESSAGES[targetStatus] || `Service status updated to ${targetStatus}`;
    const { data: timelineEntry, error: timelineErr } = await db
      .from('service_updates')
      .insert({
        request_id: assignment.request_id,
        updated_by: userId,
        status: targetStatus,
        message: eventMessage
      })
      .select()
      .single();

    if (timelineErr) {
      console.warn('Timeline insert warning:', timelineErr.message);
    }

    return res.status(200).json({
      success: true,
      message: `Service status updated to ${targetStatus}.`,
      data: {
        assignment: updatedAssignment,
        request: updatedRequest,
        timelineEntry
      }
    });
  } catch (error) {
    next(error);
  }
};

export const saveServiceEstimate = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: assignmentOrRequestId } = req.params;
    const { estimated_labor_cost, estimated_parts_cost, estimate_notes } = req.body;

    // 1. Identify mechanic
    const { data: mech, error: mechErr } = await db
      .from('mechanics')
      .select('id, workshop_name')
      .eq('user_id', userId)
      .single();

    if (mechErr || !mech) {
      return res.status(403).json({
        success: false,
        message: 'Only registered mechanics can update repair estimates.'
      });
    }

    // 2. Find service assignment
    const { data: assignment, error: assignErr } = await db
      .from('service_assignments')
      .select('*, breakdown_requests(*)')
      .or(`id.eq.${assignmentOrRequestId},request_id.eq.${assignmentOrRequestId}`)
      .eq('mechanic_id', mech.id)
      .single();

    if (assignErr || !assignment) {
      return res.status(404).json({
        success: false,
        message: 'Service assignment not found or not assigned to this mechanic.'
      });
    }

    const laborCost = parseFloat(estimated_labor_cost) || 0;
    const partsCost = parseFloat(estimated_parts_cost) || 0;
    const notes = estimate_notes || '';

    const { data: updatedAssignment, error: updateErr } = await db
      .from('service_assignments')
      .update({
        estimated_labor_cost: laborCost,
        estimated_parts_cost: partsCost,
        estimate_notes: notes,
        updated_at: new Date().toISOString()
      })
      .eq('id', assignment.id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    // Log estimate to timeline
    const totalEstimate = laborCost + partsCost;
    const timelineMsg = `Mechanic provided repair estimate: ₹${totalEstimate} (Labor: ₹${laborCost}, Parts: ₹${partsCost})${notes ? ` - ${notes}` : ''}`;

    await db.from('service_updates').insert({
      request_id: assignment.request_id,
      updated_by: userId,
      status: 'ESTIMATE_PROVIDED',
      message: timelineMsg
    });

    return res.status(200).json({
      success: true,
      message: 'Repair estimate saved successfully.',
      data: updatedAssignment
    });
  } catch (error) {
    next(error);
  }
};

