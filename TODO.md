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
- [x] Breakdown request creation form & submission API (`POST /api/v1/requests`)
- [x] User request history & active request view (`GET /api/v1/requests`, `GET /api/v1/requests/:id`)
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
- [x] Backend state machine controller & transition validator (`MECHANIC_ASSIGNED` -> `MECHANIC_ON_THE_WAY` -> `MECHANIC_ARRIVED` -> `DIAGNOSING` -> `REPAIRING` / `TOWING_REQUIRED` -> `COMPLETED`)
- [x] Mechanic service lifecycle controls on dashboard (Start Journey, Mark Arrived, Start Diagnosis, Start Repair / Towing Required, Complete Service)
- [x] Strict state machine transition validation & unauthorized mechanic prevention (`PATCH /api/v1/mechanics/requests/:id/status`, `/service/:id/status`)
- [x] Service updates timeline logging with timestamps and descriptive status messages (`service_updates`)
- [x] Visual progress indicator / stepper on Vehicle Owner Request Details page (`RequestDetails.jsx`)
- [x] Service timeline display with auto-refresh mechanism for vehicle owner (`GET /api/v1/requests/:id/timeline`, `updates`)

### Phase 6: Spare Parts Ecosystem
- [ ] Spare-part store registration & inventory catalog management
- [ ] Mechanic part search by vehicle type & category
- [ ] Part order placement & customer approval flow
- [ ] Store order management (Accept, Prepare, Ready for Pickup/Delivery)

### Phase 7: Transportation & Vehicle Towing
- [ ] Transport provider registration (Vehicle Type: Tow Truck, Van, Delivery Bike)
- [ ] Mechanic / User recovery request when repair is impossible on-site
- [ ] Towing request matching & provider acceptance flow
- [ ] Towing status updates (Pickup -> En Route -> Delivered to Workshop)

### Phase 8: Completion, Invoicing & Ratings
- [ ] Service summary & simulated payment/invoice generation
- [ ] User rating and review submission for mechanics/providers
- [ ] Update mechanic average rating & stats

### Phase 9: Admin Dashboard
- [ ] Admin provider verification (Mechanics, Stores, Transport Providers)
- [ ] User and provider management (block/unblock, view status)
- [ ] Platform activity overview & key metrics

### Phase 10: Testing, Polish & Demo Flow Verification
- [ ] End-to-end demo flow testing: Owner Request (GPS) -> Mechanic Match -> Accept -> Diagnose -> Part/Tow -> Complete -> Invoice -> Rating
- [ ] Responsive UI/UX polish (dark mode/glassmorphism aesthetics, loading states, error boundaries)
- [ ] Final demo preparation
