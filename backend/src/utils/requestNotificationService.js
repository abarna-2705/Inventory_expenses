const { Notification, NewUser } = require('../models');
const { sendEmail } = require('./emailService');
const { sendPushNotification } = require('../services/fcmService');
const { Op } = require('sequelize');

/**
 * Utility to notify Finance Department (Accounts) about new Travel, Advance, or Accommodation requests.
 * 
 * @param {Object} request - The created request object
 * @param {String} requestName - Friendly name (e.g., "Travel Request")
 * @param {String} category - Category/Purpose for the notification text
 * @param {Object} creator - User object of the person who created the request
 */
const notifyFinanceStaff = async (request, requestName, category, creator) => {
    try {
        // 1. Identify Finance/Accounts staff and managers
        // Based on conventions in expenseRoutes, we look for department 'Accounts'
        const financeStaff = await NewUser.findAll({
            where: {
                [Op.or]: [
                    { department: 'Accounts' },
                    { department: 'Finance' }
                ],
                role: { [Op.in]: ['MANAGER', 'STAFF'] }
            }
        });

        if (!financeStaff || financeStaff.length === 0) {
            console.warn(`[Notification] No Finance/Accounts staff found to notify for ${requestName}`);
            return;
        }

        const creatorName = creator ? `${creator.firstName} ${creator.lastName}` : 'A user';
        const navTitle = `New ${requestName} Submitted`;
        const navMessage = `${creatorName} created a ${requestName} for ${category}`;

        // 2. Create Navbar Notifications
        const bulkNotifs = financeStaff.map(staff => ({
            recipientId: staff.id,
            type: "request_broadcast",
            title: navTitle,
            message: navMessage,
            entityType: requestName === 'Advance Request' ? 'AdvanceRequest' : requestName === 'Travel Request' ? 'TravelRequest' : requestName === 'Accommodation Request' ? 'AccommodationRequest' : 'Request',
            entityId: request.id,
            metadata: {
                requestId: request.id,
                requestType: requestName,
                creator: creatorName,
                amount: request.totalAmount,
                requestCode: request.TRnumber || request.requestCode
            }
        }));

        await Notification.bulkCreate(bulkNotifs);

        // Send Push Notification
        sendPushNotification({
            userIds: financeStaff.map(s => s.id),
            title: navTitle,
            body: navMessage,
            data: { type: 'REQUEST_SUBMITTED', requestId: request.id, requestType: requestName }
        }).catch(err => console.error('[FCM] Error in notifyFinanceStaff:', err.message));

        // 3. Prepare Detailed Email Content
        const detailsHtml = generateRequestDetailsHtml(request, requestName, creatorName, category);

        // 4. Send Emails (Concurrently)
        await Promise.all(financeStaff.map(staff => 
            sendEmail({
                to: staff.email,
                subject: `New ${requestName}: ${category} (${request.TRnumber || request.requestCode})`,
                html: detailsHtml
            }).catch(emailErr => {
                console.error(`[Notification] Failed to send email to ${staff.email}:`, emailErr.message);
            })
        ));

        console.log(`[Notification] Successfully notified ${financeStaff.length} finance staff for ${requestName} ${request.TRnumber || request.requestCode}`);

    } catch (err) {
        console.error(`[Notification] Error in notifyFinanceStaff for ${requestName}:`, err);
    }
};

/**
 * Helper to generate HTML table for request details
 */
