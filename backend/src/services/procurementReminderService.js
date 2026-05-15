const cron = require('node-cron');
const moment = require('moment');
const { Op } = require('sequelize');
const { 
  PurchaseRequest, 
  PurchaseRequestItem, 
  PurchaseRequestApproval, 
  PurchaseOrder, 
  PurchaseOrderItem, 
  PurchaseOrderApproval,
  NewUser,
  Products
} = require('../models');
const { sendEmail } = require('./emailService');
const { createAndDispatchNotifications, NotificationTypes } = require('./notificationService');
const logger = require('../utils/logger');

/**
 * Utility to format currency consistently in emails
 */
const formatCurrency = (value) => {
  const num = parseFloat(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
};

/**
 * Identify the current pending user for a PR/PO or Product
 */
const sendProcurementReminders = async () => {
    logger.info('⏰ Running daily procurement approval reminders...');

    const pendingDataByUser = {}; // Map: userId -> { user, prs: [], pos: [], products: [] }

    const getOrCreateUserBucket = (user) => {
        if (!user || !user.id) return null;
        if (!pendingDataByUser[user.id]) {
            pendingDataByUser[user.id] = {
                user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
                prs: [],
                pos: [],
                products: []
            };
        }
        return pendingDataByUser[user.id];
    };

    try {
        // 1. COLLECT PENDING PURCHASE REQUESTS
        const pendingPrs = await PurchaseRequest.findAll({
            where: {
                status: { [Op.in]: ['SUBMITTED', 'QUOTE_PENDING', 'QUOTE_SUBMITTED'] }
            },
            include: [
                { model: NewUser, as: 'requester' },
                { model: PurchaseRequestItem, as: 'items' },
                { 
                    model: PurchaseRequestApproval, 
                    as: 'approvals',
                    where: { status: 'PENDING' },
                    required: false
                }
            ]
        });

        for (const pr of pendingPrs) {
            let targetUsers = [];

            if (pr.status === 'QUOTE_PENDING') {
                // Target: ALL ADMINS
                const admins = await NewUser.findAll({ where: { role: 'ADMIN', isActive: true } });
                targetUsers = admins;
            } else {
                // Target: Current Pending Approver (lowest level)
                const currentApproverRecord = (pr.approvals || [])
                    .sort((a, b) => a.approvalLevel - b.approvalLevel)[0];
                
                if (currentApproverRecord) {
                    const user = await NewUser.findByPk(currentApproverRecord.approverId);
                    if (user) targetUsers = [user];
                }
            }

            for (const user of targetUsers) {
                const bucket = getOrCreateUserBucket(user);
                if (bucket) bucket.prs.push(pr);
            }
        }

        // 2. COLLECT PENDING PURCHASE ORDERS
        const pendingPos = await PurchaseOrder.findAll({
            where: { status: 'PENDING' },
            include: [
                { model: NewUser, as: 'requester' },
                { model: PurchaseOrderItem, as: 'items' },
                {
                    model: PurchaseOrderApproval,
                    as: 'approvals',
                    where: { status: 'PENDING' },
                    required: false
                }
            ]
        });

        for (const po of pendingPos) {
            const currentApproverRecord = (po.approvals || [])[0]; // POs are simpler based on your model
            if (currentApproverRecord) {
                const user = await NewUser.findByPk(currentApproverRecord.approverId);
                if (user) {
                    const bucket = getOrCreateUserBucket(user);
                    if (bucket) bucket.pos.push(po);
                }
            }
        }

        // 3. COLLECT PENDING PRODUCTS (Receipts)
        const pendingProducts = await Products.findAll({
            where: { status: 'PENDING' },
            include: [{ model: NewUser, as: 'deliveredBy' }]
        });

        for (const product of pendingProducts) {
            // Target: The person assigned to deliver/receive, or Admin if none
            let targetUsers = [];
            if (product.deliveredBy) {
                targetUsers = [product.deliveredBy];
            } else {
                const admins = await NewUser.findAll({ where: { role: 'ADMIN', isActive: true } });
                targetUsers = admins;
            }

            for (const user of targetUsers) {
                const bucket = getOrCreateUserBucket(user);
                if (bucket) bucket.products.push(product);
            }
        }

        // 4. DISPATCH REMINDERS (Digest Format)
        for (const userId of Object.keys(pendingDataByUser)) {
            const data = pendingDataByUser[userId];
            const { user, prs, pos, products } = data;

            if (!user.email) continue;

            const subject = `🔔 Procurement Reminder: ${prs.length + pos.length + products.length} Items Pending Your Action`;
            
            let prHtml = '';
            if (prs.length > 0) {
                prHtml = `
                    <h3 style="color: #1e40af; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">Pending Purchase Requests</h3>
                    ${prs.map(pr => {
                        const quotes = pr.quoteDocument ? JSON.parse(pr.quoteDocument).quotes : [];
                        const selectedQuote = quotes[pr.adminSelectedQuoteIndex] || null;
                        
                        return `
                        <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin-bottom: 20px; border: 1px solid #e2e8f0;">
                            <p><strong>PR Number:</strong> ${pr.prNumber} <span style="margin-left: 20px; color: #64748b;">(Status: ${pr.status})</span></p>
                            <p><strong>Requested By:</strong> ${pr.requester ? pr.requester.firstName + ' ' + pr.requester.lastName : 'N/A'}</p>
                            <p><strong>Date:</strong> ${moment(pr.created_at).format('DD MMM YYYY, h:mm A')}</p>
                            
                            <table style="width: 100%; border-collapse: collapse; margin-top: 10px; background: #fff;">
                                <thead>
                                    <tr style="background: #f1f5f9;">
                                        <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: left;">Item</th>
                                        <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">Qty</th>
                                        <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: right;">Unit Price</th>
                                        <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: right;">GST</th>
                                        <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: right;">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${pr.items.map(item => `
                                        <tr>
                                            <td style="padding: 8px; border: 1px solid #cbd5e1;">${item.itemDescription}</td>
                                            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">${item.quantity}</td>
                                            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: right;">${formatCurrency(item.unitPrice)}</td>
                                            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: right;">${item.gstRate}%</td>
                                            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: right;">${formatCurrency(item.totalPrice)}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>

                            ${selectedQuote ? `
                                <div style="margin-top: 15px; padding: 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px;">
                                    <p style="margin: 0; color: #92400e;"><strong>Selected Quote:</strong> ${selectedQuote.vendorName || selectedQuote.quoteNumber}</p>
                                    <p style="margin: 0; color: #92400e;"><strong>Quote Price:</strong> ${formatCurrency(selectedQuote.price)}</p>
                                    ${pr.ceoNegotiatedAmount || pr.accountsNegotiatedAmount || pr.approverNegotiatedAmount ? `
                                        <p style="margin: 0; color: #7c3aed;"><strong>Negotiated:</strong> ${formatCurrency(pr.ceoNegotiatedAmount || pr.accountsNegotiatedAmount || pr.approverNegotiatedAmount)}</p>
                                    ` : ''}
                                </div>
                            ` : ''}
                        </div>`;
                    }).join('')}
                `;
            }

            let poHtml = '';
            if (pos.length > 0) {
                poHtml = `
                    <h3 style="color: #1e40af; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-top: 30px;">Pending Purchase Orders</h3>
                    ${pos.map(po => `
                        <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin-bottom: 20px; border: 1px solid #e2e8f0;">
                            <p><strong>PO Number:</strong> ${po.poNumber}</p>
                            <p><strong>Requested By:</strong> ${po.requester ? po.requester.firstName + ' ' + po.requester.lastName : 'N/A'}</p>
                            <p><strong>Total Amount:</strong> ${formatCurrency(po.totalAmount)}</p>
                            <p><strong>Items:</strong> ${po.items.map(i => i.itemDescription).join(', ')}</p>
                        </div>
                    `).join('')}
                `;
            }

            let productHtml = '';
            if (products.length > 0) {
                productHtml = `
                    <h3 style="color: #1e40af; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-top: 30px;">Pending Product Receipts</h3>
                    <ul style="padding-left: 20px;">
                        ${products.map(p => `<li>PRD Number: <strong>${p.prdNumber}</strong>, Received Qty: ${p.received_qty}</li>`).join('')}
                    </ul>
                `;
            }

            const html = `
                <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 800px; padding: 20px; color: #334155;">
                    <h2 style="color: #1e293b; border-bottom: 3px solid #3b82f6; padding-bottom: 10px;">Daily Procurement Reminder</h2>
                    <p>Hello ${user.firstName},</p>
                    <p>You have items in the procurement workflow awaiting your action. Please review the details below and log in to the dashboard to proceed.</p>
                    
                    ${prHtml}
                    ${poHtml}
                    ${productHtml}

                    <div style="margin-top: 40px; text-align: center;">
                        <a href="${process.env.FRONTEND_URL || 'https://api.inventory.indianrailwayads.com'}/procurement" 
                           style="background: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                           Go to Dashboard
                        </a>
                    </div>

                    <p style="margin-top: 40px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 20px;">
                        This is an automated system notification. Please do not reply to this email.
                    </p>
                </div>
            `;

            // A. Send Email Reminder
            try {
                await sendEmail({ to: user.email, subject, html });
                logger.info(`✅ Reminder email sent to ${user.email} (PRs: ${prs.length}, POs: ${pos.length})`);
            } catch (err) {
                logger.error(`❌ Failed to send reminder email to ${user.email}:`, err.message);
            }

            // B. Send UI Notification (Once per user)
            try {
                await createAndDispatchNotifications({
                    recipients: [user],
                    type: 'PROCUREMENT_REMINDER',
                    title: 'Pending Approvals Reminder',
                    message: `You have ${prs.length + pos.length} pending procurement items awaiting your action.`,
                    metadata: { prCount: prs.length, poCount: pos.length }
                });
            } catch (err) {
                logger.error(`❌ Failed to create UI reminder for ${user.email}:`, err.message);
            }
        }

    } catch (err) {
        logger.error('❌ Error executing procurement reminders:', err);
    }
};

/**
 * Initialize Cron Jobs for reminders
 * 1. 10:30 AM ('30 10 * * *')
 * 2. 04:30 PM ('30 16 * * *')
 */
const initProcurementCron = () => {
    // 10:30 AM
    cron.schedule('30 10 * * *', () => {
        sendProcurementReminders();
    });

    // 04:30 PM
    cron.schedule('30 16 * * *', () => {
        sendProcurementReminders();
    });

    logger.info('🚀 Procurement Reminders Cron initialized (Daily at 10:30 AM and 4:30 PM)');
};

module.exports = { initProcurementCron, sendProcurementReminders };
