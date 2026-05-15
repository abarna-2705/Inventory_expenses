const { Op } = require('sequelize');
const Notification = require('../models/Notification');
const Supplier = require('../models/Supplier');
const NotificationContact = require('../models/NotificationContact');
const { isEmailConfigured, sendEmail } = require('./emailService');
const { isWhatsAppConfigured, sendWhatsAppMessage } = require('./whatsappService');
const logger = require('../utils/logger');
const NewUser = require('../models/NewUser');
const SupplierNotification = require('../models/SupplierNotification');

const notificationEmailProfile = (process.env.NOTIFICATION_EMAIL_PROFILE || '').trim().toLowerCase() || null;

const NotificationTypes = Object.freeze({
  PURCHASE_ORDER_CREATED: 'PURCHASE_ORDER_CREATED',
  PURCHASE_ORDER_FULLY_APPROVED: 'PURCHASE_ORDER_FULLY_APPROVED',
  PURCHASE_ORDER_REJECTED: 'PURCHASE_ORDER_REJECTED',
  PURCHASE_REQUEST_SUBMITTED: 'PURCHASE_REQUEST_SUBMITTED',
  PURCHASE_REQUEST_REJECTED: 'PURCHASE_REQUEST_REJECTED',
  PURCHASE_REQUEST_FULLY_APPROVED: 'PURCHASE_REQUEST_FULLY_APPROVED',
  
});

const resolveActorLabel = (actor) => {
  if (!actor) return 'System';
  
  // Try getFullName method first
  if (typeof actor.getFullName === 'function') {
    const fullName = actor.getFullName();
    if (fullName?.trim()) return fullName.trim();
  }

  // Try firstName and lastName
  const nameParts = [actor.name].filter(Boolean).join(' ').trim();
  if (nameParts) return nameParts;

  // Fallback to username or email
  return actor.name || actor.email || 'A user';
};

const buildAdminList = async () => {
  const admins = await NewUser.findAll({
    where: { role: 'ADMIN', isActive: true },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone'],
  });
  return admins;
};

const buildCompanyName = async () => {
    const companyName = await Supplier.findAll()
    return companyName;
}

const buildManagerList = async () => {
  const managers = await NewUser.findAll({
    where: { role: 'MANAGER', isActive: true },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department'],
  });
  return managers;
};

const findCeoAccount = async () => {
  const ceoLookups = [];
  if (process.env.DEFAULT_CEO_EMAIL) {
    ceoLookups.push({ email: process.env.DEFAULT_CEO_EMAIL });
  }
  if (process.env.DEFAULT_CEO_USERNAME) {
    ceoLookups.push({ username: process.env.DEFAULT_CEO_USERNAME });
  }
  ceoLookups.push({ department: { [Op.like]: '%Chief Executive%' } });

  const ceo = await NewUser.findOne({
    where: {
      role: 'ADMIN',
      isActive: true,
      [Op.or]: ceoLookups,
    },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department'],
    order: [['id', 'ASC']],
  });

  if (ceo) {
    return ceo;
  }

  const fallbackAdmin = await NewUser.findOne({
    where: { role: 'ADMIN', isActive: true },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department'],
    order: [['id', 'ASC']],
  });

  return fallbackAdmin;
};

const formatMetadataEntries = (metadata) => {
  if (!metadata || typeof metadata !== 'object') return [];
  
  return Object.entries(metadata)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => ({ key, value }));
};

const buildTextSummary = (message, metadata) => {
  const entries = formatMetadataEntries(metadata);
  if (!entries.length) {
    return message;
  }return message;

  const lines = entries.map(({ key, value }) => `${key}: ${value}`);
  return `${message}\n\nDetails:\n${lines.join('\n')}`;
};

const buildHtmlSummary = (message, metadata) => {
  const entries = formatMetadataEntries(metadata);
  if (!entries.length) return `<p>${message}</p>`;

  const items = entries.map(({ key, value }) => `<li><strong>${key}:</strong> ${value}</li>`).join('');};

