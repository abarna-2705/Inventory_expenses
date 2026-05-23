
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const { AccommodationRequest, TravelRequest, MakeMyTripAccountDetail, NewUser, Notification } = require('../models');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');
const { notifyFinanceStaff, notifyNextStep } = require('../utils/requestNotificationService');
const { STATUS, getInitialStatus, getNextStatus } = require('../utils/requestWorkflowService');
const { sendEmail } = require('../utils/emailService');

const accommodationReqUploadDir = path.join(process.cwd(), 'uploads', 'AccReqImage');
if (!fs.existsSync(accommodationReqUploadDir)) {
	fs.mkdirSync(accommodationReqUploadDir, { recursive: true });
}

const accommodationReqStorage = multer.diskStorage({
	destination: (req, file, cb) => cb(null, accommodationReqUploadDir),
	filename: (req, file, cb) => {
		const safeOriginal = String(file.originalname || 'accommodation').replace(/\s+/g, '_');
		cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeOriginal}`);
	},
});

const accommodationReqUpload = multer({
	storage: accommodationReqStorage,
	limits: { fileSize: 10 * 1024 * 1024 },
	fileFilter: (req, file, cb) => {
		const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'application/pdf'];
		if (allowedMimeTypes.includes(file.mimetype)) {
			cb(null, true);
			return;
		}
		cb(new Error('Only JPG, PNG, WEBP images or PDF files are allowed'));
	},
});

const parseAccomLinesFromBody = (accomLinesValue) => {
	if (Array.isArray(accomLinesValue)) return accomLinesValue;
	if (typeof accomLinesValue === 'string') {
		try {
			const parsed = JSON.parse(accomLinesValue);
			return Array.isArray(parsed) ? parsed : [];
		} catch {
			return [];
		}
	}
	return [];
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

const generateAccommodationRequestCode = async () => {
	try {
		const existingCodes = await AccommodationRequest.findAll({
			attributes: ['requestCode'],
			where: {
				requestCode: {
					[Op.like]: 'ACM-%',
				},
			},
			raw: true,
		});

		let maxSequence = 0;
		for (const entry of existingCodes) {
			const value = entry?.requestCode;
			const match = /^ACM-(\d+)$/.exec(String(value || ''));
			if (match) {
				const parsed = Number(match[1]);
				if (!Number.isNaN(parsed) && parsed > maxSequence) {
					maxSequence = parsed;
				}
			}
		}

		let nextSequence = maxSequence + 1;
		let candidate = `ACM-${String(nextSequence).padStart(3, '0')}`;
		while (true) {
			const exists = await AccommodationRequest.findOne({
				where: { requestCode: candidate },
				attributes: ['id'],
				raw: true,
			});
			if (!exists) return candidate;
			nextSequence += 1;
			candidate = `ACM-${String(nextSequence).padStart(3, '0')}`;
		}
	} catch (error) {
		console.error('? Error generating accommodation request code:', error);
		const fallback = await AccommodationRequest.count();
		return `ACM-${String(fallback + 1).padStart(3, '0')}`;
	}
};



// -- POST: Create / Submit Accommodation Request --
router.post(
	'/create',
	auth,
	accommodationReqUpload.any(),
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
			accomLines: rawAccomLines,
			totalAmount,
			justification,
			requiredDate,
		} = req.body;

		const accomLines = parseAccomLinesFromBody(rawAccomLines);
		
		// Map uploaded files to their respective lines
		if (req.files && Array.isArray(req.files)) {
			req.files.forEach(file => {
				const match = /^accomLineImage_(\d+)$/.exec(file.fieldname);
				if (match) {
					const index = parseInt(match[1], 10);
					if (accomLines[index]) {
						accomLines[index].image = `uploads/AccReqImage/${file.filename}`;
					}
				}
			});
		}

		const accImageDetailPath = req.file ? `uploads/AccReqImage/${req.file.filename}` : null;

		const errors = [];
		if (!tripPurpose) errors.push('Trip purpose is required');
		if (!startDate) errors.push('Start date is required');
		if (!endDate) errors.push('End date is required');
		if (!from) errors.push('From is required');
		if (!to) errors.push('To is required');
		if (!accomLines || !Array.isArray(accomLines) || accomLines.length === 0) {
			errors.push('At least one accommodation entry is required');
		}
		if (!totalAmount || parseFloat(totalAmount) <= 0) {
			errors.push('Total amount must be greater than 0');
		}

		if (errors.length > 0) {
			return res.status(400).json({ success: false, message: 'Validation failed', errors });
		}

		try {
			const requestCode = await generateAccommodationRequestCode();
			// Determine initial status based on user role & department
            const initialStatus = getInitialStatus(req.user);

			const accommodationRequest = await AccommodationRequest.create({
				requestCode,
				userId: req.user.id,
				department: req.user.department || 'General',
				priority: priority || 'Medium',
				tripPurpose,
				startDate,
				endDate,
				from,
				to,
				accImageDetail: accImageDetailPath,
				accomLines: accomLines || [],
				totalAmount: parseFloat(totalAmount) || 0,
				justification: justification || null,
				requiredDate: requiredDate || null,
				status: initialStatus,
				managerApproval: null,
				financeApproval: null,
				ceoApproval: null,
				confirmationDetails: null,
				approvalComments: null,
				returnComments: null,
				isDeleted: false,
			});

			console.log('? Accommodation request created:', {
                id: accommodationRequest.id,
                requestCode: accommodationRequest.requestCode,
                userId: accommodationRequest.userId,
                status: accommodationRequest.status,
            });
			
			// Send notifications to Finance Staff
			try {
				const creator = await NewUser.findByPk(req.user.id);
				const category = accommodationRequest.tripPurpose || 'Accommodation';
				await notifyFinanceStaff(accommodationRequest, 'Accommodation Request', 'Accommodation', creator);
				await notifyNextStep(accommodationRequest, 'Accommodation Request', accommodationRequest.status);
			} catch (notifErr) {
				console.error('[Notification] Error triggering Accommodation Request notifications:', notifErr);
			}

			return res.status(201).json({
				success: true,
				message: 'Accommodation request submitted successfully',
				data: {
					id: accommodationRequest.id,
					requestCode: accommodationRequest.requestCode,
					status: accommodationRequest.status,
					totalAmount: accommodationRequest.totalAmount,
				},
			});
		} catch (error) {
			console.error('? Error creating accommodation request:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to create accommodation request',
				error: error.message,
			});
		}
	})
);

// -- GET: Fetch all accommodation requests for current user --
router.get(
	'/my-requests',
	auth,
	asyncHandler(async (req, res) => {
		if (!req.user || !req.user.id) {
			return res.status(401).json({ success: false, message: 'Not authenticated' });
		}

		try {
			const requests = await AccommodationRequest.findAll({
				where: { userId: req.user.id, isDeleted: false },
				include: [
					{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role'] },
					{ model: NewUser, as: 'rejecter', attributes: ['id', 'firstName', 'lastName'] },
					{ model: NewUser, as: 'returner', attributes: ['id', 'firstName', 'lastName'] }
				],
				order: [['created_at', 'DESC']],
			});

			return res.status(200).json({ success: true, data: requests });
		} catch (error) {
			console.error('? Error fetching accommodation requests:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to fetch accommodation requests',
				error: error.message,
			});
		}
	})
);

// -- GET: Fetch all accommodation requests (Admin/Manager view) --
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

			const requests = await AccommodationRequest.findAll({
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
			console.error('? Error fetching all accommodation requests:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to fetch accommodation requests',
				error: error.message,
			});
		}
	})
);

// -- GET: Fetch single accommodation request by ID --
router.get(
	'/:id',
	auth,
	asyncHandler(async (req, res) => {
		const { id } = req.params;

		try {
			const request = await AccommodationRequest.findOne({
				where: { id, isDeleted: false },
				include: [
					{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'] },
					{ model: NewUser, as: 'rejecter', attributes: ['id', 'firstName', 'lastName'] },
					{ model: NewUser, as: 'returner', attributes: ['id', 'firstName', 'lastName'] }
				],
			});

			if (!request) {
				return res.status(404).json({ success: false, message: 'Accommodation request not found' });
			}

			return res.status(200).json({ success: true, data: request });
		} catch (error) {
			console.error('? Error fetching accommodation request:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to fetch accommodation request',
				error: error.message,
			});
		}
	})
);

// -- PUT: Update accommodation request --
router.put(
	'/update/:id',
	auth,
	accommodationReqUpload.any(),
	asyncHandler(async (req, res) => {
		const { id } = req.params;

		try {
			const request = await AccommodationRequest.findOne({
				where: { id, isDeleted: false },
			});

			if (!request) {
				return res.status(404).json({ success: false, message: 'Accommodation request not found' });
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

			const body = req.body || {};
			const hasOwn = (key) => Object.prototype.hasOwnProperty.call(body, key);
			const updatedFields = {};
			const allowedFields = ['priority', 'tripPurpose', 'startDate', 'endDate', 'from', 'to', 'accomLines', 'totalAmount', 'justification', 'requiredDate'];

			for (const field of allowedFields) {
				if (hasOwn(field)) {
					updatedFields[field] = body[field];
				}
			}

			if (hasOwn('accomLines')) {
				updatedFields.accomLines = parseAccomLinesFromBody(body.accomLines);
			}

			// Map uploaded files to their respective lines
			if (req.files && Array.isArray(req.files)) {
				// If accomLines wasn't updated in body but we have files, we need current ones
				if (!updatedFields.accomLines) {
					updatedFields.accomLines = [...(request.accomLines || [])];
				}

				req.files.forEach(file => {
					const match = /^accomLineImage_(\d+)$/.exec(file.fieldname);
					if (match) {
						const index = parseInt(match[1], 10);
						if (updatedFields.accomLines[index]) {
							updatedFields.accomLines[index].image = `uploads/AccReqImage/${file.filename}`;
						}
					}
				});
			}

			if (req.file) {
				updatedFields.accImageDetail = `uploads/AccReqImage/${req.file.filename}`;
			}

			// Transition status if updated by Finance after rejection/return
			if (isFinance && (request.status === STATUS.REJECTED || request.status === STATUS.RETURNED)) {
				updatedFields.status = STATUS.PENDING_CEO;

				// Fetch requester for email
				const requester = await NewUser.findByPk(request.userId);

				// Notify requester
				try {
					const code = request.requestCode || request.id;
					const message = `Your Accommodation Request ${code} has been updated by Finance and is back for CEO approval.`;
					await Notification.create({
						recipientId: request.userId,
						actorId: req.user.id,
						type: 'Accommodation Request',
						title: 'Request Updated & Resubmitted',
						message,
						isRead: false
					});

					if (requester?.email) {
						await sendEmail({
							to: requester.email,
							subject: `Accommodation Request Resubmitted - ${code}`,
							html: `
								<h3>Accommodation Request Resubmitted</h3>
								<p>Hello ${requester.firstName},</p>
								<p>Your Accommodation Request <b>${code}</b> has been updated by the Finance department and has been resubmitted for CEO approval.</p>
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

			return res.status(200).json({
				success: true,
				message: 'Accommodation request updated successfully',
				data: request,
			});
		} catch (error) {
			console.error('? Error updating accommodation request:', error);
			return res.status(500).json({
				success: false,
				message: 'Failed to update accommodation request',
				error: error.message,
			});
		}
	})
);

