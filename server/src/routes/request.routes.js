import express from 'express';
import {
  createRequest,
  getRequests,
  getRequestById,
  assignMechanic,
  getRequestTimeline,
  cancelRequest
} from '../controllers/request.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

router.post('/', createRequest);
router.get('/', getRequests);
router.get('/:id', getRequestById);
router.post('/:id/assign', assignMechanic);
router.post('/:id/match', assignMechanic);
router.get('/:id/timeline', getRequestTimeline);
router.get('/:id/updates', getRequestTimeline);
router.patch('/:id/cancel', cancelRequest);

export default router;