const dispatchExternalAlerts = async ({ recipients, title, message, metadata, type }) => {
  const emailReady = isEmailConfigured();
  const whatsappReady = isWhatsAppConfigured();

  if (!emailReady && !whatsappReady) return;

  const baseRecipients = Array.isArray(recipients) ? recipients : [];

  // Load configured contacts once
  let configuredContacts = [];
  try {
    configuredContacts = await NotificationContact.findAll({ where: { isActive: true } });
  } catch (error) {
    logger.error('Failed to load notification contacts', { error: error.message, stack: error.stack });
  }

  const emailTargets = new Set();
  const whatsappTargets = new Set();

  // Helper functions to add targets
  const addEmailTarget = (email) => {
    if (emailReady && email) emailTargets.add(String(email).toLowerCase());
  };

  const addWhatsAppTarget = (phone) => {
    if (whatsappReady && phone) whatsappTargets.add(String(phone).trim());
  };

  // Collect all targets
  baseRecipients.forEach(recipient => {
    if (recipient?.email) addEmailTarget(recipient.email);
    if (recipient?.phone) addWhatsAppTarget(recipient.phone);
  });

  configuredContacts.forEach(contact => {
    if (contact.contactType === 'email' && contact.allowEmail) addEmailTarget(contact.email);
    if (contact.contactType === 'phone' && contact.allowWhatsApp) addWhatsAppTarget(contact.phone);
  });

  if (emailTargets.size === 0 && whatsappTargets.size === 0) return;

  // Prepare message content
  const subjectPrefix = process.env.NOTIFICATION_EMAIL_SUBJECT_PREFIX || '[Inventory]';
  const subjectSuffix = type ? `[${type}]` : '';
  const subject = `${subjectPrefix} ${title} ${subjectSuffix}`.replace(/\s+/g, ' ').trim();
  const textBody = buildTextSummary(message, metadata);
  const htmlBody = buildHtmlSummary(message, metadata);
  const whatsappBody = [title, subjectSuffix ? `Type: ${type}` : null, buildTextSummary(message, metadata)]
    .filter(Boolean)
    .join('\n\n');

  // Dispatch all notifications
  const jobs = [
    ...Array.from(emailTargets).map(email => 
      sendEmail({ to: email, subject, text: textBody, html: htmlBody, profile: notificationEmailProfile })
    ),
    ...Array.from(whatsappTargets).map(phone => 
      sendWhatsAppMessage({ to: phone, body: whatsappBody })
    )
  ];

  if (jobs.length) await Promise.allSettled(jobs);
};

const createNotifications = async (records) => {
  if (!records?.length) return [];
  return Notification.bulkCreate(records, { returning: true });
};

// Optimized: Generic notification creator to reduce duplication
const createAndDispatchNotifications = async ({
  recipients,
  type,
  title,
  message,
  entityType,
  entityId,
  metadata,
  actorId,
  includeActor = false
}) => {
  if (!recipients?.length) return [];

  try {
    // Filter recipients and prepare payload
    const payload = recipients
      .filter(recipient => includeActor || recipient.id !== actorId)
      .map(recipient => ({
        recipientId: recipient.id,
        actorId: actorId || null,
        type,
        title,
        message,
        entityType: entityType || null,
        entityId: entityId || null,
        metadata: metadata || null,
      }));

    // Include actor if requested and not already included
    if (includeActor && actorId && !payload.some(entry => entry.recipientId === actorId)) {
      payload.push({
        recipientId: actorId,
        actorId,
        type,
        title,
        message,
        entityType: entityType || null,
        entityId: entityId || null,
        metadata: metadata || null,
      });
    }

    if (!payload.length) return [];

    // Create notifications
    const notifications = await createNotifications(payload);

    // Dispatch external alerts
    await dispatchExternalAlerts({ recipients, title, message, metadata, type });

    return notifications;
  } catch (error) {
    logger.error('Failed to create notifications', { error: error.message, stack: error.stack });
    return [];
  }
};

const notifySuperAdmins = async ({
  type,
  title,
  message,
  entityType,
  entityId,
  metadata,
  actorId,
  includeActor = false,
}) => {
  const admins = await buildAdminList();
  if (!admins.length) return [];

  return createAndDispatchNotifications({
    recipients: admins,
    type,
    title,
    message,
    entityType,
    entityId,
    metadata,
    actorId,
    includeActor
  });
};

const notifySupplierCompany = async ({
  type,
  title,
  message,
  entityType,
  entityId,
  metadata,
  actorId,
  includeActor = false,
}) => {
  const compName = await buildCompanyName();
  if (!compName.length) return [];

  return createAndDispatchNotifications({
    recipients: compName,
    type,
    title,
    message,
    entityType,
    entityId,
    metadata,
    actorId,
    includeActor
  });
};


