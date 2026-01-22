// backend/routes/dashboard.routes.js
import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { getDashboard } from '../controllers/dashboardController.js';

const router = express.Router();

/**
 * @route   GET /api/dashboard
 * @desc    Get authenticated user's dashboard overview (balances, stats, etc.)
 * @access  Private
 */
router.get('/', protect, getDashboard);

/**
 * @route   GET /api/dashboard/quick-stats
 * @desc    Get minimal quick stats (for mobile/fast loading) - Optional
 * @access  Private
 */
// router.get('/quick-stats', protect, getQuickStats); // ← you can add later

export default router;
