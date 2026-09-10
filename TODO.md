# ROADRESQ - MVP Development Roadmap & TODO

## 📌 Project Overview
- **Goal:** Smart Roadside Assistance & Vehicle Recovery Prototype (4-Day MVP)
- **Tech Stack:** React (Frontend) + Node.js/Express (Backend) + Supabase (PostgreSQL, Auth, Realtime) + MapLibre/OSM + Geolocation API

---

## 📋 Task Checklist

### Phase 1: Foundation & Setup
- [x] Initialize project monorepo/folder structure (`client`, `server`, `database`)
- [x] Initialize Express backend server with modular architecture & error handling
- [x] Initialize React frontend application (Vite + React Router + Design System)
- [x] Configure Supabase client on backend & frontend with environment variables
- [x] Initialize user profiles and role synchronization table in Supabase
- [x] Implement multi-role authentication & protected routing (`USER`, `MECHANIC`, `STORE`, `TRANSPORT`, `ADMIN`)
- [ ] Apply full database schema migrations to Supabase (`vehicle_profiles`, `breakdown_requests`, `mechanics`, `service_assignments`, `spare_part_stores`, `spare_parts`, `spare_part_orders`, `transport_providers`, `transport_requests`, `service_updates`, `ratings`, `payments`)
- [ ] Seed initial test data (sample mechanics, stores, parts, transport providers)

### Phase 2: Authentication & Role-Based Access Control (RBAC)
- [ ] Supabase Auth integration (Sign Up, Sign In, Sign Out, Session recovery)
- [ ] User profile creation & sync with `public.users` (`USER`, `MECHANIC`, `STORE`, `TRANSPORT`, `ADMIN`)
- [ ] Express JWT auth middleware & role verification guards
- [ ] Frontend protected routes based on user roles

### Phase 3: Vehicle Profiles & Breakdown Request (with GPS)
- [x] Create Supabase database schema for `vehicle_profiles` & `breakdown_requests` with RLS policies
- [x] Vehicle profile CRUD (User can save/view/delete vehicles: Bike, Car, SUV, etc.)
- [x] Browser Geolocation API integration (automatic GPS detection, no manual lat/long)
- [x] Reverse-geocoding integration (GPS coordinates to readable address via OSM/Nominatim)
- [x] Human-readable location presentation across all portals (User, Mechanic, Store, Transport) with fallback to "Location available" and raw GPS preserved internally
- [x] Breakdown request creation form & submission API (`POST /api/v1/requests`)
- [x] User request history & active request view (`GET /api/v1/requests`, `GET /api/v1/requests/:id`)
- [x] User Dashboard fix: Resilient `Promise.allSettled` fetching on user auth change and complete null-safety guards on `problem_description`, `location_text`, and `status`
- [x] Breakdown request cancellation API (`PATCH /api/v1/requests/:id/cancel`)

### Phase 4: Mechanic Matching & Assignment
- [x] Create database tables for `mechanics`, `service_assignments`, and `service_updates` with RLS policies
- [x] Seed realistic demo mechanics with varied locations, specializations, and availability
- [x] Mechanic profile setup & update (`GET/PUT /api/v1/mechanics/profile`)
- [x] Mechanic availability toggle (`PATCH /api/v1/mechanics/availability`)
- [x] Mechanic GPS location update (`PATCH /api/v1/mechanics/location`)
- [x] Multi-factor nearby mechanic search & ranking algorithm (Distance + Rating + Specialization + Availability + Vehicle match)
- [x] User UI displaying ranked recommended mechanics with key metrics (distance, ETA, verified badge)
- [x] User mechanic selection & service assignment API (`POST /api/v1/requests/:id/assign`)
- [x] Mechanic dashboard with incoming request notifications, Accept & Decline actions (`POST /api/v1/mechanics/requests/:id/accept`, `reject`)
- [x] Customer & vehicle details resolution on Mechanic Dashboard (Customer username/name, vehicle type/brand/model/reg, problem description, location, status, creation time, request ID with RLS & relational joins)
- [x] Live service timeline (`service_updates`) and status synchronization (`FINDING_MECHANIC` -> `MECHANIC_ASSIGNED` -> `ACCEPTED`)

### Phase 5: Service Lifecycle & State Machine
- [x] Backend state machine controller & transition validator (`MECHANIC_ASSIGNED` -> `MECHANIC_ON_THE_WAY` -> `MECHANIC_ARRIVED` -> `DIAGNOSING` -> `REPAIRING` / `PART_REQUIRED` / `TOWING_REQUIRED` -> `COMPLETED`)
- [x] Human-readable reverse geocoding (OpenStreetMap Nominatim cached service) ensuring mechanics see readable street addresses instead of raw coordinates
- [x] Mechanic service lifecycle controls on dashboard (Start Journey, Mark Arrived, Start Diagnosis, Repair Possible / Spare Part Required / Towing Required, Complete Service)
- [x] Diagnostic Repair Estimate widget & API (`PATCH /api/v1/mechanics/requests/:id/estimate`) with labor, parts, notes, and timeline logging
- [x] Vehicle owner Diagnostic Repair Estimate card (`RequestDetails.jsx`)
- [x] Strict state machine transition validation & unauthorized mechanic prevention (`PATCH /api/v1/mechanics/requests/:id/status`, `/service/:id/status`)
- [x] Service updates timeline logging with timestamps and descriptive status messages (`service_updates`)
- [x] Visual progress indicator / stepper on Vehicle Owner Request Details page (`RequestDetails.jsx`)
- [x] Service timeline display with auto-refresh mechanism for vehicle owner (`GET /api/v1/requests/:id/timeline`, `updates`)

