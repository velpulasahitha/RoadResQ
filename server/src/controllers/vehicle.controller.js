import { supabase } from '../config/supabase.js';

export const getVehicles = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    const { data: vehicles, error } = await db
      .from('vehicle_profiles')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: vehicles || []
    });
  } catch (error) {
    next(error);
  }
};

export const addVehicle = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { vehicle_type, brand, model, registration_number } = req.body;

    if (!vehicle_type || !brand || !model || !registration_number) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required: vehicle_type, brand, model, registration_number'
      });
    }

    const { data: vehicle, error } = await db
      .from('vehicle_profiles')
      .insert({
        user_id: userId,
        vehicle_type: vehicle_type.toUpperCase(),
        brand: brand.trim(),
        model: model.trim(),
        registration_number: registration_number.trim().toUpperCase()
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: 'Vehicle added successfully',
      data: vehicle
    });
  } catch (error) {
    next(error);
  }
};

export const deleteVehicle = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id } = req.params;

    const { error } = await db
      .from('vehicle_profiles')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Vehicle deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
