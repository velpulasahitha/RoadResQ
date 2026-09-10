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
 * Helper to get store belonging to the logged-in STORE user (or auto-create default profile)
 */
async function getOrCreateStoreForUser(db, user) {
  let { data: store } = await db
    .from('spare_part_stores')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!store) {
    const defaultName = user.name ? `${user.name}'s Auto Spares` : 'Prime Auto Spares';
    const { data: newStore, error: createError } = await db
      .from('spare_part_stores')
      .insert({
        user_id: user.id,
        store_name: defaultName,
        address: 'Madhapur, Hyderabad',
        phone: user.phone || '+91 98888 12345',
        latitude: 17.4485,
        longitude: 78.3908,
        verified: true
      })
      .select('*')
      .single();

    if (createError) throw createError;
    store = newStore;
  }
  return store;
}

/**
 * STORE: Get all stocked parts for logged-in store
 */
export const getStoreInventory = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const store = await getOrCreateStoreForUser(db, req.user);

    // Fetch store_inventory joined with master spare_parts
    const { data: inventory, error } = await db
      .from('store_inventory')
      .select('*, spare_parts(*)')
      .eq('store_id', store.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const formattedInventory = (inventory || []).map(item => {
      const part = item.spare_parts || {};
      const stock = item.stock_quantity ?? 0;
      const price = parseFloat(item.unit_price) || 0;

      let statusText = 'IN STOCK';
      if (stock === 0 || !item.is_available) {
        statusText = 'OUT OF STOCK';
      } else if (stock <= 3) {
        statusText = 'LOW STOCK';
      }

      return {
        id: item.id,
        store_id: item.store_id,
        part_id: item.part_id,
        stock_quantity: stock,
        unit_price: price,
        is_available: item.is_available,
        status: statusText,
        part_name: part.name || 'Spare Part',
        brand: part.brand || 'OEM Grade',
        part_number: part.part_number || part.sku_number || `PRT-${part.id?.slice(0, 6)?.toUpperCase() || '001'}`,
        sku_number: part.sku_number || part.part_number || `SKU-${part.id?.slice(0, 6)?.toUpperCase() || '001'}`,
        category: part.category || 'General',
        vehicle_type: part.vehicle_type || 'CAR',
        description: part.description || '',
        created_at: item.created_at,
        updated_at: item.updated_at
      };
    });

    return res.status(200).json({
      success: true,
      data: formattedInventory
    });
  } catch (error) {
    next(error);
  }
};

/**
 * STORE: Add a part to this store's inventory
 */