// -- POST: Approve Accommodation Request --
router.post(
    '/approve/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;

        try {
            const request = await AccommodationRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Accommodation request not found' });
            }

            const nextStatus = getNextStatus(request.status, req.user, 'APPROVE');
            
            if (nextStatus === request.status) {
                return res.status(403).json({ success: false, message: 'You do not have permission to approve this request in its current state' });
            }

            const updateData = { status: nextStatus };
            
            const role = (req.user.role || '').toUpperCase();
            const dept = (req.user.department || '').toLowerCase();
            const isFinanceDept = dept === 'accounts' || dept === 'finance';

            if (role === 'MANAGER' && !isFinanceDept) {
                updateData.managerApproval = { approvedBy: req.user.id, reason, date: new Date() };
            } else if (role === 'CEO') {
                updateData.ceoApproval = { approvedBy: req.user.id, reason, date: new Date() };
            } else if (isFinanceDept) {
                updateData.financeApproval = { approvedBy: req.user.id, reason, date: new Date() };
            }

            await request.update(updateData);

            // Notifications
            try {
                const message = `Your Accommodation Request ${request.requestCode || request.id} has been approved by ${req.user.firstName} and moved to ${nextStatus.replace('_', ' ')}.`;
                await Notification.create({ 
                    recipientId: request.userId, 
                    actorId: req.user.id,
                    type: 'Accommodation Request', 
                    title: 'Request Approved',
                    message, 
                    isRead: false 
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Accommodation Request Approved`,
                        html: `<p>${message}</p><p>Reason: ${reason || 'N/A'}</p>`
                    });
                }
                // Notify next person
                await notifyNextStep(request, 'Accommodation Request', nextStatus);
            } catch (err) { console.error('Notification error:', err); }

            return res.status(200).json({ success: true, message: 'Request approved successfully', data: request });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error approving request', error: error.message });
        }
    })
);

// -- POST: Price Check Accommodation Request (Update by Finance) --
router.post(
    '/price-check/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { accomLines, totalAmount, reason, startDate, endDate, from, to } = req.body;

        try {
            const request = await AccommodationRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Accommodation request not found' });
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
                    accomLines: request.accomLines,
                    totalAmount: request.totalAmount,
                    startDate: request.startDate,
                    endDate: request.endDate,
                    from: request.from,
                    to: request.to
                };
            }

            const updateData = {
                status: STATUS.PENDING_CEO,
                accomLines: accomLines || request.accomLines,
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

            // Notify CEO
            try {
                await notifyNextStep(request, 'Accommodation Request', STATUS.PENDING_CEO);
            } catch (err) { console.error('Notification error:', err); }

            // Notify requester that their request is back to CEO approval
            try {
                const financeActorName = `${req.user.firstName} ${req.user.lastName}`;
                const requesterMsg = `Your Accommodation Request ${request.requestCode || request.id} has been reviewed by Finance (${financeActorName}) and is now pending CEO approval again.`;

                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Accommodation Request',
                    title: 'Request Back to CEO Approval',
                    message: requesterMsg,
                    isRead: false
                });

                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Accommodation Request Updated & Sent to CEO - ${request.requestCode || request.id}`,
                        html: `
                            <h3>Accommodation Request Updated</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Accommodation Request <b>${request.requestCode || request.id}</b> has been reviewed and price-checked by Finance (<b>${financeActorName}</b>).</p>
                            <p>It has been resubmitted to the <b>CEO for final approval</b>. You will be notified once the CEO takes action.</p>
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

// -- POST: Reject Accommodation Request --
router.post(
    '/reject/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;
        if (!reason) return res.status(400).json({ success: false, message: 'Reason for rejection is required' });

        try {
            const request = await AccommodationRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });
            if (!request) return res.status(404).json({ success: false, message: 'Accommodation request not found' });

            const actorName = `${req.user.firstName} ${req.user.lastName}`;
            const code = request.requestCode || request.id;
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

                const requesterMsg = `Your Accommodation Request ${code} was reviewed by the CEO (${actorName}) and sent back for price revision. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Accommodation Request',
                    title: 'CEO Sent Back for Revision',
                    message: requesterMsg,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Accommodation Request Sent Back for Revision - ${code}`,
                        html: `
                            <h3>Accommodation Request Sent Back for Revision</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Accommodation Request <b>${code}</b> was reviewed by the CEO (<b>${actorName}</b>) and sent back to the Finance team for price revision.</p>
                            <p><b>CEO Comments:</b> ${reason}</p>
                            <p>Finance will review and resubmit it. You will be notified of further updates.</p>
                            <p>Regards,<br/>Inventory System</p>
                        `
                    });
                }
                try { await notifyNextStep(request, 'Accommodation Request', STATUS.PRICE_CHECKING); }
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

                const message = `Your Accommodation Request ${code} has been rejected by ${actorName}. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Accommodation Request',
                    title: 'Request Rejected',
                    message,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Accommodation Request Rejected - ${code}`,
                        html: `
                            <h3>Accommodation Request Rejected</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Accommodation Request <b>${code}</b> has been rejected by <b>${actorName}</b>.</p>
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

// -- POST: Return Accommodation Request --
router.post(
    '/return/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body;
        if (!reason) return res.status(400).json({ success: false, message: 'Reason for return is required' });

        try {
            const request = await AccommodationRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });
            if (!request) return res.status(404).json({ success: false, message: 'Accommodation request not found' });

            const actorName = `${req.user.firstName} ${req.user.lastName}`;
            const code = request.requestCode || request.id;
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

                const requesterMsg = `Your Accommodation Request ${code} was returned by the CEO (${actorName}) for price revision. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Accommodation Request',
                    title: 'CEO Returned for Revision',
                    message: requesterMsg,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Accommodation Request Returned for Revision - ${code}`,
                        html: `
                            <h3>Accommodation Request Returned for Revision</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Accommodation Request <b>${code}</b> was returned by the CEO (<b>${actorName}</b>) to the Finance team for price revision.</p>
                            <p><b>CEO Comments:</b> ${reason}</p>
                            <p>Finance will review and resubmit it. You will be notified of further updates.</p>
                            <p>Regards,<br/>Inventory System</p>
                        `
                    });
                }
                try { await notifyNextStep(request, 'Accommodation Request', STATUS.PRICE_CHECKING); }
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

                const message = `Your Accommodation Request ${code} has been returned for clarification by ${actorName}. Reason: ${reason}`;
                await Notification.create({
                    recipientId: request.userId,
                    actorId: req.user.id,
                    type: 'Accommodation Request',
                    title: 'Request Returned',
                    message,
                    isRead: false
                });
                if (request.requester?.email) {
                    await sendEmail({
                        to: request.requester.email,
                        subject: `Accommodation Request Returned - ${code}`,
                        html: `
                            <h3>Accommodation Request Returned</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>Your Accommodation Request <b>${code}</b> has been returned for clarification by <b>${actorName}</b>.</p>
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
    accommodationReqUpload.array('ticketFile', 10),
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { description, lineItemIndex, lineItemMapping, updatedAmounts } = req.body;

        if (!req.files || req.files.length === 0) return res.status(400).json({ success: false, message: 'Ticket file is compulsory' });
        if (!description) return res.status(400).json({ success: false, message: 'Description is compulsory' });

        try {
            const request = await AccommodationRequest.findOne({
                where: { id, isDeleted: false },
                include: [{ model: NewUser, as: 'requester' }]
            });
            if (!request) return res.status(404).json({ success: false, message: 'Accommodation request not found' });

            
            let accomLines = [];
            try {
                accomLines = typeof request.accomLines === 'string' ? JSON.parse(request.accomLines) : (request.accomLines || []);
            } catch (e) {
                accomLines = [];
            }

            // --- Multi-Ticket & Amount Handling ---
            let latestTicketPath = '';
            const mapping = lineItemMapping ? (typeof lineItemMapping === 'string' ? JSON.parse(lineItemMapping) : lineItemMapping) : null;
            const amounts = updatedAmounts ? (typeof updatedAmounts === 'string' ? JSON.parse(updatedAmounts) : updatedAmounts) : {};

            // Update individual line item amounts if provided
            Object.keys(amounts).forEach(idx => {
                if (accomLines[idx]) {
                    // Store original costPerDay if not already stored
                    if (accomLines[idx].originalCostPerDay === undefined) {
                        accomLines[idx].originalCostPerDay = accomLines[idx].costPerDay;
                    }
                    // Update costPerDay if it was changed
                    accomLines[idx].costPerDay = parseFloat(amounts[idx]) || accomLines[idx].costPerDay;
                }
            });

            if (mapping) {
                Object.keys(mapping).forEach(fileIdx => {
                    const targetIdx = mapping[fileIdx];
                    if (req.files[fileIdx] && accomLines[targetIdx]) {
                        const path = `uploads/AccReqImage/${req.files[fileIdx].filename}`;
                        accomLines[targetIdx].ticketDetailsPath = path;
                        accomLines[targetIdx].ticketDescription = description;
                        latestTicketPath = path;
                    }
                });
            } else if (lineItemIndex !== undefined && accomLines[lineItemIndex]) {
                const path = req.files.map(f => `uploads/AccReqImage/${f.filename}`).join(',');
                accomLines[lineItemIndex].ticketDetailsPath = path;
                accomLines[lineItemIndex].ticketDescription = description;
                latestTicketPath = path;
            } else {
                latestTicketPath = req.files.map(f => `uploads/AccReqImage/${f.filename}`).join(',');
            }

            const allHaveTickets = Array.isArray(accomLines) && accomLines.every(item => !!item.ticketDetailsPath);
            const newStatus = allHaveTickets ? STATUS.APPROVED : request.status;

            // Recalculate Total Amount
            const newTotalAmount = accomLines.reduce((sum, item) => {
                const days = Math.max(1, (new Date(item.checkOut) - new Date(item.checkIn)) / (1000 * 60 * 60 * 24));
                return sum + (parseFloat(item.costPerDay) * days);
            }, 0);

            if (allHaveTickets) {
                const availableBalance = await getMakeMyTripAvailableBalance({ type: 'AccommodationRequest', id: request.id });
                const shortfall = Math.max(0, newTotalAmount - availableBalance);

                if (shortfall > 0) {
                    const message = `Your MakeMyTrip account balance is insufficient for this booking. Required: Rs.${Math.ceil(newTotalAmount).toLocaleString('en-IN')}, Available: Rs.${Math.max(0, availableBalance).toLocaleString('en-IN')}, Shortfall: Rs.${Math.ceil(shortfall).toLocaleString('en-IN')}. Please recharge MakeMyTrip and add the recharge entry in MakeMyTrip Details.`;

                    await Notification.create({
                        recipientId: req.user.id,
                        actorId: req.user.id,
                        type: 'MakeMyTrip Wallet',
                        title: 'Recharge Required Before Booking Proof Approval',
                        message,
                        entityType: 'AccommodationRequest',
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
                            requestCode: request.requestCode,
                        },
                    });
                }
            }

            const financeApproval = {
                ...(request.financeApproval || {}),
                ticketBookedAt: new Date(),
            };

            await request.update({
                status: newStatus,
                totalAmount: newTotalAmount,
                accImageDetail: latestTicketPath, 
                ticketDescription: description,
                accomLines: accomLines,
                financeApproval
            });

            // Notifications
            try {
                const message = `An accommodation booking proof for request ${request.requestCode || request.id} has been uploaded! ${allHaveTickets ? 'The request is now fully Approved.' : 'Pending more proofs.'}`;
                await Notification.create({ 
                    recipientId: request.userId, 
                    actorId: req.user.id,
                    type: 'Accommodation Request', 
                    title: 'Booking Proof Uploaded',
                    message, 
                    isRead: false 
                });
                
                if (request.requester?.email) {

                    await sendEmail({
                        to: request.requester.email,
                        subject: `Accommodation Booking Proof Uploaded - ${request.requestCode}`,
                        html: `
                            <h3>Accommodation Booking Proof</h3>
                            <p>Hi ${request.requester.firstName || 'User'},</p>
                            <p>A booking proof has been uploaded for your request <b>${request.requestCode}</b>.</p>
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
            } catch (err) { console.error('Notification error:', err); }

            return res.status(200).json({ success: true, message: 'Ticket uploaded successfully', data: request });
        } catch (error) {
            return res.status(500).json({ success: false, message: 'Error sending ticket', error: error.message });
        }
    })
);