const notifyManagersAndCeo = async ({
  type,
  title,
  message,
  entityType,
  entityId,
  metadata,
  actorId,
  includeActor = false,
}) => {
  try {
    const [managers, ceo] = await Promise.all([buildManagerList(), findCeoAccount()]);
    const recipients = [...managers];
    
    // Add CEO if not already in the list
    if (ceo && !recipients.some(entry => entry.id === ceo.id)) {
      recipients.push(ceo);
    }

    if (!recipients.length) return [];

    return createAndDispatchNotifications({
      recipients,
      type,
      title,
      message,
      entityType,
      entityId,
      metadata,
      actorId,
      includeActor
    });
  } catch (error) {
    logger.error('Failed to notify managers/CEO', { error: error.message, stack: error.stack });
    return [];
  }
};



const notifyRequestOwner = async ({
  requester,
  type,
  title,
  message,
  entityType,
  entityId,
  metadata,
  actorId,
}) => {
  if (!requester) {
    return null;
  }

  const payload = [{
    recipientId: requester.id,
    actorId: actorId || null,
    type,
    title,
    message,
    entityType: entityType || null,
    entityId: entityId || null,
    metadata: metadata || null,
  }];

  const notifications = await createNotifications(payload);

  await dispatchExternalAlerts({
    recipients: [{
      email: requester.email,
      phone: requester.phone,
    }],
    title,
    message,
    metadata,
    type,
  });

  return notifications;
};

const getNotificationsForUser = async (userId, { limit = 20, offset = 0 } = {}) => {
  return Notification.findAndCountAll({
    where: { recipientId: userId },
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });
};

const getNotificationsForSupplier = async (userId, { limit = 20, offset = 0 } = {}) => {
  return SupplierNotification.findAndCountAll({
    where: { recipientId: userId },
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });
};

