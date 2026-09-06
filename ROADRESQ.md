# 🚗 ROADRESQ

### Smart Roadside Assistance & Vehicle Recovery Platform

> **A web-based platform that automatically detects the user's GPS location, connects them with suitable nearby mechanics, and coordinates spare-part delivery or vehicle recovery when required.**

---

# 1. Final Product Scope

ROADRESQ has **four connected service ecosystems**:

```text
                 🚗 VEHICLE OWNER
                        │
                Breakdown Request
                        │
                        ▼
                 🔧 MECHANIC
                  /          \
                 /            \
        Repair Possible    Part Required
              │                 │
              │                 ▼
              │          🏪 SPARE-PART STORE
              │                 │
              │                 ▼
              │          🚚 PART DELIVERY
              │                 │
              └────────┬────────┘
                       │
                       ▼
                  Vehicle Repaired
                       │
                 Repair Impossible
                       │
                       ▼
                 🚚 VEHICLE TOWING
                       │
                       ▼
                 🏭 WORKSHOP
```

The **breakdown request** is the central object connecting everything.

---

# 2. User Roles

## 👤 Vehicle Owner

Can:

* Register/login
* Request roadside assistance
* Allow GPS location access
* Enter problem description
* Enter/select vehicle details
* View nearby mechanics
* Select a mechanic
* Track service
* Approve spare-part requirement
* Request vehicle recovery
* View invoice
* Give rating/review
* View service history

---

## 🔧 Mechanic

Can:

* Register/login
* Create mechanic profile
* Select specialization
* Add workshop details
* Set availability
* Share current location
* Receive nearby breakdown requests
* Accept/reject requests
* Navigate to customer
* Diagnose vehicle
* Give repair estimate
* Request spare parts
* Request towing
* Update service status
* Complete service

---

## 🏪 Spare-Part Store

Can:

* Register/login
* Add store information
* Add/manage inventory
* Update stock
* Receive part orders
* Accept/reject orders
* Prepare orders
* Request/assign delivery
* Update order status

---

## 🚚 Transport Provider

Can:

* Register/login
* Register towing/delivery vehicle
* Set availability
* Share location
* Receive transportation requests
* Accept/reject requests
* Update transportation status
* Complete delivery/towing

---

## 🛠️ Admin

Can:

* Verify mechanics
* Verify stores
* Verify transport providers
* Manage users
* Block/unblock accounts
* Monitor service requests
* Handle complaints
* View platform statistics

---

# 3. User Request

The user **does NOT manually enter latitude or longitude.**

The form should be:

### Breakdown Request

```text
Username
Vehicle Type
Vehicle Brand/Model
Problem Description
Current Location 📍
```

The location works like this:

```text
User opens website
       ↓
Browser asks:
"Allow location?"
       ↓
User clicks Allow
       ↓
Browser Geolocation API
       ↓
Latitude + Longitude
       ↓
Backend
       ↓
Reverse geocoding
       ↓
Readable location
```

The user sees something like:

> 📍 Near Kukatpally, Hyderabad

while the application internally stores:

```text
latitude
longitude
```

---

# 4. Recommended Tech Stack

## Frontend

### React.js

With:

* React Router
* JavaScript/TypeScript
* HTML5
* CSS3
* Responsive UI

---

## Backend

### Node.js + Express.js

Responsible for:

* REST APIs
* Business logic
* Authentication authorization
* Mechanic matching
* Service lifecycle
* Spare-part orders
* Transport requests

---

## Database

### Supabase PostgreSQL

Use Supabase for:

* PostgreSQL database
* Authentication
* Realtime
* Storage

This keeps the initial architecture relatively inexpensive and avoids maintaining a separate database server.

---

## Maps

### MapLibre GL JS

For displaying interactive maps.

### OpenStreetMap / OpenFreeMap

For map data/tiles.

---

## GPS

### Browser Geolocation API

No manual coordinates.

---

## Routing

### OSRM

For:

* Distance
* Route
* Estimated travel distance

---

## Notifications