### Phase 6: Spare Parts & Transport Agent Network Ecosystem
- [x] Spare-part store registration & inventory catalog management (`spare_part_stores`, `spare_parts`, `StoreDashboard.jsx`)
- [x] Dedicated `store_inventory` multi-store relational architecture allowing independent stock counts, unit pricing, and availability per store without product duplication
- [x] Store Inventory Dashboard: Real-time inventory metrics (Total, In Stock, Low Stock, Out of Stock), catalog search & filtering, "Add Part to Inventory" modal, "Edit Stock & Price" modal, availability toggle, and item removal (`GET/POST/PATCH/DELETE /api/v1/spare-parts/inventory`)
- [x] Intelligent Store Suggestion Ranking Engine: Real-time multi-factor scoring (Stock Sufficiency + Haversine Proximity + Price Competitiveness + Verified Status) with recommendation badges (`"Best match"`, `"Nearest"`, `"Lowest price"`, `"Insufficient stock"`)
- [x] Mechanic Store Discovery UI: Dynamic product & SKU search, interactive quantity counters (auto-recalculating stock sufficiency and totals), real-time stock availability indicators, non-selectable state with warnings for insufficient stock, and order confirmation review (`MechanicDashboard.jsx`)
- [x] Server-Side Stock Integrity: Atomic stock decrement on order placement, negative stock prevention, and HTTP 400 rejection for over-ordering (`POST /api/v1/spare-parts/orders`)
- [x] Mechanic part search & catalog discovery by vehicle type & category (`GET /api/v1/spare-parts`)
- [x] Dynamic store discovery & distance calculation API (`GET /api/v1/spare-parts/stores/available?part_name=...&quantity=...&latitude=...&longitude=...`)
- [x] Store order management with strict store isolation (`GET /api/v1/spare-parts/orders` scoped strictly by `store_id`)
- [x] Store order detailed view: Mechanic details (name, workshop, contact, readable address), item specs (name, quantity, SKU, unit price, total price), and delivery addresses
- [x] Store order lifecycle: Store Accept (`ACCEPTED`) and Dispatch-with-Transport modal creating live courier delivery task (`POST /api/v1/spare-parts/orders/:id/dispatch`)
- [x] Store order lifecycle status progression (`ORDERED` -> `ACCEPTED` -> `DISPATCHED` -> `DELIVERED`) with service timeline milestone logging
- [x] Real-time part order visibility on Mechanic Dashboard and Vehicle Owner Request view with resume repair capability on `PART_DELIVERED`
- [x] Multi-capability Transport Agent profile configuration (`SPARE_PART_DELIVERY`, `MECHANIC_TRANSFER`, `VEHICLE_TOWING`) with online availability & destination route matching
- [x] Live GPS coordinate updates via browser Geolocation API (`PATCH /api/v1/transport/location`)
- [x] Multi-factor transport matching & ranking algorithm (Capability check + Proximity score + Direction bonus + Rating + Completed trips)
- [x] Atomic transport request acceptance flow preventing race conditions (`POST /api/v1/transport/requests/:id/accept` with HTTP 409 Conflict handling)
- [x] Auto-generation of `SPARE_PART_DELIVERY` transport requests on part order dispatch (`POST /api/v1/transport/spare-part-delivery`)
- [x] Transport Agent available jobs feed: Rich job cards displaying Product Name × Quantity, Order ID, Store Pickup Address, Destination Address, and Estimated Earnings
- [x] On-demand `MECHANIC_TRANSFER` transport requests (`POST /api/v1/transport/mechanic-transfer`)
- [x] Vehicle recovery & towing requests (`POST /api/v1/transport/towing`)
- [x] Multi-lifecycle transport state machine transitions (`ACCEPTED` -> `ARRIVING_PICKUP` -> `PICKED_UP` -> `IN_TRANSIT` -> `DELIVERED` / `TOWING` -> `WORKSHOP`)
- [x] Integration with `service_updates` timeline and seamless transition back to garage repair (`WORKSHOP` -> `REPAIRING` -> `COMPLETED`)
- [x] Responsive Transport Dashboard (`TransportDashboard.jsx`) with live GPS capture, capabilities selector, route preference, categorized request feeds, and progressive lifecycle action buttons
- [x] Comprehensive automated E2E integration verification covering inventory management, store suggestions, stock decrement, over-order prevention, store dispatch, transport delivery, and mechanic completion

### Phase 7: Completion, Invoicing & Ratings
- [ ] Service summary & simulated payment/invoice generation
- [ ] User rating and review submission for mechanics/providers
- [ ] Update mechanic average rating & stats

### Phase 8: Admin Dashboard
- [ ] Admin provider verification (Mechanics, Stores, Transport Providers)
- [ ] User and provider management (block/unblock, view status)
- [ ] Platform activity overview & key metrics

### Phase 9: Testing, Polish & Demo Flow Verification
- [ ] End-to-end demo flow testing: Owner Request (GPS) -> Mechanic Match -> Accept -> Diagnose -> Part/Tow -> Complete -> Invoice -> Rating
- [ ] Responsive UI/UX polish (dark mode/glassmorphism aesthetics, loading states, error boundaries)
- [ ] Final demo preparation
