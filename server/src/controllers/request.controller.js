import { supabase } from '../config/supabase.js';
import { reverseGeocodeCoordinates } from '../services/geocoding.service.js';

export const createRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { vehicle_id, problem_description, latitude, longitude, location_text } = req.body;

    if (!problem_description) {
      return res.status(400).json({
        success: false,
        message: 'Problem description is required.'
      });
    }

    if (latitude === undefined || longitude === undefined || latitude === null || longitude === null) {
      return res.status(400).json({
        success: false,
        message: 'Valid GPS coordinates (latitude, longitude) are required.'
      });
    }

    // Verify vehicle if provided
    let vehicle = null;
    if (vehicle_id) {
      const { data: vData } = await db
        .from('vehicle_profiles')
        .select('*')
        .eq('id', vehicle_id)
        .eq('user_id', userId)
        .single();
      vehicle = vData;
    }

    const username = req.user.name || req.user.email?.split('@')[0] || 'User';

    // Resolve readable location address if not provided or if generic
    let resolvedLocationText = location_text;
    if (!resolvedLocationText || resolvedLocationText === 'Detected Location' || resolvedLocationText.includes('Coordinates:')) {
      resolvedLocationText = await reverseGeocodeCoordinates(latitude, longitude, location_text);
    }

    const { data: breakdownRequest, error } = await db
      .from('breakdown_requests')
      .insert({
        user_id: userId,
        vehicle_id: vehicle_id || null,
        username,
        problem_description: problem_description.trim(),
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        location_text: resolvedLocationText || 'Location available',
        status: 'FINDING_MECHANIC'
      })
      .select('*, vehicle_profiles(*)')
      .single();

    if (error) throw error;

    // Create initial timeline entry
    await db.from('service_updates').insert({
      request_id: breakdownRequest.id,
      updated_by: userId,
      status: 'REQUEST_CREATED',
      message: 'Breakdown request created. Searching for nearby available mechanics.'
    });

    return res.status(201).json({
      success: true,
      message: 'Breakdown assistance request created successfully.',
      data: breakdownRequest
    });
  } catch (error) {
    next(error);
  }
};

export const getRequests = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    const { data: requests, error } = await db
      .from('breakdown_requests')
      .select('*, vehicle_profiles(*), service_assignments(*, mechanics(*))')
      .eq('user_id', userId)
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

export const getRequestById = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id } = req.params;

    const { data: breakdownRequest, error } = await db
      .from('breakdown_requests')
      .select('*, vehicle_profiles(*), service_assignments(*, mechanics(*)), service_updates(*), spare_part_orders(*, spare_parts(*), spare_part_stores(*)), transport_requests(*, transport_providers(*))')
      .eq('id', id)
      .single();

    if (error || !breakdownRequest) {
      return res.status(404).json({
        success: false,
        message: 'Breakdown request not found.'
      });
    }

    // Ensure only the owner or an assigned mechanic/admin can view
    const isOwner = breakdownRequest.user_id === userId;
    const isMechanic = breakdownRequest.service_assignments?.some(
      a => a.mechanics?.user_id === userId
    );

    if (!isOwner && !isMechanic && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to view this request.'
      });
    }

    return res.status(200).json({
      success: true,
      data: breakdownRequest
    });
  } catch (error) {
    next(error);
  }
};

export const assignMechanic = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: requestId } = req.params;
    const { mechanic_id } = req.body;

    if (!mechanic_id) {
      return res.status(400).json({
        success: false,
        message: 'mechanic_id is required.'
      });
    }

    // 1. Verify breakdown request belongs to user and is in actionable state
    const { data: request, error: reqErr } = await db
      .from('breakdown_requests')
      .select('*')
      .eq('id', requestId)
      .eq('user_id', userId)
      .single();

    if (reqErr || !request) {
      return res.status(404).json({
        success: false,
        message: 'Breakdown request not found or does not belong to you.'
      });
    }

    if (request.status === 'COMPLETED' || request.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        message: `Cannot assign mechanic to a ${request.status} request.`
      });
    }

    // 2. Verify mechanic exists, is verified, and is online
    const { data: mech, error: mechErr } = await db
      .from('mechanics')
      .select('id, workshop_name, availability, verified')
      .eq('id', mechanic_id)
      .single();

    if (mechErr || !mech) {
      return res.status(404).json({
        success: false,
        message: 'Mechanic not found.'
      });
    }

    if (!mech.verified) {
      return res.status(400).json({
        success: false,
        message: 'Selected mechanic is not currently verified.'
      });
    }

    if (!mech.availability) {
      return res.status(400).json({
        success: false,
        message: 'Selected mechanic is currently OFFLINE. Please choose an available mechanic.'
      });
    }

    // 3. Create or update service assignment
    const { data: assignment, error: assignErr } = await db
      .from('service_assignments')
      .insert({
        request_id: requestId,
        mechanic_id: mechanic_id,
        status: 'ASSIGNED'
      })
      .select('*, mechanics(*)')
      .single();

    if (assignErr) throw assignErr;

    // 4. Update breakdown request status
    await db
      .from('breakdown_requests')
      .update({
        status: 'MECHANIC_ASSIGNED',
        updated_at: new Date().toISOString()
      })
      .eq('id', requestId);

    // 5. Add timeline event
    await db.from('service_updates').insert({
      request_id: requestId,
      updated_by: userId,
      status: 'MECHANIC_ASSIGNED',
      message: `Mechanic assigned: ${mech.workshop_name}. Awaiting mechanic confirmation.`
    });

    return res.status(200).json({
      success: true,
      message: `Assigned to ${mech.workshop_name}.`,
      data: assignment
    });
  } catch (error) {
    next(error);
  }
};

export const getRequestTimeline = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { id: requestId } = req.params;

    const { data: timeline, error } = await db
      .from('service_updates')
      .select('*')
      .eq('request_id', requestId)
      .order('created_at', { ascending: true });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: timeline || []
    });
  } catch (error) {
    next(error);
  }
};

export const cancelRequest = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id } = req.params;

    const { data: breakdownRequest, error } = await db
      .from('breakdown_requests')
      .update({ status: 'CANCELLED', updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*, vehicle_profiles(*)')
      .single();

    if (error || !breakdownRequest) {
      return res.status(404).json({
        success: false,
        message: 'Breakdown request not found or cannot be cancelled.'
      });
    }

    // Add timeline event
    await db.from('service_updates').insert({
      request_id: id,
      updated_by: userId,
      status: 'CANCELLED',
      message: 'Breakdown request was cancelled by the vehicle owner.'
    });

    return res.status(200).json({
      success: true,
      message: 'Breakdown request cancelled successfully.',
      data: breakdownRequest
    });
  } catch (error) {
    next(error);
  }
};
