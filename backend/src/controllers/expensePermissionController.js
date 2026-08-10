const { ExpensePermissionRequest, NewUser, Notification } = require('../models');
const { asyncHandler } = require('../middleware/errorHandler');
const { sendPushNotification } = require('../services/fcmService');
const { notifyUsers } = require('../services/notificationService');
const {
    MODULE_PERMISSIONS,
    normalizeModulePermission,
    hasInventoryAccess,
    hasExpensesAccess,
    mergePermission,
} = require('../utils/modulePermission');

// Helper to check if a user is allowed to approve module requests
const isModuleApprover = (user) => {
    if (!user) return false;
    const role = String(user.role || '').toUpperCase();
    return role === 'CEO';
};

const normalizeRequestedModule = (value) => {
    const normalized = String(value || '').toUpperCase();
    if (normalized === MODULE_PERMISSIONS.INVENTORY) return MODULE_PERMISSIONS.INVENTORY;
    return MODULE_PERMISSIONS.EXPENSES;
};


// Generate ticket code e.g. EPR-0001, EPR-0002...
const generateRequestCode = async () => {
    try {
        const count = await ExpensePermissionRequest.count();
        return `EPR-${String(count + 1).padStart(4, '0')}`;
    } catch {
        return `EPR-${Date.now()}`;
    }
};

// Check if current user has expense access or a pending/approved ticket
const checkPermissionStatus = asyncHandler(async (req, res) => {
    const user = req.user;
    const requestedModule = normalizeRequestedModule(req.query.module || req.body?.module);

    if (!user) {
        return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    const normalizedPermission = normalizeModulePermission(user.modulePermission, user.role);
    const hasRequestedModuleAccess = requestedModule === MODULE_PERMISSIONS.EXPENSES
        ? hasExpensesAccess(normalizedPermission, user.role)
        : hasInventoryAccess(normalizedPermission, user.role);

    // CEO has automatic access to both modules
    if (isModuleApprover(user)) {
        return res.status(200).json({
            success: true,
            hasAccess: true,
            isDefaultAccess: true,
            modulePermission: normalizedPermission,
            requestedModule,
            requestStatus: null,
            ticket: null
        });
    }

    if (hasRequestedModuleAccess) {
        return res.status(200).json({
            success: true,
            hasAccess: true,
            isDefaultAccess: false,
            modulePermission: normalizedPermission,
            requestedModule,
            requestStatus: null,
            ticket: null
        });
    }

    // Check DB for ticket
    const ticket = await ExpensePermissionRequest.findOne({
        where: {
            userId: user.id,
            requestedModule,
        },
        order: [['created_at', 'DESC']],
        include: [
            { model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'role'] }
        ]
    });

    if (ticket && ticket.status === 'APPROVED') {
        return res.status(200).json({
            success: true,
            hasAccess: true,
            isDefaultAccess: false,
            modulePermission: normalizedPermission,
            requestedModule,
            requestStatus: 'APPROVED',
            ticket
        });
    }

    return res.status(200).json({
        success: true,
        hasAccess: false,
        isDefaultAccess: false,
        modulePermission: normalizedPermission,
        requestedModule,
        requestStatus: ticket ? ticket.status : null,
        ticket: ticket || null
    });
});

