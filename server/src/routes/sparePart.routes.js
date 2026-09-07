import express from 'express';
import {
  getSpareParts,
  getStores,
  getAvailableStoresForPart,
  getStoreProfile,
  updateStoreProfile,
  createPartOrder,
  getStoreOrders,
  getRequestPartOrders,
  updateOrderStatus
} from '../controllers/sparePart.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

// Public / Authenticated catalog & store discovery
router.get('/', getSpareParts);
router.get('/stores', getStores);
router.get('/stores/available', getAvailableStoresForPart);
router.get('/requests/:requestId/orders', getRequestPartOrders);

// Store Profile (STORE role)
router.get('/store/profile', requireRole('STORE'), getStoreProfile);
router.put('/store/profile', requireRole('STORE'), updateStoreProfile);
router.patch('/store/profile', requireRole('STORE'), updateStoreProfile);

// Store Orders Management (STORE role)
router.get('/orders', requireRole('STORE'), getStoreOrders);
router.patch('/orders/:id/status', requireRole('STORE'), updateOrderStatus);

// Mechanic Order Placement (MECHANIC role)
router.post('/orders', requireRole('MECHANIC'), createPartOrder);

export default router;
