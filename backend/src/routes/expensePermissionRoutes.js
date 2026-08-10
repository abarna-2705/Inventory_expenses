const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const {
    checkPermissionStatus,
    raisePermissionRequest,
    getAllPermissionTickets,
    approvePermissionTicket,
    rejectPermissionTicket
} = require('../controllers/expensePermissionController');

router.get('/status', auth, checkPermissionStatus);
router.post('/request', auth, raisePermissionRequest);
router.get('/tickets', auth, getAllPermissionTickets);
router.put('/tickets/:id/approve', auth, approvePermissionTicket);
router.put('/tickets/:id/reject', auth, rejectPermissionTicket);

module.exports = router;
