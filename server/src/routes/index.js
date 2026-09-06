import express from 'express';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';
import vehicleRoutes from './vehicle.routes.js';
import requestRoutes from './request.routes.js';
import mechanicRoutes from './mechanic.routes.js';

const router = express.Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', vehicleRoutes);
router.use('/requests', requestRoutes);
router.use('/mechanics', mechanicRoutes);

export default router;
