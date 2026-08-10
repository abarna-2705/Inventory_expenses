const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { authOrSupplierAuth } = require('../middleware/auth');
const { saveFcmToken, removeFcmToken } = require('../services/fcmService');

const router = express.Router();

/**
 * Register FCM device token
 */
// routes/fcmRoutes.js
router.post('/register', authOrSupplierAuth, asyncHandler(async (req, res) => {
  const { token, platform = 'web', app } = req.body;
  if (!token) return res.status(400).json({ success: false, message: 'FCM Token is required' });

  const userId = req.user?.id || null;
  const supplierId = req.supplier?.id || null;
  const appName = app || (supplierId ? 'ninjasuppliers' : 'invexpenses');

  await saveFcmToken({ userId, supplierId, token, platform, app: appName });
  res.json({ success: true, message: 'FCM Token registered successfully' });
}));

/**
 * Unregister FCM device token
 */
router.post('/unregister', authOrSupplierAuth, asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (token) {
    await removeFcmToken(token);
  }
  res.json({ success: true, message: 'FCM Token unregistered successfully' });
}));

module.exports = router;