function generateRequestDetailsHtml(req, type, creator, cat) {
    const code = req.TRnumber || req.requestCode;
    const amount = (req.totalAmount || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
    
    let extraRows = '';
    if (type === 'Travel Request') {
        extraRows = `
            <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Travel Dates:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${req.startDate} to ${req.endDate}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Priority:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${req.priority}</td></tr>
        `;
    } else if (type === 'Advance Request') {
        extraRows = `
            <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Location:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${req.location}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Trip Dates:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${req.startDate} to ${req.endDate}</td></tr>
        `;
    } else if (type === 'Accommodation Request') {
        extraRows = `
            <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>From/To:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${req.from} to ${req.to}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Dates:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${req.startDate} to ${req.endDate}</td></tr>
        `;
    }

    return `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #2d3748; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
            <h2 style="color: #1a365d; border-bottom: 2px solid #3182ce; padding-bottom: 10px; margin-top: 0;">New Request Submission</h2>
            <p style="font-size: 16px;">Hello Team,</p>
            <p style="font-size: 16px;"><b>${creator}</b> has created a new <b>${type}</b> for <b>${cat}</b>.</p>
            
            <div style="background-color: #f7fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #2b6cb0; font-size: 18px;">Request Details</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7; width: 40%;"><b>Request No:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${code}</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Purpose:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;">${req.tripPurpose}</td></tr>
                    ${extraRows}
                    <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Total Amount:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7; color: #2c5282; font-weight: bold;">${amount}</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><b>Status:</b></td><td style="padding: 8px; border-bottom: 1px solid #edf2f7;"><span style="background-color: #bee3f8; color: #2c5282; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: bold;">${(req.status || '').toUpperCase()}</span></td></tr>
                </table>
            </div>

            <p style="font-size: 14px; color: #4a5568;">Please log in to the portal to review the full details and take necessary action.</p>
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
                <p style="font-size: 12px; color: #a0aec0;">This is an automated notification from the Inventory Management System.</p>
            </div>
        </div>
    `;
}

/**
 * Notify the next person in the approval chain based on the new status.
 */
const notifyNextStep = async (request, requestName, nextStatus, actor = null) => {
    try {
        let recipients = [];
        let title = `${requestName} Status Update`;
        let message = `Request ${request.TRnumber || request.requestCode} status updated to ${nextStatus.replace(/_/g, ' ')}.`;
        let emailHtml = "";

        // 1. Pending Manager or CEO Approval
        if (nextStatus === 'pending_manager' || nextStatus === 'pending_ceo') {
            const creatorName = actor ? `${actor.firstName} ${actor.lastName}` : 'A user';

            if (nextStatus === 'pending_manager') {
                recipients = await NewUser.findAll({
                    where: { department: request.department, role: 'MANAGER' }
                });
                title = `New ${requestName} for Approval`;
                message = `${creatorName} has submitted a ${requestName} (${request.requestCode || request.TRnumber || request.id}) requiring your approval.`;
            } else if (nextStatus === 'pending_ceo') {
                recipients = await NewUser.findAll({ where: { role: 'CEO' } });
                title = `${requestName}: CEO Approval Required`;
                message = `${requestName} (${request.requestCode || request.TRnumber || request.id}) has passed initial checks and now requires CEO approval.`;
            }
        } 
        // 2. Pending Finance Check (Price Check)
        else if (nextStatus === 'price_checking') {
            recipients = await NewUser.findAll({
                where: {
                    department: { [Op.in]: ['Accounts', 'Finance'] },
                    role: { [Op.in]: ['MANAGER', 'STAFF'] }
                }
            });
            title = `${requestName}: Price Check Required`;
            message = `${requestName} (${request.requestCode || request.TRnumber || request.id}) is pending a Price Check by the Finance Department.`;
        }
        // 3. Pending Ticket Send / Booking (Final Finance Action)
        else if (nextStatus === 'pending_ticket_send') {
            recipients = await NewUser.findAll({
                where: {
                    department: { [Op.in]: ['Accounts', 'Finance'] },
                    role: { [Op.in]: ['MANAGER', 'STAFF'] }
                }
            });
            title = `${requestName}: Booking Required`;
            message = `${requestName} (${request.requestCode || request.TRnumber || request.id}) has been approved by the CEO and is now pending final Booking/Ticket Send by Finance.`;
        }
        // 4. Pending Payment Clearance (Advance Request only)
        else if (nextStatus === 'pending_payment') {
            recipients = await NewUser.findAll({
                where: {
                    department: { [Op.in]: ['Accounts', 'Finance'] },
                    role: 'MANAGER'
                }
            });
            title = `${requestName}: Payment Clearance Pending`;
            message = `Advance Request ${request.requestCode || request.id} has been approved by the CEO and is now pending final payment clearance by the Account Manager.`;
        }
        // 5. Final Approval
        else if (nextStatus === 'approved') {
            const requester = await NewUser.findByPk(request.userId);
            if (requester) recipients = [requester];
            
            title = `${requestName} Approved & Cleared`;
            message = `Your ${requestName} ${request.TRnumber || request.requestCode} has been approved and cleared!`;
            
            const paymentDetails = typeof request.paymentCleared === 'string' ? JSON.parse(request.paymentCleared) : request.paymentCleared;
            const paidAmount = paymentDetails?.finalAmount || request.totalAmount;
            
            emailHtml = `
                <h3>Payment Cleared!</h3>
                <p>Hi ${requester?.firstName || 'User'},</p>
                <p>Your ${requestName} <b>${request.requestCode || request.id}</b> has been finalized.</p>
                <p><b>Approved Amount:</b> Rs.${paidAmount}</p>
                <p>Please check your account or the portal for details.</p>
            `;
        }
        // 6. Rejected
        else if (nextStatus === 'rejected') {
            const requester = await NewUser.findByPk(request.userId);
            if (requester) recipients = [requester];

            title = `${requestName} Rejected`;
            message = `Your ${requestName} (${request.TRnumber || request.requestCode}) has been rejected. Reason: ${request.rejectionReason || request.rejection_reason || 'Not specified'}`;
        }
        // 7. Returned / Return
        else if (nextStatus === 'returned' || nextStatus === 'return') {
            const requester = await NewUser.findByPk(request.userId);
            if (requester) recipients = [requester];

            title = `${requestName} Returned`;
            message = `Your ${requestName} (${request.TRnumber || request.requestCode}) has been returned for modification.`;
        }
        // 8. Cancelled
        else if (nextStatus === 'cancelled') {
            const requester = await NewUser.findByPk(request.userId);
            if (requester) recipients.push(requester);

            const ceos = await NewUser.findAll({ where: { role: 'CEO' } });
            ceos.forEach(ceo => {
                if (!recipients.some(r => r.id === ceo.id)) recipients.push(ceo);
            });

            title = `${requestName} Cancelled`;
            message = `${requestName} (${request.TRnumber || request.requestCode}) has been cancelled.`;
        }
        // 9. On Hold
        else if (nextStatus === 'on_hold' || nextStatus === 'onHold') {
            const requester = await NewUser.findByPk(request.userId);
            if (requester) recipients = [requester];

            title = `${requestName} On Hold`;
            message = `Your ${requestName} (${request.TRnumber || request.requestCode}) has been placed on hold.`;
        }

        // Send Navbar Notifications & Push Notifications
        if (recipients.length > 0) {
            const bulkNotifs = recipients.map(user => ({
                recipientId: user.id,
                type: requestName,
                title: title,
                message: message,
                isRead: false,
                entityType: requestName === 'Advance Request' ? 'AdvanceRequest' : requestName === 'Travel Request' ? 'TravelRequest' : requestName === 'Accommodation Request' ? 'AccommodationRequest' : 'Request',
                entityId: request.id,
                metadata: {
                    requestId: request.id,
                    requestCode: request.TRnumber || request.requestCode,
                    status: nextStatus
                }
            }));

            await Notification.bulkCreate(bulkNotifs);

            // Send FCM Push Notification
            const userIds = recipients.map(u => u.id).filter(Boolean);
            if (userIds.length > 0) {
                sendPushNotification({
                    userIds,
                    title: title,
                    body: message,
                    data: {
                        type: requestName,
                        requestId: String(request.id),
                        requestCode: String(request.TRnumber || request.requestCode || ''),
                        status: String(nextStatus)
                    }
                }).catch(err => console.error('[FCM] Push Notification Error:', err.message));
            }

            // Send Emails (Concurrently)
            await Promise.all(recipients.map(user => {
                if (user.email) {
                    return sendEmail({
                        to: user.email,
                        subject: `${title} - ${request.TRnumber || request.requestCode}`,
                        html: emailHtml || `<p>${message}</p><p>Please log in to the portal to take action.</p>`
                    }).catch(emailErr => {
                        console.error(`[Notification] Failed to send email to ${user.email}:`, emailErr.message);
                    });
                }
                return Promise.resolve();
            }));
        }
    } catch (err) {
        console.error('[Notification] Error in notifyNextStep:', err);
    }
};

module.exports = { notifyFinanceStaff, notifyNextStep };