### Firebase Cloud Messaging

For:

* Mechanic accepted
* Mechanic arriving
* Spare part ready
* Transport accepted
* Service completed

---

## Development

* VS Code
* Git
* GitHub
* Postman/Insomnia
* Chrome DevTools

---

# 5. Complete System Architecture

```text
                         ROADRESQ
                            │
          ┌─────────────────┴─────────────────┐
          │                                   │
       FRONTEND                            BACKEND
       React.js                         Node + Express
          │                                   │
          │ REST API                          │
          └─────────────────►─────────────────┘
                            │
                    ┌───────┴────────┐
                    │                │
                Supabase          External
                    │              Services
          ┌─────────┼─────────┐        │
          │         │         │        │
        Auth       DB      Realtime    │
          │         │         │        │
          │         │         │    ┌───┴────────┐
          │         │         │    │            │
          │         │         │  MapLibre      FCM
          │         │         │  OSM/OSRM
          │         │         │
          └─────────┴─────────┘
```

---

# 6. Folder Structure

```text
roadresq/
│
├── client/
│   ├── public/
│   │
│   └── src/
│       ├── assets/
│       │
│       ├── components/
│       │   ├── common/
│       │   ├── maps/
│       │   ├── requests/
│       │   ├── mechanics/
│       │   ├── parts/
│       │   └── transport/
│       │
│       ├── pages/
│       │   ├── auth/
│       │   ├── user/
│       │   ├── mechanic/
│       │   ├── store/
│       │   ├── transport/
│       │   └── admin/
│       │
│       ├── services/
│       │   ├── api/
│       │   ├── location/
│       │   ├── maps/
│       │   └── notifications/
│       │
│       ├── hooks/
│       ├── context/
│       ├── routes/
│       ├── utils/
│       └── App
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── matching/
│   │   │   ├── location/
│   │   │   ├── spareParts/
│   │   │   ├── transport/
│   │   │   └── notifications/
│   │   │
│   │   ├── validators/
│   │   ├── utils/
│   │   └── app
│   │
│   └── tests/
│
├── database/
│   ├── migrations/
│   └── seed/
│
├── docs/
│   ├── architecture/
│   ├── api/
│   └── database/
│
├── .env.example
├── README.md
└── package.json
```

---

# 7. Database Schema

## `users`

```text
id
email
role
name
phone
status
created_at
```

Roles:

```text
USER
MECHANIC
STORE
TRANSPORT
ADMIN
```

---

# 8. `vehicle_profiles`

Rather than forcing users to enter vehicle information every time:

```text
id
user_id
vehicle_type
brand
model
registration_number
created_at
```

### Why?

The user can register their vehicle once.

Then a breakdown request can simply select:

> My Honda Activa

This makes the process faster during an emergency.

---

# 9. `breakdown_requests`

This is the **central table**.

```text
id
user_id
vehicle_id
username
problem_description
latitude
longitude
location_text
status
created_at
updated_at
```

Example:

```text
Request #RQ1024

User: Rahul
Vehicle: Honda Activa
Problem: Bike not starting
Location: Kukatpally, Hyderabad
Status: Finding Mechanic
```

---

# 10. `mechanics`

```text
id
user_id
specialization
workshop_name
workshop_address
latitude
longitude
availability
rating
verified
created_at
```

---

# 11. `service_assignments`

Connects users and mechanics.

```text
id
request_id
mechanic_id
status
accepted_at
arrived_at
completed_at
```

---

# 12. `spare_part_stores`

```text
id
user_id
store_name
address
latitude
longitude
phone
verified
created_at
```

---

# 13. `spare_parts`

```text
id
store_id
name
vehicle_type
brand
price
stock_quantity
availability
```

---

# 14. `spare_part_orders`

```text
id
request_id
mechanic_id
store_id
part_id
quantity
price
status
delivery_required
created_at
```

---

# 15. `transport_providers`

```text
id
user_id
vehicle_type
vehicle_number
latitude
longitude
availability
verified
```

Vehicle types:

```text
BIKE
VAN
TOW_TRUCK
OTHER
```

---

# 16. `transport_requests`

```text
id
request_id
transport_provider_id
type
pickup_latitude
pickup_longitude
drop_latitude
drop_longitude
estimated_distance
estimated_cost
status
created_at
```

`type`:

```text
PART_DELIVERY
VEHICLE_TOWING
```

---

# 17. `service_updates`

Instead of putting every status/change into the main request table:

```text
id
request_id
updated_by
status
message
created_at
```

This gives you a complete service timeline.

Example:

```text
10:02 AM  Request created
10:03 AM  Mechanic assigned
10:11 AM  Mechanic on the way
10:25 AM  Mechanic arrived
10:30 AM  Diagnosis started
10:37 AM  Spare part required
10:45 AM  Part ordered
11:20 AM  Part delivered
11:50 AM  Repair completed
```

This is a **very useful feature for your demo**.

---

# 18. `ratings`

```text
id
request_id
user_id
provider_id
rating
review
created_at
```

---

# 19. `payments`

For the prototype, this can initially be a simulated payment/invoice system.

```text
id
request_id
user_id
amount
payment_status
payment_method
transaction_reference
created_at
```

---

# 20. API Structure

Base URL:

```text
/api/v1/
```

### Authentication

```text
POST /auth/register
POST /auth/login
POST /auth/logout
GET  /auth/me
```

### User

```text
GET  /users/profile
PATCH /users/profile
GET  /users/vehicles
POST /users/vehicles
```

### Breakdown

```text
POST /requests
GET /requests
GET /requests/:id
PATCH /requests/:id/cancel
```

### Mechanics

```text
GET   /mechanics/nearby
GET   /mechanics/requests
POST  /mechanics/requests/:id/accept
POST  /mechanics/requests/:id/reject
PATCH /mechanics/availability
PATCH /mechanics/location
PATCH /mechanics/service/:id/status
```

### Spare Parts

```text
GET   /stores/nearby
GET   /parts
GET   /parts/:id
POST  /parts/orders
GET   /parts/orders/:id
PATCH /parts/orders/:id/status
```

### Transport

```text
GET   /transport/nearby
POST  /transport/requests
GET   /transport/requests/:id
POST  /transport/requests/:id/accept
PATCH /transport/requests/:id/status
```

### Ratings

```text
POST /ratings
GET  /ratings/:providerId
```

### Admin

```text
GET   /admin/users
GET   /admin/providers
PATCH /admin/providers/:id/verify
PATCH /admin/users/:id/status
GET   /admin/requests
GET   /admin/statistics
```

---

# 21. Mechanic Matching

This is one of the project's main technical components.

Don't match purely by distance.

Use:

### Filtering

```text
Available?
    ↓
Correct vehicle type?
    ↓
Relevant specialization?
    ↓
Verified?
```

Then ranking:

```text
             ┌── Distance
             ├── Rating
             ├── Availability
Mechanic ────┤
Score        ├── Specialization
             └── Response history
```

Example:

```text
🔧 Mechanic A
1.2 km | ⭐4.8 | Available

🔧 Mechanic B
2.1 km | ⭐4.7 | Available

🔧 Mechanic C
3.4 km | ⭐4.9 | Busy
```

The system ranks the best available options.

---

# 22. User Flow

```text
OPEN WEBSITE
     ↓
LOGIN / REGISTER
     ↓
DASHBOARD
     ↓
REQUEST ASSISTANCE
     ↓
FETCH GPS
     ↓
SELECT VEHICLE
     ↓
ENTER PROBLEM
     ↓
SUBMIT REQUEST
     ↓
FIND NEARBY MECHANICS
     ↓
VIEW RANKED MECHANICS
     ↓
USER SELECTS MECHANIC
     ↓
MECHANIC ACCEPTS
     ↓
TRACK SERVICE
     ↓
DIAGNOSIS
```

Then:

```text
                 DIAGNOSIS
                     │
        ┌────────────┼────────────┐
        ↓            ↓            ↓
      REPAIR       PART          TOWING
      POSSIBLE    REQUIRED       REQUIRED
        ↓            ↓            ↓
     Repair      Find Store     Find Tow
        │            ↓            │
        │         Order Part      │
        │            ↓            │
        │       Part Delivery     │
        │            ↓            │
        └────────────┼────────────┘
                     ↓
               REPAIR COMPLETE
                     ↓
                  INVOICE
                     ↓
                   RATING
```

---

# 23. Mechanic Flow

```text
LOGIN
 ↓
DASHBOARD
 ↓
ONLINE
 ↓
Receive Request
 ↓
View:
• User
• Vehicle
• Problem
• Location
 ↓
Accept
 ↓
Navigate
 ↓
Arrive
 ↓
Diagnose
 ↓
Give Estimate
 ↓
Choose:
 ├── Repair
 ├── Spare Part
 └── Towing
```

---

# 24. Spare-Part Flow

```text
Mechanic
    ↓
Request Part
    ↓
Nearby Stores
    ↓
Check Stock
    ↓
Select Store
    ↓
Order
    ↓
User Approval
    ↓
Store Accepts
    ↓
Delivery Required?
    ↓
Transport Provider
    ↓
Part Delivered
    ↓
Mechanic Repairs
```

---

# 25. Towing Flow

```text
Mechanic
    ↓
Repair Impossible
    ↓
Request Vehicle Recovery
    ↓
Find Nearby Tow Providers
    ↓
Compare:
Distance
Availability
Rating
Price
    ↓
Select Provider
    ↓
Provider Accepts
    ↓
Vehicle Pickup
    ↓
Workshop
    ↓
Service Completed
```

---

# 26. Service State Machine

This should be enforced by the backend.

```text
CREATED
   ↓
FINDING_MECHANIC
   ↓
MECHANIC_ASSIGNED
   ↓
MECHANIC_ON_THE_WAY
   ↓
MECHANIC_ARRIVED
   ↓
DIAGNOSING
   │
   ├───────────────┐
   ↓               ↓
REPAIRING       PART_REQUIRED
   ↓               ↓
COMPLETED      PART_ORDERED
                   ↓
               PART_DELIVERED
                   ↓
               REPAIRING
                   ↓
                COMPLETED
```

Alternative:

```text
DIAGNOSING
     ↓
TOWING_REQUIRED
     ↓
TOWING
     ↓
WORKSHOP
     ↓
COMPLETED
```

---

# 27. Location Architecture

### User location

```text
Browser
   ↓
Geolocation API
   ↓
GPS Coordinates
   ↓
Frontend
   ↓
Backend
   ↓
breakdown_requests
```

### Mechanic location

```text
Mechanic Browser
       ↓
Geolocation API
       ↓
Current Coordinates
       ↓
Backend
       ↓
mechanics
```

Then:

```text
USER LOCATION
      ↕
DISTANCE CALCULATION
      ↕
MECHANIC LOCATION
```

---

# 28. Maps

The map should display:

```text
             🔧 Mechanic
                  📍

       🔧
        📍

             👤
             📍
            USER

        🏪 Store
          📍

       🚚 Transport
            📍
```

The user's current position becomes the center point.

---

# 29. Important Security Architecture

Do not allow the frontend to directly perform everything.

Use:

```text
React
  ↓
Express API
  ↓
Authorization
  ↓
Business Logic
  ↓
Supabase
```

The backend verifies:

* Is the user logged in?
* Does this request belong to them?
* Is this mechanic assigned?
* Can this store modify this order?
* Can this transport provider update this transport request?
* Is the provider verified?

Use role-based access control:

```text
USER       → User APIs
MECHANIC   → Mechanic APIs
STORE      → Store APIs
TRANSPORT  → Transport APIs
ADMIN      → Admin APIs
```

---

# 30. ₹0 Prototype Strategy

For the hackathon, don't try to integrate every commercial service.

### Use free/open-source options:

| Requirement   | Solution                  |
| ------------- | ------------------------- |
| Frontend      | React                     |
| Backend       | Node + Express            |
| Database      | Supabase Free             |
| Auth          | Supabase Auth             |
| GPS           | Browser Geolocation       |
| Map           | MapLibre                  |
| Map data      | OpenStreetMap/OpenFreeMap |
| Routing       | OSRM                      |
| Realtime      | Supabase Realtime         |
| Notifications | FCM                       |
| Code          | GitHub                    |
| API testing   | Postman                   |
| Payment       | Simulated for MVP         |

### Avoid initially:

❌ Paid SMS OTP
❌ Paid map APIs
❌ Paid hosting
❌ Real payment gateway
❌ WhatsApp API
❌ Real logistics integrations

These can be added later.

---

# 31. MVP Development Plan

## Phase 1: Foundation

**Goal:** Get the application running.

* Project setup
* React frontend
* Express backend
* Supabase setup
* Database
* Authentication
* Role system

---

## Phase 2: User Breakdown

Build:

* User dashboard
* Vehicle profile
* Request form
* Browser GPS
* Map
* Breakdown request API
* Request history

---

## Phase 3: Mechanic Matching

Build:

* Mechanic registration
* Verification
* Availability
* GPS location
* Nearby mechanic search
* Ranking algorithm
* Accept/reject
* Service assignment

---

## Phase 4: Service Lifecycle

Build:

* Mechanic tracking
* Service status
* Diagnosis
* Repair estimate
* Service timeline
* Completion

---

## Phase 5: Spare Parts

Build:

* Store registration
* Inventory
* Part search
* Stock checking
* Ordering
* User approval
* Delivery request

---

## Phase 6: Transportation

Build:

* Transport registration
* Availability
* Part delivery
* Vehicle towing
* Transport tracking
* Completion

---

## Phase 7: Admin

Build:

* Provider verification
* User management
* Request monitoring
* Statistics
* Complaints

---

## Phase 8: Realtime + Notifications

Add:

* Realtime service status
* Mechanic location updates
* FCM notifications
* Request alerts

---

## Phase 9: Polish

* Responsive design
* Error handling
* Loading states
* Empty states
* Form validation
* Security
* Testing
* Accessibility

---

# 32. What We Should NOT Build Yet

To prevent scope explosion:

### Don't start with:

* AI diagnosis
* IoT
* Insurance integration
* Real payment processing
* Complex pricing engine
* Voice assistant
* Automatic accident detection
* Multi-city logistics optimization

These are **future scope**, not MVP requirements.

---

# 33. Future AI Layer

Once the basic system works, AI can be added:

```text
User Problem
     ↓
AI Problem Classification
     ↓
Possible Category
     ↓
Mechanic Specialization
     ↓
Better Mechanic Matching
```

Example:

> "My car is making a clicking sound and won't start."

AI:

```text
Category:
Electrical / Battery

Recommended specialization:
Auto Electrical Mechanic
```

This is much more useful than adding an arbitrary chatbot just to put "AI" on the PPT.

---

# 34. Final Architecture

The entire project boils down to:

```text
                         👤 USER
                           │
                    Automatic GPS
                           │
                           ▼
                  🚨 BREAKDOWN REQUEST
                           │
                           ▼
                   🔎 SMART MATCHING
                           │
                           ▼
                       🔧 MECHANIC
                           │
                     ┌─────┼─────┐
                     ↓     ↓     ↓
                  REPAIR  PART  TOW
                    │      │     │
                    │      ↓     ↓
                    │    🏪    🚚
                    │   STORE  RECOVERY
                    │      │     │
                    │      └──┬──┘
                    │         ↓
                    └─────► REPAIR
                              │
                              ▼
                           INVOICE
                              │
                              ▼
                            ⭐ RATING
```

### The architectural backbone

**`breakdown_requests` → `service_assignments` → `service_updates`**

with optional branches to:

**`spare_part_orders`** and **`transport_requests`**.

That structure gives you a clean, scalable foundation while keeping the first working prototype manageable.
