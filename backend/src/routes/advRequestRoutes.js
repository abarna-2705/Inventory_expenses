const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { AdvanceRequest, NewUser, Notification } = require('../models');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');
const { notifyFinanceStaff, notifyNextStep } = require('../utils/requestNotificationService');
const { STATUS, getInitialStatus, getNextStatus } = require('../utils/requestWorkflowService');
const { sendEmail } = require('../utils/emailService');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const advPaymentUploadDir = path.join(process.cwd(), 'uploads', 'AdvReqPayment');
if (!fs.existsSync(advPaymentUploadDir)) {
    fs.mkdirSync(advPaymentUploadDir, { recursive: true });
}

const advPaymentStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, advPaymentUploadDir),
    filename: (req, file, cb) => {
        const safeOriginal = String(file.originalname || 'payment').replace(/\s+/g, '_');
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeOriginal}`);
    },
});

const advPaymentUpload = multer({
    storage: advPaymentStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

const parsePurposeLinesFromBody = (purposeLinesValue) => {
	if (Array.isArray(purposeLinesValue)) return purposeLinesValue;
	if (typeof purposeLinesValue === 'string') {
		try {
			const parsed = JSON.parse(purposeLinesValue);
			return Array.isArray(parsed) ? parsed : [];
		} catch {
			return [];
		}
	}
	return [];
};

const generateAdvanceRequestCode = async () => {
	try {
		const existingCodes = await AdvanceRequest.findAll({
			attributes: ['requestCode'],
			where: {
				requestCode: {
					[Op.like]: 'ADV-%',
				},
			},
			raw: true,
		});

		let maxSequence = 0;
		for (const entry of existingCodes) {
			const value = entry?.requestCode;
			const match = /^ADV-(\d+)$/.exec(String(value || ''));
			if (match) {
				const parsed = Number(match[1]);
				if (!Number.isNaN(parsed) && parsed > maxSequence) {
					maxSequence = parsed;
				}
			}
		}

		let nextSequence = maxSequence + 1;
		let candidate = `ADV-${String(nextSequence).padStart(3, '0')}`;
		// eslint-disable-next-line no-constant-condition
		while (true) {
			const exists = await AdvanceRequest.findOne({
				where: { requestCode: candidate },
				attributes: ['id'],
				raw: true,
			});
			if (!exists) return candidate;
			nextSequence += 1;
			candidate = `ADV-${String(nextSequence).padStart(3, '0')}`;
		}
	} catch (error) {
		console.error('? Error generating advance request code:', error);
		const fallback = await AdvanceRequest.count();
		return `ADV-${String(fallback + 1).padStart(3, '0')}`;
	}
};

// Status resolution is now handled by requestWorkflowService
// const resolveInitialStatus = (user) => { ... }

// -- POST: Create / Submit Advance Request --
router.post(
	'/create',
	auth,
	asyncHandler(async (req, res) => {
		if (!req.user || !req.user.id) {
			return res.status(401).json({ success: false, message: 'Not authenticated' });
		}

		const {
			priority,
			tripPurpose,
			location,
			startDate,
			endDate,
			requiredDate,
			justification,
			purposeLines: rawPurposeLines,
			totalAmount,
			isExtension,
			originalStartDate,
			originalEndDate,
			originalRequestCode,
			originalAmount,
			originalPaymentImage,
			paymentHistory,
		} = req.body;

		const purposeLines = parsePurposeLinesFromBody(rawPurposeLines);

		const errors = [];
		if (!tripPurpose) errors.push('Trip purpose is required');
		if (!location) errors.push('Location is required');
		if (!startDate) errors.push('Start date is required');
		if (!endDate) errors.push('End date is required');
		if (!purposeLines || !Array.isArray(purposeLines) || purposeLines.length === 0) {
			errors.push('At least one purpose line is required');
		}
		if (!totalAmount || parseFloat(totalAmount) <= 0) {
			errors.push('Total amount must be greater than 0');
		}

		if (errors.length > 0) {
			return res.status(400).json({ success: false, message: 'Validation failed', errors });
		}

		try {
			const requestCode = await generateAdvanceRequestCode();

			const advanceRequest = await AdvanceRequest.create({
				requestCode,
				userId: req.user.id,
				department: req.user.department || 'General',
				priority: priority || 'Medium',
				tripPurpose,
				location,
				startDate,
				endDate,
				requiredDate: requiredDate || null,
				justification: justification || null,
				purposeLines: purposeLines || [],
				totalAmount: parseFloat(totalAmount) || 0,
				status: getInitialStatus(req.user, 'Advance'),
				managerApproval: null,
				financeApproval: null,
				ceoApproval: null,
				paymentCleared: null,
				approvalComments: null,
				returnComments: null,
				isDeleted: false,
				isExtension: isExtension || false,
				originalStartDate: originalStartDate || null,
				originalEndDate: originalEndDate || null,
				originalRequestCode: originalRequestCode || null,
				originalAmount: originalAmount || null,
				originalPaymentImage: originalPaymentImage || null,
				paymentHistory: paymentHistory || null,
			});
			
			// Send notifications (Non-blocking background task)
			const creator = await NewUser.findByPk(req.user.id);
			const category = advanceRequest.tripPurpose || 'Trip Advance';
			
			// Fire and forget, but catch errors internally
			notifyFinanceStaff(advanceRequest, 'Advance Request', category, creator).catch(e => console.error('BG Notif Error:', e));
			notifyNextStep(advanceRequest, 'Advance Request', advanceRequest.status, req.user).catch(e => console.error('BG Notif Error:', e));

			return res.status(201).json({
				success: true,
				message: 'Advance request submitted successfully',
				data: {
					id: advanceRequest.id,
					requestCode: advanceRequest.requestCode,
					status: advanceRequest.status,
					totalAmount: advanceRequest.totalAmount,
				},
			});
		} catch (error) {
			console.error('? Error creating advance request:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to create advance request',
				error: error.message,
			});
		}
	})
);

// -- GET: Fetch all advance requests for current user --
router.get(
	'/my-requests',
	auth,
	asyncHandler(async (req, res) => {
		if (!req.user || !req.user.id) {
			return res.status(401).json({ success: false, message: 'Not authenticated' });
		}

		try {
			const requests = await AdvanceRequest.findAll({
				where: { userId: req.user.id, isDeleted: false },
				include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role'] }],
				order: [['created_at', 'DESC']],
			});

			return res.status(200).json({ success: true, data: requests });
		} catch (error) {
			console.error('? Error fetching advance requests:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to fetch advance requests',
				error: error.message,
			});
		}
	})
);

// -- GET: Fetch all advance requests (Admin/Manager view) --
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

			let where = { isDeleted: false };

			if (role === 'CEO' || role === 'ADMIN' || isAccounts) {
				// See all
			} else if (role === 'MANAGER') {
				// See own department
				where.department = req.user.department || 'General';
			} else {
				// Regular staff should only see their own requests
				where.userId = req.user.id;
			}

			const requests = await AdvanceRequest.findAll({
				where,
				include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'] }],
				order: [['created_at', 'DESC']],
			});

			return res.status(200).json({
				success: true,
				data: requests,
			});
		} catch (error) {
			console.error('? Error fetching all advance requests:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to fetch advance requests',
				error: error.message,
			});
		}
	})
);

// -- GET: Fetch single advance request by ID --
router.get(
	'/:id',
	auth,
	asyncHandler(async (req, res) => {
		const { id } = req.params;

		try {
			const request = await AdvanceRequest.findOne({
				where: { id, isDeleted: false },
				include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'] }],
			});

			if (!request) {
				return res.status(404).json({ success: false, message: 'Advance request not found' });
			}

			return res.status(200).json({ success: true, data: request });
		} catch (error) {
			console.error('? Error fetching advance request:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to fetch advance request',
				error: error.message,
			});
		}
	})
);

// -- PUT: Update advance request --
router.put(
	'/update/:id',
	auth,
	asyncHandler(async (req, res) => {
		const { id } = req.params;

		try {
			const request = await AdvanceRequest.findOne({
				where: { id, isDeleted: false },
			});

			if (!request) {
				return res.status(404).json({ success: false, message: 'Advance request not found' });
			}

			const body = req.body || {};
			const hasOwn = (key) => Object.prototype.hasOwnProperty.call(body, key);
			const updatedFields = {};
			const allowedFields = ['priority', 'tripPurpose', 'location', 'startDate', 'endDate', 'requiredDate', 'justification', 'purposeLines', 'totalAmount', 'financeUpdateReason'];

			for (const field of allowedFields) {
				if (hasOwn(field)) {
					updatedFields[field] = body[field];
				}
			}

			if (hasOwn('purposeLines')) {
				updatedFields.purposeLines = parsePurposeLinesFromBody(body.purposeLines);
			}

			// If it was returned, reset status to initial based on the user's role
			if (request.status === 'returned') {
				updatedFields.status = getInitialStatus(req.user, 'Advance');
			}

			await request.update(updatedFields);

			return res.status(200).json({
				success: true,
				message: 'Advance request updated successfully',
				data: request,
			});
		} catch (error) {
			console.error('? Error updating advance request:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to update advance request',
				error: error.message,
			});
		}
	})
);

// -- DELETE: Soft-delete advance request --
router.delete(
	'/:id',
	auth,
	asyncHandler(async (req, res) => {
		const { id } = req.params;

		if (!req.user || !req.user.id) {
			return res.status(401).json({ success: false, message: 'Not authenticated' });
		}

		try {
			const request = await AdvanceRequest.findOne({
				where: { id, isDeleted: false },
			});

			if (!request) {
				return res.status(404).json({ success: false, message: 'Advance request not found' });
			}

			const role = (req.user.role || '').toUpperCase();
			const department = (req.user.department || '').toLowerCase();
			const isAccountsTeam = department === 'accounts' || department === 'finance';
			const canDeleteByRole = role === 'CEO' || role === 'ADMIN' || (isAccountsTeam && (role === 'MANAGER' || role === 'STAFF'));
			const isOwner = Number(request.userId) === Number(req.user.id);

			if (!canDeleteByRole && !isOwner) {
				return res.status(403).json({ success: false, message: 'You do not have permission to delete this request' });
			}

			await request.destroy();

			return res.status(200).json({
				success: true,
				message: 'Advance request permanently deleted',
			});
		} catch (error) {
			console.error('? Error deleting advance request:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to delete advance request',
				error: error.message,
			});
		}
	})
);



// -- POST: Approve Advance Request --
router.post(
    '/approve/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;

        try {
            const request = await AdvanceRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) return res.status(404).json({ success: false, message: 'Advance request not found' });

            const nextStatus = getNextStatus(request.status, req.user, 'APPROVE', 'Advance');
            
            if (nextStatus === request.status) {
                return res.status(403).json({ success: false, message: 'You do not have permission to approve this request in its current state' });
            }

            const updateData = { status: nextStatus };
            const role = (req.user.role || '').toUpperCase();
            const dept = (req.user.department || '').toLowerCase();
            const isFinanceDept = dept === 'accounts' || dept === 'finance';
            const actorName = `${req.user.firstName} ${req.user.lastName}`;
			const currentStatus = request.status;

            if (role === 'MANAGER' && !isFinanceDept) {
                updateData.managerApproval = { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() };
            } else if (role === 'CEO') {
                updateData.ceoApproval = { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() };
            } else if (isFinanceDept) {
                // For Advance Requests, Finance Manager might approve as "Dept Manager" first
                // We should only set financeApproval if it's the specific finance stage or if they are approving a status that leads to payment
                if (currentStatus === 'pending_manager') {
                    updateData.managerApproval = { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() };
                } else {
                    updateData.financeApproval = { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() };
                }
            }

            await request.update(updateData);

            // Notifications
            try {
                await notifyNextStep(request, 'Advance Request', nextStatus, req.user);
            } catch (err) { console.error('Notification error:', err); }

            return res.status(200).json({ success: true, message: 'Request approved successfully', data: request });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error approving request', error: error.message });
        }
    })
);

// -- POST: Reject Advance Request --
router.post(
    '/reject/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;
        if (!reason) return res.status(400).json({ success: false, message: 'Reason for rejection is required' });

        try {
            const request = await AdvanceRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });
            if (!request) return res.status(404).json({ success: false, message: 'Advance request not found' });

            const actorName = `${req.user.firstName} ${req.user.lastName}`;
            const rejectionData = {
                rejectedBy: req.user.id,
                approverName: actorName,
                reason,
                date: new Date()
            };

            await request.update({ 
                status: STATUS.REJECTED, 
                approvalComments: JSON.stringify(rejectionData),
                rejectedBy: req.user.id,
                rejectedAt: new Date()
            });

            // Notifications
            try {
                const actorName = `${req.user.firstName} ${req.user.lastName}`;
                const message = `Your Advance Request ${request.requestCode || request.id} has been rejected by ${actorName}. Reason: ${reason}`;
                
                await Notification.create({ 
                    recipientId: request.userId, 
                    actorId: req.user.id,
                    type: 'Advance Request', 
                    title: 'Request Rejected',
                    message, 
                    isRead: false 
                });

                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Advance Request Rejected - ${request.requestCode || request.id}`,
                        html: `<h3>Advance Request Rejected</h3><p>Hi ${request.requester.firstName || 'User'},</p><p>Your Advance Request <b>${request.requestCode || request.id}</b> has been rejected by <b>${actorName}</b>.</p><p><b>Reason:</b> ${reason}</p>`
                    });
                }
            } catch (err) { console.error('Notification error:', err); }

            return res.status(200).json({ success: true, message: 'Request rejected' });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error rejecting request', error: error.message });
        }
    })
);

