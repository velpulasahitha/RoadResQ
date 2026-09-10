import http from 'http';

const BASE_URL = 'http://localhost:5000/api/v1';

async function req(method, endpoint, body = null, token = null) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = data.message || `HTTP ${res.status}: ${res.statusText}`;
    const err = new Error(errorMsg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

let passed = 0;
let failed = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${testName}`);
    failed++;
  }
}

async function runTests() {
  console.log('===========================================================');
  console.log('  ROADRESQ SPARE PARTS & TRANSPORT INTEGRATION E2E TEST    ');
  console.log('===========================================================');

  const timestamp = Date.now();
  const customerEmail = `cust_e2e_${timestamp}@test.com`;
  const mechEmail = `mech_e2e_${timestamp}@test.com`;
  const storeEmail = `store_e2e_${timestamp}@test.com`;
  const agentEmail = `agent_e2e_${timestamp}@test.com`;
  const password = 'Password@123';

  try {
    // 1. Register Actors
    console.log('\n--- Step 1: Registering & Authenticating Actors ---');
    const userAuth = await req('POST', '/auth/register', { email: customerEmail, password, name: 'Vikram Mehta', role: 'USER' });
    const userToken = userAuth.data?.session?.access_token;
    assert(!!userToken, 'Customer user registered and token received');

    const mechAuth = await req('POST', '/auth/register', { email: mechEmail, password, name: 'Anil Kumar', role: 'MECHANIC' });
    const mechToken = mechAuth.data?.session?.access_token;
    assert(!!mechToken, 'Mechanic registered and token received');

    const storeAuth = await req('POST', '/auth/register', { email: storeEmail, password, name: 'Ramesh Storekeeper', role: 'STORE' });
    const storeToken = storeAuth.data?.session?.access_token;
    assert(!!storeToken, 'Spare part store registered and token received');

    const agentAuth = await req('POST', '/auth/register', { email: agentEmail, password, name: 'Suresh Agent', role: 'TRANSPORT' });
    const agentToken = agentAuth.data?.session?.access_token;
    assert(!!agentToken, 'Transport agent registered and token received');

    // 2. Setup Profiles
    console.log('\n--- Step 2: Setting up Provider & Store Profiles ---');
    const mechProfRes = await req('POST', '/mechanic/profile', {
      workshop_name: 'Anil Express Motors',
      workshop_address: 'Plot 45, Gachibowli, Hyderabad',
      specialization: 'Engine & Brake Specialist',
      phone: '+91 98765 43210'
    }, mechToken);
    const mechId = mechProfRes.data?.id;
    await req('PATCH', '/mechanic/location', { latitude: 17.4400, longitude: 78.3489 }, mechToken);
    await req('PATCH', '/mechanic/availability', { is_available: true }, mechToken);
    assert(!!mechId, 'Mechanic profile and online status configured');

    const storeProfileRes = await req('POST', '/spare-parts/profile', {
      store_name: 'Apex Auto Spares & Accessories',
      address: 'Main Road, Hitec City, Hyderabad',
      phone: '+91 98765 11223',
      latitude: 17.4485,
      longitude: 78.3745
    }, storeToken);
    const storeId = storeProfileRes.data?.id;
    assert(!!storeId, 'Store profile configured with location and store ID');

    await req('POST', '/transport/profile', {
      provider_name: 'Suresh Quick Trans',
      vehicle_type: 'BIKE',
      vehicle_number: 'TS 09 AB 1234',
      phone: '+91 98765 99887'
    }, agentToken);
    await req('PATCH', '/transport/location', { latitude: 17.4450, longitude: 78.3600 }, agentToken);
    await req('PATCH', '/transport/availability', { is_available: true }, agentToken);
    assert(true, 'Transport agent profile and online status configured');

    // 3. Store adds inventory item
    console.log('\n--- Step 3: Store adds Spare Part Catalog Item ---');
    const partRes = await req('POST', '/spare-parts', {
      part_name: 'Heavy Duty Alternator Belt',
      category: 'Electrical & Belts',
      brand: 'Bosch Pro',
      sku_number: 'BOSCH-ALT-884',
      vehicle_type: 'CAR',
      price: 1850,
      stock_quantity: 15,
      description: 'OEM grade synthetic fiber reinforced alternator drive belt'
    }, storeToken);
    const partId = partRes.data?.id;
    assert(!!partId && partRes.data.price === 1850, 'Spare part catalog item created with SKU BOSCH-ALT-884');

    // 4. Customer creates vehicle and breakdown request
    console.log('\n--- Step 4: Customer Creates Breakdown Request ---');
    const vehRes = await req('POST', '/vehicles', {
      brand: 'Hyundai',
      model: 'Creta 1.5 SX',
      registration_number: 'TS 07 HK 9090',
      vehicle_type: 'CAR'
    }, userToken);
    const vehicleId = vehRes.data?.id;
    assert(!!vehicleId, 'Customer vehicle profile created');

    const reqRes = await req('POST', '/requests', {
      vehicle_id: vehicleId,
      problem_description: 'Engine won\'t start, squealing belt noise and battery discharge light on',
      latitude: 17.4435,
      longitude: 78.3520,
      location_text: 'Near Mindspace Circle, Madhapur, Hyderabad'
    }, userToken);
    const requestId = reqRes.data?.id;
    assert(!!requestId, 'Breakdown request created with human-readable location');

    // 5. Match and assign mechanic
    console.log('\n--- Step 5: Matching and Mechanic Assignment ---');
    const matchRes = await req('POST', `/requests/${requestId}/assign`, { mechanic_id: mechId }, userToken);
    const assignmentId = matchRes.data?.id;
    assert(!!assignmentId, 'Mechanic matched and service assignment created');

    await req('PATCH', `/mechanic/assignments/${assignmentId}/accept`, {}, mechToken);
    await req('PATCH', `/mechanic/assignments/${assignmentId}/status`, { status: 'NAVIGATING' }, mechToken);
    await req('PATCH', `/mechanic/assignments/${assignmentId}/status`, { status: 'ARRIVED' }, mechToken);
    assert(true, 'Mechanic accepted and marked ARRIVED on site');

    // 6. Mechanic diagnoses and orders spare part
    console.log('\n--- Step 6: Mechanic Diagnoses and Orders Spare Part ---');
    await req('POST', `/mechanic/assignments/${assignmentId}/estimate`, {
      estimated_labor_cost: 650,
      estimated_parts_cost: 1850,
      estimate_notes: 'Alternator belt snapped. Sourced new OEM replacement belt.'
    }, mechToken);
    assert(true, 'Diagnostic repair estimate submitted');

    const orderRes = await req('POST', '/spare-parts/orders', {
      request_id: requestId,
      store_id: storeId,
      part_id: partId,
      part_name: 'Heavy Duty Alternator Belt',
      quantity: 1,
      price: 1850,
      delivery_required: true,
      notes: 'Urgent: deliver to mechanic at breakdown site near Mindspace'
    }, mechToken);
    const orderId = orderRes.data?.id;
    assert(!!orderId && orderRes.data.status === 'ORDERED', 'Mechanic ordered spare part; status is ORDERED');

    // 7. Store Views and Accepts Order
    console.log('\n--- Step 7: Store Views and Accepts Order ---');
    const storeOrders = await req('GET', '/spare-parts/orders', null, storeToken);
    const incomingOrder = storeOrders.data?.find(o => o.id === orderId);
    assert(!!incomingOrder, 'Store received incoming mechanic order in dashboard');
    assert(incomingOrder.mechanic_name === 'Anil Kumar' || incomingOrder.mechanic_workshop === 'Anil Express Motors', `Mechanic name/workshop present: ${incomingOrder.mechanic_name || incomingOrder.mechanic_workshop}`);
    assert(incomingOrder.product_name === 'Heavy Duty Alternator Belt', `Product name present: ${incomingOrder.product_name}`);
    assert(!!incomingOrder.product_sku, `SKU present: ${incomingOrder.product_sku}`);
    assert(incomingOrder.total_price === 1850 || incomingOrder.total_amount === 1850, `Total price accurate: ₹${incomingOrder.total_price || incomingOrder.total_amount}`);
    assert(incomingOrder.delivery_location === 'Near Mindspace Circle, Madhapur, Hyderabad', `Readable delivery address: ${incomingOrder.delivery_location}`);

    await req('PATCH', `/spare-parts/orders/${orderId}/status`, { status: 'ACCEPTED' }, storeToken);
    assert(true, 'Store accepted spare part order');

    // 8. Store Dispatches Order & Requests Transport Agent
    console.log('\n--- Step 8: Store Dispatches Order with Transport Agent ---');
    const dispatchRes = await req('POST', `/spare-parts/orders/${orderId}/dispatch`, {
      notes: 'Packed and verified. Ready for immediate courier pickup at store counter.'
    }, storeToken);
    assert(dispatchRes.data?.order?.status === 'DISPATCHED', 'Order status updated to DISPATCHED');
    const transportJobId = dispatchRes.data?.transport?.id;
    assert(!!transportJobId, `Transport delivery request broadcasted: ID ${transportJobId}`);

    // 9. Transport Agent views and accepts delivery job
    console.log('\n--- Step 9: Transport Agent Views and Accepts Spare Part Job ---');
    const openJobs = await req('GET', '/transport/requests', null, agentToken);
    const partJob = openJobs.data?.find(j => j.id === transportJobId || j.spare_part_order_id === orderId);
    assert(!!partJob, 'Transport agent received spare part delivery job in available jobs list');
    assert(partJob.type === 'SPARE_PART_DELIVERY', 'Transport job type is SPARE_PART_DELIVERY');
    assert(partJob.product_name === 'Heavy Duty Alternator Belt', `Job card product name: ${partJob.product_name}`);
    assert(partJob.estimated_earning > 0, `Estimated transport earnings: ₹${partJob.estimated_earning}`);

    await req('PATCH', `/transport/requests/${partJob.id}/accept`, {}, agentToken);
    assert(true, 'Transport agent accepted delivery job');

    // 10. Transport Agent completes delivery lifecycle
    console.log('\n--- Step 10: Transport Delivery Lifecycle Transitions ---');
    await req('PATCH', `/transport/requests/${partJob.id}/status`, { status: 'ARRIVING_PICKUP' }, agentToken);
    await req('PATCH', `/transport/requests/${partJob.id}/status`, { status: 'PICKED_UP' }, agentToken);
    await req('PATCH', `/transport/requests/${partJob.id}/status`, { status: 'IN_TRANSIT' }, agentToken);
    const deliverRes = await req('PATCH', `/transport/requests/${partJob.id}/status`, { status: 'DELIVERED' }, agentToken);
    assert(deliverRes.data?.status === 'DELIVERED', 'Transport agent marked delivery as DELIVERED');

    // 11. Verify synced statuses across Store, Breakdown Request, and Mechanic Assignment
    console.log('\n--- Step 11: Verify Synced Statuses on Delivery ---');
    const verifiedOrder = (await req('GET', '/spare-parts/orders', null, storeToken)).data?.find(o => o.id === orderId);
    assert(verifiedOrder?.status === 'DELIVERED', `Spare part order status updated to DELIVERED (was ${verifiedOrder?.status})`);

    const userReqDetails = await req('GET', `/requests/${requestId}`, null, userToken);
    assert(userReqDetails.data?.status === 'PART_DELIVERED', `Breakdown request status transitioned to PART_DELIVERED (was ${userReqDetails.data?.status})`);

    const mechAssignments = await req('GET', '/mechanic/assignments', null, mechToken);
    const myAssign = mechAssignments.data?.find(a => a.id === assignmentId);
    assert(myAssign?.status === 'PART_DELIVERED', `Service assignment status transitioned to PART_DELIVERED (was ${myAssign?.status})`);

    // 12. Mechanic resumes repair and completes service
    console.log('\n--- Step 12: Mechanic Resumes Repair and Completes Job ---');
    await req('PATCH', `/mechanic/assignments/${assignmentId}/status`, { status: 'REPAIRING' }, mechToken);
    assert(true, 'Mechanic resumed repair after part delivery');

    await req('PATCH', `/mechanic/assignments/${assignmentId}/status`, { status: 'COMPLETED' }, mechToken);
    assert(true, 'Mechanic marked service as COMPLETED');

    const finalReq = await req('GET', `/requests/${requestId}`, null, userToken);
    assert(finalReq.data?.status === 'COMPLETED', 'Final user breakdown request is COMPLETED');
    assert(finalReq.data?.service_updates?.length >= 6, `Complete audit timeline logged: ${finalReq.data?.service_updates?.length} timeline entries`);

    console.log('\n===========================================================');
    console.log(`  E2E TEST RUN COMPLETED: ${passed} PASSED, ${failed} FAILED `);
    console.log('===========================================================');

  } catch (err) {
    console.error('💥 Test Execution Error:', err);
    failed++;
  }
}

runTests();
