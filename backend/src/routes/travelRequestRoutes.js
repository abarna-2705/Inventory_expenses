const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const { TravelRequest, AccommodationRequest, MakeMyTripAccountDetail, NewUser, Notification } = require('../models');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');
const { notifyFinanceStaff, notifyNextStep } = require('../utils/requestNotificationService');
const { STATUS, getInitialStatus, getNextStatus } = require('../utils/requestWorkflowService');
const { sendEmail } = require('../utils/emailService');
const { sendPushNotification } = require('../services/fcmService');

const travelRequestUploadDir = path.join(process.cwd(), 'uploads', 'TravelRequestImg');
if (!fs.existsSync(travelRequestUploadDir)) {
    fs.mkdirSync(travelRequestUploadDir, { recursive: true });
}

const travelRequestStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, travelRequestUploadDir),
    filename: (req, file, cb) => {
        const safeOriginal = String(file.originalname || 'ticket').replace(/\s+/g, '_');
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeOriginal}`);
    },
});

const travelRequestUpload = multer({
    storage: travelRequestStorage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
            return;
        }
        cb(new Error('Only JPG, PNG, WEBP, or PDF files are allowed'));
    },
});

const parseLineItemsFromBody = (lineItemsValue) => {
    if (Array.isArray(lineItemsValue)) return lineItemsValue;
    if (typeof lineItemsValue === 'string') {
        try {
            const parsed = JSON.parse(lineItemsValue);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

const mapUploadedTicketsToLineItems = (lineItems, files) => {
    const mappedLineItems = Array.isArray(lineItems) ? lineItems.map((item) => ({ ...item })) : [];
    const uploadedFiles = Array.isArray(files) ? files : [];

    for (const file of uploadedFiles) {
        const fieldName = String(file?.fieldname || '');
        const lineMatch = /^ticketDetails_(\d+)$/.exec(fieldName);
        const targetIndex = lineMatch ? Number(lineMatch[1]) : (fieldName === 'ticketDetails' ? 0 : -1);

        if (targetIndex >= 0 && mappedLineItems[targetIndex]) {
            mappedLineItems[targetIndex].ticketDetailsPath = `uploads/TravelRequestImg/${file.filename}`;
        }
    }

    return mappedLineItems;
};

const getMakeMyTripAvailableBalance = async (excludeRequest = null) => {
    const totalRecharge = Number(await MakeMyTripAccountDetail.sum('totalAmount') || 0);

    const travelWhere = {
        status: STATUS.APPROVED,
        isDeleted: { [Op.not]: true },
    };
    if (excludeRequest?.type === 'TravelRequest' && excludeRequest?.id) {
        travelWhere.id = { [Op.ne]: excludeRequest.id };
    }

    const accommodationWhere = {
        status: { [Op.in]: [STATUS.APPROVED, STATUS.CONFIRMED] },
        isDeleted: { [Op.not]: true },
    };
    if (excludeRequest?.type === 'AccommodationRequest' && excludeRequest?.id) {
        accommodationWhere.id = { [Op.ne]: excludeRequest.id };
    }

    const [travelSpentRaw, accommodationSpentRaw] = await Promise.all([
        TravelRequest.sum('totalAmount', { where: travelWhere }),
        AccommodationRequest.sum('totalAmount', { where: accommodationWhere }),
    ]);

    const spent = Number(travelSpentRaw || 0) + Number(accommodationSpentRaw || 0);
    return totalRecharge - spent;
};

// -- Helper: Generate unique TR number (TR-001, TR-002, etc.) that keeps increasing --
const generateTRNumber = async () => {
    try {
        const existingCodes = await TravelRequest.findAll({
            attributes: ['TRnumber'],
            where: {
                TRnumber: {
                    [Op.like]: 'TR-%',
                },
            },
            raw: true,
        });

        let maxSequence = 0;
        for (const entry of existingCodes) {
            const value = entry?.TRnumber;
            const match = /^TR-(\d+)$/.exec(String(value || ''));
            if (match) {
                const parsed = Number(match[1]);
                if (!Number.isNaN(parsed) && parsed > maxSequence) {
                    maxSequence = parsed;
                }
            }
        }

        let nextSequence = maxSequence + 1;
        let candidate = `TR-${String(nextSequence).padStart(3, '0')}`;
        // Handle rare race collisions by probing for the next free code.
        // eslint-disable-next-line no-constant-condition
        while (true) {
            const exists = await TravelRequest.findOne({
                where: { TRnumber: candidate },
                attributes: ['id'],
                raw: true,
            });
            if (!exists) return candidate;
            nextSequence += 1;
            candidate = `TR-${String(nextSequence).padStart(3, '0')}`;
        }
    } catch (error) {
        console.error('? Error generating request code:', error);
        const fallback = await TravelRequest.count();
        return `TR-${String(fallback + 1).padStart(3, '0')}`;
    }
};

// -- POST: Create / Submit Travel Request --
router.post(
    '/create',
    auth,
    travelRequestUpload.any(),
    asyncHandler(async (req, res) => {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        const {
            priority,
            tripPurpose,
            startDate,
            endDate,
            from,
            to,
            requiredDate,
            justification,
            specification,
            lineItems: rawLineItems,
            totalAmount,
        } = req.body;

        const lineItems = parseLineItemsFromBody(rawLineItems);
        const uploadedFiles = Array.isArray(req.files) ? req.files : [];
        const lineItemsWithTickets = mapUploadedTicketsToLineItems(lineItems, uploadedFiles);
        const ticketDetailsPath = lineItemsWithTickets.find((item) => item?.ticketDetailsPath)?.ticketDetailsPath || null;

        // -- Validate required fields --
        const errors = [];
        if (!tripPurpose) errors.push('Trip purpose is required');
        if (!startDate) errors.push('Start date is required');
        if (!endDate) errors.push('End date is required');
        if (!from) errors.push('From is required');
        if (!to) errors.push('To is required');
        if (!lineItemsWithTickets || !Array.isArray(lineItemsWithTickets) || lineItemsWithTickets.length === 0) {
            errors.push('At least one line item is required');
        }
        if (!totalAmount || parseFloat(totalAmount) <= 0) {
            errors.push('Total amount must be greater than 0');
        }

        if (errors.length > 0) {
            return res.status(400).json({ success: false, message: 'Validation failed', errors });
        }

        try {
            // Generate unique TR number
            const trNumber = await generateTRNumber();

            // Determine initial status based on user role & department
            const initialStatus = await getInitialStatus(req.user, 'Travel', {
                lineItems: lineItemsWithTickets,
                totalAmount,
            });


            // Create travel request record
            const travelRequest = await TravelRequest.create({
                TRnumber: trNumber,
                userId: req.user.id,
                department: req.user.department || 'General',
                priority: priority || 'Medium',
                tripPurpose,
                travelCity: null,
                startDate,
                endDate,
                from,
                to,
                requiredDate: requiredDate || null,
                justification: justification || null,
                specification: specification || null,
                ticketDetailsPath,
                lineItems: lineItemsWithTickets || [],
                totalAmount: parseFloat(totalAmount) || 0,
                status: initialStatus,
                managerApproval: null,
                financeApproval: null,
                ceoApproval: null,
                paymentCleared: null,
                approvalComments: null,
                returnComments: null,
                isDeleted: false,
            });

            console.log('? Travel request created:', {
                id: travelRequest.id,
                TRnumber: travelRequest.TRnumber,
                userId: travelRequest.userId,
                status: travelRequest.status,
            });

            const responseData = {
                success: true,
                message: 'Travel request submitted successfully',
                data: {
                    id: travelRequest.id,
                    TRnumber: travelRequest.TRnumber,
                    status: travelRequest.status,
                    totalAmount: travelRequest.totalAmount,
                    ticketDetailsPath: travelRequest.ticketDetailsPath,
                },
            };

            res.status(201).json(responseData);

            (async () => {
                try {
                    const creator = await NewUser.findByPk(req.user.id);
                    const category = travelRequest.tripPurpose || 'Travel';
                    notifyFinanceStaff(travelRequest, 'Travel Request', category, creator).catch((notifErr) => {
                        console.error('[Notification] Error triggering Travel Request notifications:', notifErr);
                    });
                    notifyNextStep(travelRequest, 'Travel Request', travelRequest.status).catch((notifErr) => {
                        console.error('[Notification] Error triggering Travel Request next-step notifications:', notifErr);
                    });
                } catch (notifErr) {
                    console.error('[Notification] Error preparing Travel Request notifications:', notifErr);
                }
            })();

            return;
        } catch (error) {
            console.error('? Error creating travel request:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to create travel request',
                error: error.message,
            });
        }
    })
);

// -- GET: Fetch all travel requests for current user --
router.get(
    '/my-requests',
    auth,
    asyncHandler(async (req, res) => {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        try {
            const requests = await TravelRequest.findAll({
                where: { userId: req.user.id, isDeleted: false },
                include: [
                    { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role'] },
                    { model: NewUser, as: 'rejecter', attributes: ['id', 'firstName', 'lastName'] },
                    { model: NewUser, as: 'returner', attributes: ['id', 'firstName', 'lastName'] }
                ],
                order: [['created_at', 'DESC']],
            });

            return res.status(200).json({
                success: true,
                data: requests,
            });
        } catch (error) {
            console.error('? Error fetching travel requests:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch travel requests',
                error: error.message,
            });
        }
    })
);

// -- GET: Fetch all travel requests (Admin/Manager view) --
router.get(
    '/all',
    auth,
    asyncHandler(async (req, res) => {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        try {
            const role = (req.user.role || '').toUpperCase();
            const dept = (req.user.department || '').toLowerCase();
            const isAccounts = dept === 'accounts' || dept === 'finance';
            const isCeo = role === 'CEO';

            // CEO sees ALL records (including soft-deleted); others only see non-deleted
            let where = isCeo ? {} : { isDeleted: false };

            if (role === 'CEO' || role === 'ADMIN' || isAccounts) {
                // See all
            } else if (role === 'MANAGER') {
                // See own department
                where.department = req.user.department || 'General';
            } else {
                // Regular staff should only see their own requests (though they usually use /my-requests)
                where.userId = req.user.id;
            }

            const requests = await TravelRequest.findAll({
                where,
                include: [
                    { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'] },
                    { model: NewUser, as: 'rejecter', attributes: ['id', 'firstName', 'lastName'] },
                    { model: NewUser, as: 'returner', attributes: ['id', 'firstName', 'lastName'] }
                ],
                order: [['created_at', 'DESC']],
            });

            return res.status(200).json({
                success: true,
                data: requests,
            });
        } catch (error) {
            console.error('? Error fetching all travel requests:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch travel requests',
                error: error.message,
            });
        }
    })
);

// -- GET: Fetch single travel request by ID --
router.get(
    '/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false },
                include: [
                    { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'] },
                    { model: NewUser, as: 'rejecter', attributes: ['id', 'firstName', 'lastName'] },
                    { model: NewUser, as: 'returner', attributes: ['id', 'firstName', 'lastName'] }
                ],
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Travel request not found' });
            }

            return res.status(200).json({
                success: true,
                data: request,
            });
        } catch (error) {
            console.error('? Error fetching travel request:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch travel request',
                error: error.message,
            });
        }
    })
);

// -- PUT: Update travel request --
router.put(
    '/update/:id',
    auth,
    travelRequestUpload.any(),
    asyncHandler(async (req, res) => {
        const { id } = req.params;

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false }
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Travel request not found' });
            }

            // Restrict update based on status
            // CEO-rejected/returned requests can be updated by Finance for price revision
            const isFinance = (req.user.department || '').toLowerCase() === 'accounts' || (req.user.department || '').toLowerCase() === 'finance';
            const forbiddenStatuses = isFinance ? ['approved', 'confirmed'] : ['approved', 'confirmed', 'rejected'];

            if (forbiddenStatuses.includes(request.status)) {
                return res.status(403).json({
                    success: false,
                    message: `Request cannot be updated because it is already ${request.status.replace('_', ' ')}`
                });
            }

            // Update fields
            const body = req.body || {};
            const hasOwn = (key) => Object.prototype.hasOwnProperty.call(body, key);
            const uploadedFiles = Array.isArray(req.files) ? req.files : [];
            const updatedFields = {};
            const allowedFields = ['priority', 'tripPurpose', 'startDate', 'endDate','from','to', 'requiredDate', 'justification', 'specification', 'lineItems', 'totalAmount'];

            for (const field of allowedFields) {
                if (hasOwn(field)) {
                    updatedFields[field] = body[field];
                }
            }

            if (hasOwn('lineItems')) {
                updatedFields.lineItems = parseLineItemsFromBody(body.lineItems);
            }

            if (uploadedFiles.length > 0) {
                const currentLineItems = hasOwn('lineItems')
                    ? updatedFields.lineItems
                    : parseLineItemsFromBody(request.lineItems);
                const lineItemsWithTickets = mapUploadedTicketsToLineItems(currentLineItems, uploadedFiles);
                updatedFields.lineItems = lineItemsWithTickets;
                updatedFields.ticketDetailsPath = lineItemsWithTickets.find((item) => item?.ticketDetailsPath)?.ticketDetailsPath || null;
            }

            // Transition status if updated by Finance after rejection/return
            if (isFinance && (request.status === STATUS.REJECTED || request.status === STATUS.RETURNED)) {
                updatedFields.status = STATUS.PENDING_CEO;

                // Fetch requester for email
                const requester = await NewUser.findByPk(request.userId);

                // Notify requester
                try {
                    const message = `Your Travel Request ${request.TRnumber} has been updated by Finance and is back for CEO approval.`;
                    await Notification.create({
                        recipientId: request.userId,
                        actorId: req.user.id,
                        type: 'Travel Request',
                        title: 'Request Updated & Resubmitted',
                        message,
                        entityType: 'TravelRequest',
                        entityId: request.id,
                        metadata: { status: request.status },
                        isRead: false
                    });

                    if (requester?.email) {
                        await sendEmail({
                            to: requester.email,
                            subject: `Travel Request Resubmitted - ${request.TRnumber}`,
                            html: `
                                <h3>Travel Request Resubmitted</h3>
                                <p>Hello ${requester.firstName},</p>
                                <p>Your Travel Request <b>${request.TRnumber}</b> has been updated by the Finance department and has been resubmitted for CEO approval.</p>
                                <p>You will be notified once the CEO reviews it.</p>
                                <p>Regards,<br/>Inventory System</p>
                            `
                        });
                    }
                } catch (notifErr) {
                    console.error('Notification/Email error after Finance update:', notifErr);
                }
            }

            await request.update(updatedFields);

            console.log('? Travel request updated:', {
                id: request.id,
                TRnumber: request.TRnumber,
            });

            return res.status(200).json({
                success: true,
                message: 'Travel request updated successfully',
                data: request,
            });
        } catch (error) {
            console.error('? Error updating travel request:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to update travel request',
                error: error.message,
            });
        }
    })
);

// -- POST: Approve Travel Request --
router.post(
    '/approve/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Travel request not found' });
            }

            const nextStatus = await getNextStatus(request.status, req.user, 'APPROVE', 'Travel', request);

            if (nextStatus === request.status) {
                return res.status(403).json({ success: false, message: 'You do not have permission to approve this request in its current state' });
            }

            const updateData = { status: nextStatus };

            // Store approval details
            const role = (req.user.role || '').toUpperCase();
            const dept = (req.user.department || '').toLowerCase();
            const isFinanceDept = dept === 'accounts' || dept === 'finance';

            if (role === 'MANAGER' && !isFinanceDept) {
                updateData.managerApproval = { approvedBy: req.user.id, approverName: `${req.user.firstName} ${req.user.lastName}`, reason, date: new Date() };
            } else if (role === 'CEO') {
                updateData.ceoApproval = { approvedBy: req.user.id, approverName: `${req.user.firstName} ${req.user.lastName}`, reason, date: new Date() };
            } else if (isFinanceDept) {
                updateData.financeApproval = { approvedBy: req.user.id, approverName: `${req.user.firstName} ${req.user.lastName}`, reason, date: new Date() };
            }

            await request.update(updateData);

            // Notifications
            try {
                const creator = request.requester;
                const message = `Your Travel Request ${request.TRnumber} has been approved by ${req.user.firstName} ${req.user.lastName} and moved to ${nextStatus.replace('_', ' ')}.`;

                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'Travel Request Approved',
                    message,
                    entityType: 'TravelRequest',
                    entityId: request.id,
                    isRead: false
                });

                if (creator?.email) {
                    await sendEmail({
                        to: creator.email,
                        subject: `Travel Request Approved - ${request.TRnumber}`,
                        html: `<p>${message}</p><p>Reason: ${reason || 'N/A'}</p>`
                    });
                }
                // Notify next person
                await notifyNextStep(request, 'Travel Request', nextStatus);
            } catch (err) {
                console.error('Notification error:', err);
            }

            return res.status(200).json({ success: true, message: 'Request approved successfully', data: request });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error approving request', error: error.message });
        }
    })
);

// -- POST: Price Check Travel Request (Update by Finance) --
router.post(
    '/price-check/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { lineItems, totalAmount, reason, startDate, endDate, from, to } = req.body;

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Travel request not found' });
            }

            if (request.status !== 'price_checking') {
                return res.status(400).json({ success: false, message: 'Request is not in Price Checking stage' });
            }

            const dept = (req.user.department || '').toLowerCase();
            const isFinance = dept === 'accounts' || dept === 'finance';
            if (!isFinance && req.user.role !== 'ADMIN') {
                return res.status(403).json({ success: false, message: 'Only Finance Department can perform price check' });
            }

            // Save original data snapshot if not already saved
            if (!request.originalData) {
                request.originalData = {
                    lineItems: request.lineItems,
                    totalAmount: request.totalAmount,
                    startDate: request.startDate,
                    endDate: request.endDate,
                    from: request.from,
                    to: request.to
                };
            }

            const nextStatus = await getNextStatus(request.status, req.user, 'PRICE_CHECK', 'Travel', request);

            const updateData = {
                status: nextStatus,
                lineItems: lineItems || request.lineItems,
                totalAmount: totalAmount || request.totalAmount,
                startDate: startDate || request.startDate,
                endDate: endDate || request.endDate,
                from: from || request.from,
                to: to || request.to,
                financeApproval: {
                    checkedBy: req.user.id,
                    approverName: `${req.user.firstName} ${req.user.lastName}`,
                    reason: reason || 'Price checked and updated',
                    date: new Date(),
                    originalTotal: request.originalData.totalAmount,
                    updatedTotal: totalAmount || request.totalAmount
                }
            };

            await request.update(updateData);

            // Notify next step
            try {
                await notifyNextStep(request, 'Travel Request', nextStatus);
            } catch (err) { console.error('Notification error:', err); }

            // Notify requester that their request has progressed
            try {
                const financeActorName = `${req.user.firstName} ${req.user.lastName}`;
                const requesterMsg = `Your Travel Request ${request.TRnumber} has been reviewed by Finance (${financeActorName}) and is now in status: ${nextStatus.replace(/_/g, ' ')}.`;

                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'Price Check Review Completed',
                    message: requesterMsg,
                    isRead: false
                });

                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Travel Request Price Checked - ${request.TRnumber}`,
                        html: `
                            <h3>Travel Request Updated</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Travel Request <b>${request.TRnumber}</b> has been reviewed and price-checked by Finance (<b>${financeActorName}</b>).</p>
                            <p>It has been advanced to status <b>${nextStatus.replace(/_/g, ' ')}</b>.</p>
                            <p>Regards,<br/>Inventory System</p>
                        `
                    });
                }
            } catch (err) { console.error('Requester notification error:', err); }

            return res.status(200).json({ success: true, message: 'Price check completed and moved to CEO', data: request });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error in price check', error: error.message });
        }
    })
);