// Raise a permission request ticket
const raisePermissionRequest = asyncHandler(async (req, res) => {
    const user = req.user;
    const { reason } = req.body;
    const requestedModule = normalizeRequestedModule(req.body?.module);

    if (!reason || !reason.trim()) {
        return res.status(400).json({ success: false, message: 'Reason for requesting access is required' });
    }

    if (isModuleApprover(user)) {
        return res.status(400).json({ success: false, message: 'CEO already has access to all modules.' });
    }

    const currentPermission = normalizeModulePermission(user.modulePermission, user.role);
    const alreadyHasAccess = requestedModule === MODULE_PERMISSIONS.EXPENSES
        ? hasExpensesAccess(currentPermission, user.role)
        : hasInventoryAccess(currentPermission, user.role);

    if (alreadyHasAccess) {
        return res.status(400).json({
            success: false,
            message: `You already have ${requestedModule.toLowerCase()} module access.`,
        });
    }

    // Check existing ticket
    const existingTicket = await ExpensePermissionRequest.findOne({
        where: {
            userId: user.id,
            requestedModule,
        },
        order: [['created_at', 'DESC']]
    });

    if (existingTicket && existingTicket.status === 'APPROVED') {
        return res.status(400).json({
            success: false,
            message: `You already have an approved ${requestedModule.toLowerCase()} access ticket.`,
        });
    }

    if (existingTicket && existingTicket.status === 'PENDING') {
        return res.status(400).json({
            success: false,
            message: `You already have a pending ${requestedModule.toLowerCase()} access request ticket. Please wait for CEO approval.`,
            ticket: existingTicket
        });
    }

    const requestCode = await generateRequestCode();

    const ticket = await ExpensePermissionRequest.create({
        requestCode,
        userId: user.id,
        reason: reason.trim(),
        requestedModule,
        status: 'PENDING'
    });

    // Find CEO users to notify
    const approvers = await NewUser.findAll({
        where: {
            isActive: true,
            role: 'CEO'
        },
        attributes: ['id', 'email', 'firstName', 'lastName', 'role', 'department']
    });

    const requesterName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username || user.email;
    const moduleLabel = requestedModule === MODULE_PERMISSIONS.EXPENSES ? 'Expenses' : 'Inventory';
    const title = `${moduleLabel} Access Permission Request`;
    const message = `${requesterName} (${user.role}, ${user.department || 'General'}) raised a ticket to access the ${moduleLabel} module. Reason: "${reason.trim()}"`;

    if (approvers.length > 0) {
        // Create in-app notifications
        await notifyUsers({
            users: approvers,
            type: `${moduleLabel} Access Request`,
            title,
            message,
            entityType: 'ExpensePermissionRequest',
            entityId: ticket.id,
            actorId: user.id
        });

        // Send Push Notifications
        const recipientUserIds = approvers.map(u => u.id);
        sendPushNotification({
            userIds: recipientUserIds,
            title,
            body: message,
            data: {
                type: 'EXPENSE_PERMISSION_REQUEST',
                entityType: 'ExpensePermissionRequest',
                entityId: String(ticket.id),
                requestedModule,
            }
        }).catch(err => console.error('Push notification failed for permission request:', err));
    }

    return res.status(201).json({
        success: true,
        message: `${moduleLabel} permission request ticket raised successfully. CEO has been notified.`,
        ticket
    });
});

// Fetch all tickets (for CEO)
const getAllPermissionTickets = asyncHandler(async (req, res) => {
    const user = req.user;

    if (!isModuleApprover(user)) {
        return res.status(403).json({ success: false, message: 'Access denied. Only CEO can view permission tickets.' });
    }

    const tickets = await ExpensePermissionRequest.findAll({
        include: [
            {
                model: NewUser,
                as: 'requester',
                attributes: ['id', 'firstName', 'lastName', 'username', 'email', 'role', 'department', 'profileImage']
            },
            {
                model: NewUser,
                as: 'approver',
                attributes: ['id', 'firstName', 'lastName', 'username', 'email', 'role', 'department']
            }
        ],
        order: [['created_at', 'DESC']]
    });

    return res.status(200).json({
        success: true,
        data: tickets
    });
});

