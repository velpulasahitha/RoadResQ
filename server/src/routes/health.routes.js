import express from 'express';
import { supabase } from '../config/supabase.js';

const router = express.Router();

router.get('/health', async (req, res) => {
  let dbStatus = 'UNKNOWN';
  try {
    const { error } = await supabase.from('users').select('id').limit(1);
    dbStatus = error ? `ERROR: ${error.message}` : 'CONNECTED';
  } catch (err) {
    dbStatus = `FAILED: ${err.message}`;
  }

  res.status(200).json({
    success: true,
    service: 'ROADRESQ API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    status: 'ONLINE',
    database: dbStatus
  });
});

export default router;
