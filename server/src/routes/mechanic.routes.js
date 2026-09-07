import express from 'express';
import {
  getNearbyMechanics,
  getMechanicProfile,
  updateMechanicProfile,
  updateAvailability,
  updateLocation,
  getMechanicRequests,
  acceptRequest,
  rejectRequest,
  updateServiceStatus,
  saveServiceEstimate
} from '../controllers/mechanic.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

// 1. Public or authenticated nearby search
router.get('/nearby', authenticate, getNearbyMechanics);

// 2. Mechanic Profile Management (Protected for MECHANIC role)
router.get('/profile', authenticate, requireRole('MECHANIC'), getMechanicProfile);
router.put('/profile', authenticate, requireRole('MECHANIC'), updateMechanicProfile);
router.patch('/profile', authenticate, requireRole('MECHANIC'), updateMechanicProfile);
router.patch('/availability', authenticate, requireRole('MECHANIC'), updateAvailability);
router.patch('/location', authenticate, requireRole('MECHANIC'), updateLocation);

// 3. Mechanic Incoming Requests & Lifecycle Actions
router.get('/requests', authenticate, requireRole('MECHANIC'), getMechanicRequests);
router.post('/requests/:id/accept', authenticate, requireRole('MECHANIC'), acceptRequest);
router.post('/requests/:id/reject', authenticate, requireRole('MECHANIC'), rejectRequest);
router.patch('/requests/:id/status', authenticate, requireRole('MECHANIC'), updateServiceStatus);
router.patch('/service/:id/status', authenticate, requireRole('MECHANIC'), updateServiceStatus);
router.patch('/requests/:id/estimate', authenticate, requireRole('MECHANIC'), saveServiceEstimate);
router.patch('/service/:id/estimate', authenticate, requireRole('MECHANIC'), saveServiceEstimate);

export default router;