// -- POST: Reject Travel Request --
router.post(
    '/reject/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;

        if (!reason) return res.status(400).json({ success: false, message: 'Reason for rejection is required' });

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) return res.status(404).json({ success: false, message: 'Travel request not found' });

            const actorName = `${req.user.firstName} ${req.user.lastName}`;
            const isCeoAction = request.status === 'pending_ceo' && req.user.role === 'CEO';

            if (isCeoAction) {
                // CEO rejection → status becomes REJECTED, but Finance can still update for revision
                await request.update({
                    status: STATUS.REJECTED,
                    approvalComments: reason,
                    rejected_by: req.user.id,
                    rejected_at: new Date(),
                    rejected_comments: reason
                });

                // Notify requester of CEO rejection
                const requesterMsg = `Your Travel Request ${request.TRnumber} was reviewed by the CEO (${actorName}) and sent back for price revision. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'CEO Sent Back for Revision',
                    message: requesterMsg,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Travel Request Sent Back for Revision - ${request.TRnumber}`,
                        html: `
                            <h3>Travel Request Sent Back for Revision</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Travel Request <b>${request.TRnumber}</b> was reviewed by the CEO (<b>${actorName}</b>) and sent back to the Finance team for price revision.</p>
                            <p><b>CEO Comments:</b> ${reason}</p>
                            <p>Finance will review and resubmit it. You will be notified of further updates.</p>
                            <p>Regards,<br/>Inventory System</p>
                        `
                    });
                }

                // Notify Finance staff to re-check
                try { await notifyNextStep(request, 'Travel Request', STATUS.PRICE_CHECKING); }
                catch (err) { console.error('Finance notification error:', err); }

                return res.status(200).json({ success: true, message: 'Request sent back to Finance for revision' });
            } else {
                // Manager / Admin rejection → final rejected status
                await request.update({
                    status: STATUS.REJECTED,
                    approvalComments: reason,
                    rejected_by: req.user.id,
                    rejected_at: new Date(),
                    rejected_comments: reason
                });

                const message = `Your Travel Request ${request.TRnumber} has been rejected by ${actorName}. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'Request Rejected',
                    message,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Travel Request Rejected - ${request.TRnumber}`,
                        html: `
                            <h3>Travel Request Rejected</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Travel Request <b>${request.TRnumber}</b> has been rejected by <b>${actorName}</b>.</p>
                            <p><b>Reason:</b> ${reason}</p>
                            <p>Regards,<br/>Inventory System</p>
                        `
                    });
                }

                return res.status(200).json({ success: true, message: 'Request rejected' });
            }
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error rejecting request', error: error.message });
        }
    })
);