// -- POST: Return Advance Request --
router.post(
    '/return/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;
        if (!reason) return res.status(400).json({ success: false, message: 'Reason for return is required' });

        try {
            const request = await AdvanceRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });
            if (!request) return res.status(404).json({ success: false, message: 'Advance request not found' });

            const actorName = `${req.user.firstName} ${req.user.lastName}`;
            const returnData = {
                returnedBy: req.user.id,
                approverName: actorName,
                reason,
                date: new Date()
            };

            await request.update({ 
                status: STATUS.RETURNED, 
                returnComments: JSON.stringify(returnData),
                returnedBy: req.user.id,
                returnedAt: new Date()
            });

            // Notifications
            try {
                const actorName = `${req.user.firstName} ${req.user.lastName}`;
                const message = `Your Advance Request ${request.requestCode || request.id} has been returned for clarification by ${actorName}. Reason: ${reason}`;
                
                await Notification.create({ 
                    recipientId: request.userId, 
                    actorId: req.user.id,
                    type: 'Advance Request', 
                    title: 'Request Returned',
                    message, 
                    isRead: false 
                });

                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Advance Request Returned - ${request.requestCode || request.id}`,
                        html: `<h3>Advance Request Returned</h3><p>Hi ${request.requester.firstName || 'User'},</p><p>Your Advance Request <b>${request.requestCode || request.id}</b> has been returned for clarification by <b>${actorName}</b>.</p><p><b>Reason:</b> ${reason}</p>`
                    });
                }
            } catch (err) { console.error('Notification error:', err); }

            return res.status(200).json({ success: true, message: 'Request returned to creator' });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error returning request', error: error.message });
        }
    })
);

// -- POST: Clear Payment (Final Stage) --
router.post(
    '/clear-payment/:id',
    auth,
    advPaymentUpload.single('paymentFile'),
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { description, finalAmount } = req.body;

        if (!req.file) return res.status(400).json({ success: false, message: 'Payment screenshot is compulsory' });

        try {
            const request = await AdvanceRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) return res.status(404).json({ success: false, message: 'Advance request not found' });

            const { description, finalAmount, purposeLines: rawPurposeLines, totalAmount: newTotal } = req.body;
            const paymentPath = `uploads/AdvReqPayment/${req.file.filename}`;
            const actorName = `${req.user.firstName} ${req.user.lastName}`;

            const updateData = {
                status: STATUS.APPROVED,
                paymentCleared: {
                    approvedBy: req.user.id,
                    approverName: actorName,
                    date: new Date(),
                    description,
                    screenshot: paymentPath,
                    finalAmount: finalAmount || newTotal || request.totalAmount
                }
            };

            // If purpose lines were adjusted during final clearance
            if (rawPurposeLines) {
                updateData.purposeLines = Array.isArray(rawPurposeLines) ? rawPurposeLines : JSON.parse(rawPurposeLines);
                updateData.totalAmount = parseFloat(newTotal) || request.totalAmount;
            }

            await request.update(updateData);

            // Notifications
            try {
                await notifyNextStep(request, 'Advance Request', 'approved', req.user);
            } catch (err) { console.error('Notification error:', err); }

            return res.status(200).json({ success: true, message: 'Payment cleared and request finalized', data: request });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error clearing payment', error: error.message });
        }
    })
);

module.exports = router;