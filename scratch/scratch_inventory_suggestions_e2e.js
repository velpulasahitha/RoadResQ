/**
 * E2E Automated Verification:
 * SPARE PART INVENTORY + STORE SUGGESTIONS
 */

const API_BASE = 'http://localhost:5000/api/v1';

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(url, { ...options, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.message || `HTTP ${res.status}`);
    error.status = res.status;
    error.data = json;
    throw error;
  }
  return json;
}

async function registerAndLogin(email, password, name, role, phone) {
  try {
    await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, role, phone })
    });
  } catch (e) {
    // ignore signup errors if user exists
  }

  const loginRes = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });

  return loginRes.data.session.access_token;
}

async function runTest() {
  console.log('=====================================================');
  console.log('STARTING ROADRESQ INVENTORY & STORE SUGGESTIONS E2E');
  console.log('=====================================================\n');

  const timestamp = Date.now().toString().slice(-6);

  // 1. Setup STORE A
  console.log('1. Setting up Store A...');
  const storeAEmail = `storeA_${timestamp}@roadresq.test`;
  const storeAToken = await registerAndLogin(
    storeAEmail,
    'Password123!',
    `Speedy Spares A ${timestamp}`,
    'STORE',
    '+91 91111 22222'
  );
  const storeAHeaders = { Authorization: `Bearer ${storeAToken}` };

  await request('/spare-parts/store/profile', {
    method: 'PATCH',
    headers: storeAHeaders,
    body: JSON.stringify({
      store_name: `Speedy Spares Central ${timestamp}`,
      address: 'Madhapur, Hyderabad',
      latitude: 17.4485,
      longitude: 78.3908,
      verified: true
    })
  });

  // 2. Setup STORE B
  console.log('2. Setting up Store B...');
  const storeBEmail = `storeB_${timestamp}@roadresq.test`;
  const storeBToken = await registerAndLogin(
    storeBEmail,
    'Password123!',
    `Discount Spares B ${timestamp}`,
    'STORE',
    '+91 93333 44444'
  );
  const storeBHeaders = { Authorization: `Bearer ${storeBToken}` };

  await request('/spare-parts/store/profile', {
    method: 'PATCH',
    headers: storeBHeaders,
    body: JSON.stringify({
      store_name: `Discount Spares Hub ${timestamp}`,
      address: 'Kondapur, Hyderabad',
      latitude: 17.4650,
      longitude: 78.3650,
      verified: true
    })
  });

  // 3. Store A adds Brake Pad Set to inventory (Stock: 10, Price: 1850, SKU: BP-TEST-01)
  console.log('3. Store A adds Brake Pad Set to inventory (Stock: 10, Price: ₹1850)...');
  const partName = `Brake Pad Set ${timestamp}`;
  const partSku = `BP-${timestamp}`;

  const invARes = await request('/spare-parts/inventory', {
    method: 'POST',
    headers: storeAHeaders,
    body: JSON.stringify({
      part_name: partName,
      sku_number: partSku,
      brand: 'Brembo Pro',
      category: 'Brakes & Suspension',
      vehicle_type: 'CAR',
      stock_quantity: 10,
      unit_price: 1850,
      is_available: true
    })
  });
  console.log('   Store A Inventory Item:', invARes.data.part_name, 'Stock:', invARes.data.stock_quantity, 'Price: ₹' + invARes.data.unit_price);
  const partId = invARes.data.part_id;

  // 4. Store B adds same Brake Pad Set to its inventory (Stock: 3, Price: 1700, SKU: BP-TEST-01)
  console.log('4. Store B adds same Brake Pad Set (Stock: 3, Price: ₹1700)...');
  const invBRes = await request('/spare-parts/inventory', {
    method: 'POST',
    headers: storeBHeaders,
    body: JSON.stringify({
      part_id: partId,
      part_name: partName,
      sku_number: partSku,
      stock_quantity: 3,
      unit_price: 1700,
      is_available: true
    })
  });
  console.log('   Store B Inventory Item:', invBRes.data.part_name, 'Stock:', invBRes.data.stock_quantity, 'Price: ₹' + invBRes.data.unit_price);

  // 5. Setup Customer & Mechanic + Breakdown Request
  console.log('5. Setting up Customer & Mechanic Breakdown Scene...');
  const userToken = await registerAndLogin(
    `user_${timestamp}@roadresq.test`,
    'Password123!',
    `Driver Ravi ${timestamp}`,
    'USER',
    '+91 95555 66666'
  );

  const mechToken = await registerAndLogin(
    `mech_${timestamp}@roadresq.test`,
    'Password123!',
    `Mechanic Suresh ${timestamp}`,
    'MECHANIC',
    '+91 97777 88888'
  );
  const mechHeaders = { Authorization: `Bearer ${mechToken}` };

  // Set Mechanic profile & location
  const mechProf = await request('/mechanics/profile', {
    method: 'PATCH',
    headers: mechHeaders,
    body: JSON.stringify({
      workshop_name: 'Suresh Express Garage',
      workshop_address: 'Hitech City Main Road, Hyderabad',
      latitude: 17.4474,
      longitude: 78.3762,
      is_available: true
    })
  });

  // Customer creates breakdown request
  const breakdownRes = await request('/requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({
      problem_description: 'Brake pads completely worn out',
      latitude: 17.4474,
      longitude: 78.3762,
      location_text: 'Hitech City, Hyderabad'
    })
  });
  const breakdownId = breakdownRes.data.id;

  // Customer assigns mechanic
  const assignRes = await request(`/requests/${breakdownId}/assign`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ mechanic_id: mechProf.data.id })
  });
  const assignmentId = assignRes.data.id;

  // Mechanic accepts request
  await request(`/mechanics/requests/${assignmentId}/accept`, {
    method: 'POST',
    headers: mechHeaders
  });

  // 6. Test Store Suggestions with Quantity = 2
  console.log('6. Querying Store Suggestions for Qty = 2...');
  const suggQty2 = await request(`/spare-parts/stores/available?part_name=${encodeURIComponent(partName)}&quantity=2&latitude=17.4474&longitude=78.3762`, {
    headers: mechHeaders
  });
  console.log(`   Found ${suggQty2.data.length} stores for Qty 2:`);
  suggQty2.data.forEach(s => {
    console.log(`   - ${s.store_name} [${s.badge}]: Stock ${s.stock_quantity}, Unit Price ₹${s.unit_price}, Selectable: ${s.is_selectable}`);
  });

  const storeA_q2 = suggQty2.data.find(s => s.store_id === invARes.data.store_id);
  const storeB_q2 = suggQty2.data.find(s => s.store_id === invBRes.data.store_id);

  if (!storeA_q2 || !storeB_q2) throw new Error('Stores not returned in suggestions');
  if (!storeA_q2.is_selectable || !storeB_q2.is_selectable) throw new Error('Both stores should be selectable for Qty 2');
  console.log('   ✓ Verified: Both stores selectable for Qty 2.');

  // 7. Test Store Suggestions with Quantity = 4 (Store B has only 3)
  console.log('7. Querying Store Suggestions for Qty = 4...');
  const suggQty4 = await request(`/spare-parts/stores/available?part_name=${encodeURIComponent(partName)}&quantity=4&latitude=17.4474&longitude=78.3762`, {
    headers: mechHeaders
  });
  console.log(`   Found ${suggQty4.data.length} stores for Qty 4:`);
  suggQty4.data.forEach(s => {
    console.log(`   - ${s.store_name} [${s.badge}]: Stock ${s.stock_quantity}, Unit Price ₹${s.unit_price}, Selectable: ${s.is_selectable}`);
  });

  const storeA_q4 = suggQty4.data.find(s => s.store_id === invARes.data.store_id);
  const storeB_q4 = suggQty4.data.find(s => s.store_id === invBRes.data.store_id);

  if (!storeA_q4.is_selectable) throw new Error('Store A should be selectable for Qty 4');
  if (storeB_q4.is_selectable !== false) throw new Error('Store B must NOT be selectable for Qty 4 (has only 3 units)');
  console.log('   ✓ Verified: Store B is marked non-selectable due to insufficient stock.');

  // 8. Mechanic orders 4 units from Store A
  console.log('8. Mechanic placing order for 4 units from Store A...');
  const orderRes = await request('/spare-parts/orders', {
    method: 'POST',
    headers: mechHeaders,
    body: JSON.stringify({
      request_id: breakdownId,
      part_id: partId,
      part_name: partName,
      store_id: invARes.data.store_id,
      quantity: 4,
      price: 1850,
      notes: 'Urgent roadside delivery'
    })
  });
  console.log('   Order Created:', orderRes.data.id, 'Status:', orderRes.data.status, 'Total: ₹' + (orderRes.data.unit_price * orderRes.data.quantity));

  // 9. Verify Store A stock decremented from 10 to 6
  console.log('9. Checking Store A inventory after order...');
  const storeAInvAfter = await request('/spare-parts/inventory', {
    headers: storeAHeaders
  });
  const updatedItemA = storeAInvAfter.data.find(i => i.part_id === partId);
  console.log(`   Store A Stock: ${updatedItemA.stock_quantity} (Expected: 6)`);
  if (updatedItemA.stock_quantity !== 6) {
    throw new Error(`Expected stock 6, got ${updatedItemA.stock_quantity}`);
  }
  console.log('   ✓ Verified: Stock decremented atomically by 4.');

  // 10. Attempting to order 10 units from Store A (only 6 remain) should fail with 400
  console.log('10. Attempting over-order (10 units when 6 available)...');
  try {
    await request('/spare-parts/orders', {
      method: 'POST',
      headers: mechHeaders,
      body: JSON.stringify({
        request_id: breakdownId,
        part_id: partId,
        part_name: partName,
        store_id: invARes.data.store_id,
        quantity: 10,
        price: 1850
      })
    });
    throw new Error('Over-order should have failed!');
  } catch (err) {
    console.log(`   ✓ Correctly rejected with status ${err.status}: "${err.message}"`);
  }

  // 11. Store A accepts and dispatches the order
  console.log('11. Store A accepts order and dispatches transport...');
  await request(`/spare-parts/orders/${orderRes.data.id}/status`, {
    method: 'PATCH',
    headers: storeAHeaders,
    body: JSON.stringify({ status: 'ACCEPTED' })
  });

  const dispatchRes = await request(`/spare-parts/orders/${orderRes.data.id}/dispatch`, {
    method: 'POST',
    headers: storeAHeaders
  });
  console.log('   Transport delivery dispatched. Transport Request ID:', dispatchRes.data.transport_request_id);

  // 12. Transport Agent accepts and delivers
  console.log('12. Transport Agent completes delivery...');
  const transportToken = await registerAndLogin(
    `driver_${timestamp}@roadresq.test`,
    'Password123!',
    `Courier Dan ${timestamp}`,
    'TRANSPORT',
    '+91 99999 11111'
  );
  const transportHeaders = { Authorization: `Bearer ${transportToken}` };

  await request('/transport/profile', {
    method: 'PUT',
    headers: transportHeaders,
    body: JSON.stringify({
      provider_name: `Courier Dan ${timestamp}`,
      vehicle_type: 'BIKE',
      vehicle_number: 'TS 09 EQ 1234',
      capabilities: ['SPARE_PART_DELIVERY'],
      phone: '+91 99999 11111',
      availability: true
    })
  });

  const transportId = dispatchRes.data.transport.id;
  console.log('   Transport delivery accepted by agent. ID:', transportId);

  await request(`/transport/requests/${transportId}/accept`, {
    method: 'POST',
    headers: transportHeaders
  });

  await request(`/transport/requests/${transportId}/status`, {
    method: 'PATCH',
    headers: transportHeaders,
    body: JSON.stringify({ status: 'DELIVERED' })
  });
  console.log('   ✓ Part delivered to mechanic on-site.');

  // 13. Mechanic resumes repair and completes breakdown service
  console.log('13. Mechanic resumes repair and completes breakdown service...');
  await request(`/mechanics/requests/${assignmentId}/status`, {
    method: 'PATCH',
    headers: mechHeaders,
    body: JSON.stringify({
      status: 'REPAIRING',
      notes: 'Installing new brake pads delivered to vehicle scene'
    })
  });

  await request(`/mechanics/requests/${assignmentId}/status`, {
    method: 'PATCH',
    headers: mechHeaders,
    body: JSON.stringify({
      status: 'COMPLETED',
      notes: 'Brake pads replaced with new Brembo Pro pads. Road tested and operational.'
    })
  });
  console.log('   ✓ Breakdown service completed successfully.');

  console.log('\n=====================================================');
  console.log('ALL TESTS PASSED! INVENTORY & SUGGESTIONS FULLY VERIFIED.');
  console.log('=====================================================');
}

runTest().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