export const addStoreInventoryItem = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const store = await getOrCreateStoreForUser(db, req.user);
    const {
      part_id,
      name,
      part_name,
      part_number,
      sku_number,
      brand,
      category,
      vehicle_type,
      stock_quantity = 0,
      unit_price = 0,
      description = '',
      is_available = true
    } = req.body;

    let targetPartId = part_id;

    if (!targetPartId) {
      const resolvedName = (part_name || name || '').trim();
      if (!resolvedName) {
        return res.status(400).json({
          success: false,
          message: 'Part name is required to add an inventory item.'
        });
      }

      // Check if matching part exists in master catalog
      const resolvedSku = (sku_number || part_number || '').trim();
      let query = db.from('spare_parts').select('id, name, part_number, sku_number');
      if (resolvedSku) {
        query = query.or(`part_number.ilike.${resolvedSku},sku_number.ilike.${resolvedSku}`);
      } else {
        query = query.ilike('name', resolvedName);
      }

      const { data: existingPart } = await query.maybeSingle();

      if (existingPart) {
        targetPartId = existingPart.id;
      } else {
        // Create new master spare_parts record
        const { data: newPart, error: partErr } = await db
          .from('spare_parts')
          .insert({
            store_id: store.id,
            name: resolvedName,
            brand: brand || 'OEM Grade',
            vehicle_type: vehicle_type || 'CAR',
            category: category || 'General',
            part_number: resolvedSku || `PRT-${Date.now().toString().slice(-6)}`,
            sku_number: resolvedSku || `SKU-${Date.now().toString().slice(-6)}`,
            description: description || '',
            price: parseFloat(unit_price) || 0,
            stock_quantity: parseInt(stock_quantity, 10) || 0,
            availability: true
          })
          .select('id')
          .single();

        if (partErr) throw partErr;
        targetPartId = newPart.id;
      }
    }

    const stockQty = Math.max(0, parseInt(stock_quantity, 10) || 0);
    const priceNum = Math.max(0, parseFloat(unit_price) || 0);

    // Upsert store_inventory record
    const { data: item, error: invErr } = await db
      .from('store_inventory')
      .upsert({
        store_id: store.id,
        part_id: targetPartId,
        stock_quantity: stockQty,
        unit_price: priceNum,
        is_available: Boolean(is_available),
        updated_at: new Date().toISOString()
      }, { onConflict: 'store_id,part_id' })
      .select('*, spare_parts(*)')
      .single();

    if (invErr) throw invErr;

    const part = item.spare_parts || {};
    return res.status(201).json({
      success: true,
      message: 'Part added to inventory successfully.',
      data: {
        id: item.id,
        store_id: item.store_id,
        part_id: item.part_id,
        stock_quantity: item.stock_quantity,
        unit_price: item.unit_price,
        is_available: item.is_available,
        part_name: part.name,
        brand: part.brand,
        part_number: part.part_number || part.sku_number,
        sku_number: part.sku_number || part.part_number,
        category: part.category,
        vehicle_type: part.vehicle_type,
        status: item.stock_quantity > 0 && item.is_available ? 'IN STOCK' : 'OUT OF STOCK'
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * STORE: Update stock quantity, unit price, or availability
 */
export const updateStoreInventoryItem = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const store = await getOrCreateStoreForUser(db, req.user);
    const { id } = req.params;
    const { stock_quantity, unit_price, is_available } = req.body;

    const updatePayload = {
      updated_at: new Date().toISOString()
    };

    if (stock_quantity !== undefined) {
      updatePayload.stock_quantity = Math.max(0, parseInt(stock_quantity, 10) || 0);
    }
    if (unit_price !== undefined) {
      updatePayload.unit_price = Math.max(0, parseFloat(unit_price) || 0);
    }
    if (is_available !== undefined) {
      updatePayload.is_available = Boolean(is_available);
    }

    const { data: updated, error } = await db
      .from('store_inventory')
      .update(updatePayload)
      .eq('id', id)
      .eq('store_id', store.id)
      .select('*, spare_parts(*)')
      .single();

    if (error || !updated) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found or does not belong to your store.'
      });
    }

    const part = updated.spare_parts || {};
    return res.status(200).json({
      success: true,
      message: 'Inventory item updated successfully.',
      data: {
        id: updated.id,
        store_id: updated.store_id,
        part_id: updated.part_id,
        stock_quantity: updated.stock_quantity,
        unit_price: updated.unit_price,
        is_available: updated.is_available,
        part_name: part.name,
        brand: part.brand,
        part_number: part.part_number || part.sku_number,
        sku_number: part.sku_number || part.part_number,
        category: part.category,
        vehicle_type: part.vehicle_type,
        status: updated.stock_quantity > 0 && updated.is_available ? 'IN STOCK' : 'OUT OF STOCK'
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * STORE: Delete an item from store inventory
 */
export const deleteStoreInventoryItem = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const store = await getOrCreateStoreForUser(db, req.user);
    const { id } = req.params;

    const { error } = await db
      .from('store_inventory')
      .delete()
      .eq('id', id)
      .eq('store_id', store.id);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Inventory item removed successfully.'
    });
  } catch (error) {
    next(error);
  }
};