const markNotificationRead = async (notificationId, recipientId) => {
  const notification = await SupplierNotification.findOne({
    where: { id: notificationId, recipientId },
  });

  if (!notification) {
    return null;
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return notification;
};

const notifySuppliersOfPR = async (purchaseRequest, items) => {
  if (!items || !items.length) return;

  for (const item of items) {
    if (item.supplierEmail) {
      // 1. UI Notification (if supplier is registered)
      try {
        const supplierObj = await Supplier.findOne({ where: { email: item.supplierEmail } });
        if (supplierObj) {
          await SupplierNotification.create({
            recipientId: supplierObj.id,
            actorId: null,
            type: 'PURCHASE_REQUEST_SUBMITTED',
            title: 'Product Approval Request',
            message: `Your Product ${item.itemDescription || item.itemName || ''} is sent for Request approval.`,
            entityType: 'purchaseRequest',
            entityId: purchaseRequest.id,
            metadata: { prNumber: purchaseRequest.prNumber }
          });
        }
      } catch (uiNotifErr) {
        logger.warn('Failed to create Supplier UI notification', { error: uiNotifErr.message });
      }

      // 2. Email Notification
      try {
        await sendEmail({
          to: item.supplierEmail,
          subject: `Purchase Request Raised: ${item.itemDescription || item.itemName}`,
          html: `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
              <div style="background: linear-gradient(135deg, #7c3aed, #5b21b6); padding: 24px 28px;">
                <h2 style="margin: 0; color: #fff; font-size: 18px; font-weight: 700;">Product Approval Request</h2>
                <p style="margin: 4px 0 0; color: rgba(255,255,255,0.8); font-size: 13px;">Ninja media Creation</p>
              </div>
              <div style="padding: 24px 28px; background: #fff;">
                <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
                  Hello <strong>${item.supplierName || 'Supplier'}</strong>,
                </p>
                <p style="margin: 0 0 20px; color: #374151; font-size: 16px; font-weight: bold;">
                  Your Product is sent to the Request approval in Ninja media Creation
                </p>
                <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                  Here are the details of the product requested:
                </p>
                
                ${item.imgUrl ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${item.imgUrl}" style="max-width: 150px; border-radius: 8px; border: 1px solid #e2e8f0;"/></div>` : ''}

                <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border-radius: 8px; overflow: hidden; margin-bottom: 20px;">
                  <tr>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-size: 13px; font-weight: 600; width: 40%;">Product Name</td>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #1e293b; font-size: 14px; font-weight: 700;">${item.itemDescription || item.itemName || 'N/A'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-size: 13px; font-weight: 600;">Category</td>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #1e293b; font-size: 14px; font-weight: 700;">${item.category || 'General'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-size: 13px; font-weight: 600;">Quality / Quantity</td>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #1e293b; font-size: 14px; font-weight: 700;">${item.quantity || 0}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-size: 13px; font-weight: 600;">Price</td>
                    <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #1e293b; font-size: 14px; font-weight: 700;">₹${Number(item.unitPrice || 0).toLocaleString()}</td>
                  </tr>
                </table>
                <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
                  Thanks,<br/>Ninja media Creation Team
                </p>
              </div>
            </div>
          `
        });
      } catch (emailErr) {
        logger.warn('Supplier PR email failed', { error: emailErr.message, email: item.supplierEmail });
      }
    }
  }
};

const notifyWinningSupplier = async (purchaseRequest, quote) => {
  if (!quote || !quote.supplierName) return;

  try {
    const supplierObj = await Supplier.findOne({ 
      where: { 
        [Op.or]: [
          { name: quote.supplierName },
          { email: quote.supplierEmail || '' }
        ]
      } 
    });

    if (supplierObj) {
      await SupplierNotification.create({
        recipientId: supplierObj.id,
        actorId: null,
        type: 'QUOTE_APPROVED',
        title: 'Quote Approved!',
        message: `Your quote for PR ${purchaseRequest.prNumber} has been approved. A Purchase Order will be generated soon.`,
        entityType: 'purchaseRequest',
        entityId: purchaseRequest.id,
        metadata: { prNumber: purchaseRequest.prNumber, amount: quote.ceoApprovedPrice || quote.price }
      });
    }

    const emailTo = quote.supplierEmail || (supplierObj ? supplierObj.email : null);
    if (emailTo) {
      await sendEmail({
        to: emailTo,
        subject: `Quote Approved: PR ${purchaseRequest.prNumber}`,
        html: `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #10b981, #059669); padding: 24px 28px;">
              <h2 style="margin: 0; color: #fff; font-size: 18px; font-weight: 700;">Quote Approved ✅</h2>
              <p style="margin: 4px 0 0; color: rgba(255,255,255,0.8); font-size: 13px;">Ninja media Creation</p>
            </div>
            <div style="padding: 24px 28px; background: #fff;">
              <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
                Hello <strong>${quote.supplierName}</strong>,
              </p>
              <p style="margin: 0 0 20px; color: #374151; font-size: 16px;">
                We are pleased to inform you that your quote for <strong>PR ${purchaseRequest.prNumber}</strong> has been approved.
              </p>
              <div style="background: #f8fafc; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; font-size: 14px; color: #64748b;">Approved Amount:</p>
                <p style="margin: 4px 0 0; font-size: 24px; font-weight: 700; color: #1e293b;">₹${Number(quote.ceoApprovedPrice || quote.price).toLocaleString()}</p>
              </div>
              <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                Our procurement team will reach out to you shortly with the official Purchase Order.
              </p>
              <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
                Thanks,<br/>Ninja media Creation Team
              </p>
            </div>
          </div>
        `
      });
    }
  } catch (err) {
    logger.warn('Failed to notify winning supplier', { error: err.message });
  }
};

const notifySupplierOfPOCreation = async (purchaseOrder, supplier) => {
  if (!supplier) return;

  try {
    await SupplierNotification.create({
      recipientId: supplier.id,
      actorId: null,
      type: 'PURCHASE_ORDER_CREATED',
      title: 'New Purchase Order Received',
      message: `You have received a new Purchase Order (${purchaseOrder.poNumber}). Please review the details.`,
      entityType: 'purchaseOrder',
      entityId: purchaseOrder.id,
      metadata: { poNumber: purchaseOrder.poNumber }
    });

    if (supplier.email) {
      await sendEmail({
        to: supplier.email,
        subject: `New Purchase Order: ${purchaseOrder.poNumber}`,
        html: `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #2563eb, #1d4ed8); padding: 24px 28px;">
              <h2 style="margin: 0; color: #fff; font-size: 18px; font-weight: 700;">New Purchase Order</h2>
              <p style="margin: 4px 0 0; color: rgba(255,255,255,0.8); font-size: 13px;">Ninja media Creation</p>
            </div>
            <div style="padding: 24px 28px; background: #fff;">
              <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
                Hello <strong>${supplier.name}</strong>,
              </p>
              <p style="margin: 0 0 20px; color: #374151; font-size: 16px;">
                We have generated a new Purchase Order <strong>${purchaseOrder.poNumber}</strong> for you.
              </p>
              <div style="background: #f8fafc; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; font-size: 14px; color: #64748b;">Total Amount:</p>
                <p style="margin: 4px 0 0; font-size: 24px; font-weight: 700; color: #1e293b;">₹${Number(purchaseOrder.totalAmount || 0).toLocaleString()}</p>
              </div>
              <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                Please access the supplier portal to view the details or reply to this email for any clarifications.
              </p>
              <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
                Thanks,<br/>Ninja media Creation Team
              </p>
            </div>
          </div>
        `
      });
    }
  } catch (err) {
    logger.warn('Failed to notify supplier of PO creation', { error: err.message });
  }
};

const notifySupplierOfPOApproval = async (purchaseOrder, supplier) => {
  if (!supplier) return;

  try {
    await SupplierNotification.create({
      recipientId: supplier.id,
      actorId: null,
      type: 'PURCHASE_ORDER_FULLY_APPROVED',
      title: 'Purchase Order Approved',
      message: `Your Purchase Order (${purchaseOrder.poNumber}) has been officially approved. Please process the order.`,
      entityType: 'purchaseOrder',
      entityId: purchaseOrder.id,
      metadata: { poNumber: purchaseOrder.poNumber }
    });

    if (supplier.email) {
      await sendEmail({
        to: supplier.email,
        subject: `Purchase Order Approved: ${purchaseOrder.poNumber}`,
        html: `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #10b981, #059669); padding: 24px 28px;">
              <h2 style="margin: 0; color: #fff; font-size: 18px; font-weight: 700;">Purchase Order Approved ✅</h2>
              <p style="margin: 4px 0 0; color: rgba(255,255,255,0.8); font-size: 13px;">Ninja media Creation</p>
            </div>
            <div style="padding: 24px 28px; background: #fff;">
              <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
                Hello <strong>${supplier.name}</strong>,
              </p>
              <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                We are pleased to inform you that Purchase Order <strong>${purchaseOrder.poNumber}</strong> has been officially approved.
              </p>
              <div style="background: #f8fafc; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; font-size: 14px; color: #64748b;">Total Amount:</p>
                <p style="margin: 4px 0 0; font-size: 24px; font-weight: 700; color: #1e293b;">₹${Number(purchaseOrder.totalAmount || 0).toLocaleString()}</p>
              </div>
              <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                Please proceed with processing the order for fulfillment.
              </p>
              <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
                Thanks,<br/>Ninja media Creation Team
              </p>
            </div>
          </div>
        `
      });
    }
  } catch (err) {
    logger.warn('Failed to notify supplier of PO approval', { error: err.message });
  }
};

const notifySupplierOfDelivery = async (purchaseOrder, supplier, numItems, isFullyDelivered) => {
  if (!supplier) return;

  const deliveryType = isFullyDelivered ? 'Total Delivery' : 'Partial Delivery';
  
  try {
    await SupplierNotification.create({
      recipientId: supplier.id,
      actorId: null,
      type: 'INVENTORY_STOCK_UPDATED',
      title: `${deliveryType} Recorded`,
      message: `${numItems} items for PO ${purchaseOrder.poNumber} were recorded as received. ${isFullyDelivered ? 'The PO is now complete.' : ''}`,
      entityType: 'purchaseOrder',
      entityId: purchaseOrder.id,
      metadata: { poNumber: purchaseOrder.poNumber }
    });

    if (supplier.email) {
      await sendEmail({
        to: supplier.email,
        subject: `Delivery Recorded: PO ${purchaseOrder.poNumber}`,
        html: `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #0ea5e9, #0284c7); padding: 24px 28px;">
              <h2 style="margin: 0; color: #fff; font-size: 18px; font-weight: 700;">Delivery Update 📦</h2>
              <p style="margin: 4px 0 0; color: rgba(255,255,255,0.8); font-size: 13px;">Ninja media Creation</p>
            </div>
            <div style="padding: 24px 28px; background: #fff;">
              <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
                Hello <strong>${supplier.name}</strong>,
              </p>
              <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                We have registered a <strong>${deliveryType.toLowerCase()}</strong> for Purchase Order <strong>${purchaseOrder.poNumber}</strong>.
              </p>
              <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                 <strong>${numItems}</strong> items have been marked as received in our inventory.
                 ${isFullyDelivered ? 'This completes the order entirely.' : ''}
              </p>
              <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
                Thanks,<br/>Ninja media Creation Team
              </p>
            </div>
          </div>
        `
      });
    }
  } catch(err) {
    logger.warn('Failed to notify supplier of delivery', { error: err.message });
  }
};

module.exports = {
  NotificationTypes,
  notifySuperAdmins,
  notifySupplierCompany,
  notifyManagersAndCeo,
  notifyRequestOwner,
  getNotificationsForSupplier,
  markNotificationRead,
  resolveActorLabel,
  notifySuppliersOfPR,
  notifyWinningSupplier,
  notifySupplierOfPOCreation,
  notifySupplierOfDelivery,
  notifySupplierOfPOApproval
};

