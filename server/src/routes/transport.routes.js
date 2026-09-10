import express from 'express';
import {
  getTransportProfile,
  updateTransportProfile,
  updateAgentLocation,
  createTowingRequest,
  createMechanicTransferRequest,
  createSparePartDeliveryRequest,
  getTransportRequests,
  getRequestTransport,
  acceptTransportRequest,
  updateTransportStatus
} from '../controllers/transport.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

// Profile & Live Location (TRANSPORT role)
router.get('/profile', requireRole('TRANSPORT'), getTransportProfile);
router.post('/profile', requireRole('TRANSPORT'), updateTransportProfile);
router.put('/profile', requireRole('TRANSPORT'), updateTransportProfile);
router.patch('/profile', requireRole('TRANSPORT'), updateTransportProfile);
router.patch('/location', requireRole('TRANSPORT'), updateAgentLocation);
router.patch('/availability', requireRole('TRANSPORT'), updateTransportProfile);

// Transport Requests Feed & Actions (TRANSPORT role)
router.get('/requests', requireRole('TRANSPORT'), getTransportRequests);
router.post('/requests/:id/accept', requireRole('TRANSPORT'), acceptTransportRequest);
router.patch('/requests/:id/accept', requireRole('TRANSPORT'), acceptTransportRequest);
router.patch('/requests/:id/status', requireRole('TRANSPORT'), updateTransportStatus);

// Specific breakdown request transport details (Authenticated users participating)
router.get('/requests/breakdown/:requestId', getRequestTransport);

// Request creation endpoints
router.post('/towing', requireRole('MECHANIC'), createTowingRequest);
router.post('/mechanic-transfer', requireRole('MECHANIC'), createMechanicTransferRequest);
router.post('/spare-part-delivery', createSparePartDeliveryRequest);

export default router;