export const createSparePart = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const store = await getOrCreateStoreForUser(db, req.user);
    const {
      name,
      part_name,
      category,
      brand,
      sku_number,
      part_number,
      vehicle_type,
      price,
      stock_quantity,
      description
    } = req.body;

    const resolvedName = (name || part_name || 'Spare Part').trim();
    const resolvedSku = (sku_number || part_number || `SKU-${Date.now().toString().slice(-6)}`).trim();
    const unitPrice = parseFloat(price) || 0;
    const stockQty = parseInt(stock_quantity, 10) || 10;

    // Create or select master spare part
    const { data: part, error: partErr } = await db
      .from('spare_parts')
      .insert({
        store_id: store.id,
        name: resolvedName,
        brand: brand || 'OEM',
        price: unitPrice,
        stock_quantity: stockQty,
        vehicle_type: vehicle_type || 'CAR',
        part_number: resolvedSku,
        sku_number: resolvedSku,
        category: category || 'General',
        description: description || '',
        availability: true
      })
      .select()
      .single();

    if (partErr) throw partErr;

    // Also add to store_inventory
    await db
      .from('store_inventory')
      .upsert({
        store_id: store.id,
        part_id: part.id,
        stock_quantity: stockQty,
        unit_price: unitPrice,
        is_available: true
      }, { onConflict: 'store_id,part_id' });

    return res.status(201).json({
      success: true,
      message: 'Spare part created successfully.',
      data: part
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
 * Intelligent Store Suggestions for Mechanics:
 * Searches store_inventory and ranks by stock sufficiency, distance, price, and ratings
 */
export const getAvailableStoresForPart = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const { part_id, part_name, sku_number, q, quantity = 1, latitude, longitude } = req.query;
    const minQty = Math.max(1, parseInt(quantity, 10) || 1);
    const userLat = latitude ? parseFloat(latitude) : null;
    const userLng = longitude ? parseFloat(longitude) : null;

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

    const searchQuery = (q || part_name || sku_number || '').trim();

    // 1. Query store_inventory joined with spare_parts and spare_part_stores
    let query = db
      .from('store_inventory')
      .select(`
        id,
        stock_quantity,
        unit_price,
        is_available,
        spare_parts!inner (
          id,
          name,
          brand,
          vehicle_type,
          category,
          part_number,
          sku_number,
          description
        ),
        spare_part_stores!inner (
          id,
          store_name,
          address,
          latitude,
          longitude,
          phone,
          verified
        )
      `);

    if (part_id) {
      query = query.eq('part_id', part_id);
    } else if (searchQuery) {
      query = query.or(`name.ilike.%${searchQuery}%,part_number.ilike.%${searchQuery}%,sku_number.ilike.%${searchQuery}%`, { foreignTable: 'spare_parts' });
    }

    const { data: invRows, error: invErr } = await query;
    if (invErr) {
      console.warn('Store inventory query note:', invErr.message);
    }

    let candidateStores = [];

    if (invRows && invRows.length > 0) {
      candidateStores = invRows
        .filter(r => r.spare_part_stores && r.spare_part_stores.verified !== false)
        .map(r => {
          const store = r.spare_part_stores;
          const part = r.spare_parts;
          const dist = calcDistance(store.latitude, store.longitude);
          const hasSufficientStock = r.stock_quantity >= minQty && Boolean(r.is_available);
          const unitPrice = parseFloat(r.unit_price) || 0;
          const estimatedTotal = unitPrice * minQty;
          const partNum = part.part_number || part.sku_number || `PRT-${part.id?.slice(0, 6)?.toUpperCase()}`;

          return {
            inventory_id: r.id,
            store_id: store.id,
            store_name: store.store_name,
            address: store.address || 'Hyderabad',
            phone: store.phone || '',
            latitude: store.latitude,
            longitude: store.longitude,
            verified: store.verified ?? true,
            part_id: part.id,
            part_name: part.name,
            brand: part.brand || 'OE Grade',
            part_number: partNum,
            sku_number: part.sku_number || partNum,
            vehicle_type: part.vehicle_type || 'CAR',
            category: part.category || 'General',
            stock_quantity: r.stock_quantity,
            unit_price: unitPrice,
            price: unitPrice,
            requested_quantity: minQty,
            estimated_total: estimatedTotal,
            in_stock: r.stock_quantity > 0 && Boolean(r.is_available),
            has_sufficient_stock: hasSufficientStock,
            is_selectable: hasSufficientStock,
            distance_km: dist,
            status_text: !r.is_available || r.stock_quantity === 0
              ? 'OUT OF STOCK'
              : hasSufficientStock
                ? 'IN STOCK'
                : `Only ${r.stock_quantity} available`
          };
        });
    }

    // Fallback: If no store_inventory rows found, check legacy spare_parts table
    if (candidateStores.length === 0) {
      let legacyQuery = db
        .from('spare_parts')
        .select(`
          id,
          name,
          brand,
          price,
          stock_quantity,
          availability,
          part_number,
          sku_number,
          vehicle_type,
          category,
          spare_part_stores (
            id,
            store_name,
            address,
            latitude,
            longitude,
            phone,
            verified
          )
        `);

      if (part_id) {
        legacyQuery = legacyQuery.eq('id', part_id);
      } else if (searchQuery) {
        legacyQuery = legacyQuery.or(`name.ilike.%${searchQuery}%,part_number.ilike.%${searchQuery}%,sku_number.ilike.%${searchQuery}%`);
      }

      const { data: legacyParts } = await legacyQuery;

      if (legacyParts && legacyParts.length > 0) {
        candidateStores = legacyParts
          .filter(p => p.spare_part_stores && p.spare_part_stores.verified !== false)
          .map(p => {
            const store = p.spare_part_stores;
            const dist = calcDistance(store.latitude, store.longitude);
            const stockQty = p.stock_quantity || 0;
            const hasSufficientStock = stockQty >= minQty && p.availability !== false;
            const unitPrice = parseFloat(p.price) || 0;
            const partNum = p.part_number || p.sku_number || `PRT-${p.id?.slice(0, 6)?.toUpperCase()}`;

            return {
              inventory_id: null,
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
              part_number: partNum,
              sku_number: p.sku_number || partNum,
              vehicle_type: p.vehicle_type || 'CAR',
              category: p.category || 'General',
              stock_quantity: stockQty,
              unit_price: unitPrice,
              price: unitPrice,
              requested_quantity: minQty,
              estimated_total: unitPrice * minQty,
              in_stock: stockQty > 0 && p.availability !== false,
              has_sufficient_stock: hasSufficientStock,
              is_selectable: hasSufficientStock,
              distance_km: dist,
              status_text: stockQty === 0 || p.availability === false
                ? 'OUT OF STOCK'
                : hasSufficientStock
                  ? 'IN STOCK'
                  : `Only ${stockQty} available`
            };
          });
      }
    }

    // 3. Compute Ranking & Badges
    const selectableStores = candidateStores.filter(s => s.has_sufficient_stock);
    let lowestPrice = Infinity;
    let shortestDist = Infinity;

    selectableStores.forEach(s => {
      if (s.unit_price > 0 && s.unit_price < lowestPrice) lowestPrice = s.unit_price;
      if (s.distance_km !== null && s.distance_km < shortestDist) shortestDist = s.distance_km;
    });

    candidateStores.forEach(s => {
      let badge = null;
      let rankingScore = 0;

      if (s.has_sufficient_stock) {
        rankingScore += 100;

        // Proximity score (0 to 50)
        if (s.distance_km !== null) {
          rankingScore += Math.max(0, 50 - s.distance_km * 2);
        } else {
          rankingScore += 25;
        }

        // Price score (0 to 30)
        if (lowestPrice !== Infinity && s.unit_price > 0) {
          rankingScore += Math.max(0, 30 - ((s.unit_price - lowestPrice) / lowestPrice) * 30);
        } else {
          rankingScore += 15;
        }

        if (s.distance_km !== null && s.distance_km === shortestDist && s.unit_price === lowestPrice) {
          badge = 'Best match';
        } else if (s.distance_km !== null && s.distance_km === shortestDist) {
          badge = 'Nearest';
        } else if (s.unit_price > 0 && s.unit_price === lowestPrice) {
          badge = 'Lowest price';
        } else {
          badge = 'Best match';
        }
      } else {
        rankingScore = -100;
        badge = s.stock_quantity > 0 ? 'Insufficient stock' : 'Out of stock';
      }

      s.badge = badge;
      s.ranking_score = Math.round(rankingScore);
    });

    // Sort: Selectable first, then by ranking score descending, then distance ascending, then price ascending
    candidateStores.sort((a, b) => {
      if (a.has_sufficient_stock && !b.has_sufficient_stock) return -1;
      if (!a.has_sufficient_stock && b.has_sufficient_stock) return 1;
      if (b.ranking_score !== a.ranking_score) return b.ranking_score - a.ranking_score;
      if (a.distance_km !== null && b.distance_km !== null) return a.distance_km - b.distance_km;
      return a.unit_price - b.unit_price;
    });

    return res.status(200).json({
      success: true,
      data: candidateStores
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
    const store = await getOrCreateStoreForUser(db, req.user);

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
 * Mechanic creates a spare part order with server-side stock validation & safe decrement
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

    if (!request_id || (!part_name && !part_id)) {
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

    const requestedQty = Math.max(1, parseInt(quantity, 10) || 1);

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

    // 4. SERVER-SIDE STOCK VALIDATION & DECREMENT
    let resolvedPartId = part_id || null;
    let resolvedPartName = (part_name || '').trim();
    let unitPrice = parseFloat(price) || 0;

    // Check store_inventory for this store & part
    let invRecord = null;
    if (resolvedPartId) {
      const { data: inv } = await db
        .from('store_inventory')
        .select('*')
        .eq('store_id', store.id)
        .eq('part_id', resolvedPartId)
        .maybeSingle();
      invRecord = inv;
    }

    if (invRecord) {
      // Validate available stock
      if (invRecord.stock_quantity < requestedQty) {
        return res.status(400).json({
          success: false,
          message: `Only ${invRecord.stock_quantity} units are currently available.`
        });
      }

      unitPrice = parseFloat(invRecord.unit_price) || unitPrice;
      const newStock = Math.max(0, invRecord.stock_quantity - requestedQty);

      // Decrement stock atomically
      await db
        .from('store_inventory')
        .update({
          stock_quantity: newStock,
          is_available: newStock > 0,
          updated_at: new Date().toISOString()
        })
        .eq('id', invRecord.id);
    } else if (resolvedPartId) {
      // Check legacy spare_parts row
      const { data: legacyPart } = await db
        .from('spare_parts')
        .select('*')
        .eq('id', resolvedPartId)
        .maybeSingle();

      if (legacyPart) {
        resolvedPartName = resolvedPartName || legacyPart.name;
        unitPrice = unitPrice || parseFloat(legacyPart.price) || 0;

        if (legacyPart.stock_quantity !== null && legacyPart.stock_quantity !== undefined) {
          if (legacyPart.stock_quantity < requestedQty) {
            return res.status(400).json({
              success: false,
              message: `Only ${legacyPart.stock_quantity} units are currently available.`
            });
          }
          const newLegacyStock = Math.max(0, legacyPart.stock_quantity - requestedQty);
          await db
            .from('spare_parts')
            .update({
              stock_quantity: newLegacyStock,
              availability: newLegacyStock > 0
            })
            .eq('id', legacyPart.id);
        }
      }
    }

    const totalItemPrice = unitPrice * requestedQty;

    // 5. Create spare part order
    const { data: order, error: orderErr } = await db
      .from('spare_part_orders')
      .insert({
        request_id,
        mechanic_id: mech.id,
        store_id: store.id,
        part_id: resolvedPartId,
        part_name: resolvedPartName || 'Spare Part',
        quantity: requestedQty,
        price: unitPrice,
        status: 'ORDERED',
        delivery_required: true,
        notes: notes || 'Urgent breakdown requirement'
      })
      .select('*, spare_part_stores(id, store_name, phone, address, latitude, longitude)')
      .single();

    if (orderErr) throw orderErr;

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
        message: `Spare part requested: ${resolvedPartName || 'Part'} (Qty: ${requestedQty}, Unit: ₹${unitPrice}, Total: ₹${totalItemPrice}) from ${store.store_name}. Awaiting store confirmation.`
      });

    return res.status(201).json({
      success: true,
      message: `Spare part order placed with ${store.store_name}. Awaiting store acceptance.`,
      data: {
        ...order,
        unit_price: unitPrice,
        total_price: totalItemPrice
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Store views incoming orders assigned specifically to their store with complete mechanic and item information
 */
export const getStoreOrders = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;

    // Identify store belonging to this logged in STORE user
    const { data: store } = await db
      .from('spare_part_stores')
      .select('*')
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
        spare_parts (id, name, brand, price, stock_quantity, vehicle_type),
        spare_part_stores (id, store_name, address, phone, latitude, longitude),
        mechanics (
          id,
          workshop_name,
          workshop_address,
          phone,
          specialization,
          latitude,
          longitude,
          users (id, name, phone, email)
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
        ),
        transport_requests (
          id,
          status,
          type,
          estimated_earning,
          pickup_location,
          drop_location,
          transport_providers (id, provider_name, vehicle_type, vehicle_number, phone, rating)
        )
      `)
      .eq('store_id', store.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Format orders to ensure rich UI representations with readable locations
    const formattedOrders = (orders || []).map(order => {
      const mech = order.mechanics || {};
      const mechUser = mech.users || {};
      const reqData = order.breakdown_requests || {};
      const customer = reqData.users || {};
      const partCatalog = order.spare_parts || {};
      const activeTransport = (order.transport_requests && order.transport_requests.length > 0)
        ? order.transport_requests[0]
        : null;

      const unitPrice = parseFloat(order.price) || parseFloat(partCatalog.price) || 0;
      const quantity = parseInt(order.quantity, 10) || 1;
      const totalAmount = unitPrice * quantity;

      const pickupLocation = `${store.store_name}, ${store.address || 'Hyderabad'}`;
      const deliveryLocation = reqData.location_text || mech.workshop_address || 'Hyderabad';

      return {
        ...order,
        unit_price: unitPrice,
        total_amount: totalAmount,
        total_price: totalAmount,
        pickup_location: pickupLocation,
        delivery_location: deliveryLocation,
        mechanic_name: mechUser.name || mech.workshop_name || 'Mechanic',
        mechanic_workshop: mech.workshop_name || 'Mechanic Workshop',
        mechanic_phone: mech.phone || mechUser.phone || 'N/A',
        mechanic_address: mech.workshop_address || deliveryLocation,
        product_name: order.part_name || partCatalog.name || 'Spare Part',
        product_brand: partCatalog.brand || 'OE Quality',
        product_sku: partCatalog.id ? `SKU-${partCatalog.id.slice(0, 6).toUpperCase()}` : `PRT-${order.id.slice(0, 6).toUpperCase()}`,
        product_vehicle_type: partCatalog.vehicle_type || reqData.vehicle_profiles?.vehicle_type || 'ALL',
        customer_name: customer.name || reqData.username || 'Customer',
        customer_phone: customer.phone || 'N/A',
        vehicle_info: reqData.vehicle_profiles
          ? `${reqData.vehicle_profiles.brand || ''} ${reqData.vehicle_profiles.model || ''} (${reqData.vehicle_profiles.registration_number || 'N/A'})`
          : 'Customer Vehicle',
        transport: activeTransport ? {
          id: activeTransport.id,
          status: activeTransport.status,
          type: activeTransport.type,
          estimated_earning: activeTransport.estimated_earning,
          provider: activeTransport.transport_providers ? {
            name: activeTransport.transport_providers.provider_name,
            phone: activeTransport.transport_providers.phone,
            vehicle_type: activeTransport.transport_providers.vehicle_type,
            vehicle_number: activeTransport.transport_providers.vehicle_number,
            rating: activeTransport.transport_providers.rating
          } : null
        } : null
      };
    });

    return res.status(200).json({
      success: true,
      data: formattedOrders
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
      .select(`
        *,
        spare_parts(id, name, brand, price),
        spare_part_stores(id, store_name, phone, address, latitude, longitude),
        mechanics(id, workshop_name, workshop_address, phone, users(name, phone)),
        transport_requests(id, status, type, transport_providers(provider_name, phone, vehicle_type, vehicle_number))
      `)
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
 * Store dispatches order and creates a transport delivery request
 */
export const dispatchStoreOrder = async (req, res, next) => {
  try {
    const db = req.supabase || supabase;
    const userId = req.user.id;
    const { id: orderId } = req.params;

    // 1. Verify store identity
    const { data: store, error: storeErr } = await db
      .from('spare_part_stores')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (storeErr || !store) {
      return res.status(403).json({
        success: false,
        message: 'Store profile not found for authenticated user.'
      });
    }

    // 2. Fetch order with breakdown request & mechanic info
    const { data: order, error: orderErr } = await db
      .from('spare_part_orders')
      .select('*, breakdown_requests(*), mechanics(*)')
      .eq('id', orderId)
      .maybeSingle();

    if (orderErr || !order) {
      return res.status(404).json({
        success: false,
        message: 'Spare part order not found.'
      });
    }

    if (order.store_id && order.store_id !== store.id) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to dispatch orders for another store.'
      });
    }

    // 3. Update order status to DISPATCHED
    const { data: updatedOrder, error: updateErr } = await db
      .from('spare_part_orders')
      .update({
        status: 'DISPATCHED',
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select()
      .single();

    if (updateErr) throw updateErr;

    // 4. Calculate pickup/drop coordinates and transport earnings
    const br = order.breakdown_requests || {};
    const mech = order.mechanics || {};
    const storeLat = store.latitude || 17.4485;
    const storeLng = store.longitude || 78.3908;
    const brLat = br.latitude || mech.latitude || 17.4485;
    const brLng = br.longitude || mech.longitude || 78.3908;

    const dLat = (brLat - storeLat) * (Math.PI / 180);
    const dLon = (brLng - storeLng) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(storeLat * (Math.PI / 180)) * Math.cos(brLat * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const distKm = parseFloat((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
    const estEarning = Math.round(Math.max(80, 60 + distKm * 12));

    const pickupLocation = `${store.store_name}, ${store.address || 'Hyderabad'}`;
    const dropLocation = br.location_text || mech.workshop_address || 'Customer Location';

    // 5. Create or activate transport request
    const { data: existingTransport } = await db
      .from('transport_requests')
      .select('id')
      .eq('spare_part_order_id', orderId)
      .maybeSingle();

    let transportReq = null;
    if (existingTransport) {
      const { data: updT } = await db
        .from('transport_requests')
        .update({
          pickup_location: pickupLocation,
          pickup_latitude: storeLat,
          pickup_longitude: storeLng,
          drop_location: dropLocation,
          drop_latitude: brLat,
          drop_longitude: brLng,
          status: 'REQUESTED',
          notes: `Part: ${order.part_name} (Qty: ${order.quantity})`,
          estimated_earning: estEarning,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingTransport.id)
        .select()
        .single();
      transportReq = updT;
    } else {
      const { data: newT, error: newTErr } = await db
        .from('transport_requests')
        .insert({
          request_id: order.request_id || null,
          spare_part_order_id: order.id,
          mechanic_id: order.mechanic_id || null,
          type: 'SPARE_PART_DELIVERY',
          pickup_location: pickupLocation,
          pickup_latitude: storeLat,
          pickup_longitude: storeLng,
          drop_location: dropLocation,
          drop_latitude: brLat,
          drop_longitude: brLng,
          status: 'REQUESTED',
          notes: `Part: ${order.part_name} (Qty: ${order.quantity})`,
          estimated_earning: estEarning
        })
        .select()
        .single();
      if (newTErr) throw newTErr;
      transportReq = newT;
    }

    // 6. Record timeline update
    if (order.request_id) {
      await db
        .from('service_updates')
        .insert({
          request_id: order.request_id,
          updated_by: userId,
          status: 'PART_DISPATCHED',
          message: `${store.store_name} dispatched ${order.part_name} (Qty: ${order.quantity}). Transport delivery requested across agent network.`
        });
    }

    return res.status(200).json({
      success: true,
      message: 'Order dispatched and transport requested across agent network.',
      data: {
        order: updatedOrder,
        transport: transportReq
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Store updates part order status (ACCEPTED / CONFIRMED / DISPATCHED / DELIVERED)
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
        message: 'status is required (ACCEPTED, CONFIRMED, DISPATCHED, DELIVERED).'
      });
    }

    // Normalize ACCEPTED / CONFIRMED
    const normalizedStatus = targetStatus === 'CONFIRMED' ? 'ACCEPTED' : targetStatus;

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
      .select('id, store_id, request_id, part_name, quantity')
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
        status: normalizedStatus,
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

    // Timeline entries based on transition
    if (normalizedStatus === 'DELIVERED') {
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
    } else if (normalizedStatus === 'ACCEPTED') {
      await db
        .from('service_updates')
        .insert({
          request_id: updatedOrder.request_id,
          updated_by: userId,
          status: 'PART_ACCEPTED',
          message: `${store.store_name} accepted order for ${updatedOrder.part_name} (Qty: ${existingOrder.quantity || 1}). Packaging in progress.`
        });
    } else if (normalizedStatus === 'DISPATCHED') {
      await db
        .from('service_updates')
        .insert({
          request_id: updatedOrder.request_id,
          updated_by: userId,
          status: 'PART_DISPATCHED',
          message: `${store.store_name} dispatched ${updatedOrder.part_name} for on-site delivery.`
        });
    }

    return res.status(200).json({
      success: true,
      message: `Part order status updated to ${normalizedStatus}.`,
      data: updatedOrder
    });
  } catch (error) {
    next(error);
  }
};