// Approve a ticket
const approvePermissionTicket = asyncHandler(async (req, res) => {
    const user = req.user;
    const { id } = req.params;
    const { adminComments } = req.body;

    if (!isModuleApprover(user)) {
        return res.status(403).json({ success: false, message: 'Access denied. Only CEO can approve requests.' });
    }

    const ticket = await ExpensePermissionRequest.findByPk(id, {
        include: [{ model: NewUser, as: 'requester' }]
    });

    if (!ticket) {
        return res.status(404).json({ success: false, message: 'Permission ticket not found.' });
    }

    ticket.status = 'APPROVED';
    ticket.approvedBy = user.id;
    ticket.approvedAt = new Date();
    ticket.adminComments = adminComments || 'Approved';
    await ticket.save();

    const requester = ticket.requester;
    if (requester) {
        const nextPermission = mergePermission(
            requester.modulePermission,
            ticket.requestedModule,
            requester.role
        );
        await requester.update({ modulePermission: nextPermission });
    }

    const approverName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username;
    const moduleLabel = ticket.requestedModule === MODULE_PERMISSIONS.EXPENSES ? 'Expenses' : 'Inventory';
    const title = `${moduleLabel} Access Approved`;
    const message = `Your request to access the ${moduleLabel} module has been APPROVED by ${approverName} (${user.role}).`;

    // In-app notification to requester
    await Notification.create({
        recipientId: ticket.userId,
        actorId: user.id,
        type: 'Expense Access Approved',
        title,
        message,
        entityType: 'ExpensePermissionRequest',
        entityId: ticket.id,
        isRead: false
    });

    // Push notification
    sendPushNotification({
        userIds: [ticket.userId],
        title,
        body: message,
        data: {
            type: 'EXPENSE_PERMISSION_APPROVED',
            entityType: 'ExpensePermissionRequest',
            entityId: String(ticket.id),
            requestedModule: ticket.requestedModule,
        }
    }).catch(err => console.error('Push notification failed for permission approval:', err));

    return res.status(200).json({
        success: true,
        message: `${moduleLabel} access permission ticket approved successfully.`,
        ticket
    });
});

// Reject a ticket
const rejectPermissionTicket = asyncHandler(async (req, res) => {
    const user = req.user;
    const { id } = req.params;
    const { rejectionReason, adminComments } = req.body;

    if (!isModuleApprover(user)) {
        return res.status(403).json({ success: false, message: 'Access denied. Only CEO can reject requests.' });
    }

    const ticket = await ExpensePermissionRequest.findByPk(id, {
        include: [{ model: NewUser, as: 'requester' }]
    });

    if (!ticket) {
        return res.status(404).json({ success: false, message: 'Permission ticket not found.' });
    }

    ticket.status = 'REJECTED';
    ticket.approvedBy = user.id;
    ticket.approvedAt = new Date();
    ticket.rejectionReason = rejectionReason || adminComments || 'Rejected by management';
    ticket.adminComments = adminComments || rejectionReason || 'Rejected';
    await ticket.save();

    const rejecterName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username;
    const moduleLabel = ticket.requestedModule === MODULE_PERMISSIONS.EXPENSES ? 'Expenses' : 'Inventory';
    const title = `${moduleLabel} Access Request Rejected`;
    const message = `Your request to access the ${moduleLabel} module was REJECTED by ${rejecterName}. Reason: ${ticket.rejectionReason}`;

    // In-app notification to requester
    await Notification.create({
        recipientId: ticket.userId,
        actorId: user.id,
        type: 'Expense Access Rejected',
        title,
        message,
        entityType: 'ExpensePermissionRequest',
        entityId: ticket.id,
        isRead: false
    });

    // Push notification
    sendPushNotification({
        userIds: [ticket.userId],
        title,
        body: message,
        data: {
            type: 'EXPENSE_PERMISSION_REJECTED',
            entityType: 'ExpensePermissionRequest',
            entityId: String(ticket.id),
            requestedModule: ticket.requestedModule,
        }
    }).catch(err => console.error('Push notification failed for permission rejection:', err));

    return res.status(200).json({
        success: true,
        message: `${moduleLabel} access permission ticket rejected.`,
        ticket
    });
});

module.exports = {
    checkPermissionStatus,
    raisePermissionRequest,
    getAllPermissionTickets,
    approvePermissionTicket,
    rejectPermissionTicket,
    isModuleApprover
};
