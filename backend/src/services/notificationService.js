const { Op } = require('sequelize');
const Notification = require('../models/Notification');
const NewUser = require('../models/NewUser');
const NotificationContact = require('../models/NotificationContact');
const { isEmailConfigured, sendEmail } = require('./emailService');
const { isWhatsAppConfigured, sendWhatsAppMessage } = require('./whatsappService');
const logger = require('../utils/logger');

const notificationEmailProfile = (process.env.NOTIFICATION_EMAIL_PROFILE || '').trim().toLowerCase() || null;

const NotificationTypes = Object.freeze({
  PURCHASE_ORDER_CREATED: 'PURCHASE_ORDER_CREATED',
  PURCHASE_ORDER_FULLY_APPROVED: 'PURCHASE_ORDER_FULLY_APPROVED',
  PURCHASE_ORDER_REJECTED: 'PURCHASE_ORDER_REJECTED',
  PURCHASE_REQUEST_SUBMITTED: 'PURCHASE_REQUEST_SUBMITTED',
  PURCHASE_REQUEST_APPROVED: 'PURCHASE_REQUEST_APPROVED',
  PURCHASE_REQUEST_REJECTED: 'PURCHASE_REQUEST_REJECTED',
  PURCHASE_REQUEST_FULLY_APPROVED: 'PURCHASE_REQUEST_FULLY_APPROVED',
  INVENTORY_CREATED: 'INVENTORY_CREATED',
  INVENTORY_UPDATED: 'INVENTORY_UPDATED',
  INVENTORY_DEACTIVATED: 'INVENTORY_DEACTIVATED',
  INVENTORY_STOCK_UPDATED: 'INVENTORY_STOCK_UPDATED',
  CATEGORY_CREATED: 'CATEGORY_CREATED',
  UNIT_CREATED: 'UNIT_CREATED',
  SUPPLIER_CREATED: 'SUPPLIER_CREATED',
  SUPPLIER_UPDATED: 'SUPPLIER_UPDATED',
  SUPPLIER_DEACTIVATED: 'SUPPLIER_DEACTIVATED',
  SUPPLIER_RATING_UPDATED: 'SUPPLIER_RATING_UPDATED',
  USER_PROFILE_UPDATED: 'USER_PROFILE_UPDATED',
  PROCUREMENT_REMINDER: 'PROCUREMENT_REMINDER',
});

const resolveActorLabel = (actor) => {
  if (!actor) return 'System';
  
  // Try getFullName method first
  if (typeof actor.getFullName === 'function') {
    const fullName = actor.getFullName();
    if (fullName?.trim()) return fullName.trim();
  }

  // Try firstName and lastName
  const nameParts = [actor.firstName, actor.lastName].filter(Boolean).join(' ').trim();
  if (nameParts) return nameParts;

  // Fallback to username or email
  return actor.username || actor.email || 'A user';
};

const buildAdminList = async () => {
  const admins = await NewUser.findAll({
    where: { role: 'ADMIN', isActive: true },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone'],
  });
  return admins;
};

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
  if (!requester?.id) {
    logger.warn('notifyRequestOwner skipped: No valid requester object or ID provided', { type, entityId });
    return null;
  }

  try {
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
  } catch (error) {
    logger.error('Failed to notify request owner', { 
      error: error.message, 
      stack: error.stack,
      requesterId: requester.id,
      prId: entityId 
    });
    return null;
  }
};

const getNotificationsForUser = async (userId, { limit = 20, offset = 0 } = {}) => {
  return Notification.findAndCountAll({
    where: { recipientId: userId },
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });
};

const markNotificationRead = async (notificationId, recipientId) => {
  const notification = await Notification.findOne({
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

const notifyUsers = async ({ users, type, title, message, entityType, entityId, metadata, actorId }) => {
  if (!users?.length) return [];
  return createAndDispatchNotifications({
    recipients: users,
    type,
    title,
    message,
    entityType,
    entityId,
    metadata,
    actorId,
    includeActor: false,
  });
};

const notifyPOStakeholders = async ({
  purchaseOrder,
  approvers = [], 
  creator = null,
  type,
  title,
  message,
  metadata,
  actorId
}) => {
  try {
    const recipientsMap = new Map();

    const admins = await buildAdminList();
    const ceo = await findCeoAccount();
    admins.forEach(u => recipientsMap.set(u.id, u));
    if (ceo) recipientsMap.set(ceo.id, ceo);

    if (creator) {
      recipientsMap.set(creator.id, creator);
    }
    
    if (Array.isArray(approvers)) {
      approvers.forEach(u => recipientsMap.set(u.id, u));
    }

    const finalRecipients = Array.from(recipientsMap.values());

    return createAndDispatchNotifications({
      recipients: finalRecipients,
      type,
      title,
      message,
      entityType: 'purchaseOrder',
      entityId: purchaseOrder.id,
      metadata,
      actorId,
      includeActor: false,
    });
  } catch (error) {
    logger.error('Failed to notify PO stakeholders', { error: error.message });
    return [];
  }
};

module.exports = {
  NotificationTypes,
  notifySuperAdmins,
  notifyManagersAndCeo,
  notifyRequestOwner,
  notifyUsers,
  getNotificationsForUser,
  markNotificationRead,
  resolveActorLabel,
  notifyPOStakeholders,
};