// -- POST: Return Travel Request --
router.post(
    '/return/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;

        if (!reason) return res.status(400).json({ success: false, message: 'Reason for return is required' });

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) return res.status(404).json({ success: false, message: 'Travel request not found' });

            const actorName = `${req.user.firstName} ${req.user.lastName}`;
            const isCeoAction = request.status === 'pending_ceo' && req.user.role === 'CEO';

            if (isCeoAction) {
                // CEO return → status becomes RETURNED, but Finance can still update for revision
                await request.update({
                    status: STATUS.RETURNED,
                    approvalComments: reason,
                    returned_by: req.user.id,
                    returned_at: new Date(),
                    return_comments: reason
                });

                // Notify requester of CEO return
                const requesterMsg = `Your Travel Request ${request.TRnumber} was returned by the CEO (${actorName}) for price revision. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'CEO Returned for Revision',
                    message: requesterMsg,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Travel Request Returned for Revision - ${request.TRnumber}`,
                        html: `
                            <h3>Travel Request Returned for Revision</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Travel Request <b>${request.TRnumber}</b> was returned by the CEO (<b>${actorName}</b>) to the Finance team for price revision.</p>
                            <p><b>CEO Comments:</b> ${reason}</p>
                            <p>Finance will review and resubmit it. You will be notified of further updates.</p>
                            <p>Regards,<br/>Inventory System</p>
                        `
                    });
                }

                // Notify Finance staff to re-check
                try { await notifyNextStep(request, 'Travel Request', STATUS.PRICE_CHECKING); }
                catch (err) { console.error('Finance notification error:', err); }

                return res.status(200).json({ success: true, message: 'Request returned to Finance for revision' });
            } else {
                // Manager / Admin return → standard returned status
                await request.update({
                    status: STATUS.RETURNED,
                    returnComments: reason,
                    returned_by: req.user.id,
                    returned_at: new Date(),
                    return_comments: reason
                });

                const message = `Your Travel Request ${request.TRnumber} has been returned for clarification by ${actorName}. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'Request Returned',
                    message,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Travel Request Returned - ${request.TRnumber}`,
                        html: `
                            <h3>Travel Request Returned</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Travel Request <b>${request.TRnumber}</b> has been returned for clarification by <b>${actorName}</b>.</p>
                            <p><b>Reason:</b> ${reason}</p>
                            <p>Please update the request and resubmit.</p>
                            <p>Regards,<br/>Inventory System</p>
                        `
                    });
                }

                return res.status(200).json({ success: true, message: 'Request returned to creator' });
            }
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error returning request', error: error.message });
        }
    })
);

