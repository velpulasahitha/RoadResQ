import express from 'express';
import { getVehicles, addVehicle, deleteVehicle } from '../controllers/vehicle.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getVehicles);
router.post('/', addVehicle);
router.delete('/:id', deleteVehicle);
router.get('/vehicles', getVehicles);
router.post('/vehicles', addVehicle);
router.delete('/vehicles/:id', deleteVehicle);

export default router;
