const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { AdvanceRequest, NewUser, Notification } = require('../models');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');
const { notifyFinanceStaff, notifyNextStep } = require('../utils/requestNotificationService');
const { STATUS, getInitialStatus, getNextStatus } = require('../utils/requestWorkflowService');
const { requiresCeoApproval } = require('../services/approvalFlowSettingsService');
const { sendEmail } = require('../utils/emailService');
const { sendPushNotification } = require('../services/fcmService');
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

const computeInitialAdvanceStatus = async (user, amount = 0) => {
	const initial = getInitialStatus(user, 'Advance');
	if (initial === STATUS.PENDING_CEO) {
		try {
			const shouldRequire = await requiresCeoApproval('Advance', Number(amount) || 0);
			return shouldRequire ? initial : STATUS.PENDING_PAYMENT;
		} catch (e) {
			return initial;
		}
	}
	return initial;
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
			topUpDate,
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

			// determine initial status with CEO-threshold consideration
			const initialAmount = parseFloat(totalAmount) || (Array.isArray(purposeLines) ? purposeLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0) : 0) || 0;
			const initialStatus = await computeInitialAdvanceStatus(req.user, initialAmount);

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
				status: initialStatus,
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
				topUpDate: topUpDate || null,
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

router.post('/:id/topup',
	auth,
	asyncHandler(async (req, res) => {
		const { id } = req.params;
		const { type, startDate, endDate, extendedEndDate, purposeLines: rawPurposeLines, totalAmount, justification } = req.body;

		const original = await AdvanceRequest.findByPk(id);
		if (!original) return res.status(404).json({ success: false, message: 'Original advance request not found' });
		if (original.userId !== req.user.id) return res.status(403).json({ success: false, message: 'You can only add to your own request' });

		const purposeLines = parsePurposeLinesFromBody(rawPurposeLines);
		if (!purposeLines?.length) return res.status(400).json({ success: false, message: 'At least one purpose line is required' });
		if (!totalAmount || parseFloat(totalAmount) <= 0) return res.status(400).json({ success: false, message: 'Total amount must be greater than 0' });

		const entries = Array.isArray(original.topUpEntries) ? [...original.topUpEntries] : [];

		if (type === 'same-trip') {
			if (!startDate || !endDate) return res.status(400).json({ success: false, message: 'Start and end dates are required' });
			if (endDate < startDate) return res.status(400).json({ success: false, message: 'End date cannot be before start date' });

			// MUST fall within the original trip's date range — else they need to extend the trip instead
			if (startDate < original.startDate || endDate > original.endDate) {
				return res.status(400).json({
					success: false,
					message: `In-between dates must fall within the original trip period (${original.startDate} to ${original.endDate}). Use "Extend trip end date" if you need dates beyond that.`
				});
			}

			entries.push({
				type: 'same-trip',
				startDate,
				endDate,
				purposeLines,
				amount: parseFloat(totalAmount),
				justification: justification || null,
				status: 'pending_manager',
				requestedAt: new Date(),
				requestedBy: req.user.id,
			});

			const topupInitialAmount = parseFloat(totalAmount) || 0;
			const topupInitialStatus = await computeInitialAdvanceStatus(req.user, topupInitialAmount);

			await original.update({
				topUpEntries: entries,
				totalAmount: parseFloat(original.totalAmount) + parseFloat(totalAmount),
				status: topupInitialStatus,
				managerApproval: null,
				ceoApproval: null,
				paymentCleared: null,
			});
		} else if (type === 'extend') {
			if (!extendedEndDate) return res.status(400).json({ success: false, message: 'Extended end date is required' });
			if (extendedEndDate <= original.endDate) {
				return res.status(400).json({ success: false, message: 'Extended end date must be after the current trip end date' });
			}

			entries.push({
				type: 'extend',
				previousEndDate: original.endDate,
				newEndDate: extendedEndDate,
				purposeLines,
				amount: parseFloat(totalAmount),
				justification: justification || null,
				status: 'pending_manager',
				requestedAt: new Date(),
				requestedBy: req.user.id,
			});

			const extendInitialAmount = parseFloat(totalAmount) || 0;
			const extendInitialStatus = await computeInitialAdvanceStatus(req.user, extendInitialAmount);

			await original.update({
				topUpEntries: entries,
				isExtension: true,
				originalEndDate: original.originalEndDate || original.endDate,
				endDate: extendedEndDate,
				totalAmount: parseFloat(original.totalAmount) + parseFloat(totalAmount),
				status: extendInitialStatus,
				managerApproval: null,
				ceoApproval: null,
				paymentCleared: null,
			});
		} else {
			return res.status(400).json({ success: false, message: 'Invalid top-up type' });
		}

		res.status(201).json({ success: true, message: 'Supplementary advance added to the request', data: { request: original } });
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
				include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department', 'managerId'] }],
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
			const isCeo = role === 'CEO';

			// CEO sees ALL records (including soft-deleted); others only see non-deleted
			let where = isCeo ? {} : { isDeleted: false };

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
				include: [
					{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department', 'managerId'] },
					{ model: NewUser, as: 'deleter', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department', 'managerId'] },
				],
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
				include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department', 'managerId'] }],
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
				// Recompute initial status for the returned request based on its amount
				const currentAmount = Number(request.totalAmount) || (Array.isArray(request.purposeLines) ? request.purposeLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0) : 0);
				updatedFields.status = await computeInitialAdvanceStatus(req.user, currentAmount);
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

router.post(
	'/cancel/:id',
	auth,
	asyncHandler(async (req, res) => {
		const { id } = req.params;
		const { reason } = req.body;

		const request = await AdvanceRequest.findOne({
			where: { id },
			include: [{ model: NewUser, as: 'requester' }]
		});

		if (!request) {
			return res.status(404).json({ success: false, message: 'Advance request not found' });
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

			const message = `Advance Request ${request.requestCode || request.id} has been cancelled by ${actorName}. Reason: ${reason.trim()}`;

			for (const recipient of uniqueRecipients) {
				await Notification.create({
					recipientId: recipient.id,
					actorId: req.user.id,
					type: 'Advance Request',
					title: 'Request Cancelled',
					message,
					entityType: 'AdvanceRequest',
					entityId: request.id,
					metadata: { status: 'cancelled' },
					isRead: false,
				});

				if (recipient.email) {
					await sendEmail({
						to: recipient.email,
						subject: `Advance Request Cancelled - ${request.requestCode || request.id}`,
						html: `<h3>Advance Request Cancelled</h3><p>Hi ${recipient.firstName || 'User'},</p><p>Advance Request <b>${request.requestCode || request.id}</b> has been cancelled by <b>${actorName}</b>.</p><p><b>Reason:</b> ${reason.trim()}</p>`,
					});
				}
			}
		} catch (err) {
			console.error('Cancellation notification error:', err);
		}

		res.json({ success: true, message: 'Request cancelled successfully', data: { request } });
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
			// No isDeleted filter here — fetch regardless of soft-delete state
			const request = await AdvanceRequest.findOne({ where: { id } });

			if (!request) {
				return res.status(404).json({ success: false, message: 'Advance request not found' });
			}

			const role = (req.user.role || '').toUpperCase();
			const department = (req.user.department || '').toLowerCase();
			const isAccountsTeam = department === 'accounts' || department === 'finance';
			const canDeleteByRole = role === 'CEO' || role === 'ADMIN' || (isAccountsTeam && (role === 'MANAGER' || role === 'STAFF'));
			const isOwner = Number(request.userId) === Number(req.user.id);
			const isCeo = role === 'CEO';

			// Only CEO may act on an already soft-deleted record (to permanently delete it)
			if (request.isDeleted && !isCeo) {
				return res.status(404).json({ success: false, message: 'Advance request not found' });
			}

			if (!canDeleteByRole && !isOwner) {
				return res.status(403).json({ success: false, message: 'You do not have permission to delete this request' });
			}

			if (isCeo) {
				await request.destroy();
				return res.status(200).json({
					success: true,
					message: 'Advance request permanently deleted',
				});
			}

			await request.update({
				isDeleted: true,
				deletedBy: req.user.id,
				deletedAt: new Date(),
				deletedReason: req.body?.reason || null,
			});

			return res.status(200).json({
				success: true,
				message: 'Advance request deleted successfully',
			});
		} catch (error) {
			console.error('Error deleting advance request:', error);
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
				include: [{ model: NewUser, as: 'requester' }] // requester must include reportingManagerId (default attrs already do, if it's a real column)
			});

			if (!request) return res.status(404).json({ success: false, message: 'Advance request not found' });

			// Debug: evaluate CEO requirement used for this approval
			try {
				const amountForDecision = Number(request.totalAmount) || 0;
				const shouldRequireCeoDebug = await requiresCeoApproval('Advance', amountForDecision);
				console.info(`[ADV-APPROVE DEBUG] request.id=${request.id} status=${request.status} user=${req.user.id} role=${req.user.role} amount=${amountForDecision} requiresCeo=${shouldRequireCeoDebug}`);
			} catch (dbgErr) {
				console.warn('[ADV-APPROVE DEBUG] requiresCeoApproval failed', dbgErr && dbgErr.message);
			}

			const nextStatus = await getNextStatus(request.status, req.user, 'APPROVE', 'Advance', request);

			if (nextStatus === request.status) {
				return res.status(403).json({ success: false, message: 'You do not have permission to approve this request in its current state' });
			}

			const updateData = { status: nextStatus };
			const role = (req.user.role || '').toUpperCase();
			const dept = (req.user.department || '').toLowerCase();
			const isFinanceDept = dept === 'accounts' || dept === 'finance';
			const actorName = `${req.user.firstName} ${req.user.lastName}`;
			const currentStatus = request.status;

			const isReportingManagerApprover = String(request.requester?.managerId || '') === String(req.user.id);

			if (currentStatus === 'pending_manager' && isReportingManagerApprover) {
				updateData.managerApproval = { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() };
				if (role === 'CEO') {
					updateData.ceoApproval = { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() };
				}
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

			if (Array.isArray(request.topUpEntries) && request.topUpEntries.length > 0) {
				const entries = [...request.topUpEntries];
				const activeIdx = [...entries].reverse().findIndex(e => e.status === currentStatus);
				const realIdx = activeIdx === -1 ? -1 : entries.length - 1 - activeIdx;
				if (realIdx !== -1) {
					entries[realIdx] = {
						...entries[realIdx],
						status: nextStatus,
						...(role === 'MANAGER' && !isFinanceDept ? { managerApproval: { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() } } : {}),
						...(role === 'CEO' ? { ceoApproval: { approvedBy: req.user.id, approverName: actorName, reason, date: new Date() } } : {}),
					};
					updateData.topUpEntries = entries;
				}
			}

			await request.update(updateData);

			// Direct requester notification for Advance approval progress
			try {
				const ownerMessage = nextStatus === STATUS.APPROVED
					? `Your Advance Request ${request.requestCode || request.id} has been fully approved and payment cleared.`
					: `Your Advance Request ${request.requestCode || request.id} has been approved by ${actorName} and moved to ${nextStatus.replace(/_/g, ' ')}.`;
				const ownerTitle = nextStatus === STATUS.APPROVED ? 'Advance Request Approved' : 'Advance Request Update';

				await Notification.create({
					recipientId: request.userId,
					actorId: req.user.id,
					type: 'Advance Request',
					title: ownerTitle,
					message: ownerMessage,
					entityType: 'AdvanceRequest',
					entityId: request.id,
					metadata: { status: nextStatus },
					isRead: false
				});
			} catch (err) {
				console.error('Advance approval direct notification error:', err);
			}

			// Notify next approvers only for intermediate states
			try {
				if (nextStatus !== STATUS.APPROVED) {
					await notifyNextStep(request, 'Advance Request', nextStatus, req.user);
				}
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
					entityType: 'AdvanceRequest',
					entityId: request.id,
					metadata: { status: STATUS.REJECTED },
					isRead: false
				});

				sendPushNotification({
					userIds: [request.userId],
					title: '❌ Advance Request Rejected',
					body: message,
					data: { type: 'ADVANCE_REQUEST_REJECTED', entityType: 'AdvanceRequest', entityId: String(request.id), requestId: String(request.id), requestCode: String(request.requestCode || '') }
				}).catch(err => console.error('[FCM] Reject push error:', err.message));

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
					entityType: 'AdvanceRequest',
					entityId: request.id,
					metadata: { status: STATUS.RETURNED },
					isRead: false
				});

				sendPushNotification({
					userIds: [request.userId],
					title: '↩️ Advance Request Returned',
					body: message,
					data: { type: 'ADVANCE_REQUEST_RETURNED', entityType: 'AdvanceRequest', entityId: String(request.id), requestId: String(request.id), requestCode: String(request.requestCode || '') }
				}).catch(err => console.error('[FCM] Return push error:', err.message));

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

			// Figure out WHICH thing is being cleared: base request, or a pending topUpEntry
			const entries = Array.isArray(request.topUpEntries) ? [...request.topUpEntries] : [];
			const pendingIdx = entries.findIndex(e => e.status && e.status !== 'approved' && e.status !== 'rejected');
			const isClearingTopUp = pendingIdx !== -1;

			const clearedAmount = parseFloat(finalAmount) || (isClearingTopUp ? entries[pendingIdx].amount : request.totalAmount);

			const historyEntry = {
				requestCode: request.requestCode,
				label: isClearingTopUp
					? `Supplementary #${pendingIdx + 1} (${entries[pendingIdx].type === 'extend' ? 'Extend Trip' : 'Same Trip'})`
					: 'Base Request',
				entryType: isClearingTopUp ? entries[pendingIdx].type : 'base',
				entryIndex: isClearingTopUp ? pendingIdx : null,
				amount: clearedAmount,
				image: paymentPath,
				description: description || null,
				approverName: actorName,
				date: new Date(),
			};

			const history = Array.isArray(request.paymentHistory) ? [...request.paymentHistory] : [];
			history.push(historyEntry);

			const updateData = {
				status: STATUS.APPROVED,
				paymentHistory: history,
				paymentCleared: {
					approvedBy: req.user.id,
					approverName: actorName,
					date: new Date(),
					description,
					screenshot: paymentPath,
					finalAmount: clearedAmount,
				},
			};

			// If clearing a topUpEntry, mark that entry as approved with its own proof too
			if (isClearingTopUp) {
				entries[pendingIdx] = {
					...entries[pendingIdx],
					status: 'approved',
					screenshot: paymentPath,
					description: description || null,
					finalAmount: clearedAmount,
					clearedBy: req.user.id,
					clearedAt: new Date(),
				};
				updateData.topUpEntries = entries;
			} else if (rawPurposeLines) {
				// Base request lines adjusted at final clearance
				updateData.purposeLines = Array.isArray(rawPurposeLines) ? rawPurposeLines : JSON.parse(rawPurposeLines);
				updateData.totalAmount = parseFloat(newTotal) || request.totalAmount;
			}

			await request.update(updateData);

			try {
				const message = `Your Advance Request ${request.requestCode || request.id} has been fully approved and payment has been cleared.`;
				await Notification.create({
					recipientId: request.userId,
					actorId: req.user.id,
					type: 'Advance Request',
					title: 'Advance Request Approved',
					message,
					entityType: 'AdvanceRequest',
					entityId: request.id,
					metadata: { status: 'approved' },
					isRead: false
				});
				if (request.requester?.email) {
					await sendEmail({
						to: request.requester.email,
						subject: `Advance Request Approved - ${request.requestCode || request.id}`,
						html: `<h3>Advance Request Approved</h3><p>Hi ${request.requester.firstName || 'User'},</p><p>Your Advance Request <b>${request.requestCode || request.id}</b> has been fully approved and payment has been cleared.</p>`
					});
				}
			} catch (err) {
				console.error('Advance payment cleared direct notification error:', err);
			}

			return res.status(200).json({ success: true, message: 'Payment cleared and request finalized', data: request });
		} catch (error) {
			return res.status(500).json({ success: false, message: 'Error clearing payment', error: error.message });
		}
	})
);

module.exports = router;