// -- POST: Send Ticket (Final Step) --
router.post(
    '/send-ticket/:id',
    auth,
    travelRequestUpload.array('ticketFile', 10),
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { description, lineItemIndex, lineItemMapping, updatedAmounts } = req.body;

        if (!req.files || req.files.length === 0) return res.status(400).json({ success: false, message: 'Ticket file is compulsory' });
        if (!description) return res.status(400).json({ success: false, message: 'Description is compulsory' });

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) return res.status(404).json({ success: false, message: 'Travel request not found' });

            let lineItems = [];
            try {
                lineItems = typeof request.lineItems === 'string' ? JSON.parse(request.lineItems) : (request.lineItems || []);
            } catch (e) {
                lineItems = [];
            }

            // --- Multi-Ticket & Amount Handling ---
            let latestTicketPath = '';
            const mapping = lineItemMapping ? (typeof lineItemMapping === 'string' ? JSON.parse(lineItemMapping) : lineItemMapping) : null;
            const amounts = updatedAmounts ? (typeof updatedAmounts === 'string' ? JSON.parse(updatedAmounts) : updatedAmounts) : {};

            // Update individual line item amounts if provided
            Object.keys(amounts).forEach(idx => {
                if (lineItems[idx]) {
                    // Store original amount if not already stored
                    if (lineItems[idx].originalAmount === undefined) {
                        lineItems[idx].originalAmount = lineItems[idx].amount;
                    }
                    lineItems[idx].amount = parseFloat(amounts[idx]) || lineItems[idx].amount;
                }
            });

            if (mapping) {
                // Bulk upload from bottom section
                Object.keys(mapping).forEach(fileIdx => {
                    const targetIdx = mapping[fileIdx];
                    if (req.files[fileIdx] && lineItems[targetIdx]) {
                        const path = `uploads/TravelRequestImg/${req.files[fileIdx].filename}`;
                        lineItems[targetIdx].ticketDetailsPath = path;
                        lineItems[targetIdx].ticketDescription = description;
                        latestTicketPath = path;
                    }
                });
            } else if (lineItemIndex !== undefined && lineItems[lineItemIndex]) {
                // Single specific set upload
                const path = req.files.map(f => `uploads/TravelRequestImg/${f.filename}`).join(',');
                lineItems[lineItemIndex].ticketDetailsPath = path;
                lineItems[lineItemIndex].ticketDescription = description;
                latestTicketPath = path;
            } else {
                // Fallback / Global upload
                latestTicketPath = req.files.map(f => `uploads/TravelRequestImg/${f.filename}`).join(',');
            }

            // Recalculate Total Amount based on potentially updated line items
            const newTotalAmount = lineItems.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);

            const financeApproval = {
                ...(request.financeApproval || {}),
                approvedBy: request.financeApproval?.approvedBy || req.user.id,
                approverName: request.financeApproval?.approverName || `${req.user.firstName} ${req.user.lastName}`,
                date: request.financeApproval?.date || new Date(),
                ticketBookedAt: new Date(),
                reason: request.financeApproval?.reason || 'Ticket(s) and final amounts being updated'
            };

            // Only mark as fully APPROVED if all line items have tickets (or if it's a legacy one-ticket upload)
            const allHaveTickets = Array.isArray(lineItems) && lineItems.every(item => !!item.ticketDetailsPath);
            const newStatus = allHaveTickets ? STATUS.APPROVED : request.status;

            if (allHaveTickets) {
                const availableBalance = await getMakeMyTripAvailableBalance({ type: 'TravelRequest', id: request.id });
                const shortfall = Math.max(0, newTotalAmount - availableBalance);

                if (shortfall > 0) {
                    const message = `Your MakeMyTrip account balance is insufficient for this booking. Required: Rs.${Math.ceil(newTotalAmount).toLocaleString('en-IN')}, Available: Rs.${Math.max(0, availableBalance).toLocaleString('en-IN')}, Shortfall: Rs.${Math.ceil(shortfall).toLocaleString('en-IN')}. Please recharge MakeMyTrip and add the recharge entry in MakeMyTrip Details.`;

                    await Notification.create({
                        recipientId: req.user.id,
                        actorId: req.user.id,
                        type: 'MakeMyTrip Wallet',
                        title: 'Recharge Required Before Ticket Booking',
                        message,
                        entityType: 'TravelRequest',
                        entityId: request.id,
                        isRead: false,
                    });

                    return res.status(400).json({
                        success: false,
                        message,
                        code: 'MMT_INSUFFICIENT_BALANCE',
                        data: {
                            requiredAmount: Number(newTotalAmount || 0),
                            availableBalance: Number(availableBalance || 0),
                            shortfall: Number(shortfall || 0),
                            requestId: request.id,
                            requestCode: request.TRnumber,
                        },
                    });
                }
            }

            await request.update({
                status: newStatus,
                totalAmount: newTotalAmount,
                ticketDetailsPath: latestTicketPath,
                ticketDescription: description,
                lineItems: lineItems,
                financeApproval
            });

            // Notifications & Email to Requester
            try {
                const message = `A travel ticket for request ${request.TRnumber} has been uploaded! ${allHaveTickets ? 'The request is now fully Approved.' : 'Pending more tickets.'}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'Ticket Uploaded',
                    message,
                    isRead: false
                });

                if (request.requester && request.requester.email) {

                    await sendEmail({
                        to: request.requester.email,
                        subject: `Travel Ticket Uploaded - ${request.TRnumber}`,
                        html: `
                            <h3>Travel Ticket Information</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>One or more travel tickets have been uploaded for your request <b>${request.TRnumber}</b>.</p>
                            <p><b>Description:</b> ${description}</p>
                            <p><b>Status:</b> ${newStatus.replace('_', ' ')}</p>
                            <p>Regards,<br/>Finance Department</p>
                        `,
                        attachments: req.files.map(f => ({
                            filename: f.originalname,
                            path: path.join(process.cwd(), f.path)
                        })),
                    });
                }
            } catch (err) {
                console.error('❌ Notification/Email block error:', err);
            }

            return res.status(200).json({ success: true, message: 'Ticket uploaded successfully', data: request });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error sending ticket', error: error.message });
        }
    })
);

router.post(
    '/cancel/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;

        const request = await TravelRequest.findOne({
            where: { id },
            include: [{ model: NewUser, as: 'requester' }]
        });

        if (!request) {
            return res.status(404).json({ success: false, message: 'Travel request not found' });
        }

        // Only the creator can cancel their own request
        if (request.userId !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only cancel your own request' });
        }

        if (['approved', 'rejected', 'cancelled'].includes(request.status)) {
            return res.status(409).json({ success: false, message: `Request is already ${request.status} and cannot be cancelled` });
        }

        if (!reason || !reason.trim()) {
            return res.status(400).json({ success: false, message: 'Cancellation reason is required' });
        }

        await request.update({
            status: 'cancelled',
            cancelReason: reason.trim(),
            cancelledBy: req.user.id,
            cancelledAt: new Date(),
        });

        // ── Determine notification recipients based on who cancelled ──
        try {
            const actorRole = (req.user.role || '').toUpperCase();
            const actorDept = (req.user.department || '').toLowerCase();
            const actorName = `${req.user.firstName} ${req.user.lastName}`;
            const isAccountsDept = actorDept === 'accounts' || actorDept === 'finance';
            const isCeoOrAdmin = actorRole === 'CEO' || actorRole === 'ADMIN';
            const isManager = actorRole === 'MANAGER';

            let recipients = [];

            if (isCeoOrAdmin) {
                // Admin/CEO cancelled their own request → notify CEO(s) + Accounts department
                const ceoAndAccounts = await NewUser.findAll({
                    where: {
                        isActive: true,
                        [Op.or]: [
                            { role: 'CEO' },
                            { department: { [Op.iLike]: '%accounts%' } },
                            { department: { [Op.iLike]: '%finance%' } },
                        ],
                    },
                });
                recipients = ceoAndAccounts.filter((u) => u.id !== req.user.id);
            } else if (isManager && isAccountsDept) {
                // Accounts Manager cancelled → notify Accounts department staff + CEO
                const accountsAndCeo = await NewUser.findAll({
                    where: {
                        isActive: true,
                        [Op.or]: [
                            { department: { [Op.iLike]: '%accounts%' } },
                            { department: { [Op.iLike]: '%finance%' } },
                            { role: 'CEO' },
                        ],
                    },
                });
                recipients = accountsAndCeo.filter((u) => u.id !== req.user.id);
            } else {
                // Regular staff (or any other manager) cancelled their own request
                // → notify their department Manager + Accounts department + CEO
                const deptManagersAccountsCeo = await NewUser.findAll({
                    where: {
                        isActive: true,
                        [Op.or]: [
                            { role: 'MANAGER', department: { [Op.iLike]: `%${req.user.department || ''}%` } },
                            { department: { [Op.iLike]: '%accounts%' } },
                            { department: { [Op.iLike]: '%finance%' } },
                            { role: 'CEO' },
                        ],
                    },
                });
                recipients = deptManagersAccountsCeo.filter((u) => u.id !== req.user.id);
            }

            // De-duplicate by id
            const uniqueRecipients = Array.from(new Map(recipients.map((u) => [u.id, u])).values());

            const message = `Travel Request ${request.requestCode || request.id} has been cancelled by ${actorName}. Reason: ${reason.trim()}`;

            for (const recipient of uniqueRecipients) {
                await Notification.create({
                    recipientId: recipient.id,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: 'Request Cancelled',
                    message,
                    entityType: 'TravelRequest',
                    entityId: request.id,
                    metadata: { status: 'cancelled' },
                    isRead: false,
                });

                if (recipient.email) {
                    await sendEmail({
                        to: recipient.email,
                        subject: `Travel Request Cancelled - ${request.requestCode || request.id}`,
                        html: `<h3>Travel Request Cancelled</h3><p>Hi ${recipient.firstName || 'User'},</p><p>Travel Request <b>${request.requestCode || request.id}</b> has been cancelled by <b>${actorName}</b>.</p><p><b>Reason:</b> ${reason.trim()}</p>`,
                    });
                }
            }

            // FCM Push for all recipients
            const cancelPushIds = uniqueRecipients.map(u => u.id).filter(Boolean);
            if (cancelPushIds.length > 0) {
                sendPushNotification({
                    userIds: cancelPushIds,
                    title: '🚫 Travel Request Cancelled',
                    body: message,
                    data: { type: 'TRAVEL_REQUEST_CANCELLED', entityType: 'TravelRequest', entityId: String(request.id), requestId: String(request.id), requestCode: String(request.requestCode || '') }
                }).catch(err => console.error('[FCM] Cancel push error:', err.message));
            }
        } catch (err) {
            console.error('Cancellation notification error:', err);
        }

        res.json({ success: true, message: 'Request cancelled successfully', data: { request } });
    })
);

// -- DELETE: Soft-delete travel request --
router.delete(
    '/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;

        if (!req.user || !req.user.id) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        try {
            const request = await TravelRequest.findOne({
                where: { id, isDeleted: false },
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Travel request not found' });
            }

            const role = String(req.user.role || '').toUpperCase();
            const department = String(req.user.department || '').toLowerCase();
            const isAccountsTeam = department === 'accounts' || department === 'finance';
            const canDeleteByRole = role === 'CEO' || role === 'ADMIN' || (isAccountsTeam && (role === 'MANAGER' || role === 'STAFF'));
            const isOwner = Number(request.userId) === Number(req.user.id);

            if (!canDeleteByRole && !isOwner) {
                return res.status(403).json({ success: false, message: 'You do not have permission to delete this request' });
            }

            const isCeo = role === 'CEO';
            const reason = req.body?.reason || req.query?.reason || null;
            const actorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim();

            if (isCeo) {
                // Notify soft-deleted owner before permanent delete
                const deleteOwner = await NewUser.findByPk(request.userId);
                if (deleteOwner) {
                    await Notification.create({
                        recipientId: deleteOwner.id,
                        actorId: req.user.id,
                        type: 'Travel Request',
                        title: '❌ Travel Request Permanently Deleted',
                        message: `Your Travel Request ${request.TRnumber || request.id} has been permanently deleted by ${actorName}.`,
                        entityType: 'TravelRequest',
                        entityId: request.id,
                        metadata: { status: 'deleted' },
                        isRead: false,
                    }).catch(() => {});
                    sendPushNotification({
                        userIds: [deleteOwner.id],
                        title: '❌ Travel Request Deleted',
                        body: `Your Travel Request ${request.TRnumber || request.id} has been permanently deleted by ${actorName}.`,
                        data: { type: 'TRAVEL_REQUEST_DELETED', requestId: String(request.id) }
                    }).catch(err => console.error('[FCM] Delete push error:', err.message));
                }
                await request.destroy();
                return res.status(200).json({
                    success: true,
                    message: 'Travel request permanently deleted',
                });
            }

            await request.update({
                isDeleted: true,
                deletedBy: req.user.id,
                deletedAt: new Date(),
                deletedReason: reason,
            });
1
            // Notify CEO(s) and Finance about soft delete
            try {
                const notifyOnDelete = await NewUser.findAll({
                    where: { isActive: true, [Op.or]: [{ role: 'CEO' }, { department: { [Op.iLike]: '%finance%' } }, { department: { [Op.iLike]: '%accounts%' } }] }
                });
                const filteredDelete = notifyOnDelete.filter(u => u.id !== req.user.id);
                const deleteMsg = `Travel Request ${request.TRnumber || request.id} has been deleted by ${actorName}.`;
                await Promise.all(filteredDelete.map(u => Notification.create({
                    recipientId: u.id,
                    actorId: req.user.id,
                    type: 'Travel Request',
                    title: '❌ Travel Request Deleted',
                    message: deleteMsg,
                    entityType: 'TravelRequest',
                    entityId: request.id,
                    metadata: { status: 'deleted' },
                    isRead: false,
                }).catch(() => {})));
                const deletePushIds = filteredDelete.map(u => u.id).filter(Boolean);
                if (deletePushIds.length > 0) {
                    sendPushNotification({
                        userIds: deletePushIds,
                        title: '❌ Travel Request Deleted',
                        body: deleteMsg,
                        data: { type: 'TRAVEL_REQUEST_DELETED', requestId: String(request.id) }
                    }).catch(err => console.error('[FCM] Delete push error:', err.message));
                }
            } catch (notifErr) {
                console.error('[FCM] Delete notification error:', notifErr.message);
            }

            return res.status(200).json({
                success: true,
                message: 'Travel request deleted successfully',
            });
        } catch (error) {
            console.error('? Error deleting travel request:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to delete travel request',
                error: error.message,
            });
        }
    })
);



module.exports = router;