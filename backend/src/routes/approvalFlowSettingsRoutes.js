const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, authorize } = require('../middleware/auth');
const {
  getApprovalFlowSettings,
  getApprovalFlowSetting,
  updateApprovalFlowSetting,
  MODULES,
} = require('../services/approvalFlowSettingsService');

const router = express.Router();

router.get(
  '/',
  auth,
  asyncHandler(async (req, res) => {
    const settings = await getApprovalFlowSettings();
    res.status(200).json({ success: true, data: settings });
  })
);

router.get(
  '/:module',
  auth,
  authorize('CEO', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const { module } = req.params;
    if (!MODULES.includes(module)) {
      return res.status(400).json({ success: false, message: 'Unsupported module' });
    }

    const setting = await getApprovalFlowSetting(module);
    res.status(200).json({ success: true, data: setting });
  })
);

router.put(
  '/:module',
  auth,
  authorize('CEO', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const { module } = req.params;
    if (!MODULES.includes(module)) {
      return res.status(400).json({ success: false, message: 'Unsupported module' });
    }

    const { ceoApprovalEnabled, ceoAmountThreshold } = req.body;
    const setting = await updateApprovalFlowSetting(module, {
      ceoApprovalEnabled,
      ceoAmountThreshold,
    }, req.user.id);

    res.status(200).json({ success: true, data: setting });
  })
);

module.exports = router;