// -- DELETE: Soft-delete accommodation request --
router.delete(
    '/:id',
    auth,
    asyncHandler(async (req, res) => {
        const { id } = req.params;

        if (!req.user || !req.user.id) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        try {
            const request = await AccommodationRequest.findOne({
                where: { id, isDeleted: false },
            });

            if (!request) {
                return res.status(404).json({ success: false, message: 'Accommodation request not found' });
            }

            const role = String(req.user.role || '').toUpperCase();
            const department = String(req.user.department || '').toLowerCase();
            const isAccountsTeam = department === 'accounts' || department === 'finance';
            const canDeleteByRole = role === 'CEO' || role === 'ADMIN' || (isAccountsTeam && (role === 'MANAGER' || role === 'STAFF'));
            const isOwner = Number(request.userId) === Number(req.user.id);

            if (!canDeleteByRole && !isOwner) {
                return res.status(403).json({ success: false, message: 'You do not have permission to delete this request' });
            }

            await request.update({
                isDeleted: true,
                deletedBy: req.user.id,
                deletedAt: new Date(),
                deletedReason: req.body?.reason || null,
            });

            return res.status(200).json({
                success: true,
                message: 'Accommodation request deleted successfully',
            });
        } catch (error) {
            console.error('? Error deleting accommodation request:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to delete accommodation request',
                error: error.message,
            });
        }
    })
);


module.exports = router;