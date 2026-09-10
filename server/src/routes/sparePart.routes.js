import express from 'express';
import {
  getSpareParts,
  createSparePart,
  getStores,
  getAvailableStoresForPart,
  getStoreProfile,
  updateStoreProfile,
  getStoreInventory,
  addStoreInventoryItem,
  updateStoreInventoryItem,
  deleteStoreInventoryItem,
  createPartOrder,
  getStoreOrders,
  getRequestPartOrders,
  updateOrderStatus,
  dispatchStoreOrder
} from '../controllers/sparePart.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

// Public / Authenticated catalog & store discovery
router.get('/', getSpareParts);
router.post('/', requireRole('STORE'), createSparePart);
router.get('/stores', getStores);
router.get('/stores/available', getAvailableStoresForPart);
router.get('/requests/:requestId/orders', getRequestPartOrders);

// Store Inventory Management (STORE role)
router.get('/inventory', requireRole('STORE'), getStoreInventory);
router.post('/inventory', requireRole('STORE'), addStoreInventoryItem);
router.patch('/inventory/:id', requireRole('STORE'), updateStoreInventoryItem);
router.delete('/inventory/:id', requireRole('STORE'), deleteStoreInventoryItem);

// Store Profile (STORE role)
router.get('/profile', requireRole('STORE'), getStoreProfile);
router.post('/profile', requireRole('STORE'), updateStoreProfile);
router.put('/profile', requireRole('STORE'), updateStoreProfile);
router.patch('/profile', requireRole('STORE'), updateStoreProfile);
router.get('/store/profile', requireRole('STORE'), getStoreProfile);
router.post('/store/profile', requireRole('STORE'), updateStoreProfile);
router.put('/store/profile', requireRole('STORE'), updateStoreProfile);
router.patch('/store/profile', requireRole('STORE'), updateStoreProfile);

// Store Orders Management (STORE role)
router.get('/orders', requireRole('STORE'), getStoreOrders);
router.patch('/orders/:id/status', requireRole('STORE'), updateOrderStatus);
router.post('/orders/:id/dispatch', requireRole('STORE'), dispatchStoreOrder);

// Mechanic Order Placement (MECHANIC role)
router.post('/orders', requireRole('MECHANIC'), createPartOrder);

export default router;

