import express from 'express';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';
import vehicleRoutes from './vehicle.routes.js';
import requestRoutes from './request.routes.js';
import mechanicRoutes from './mechanic.routes.js';
import sparePartRoutes from './sparePart.routes.js';
import transportRoutes from './transport.routes.js';

const router = express.Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', vehicleRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/requests', requestRoutes);
router.use('/mechanic', mechanicRoutes);
router.use('/mechanics', mechanicRoutes);
router.use('/spare-parts', sparePartRoutes);
router.use('/transport', transportRoutes);

export default router;
