const { Op } = require('sequelize');
const Notification = require('../models/Notification');
const NewUser = require('../models/NewUser');
const NotificationContact = require('../models/NotificationContact');
const { isEmailConfigured, sendEmail } = require('./emailService');
const { isWhatsAppConfigured, sendWhatsAppMessage } = require('./interaktService');
const { sendPushNotification } = require('./fcmService');
const logger = require('../utils/logger');

const notificationEmailProfile = (process.env.NOTIFICATION_EMAIL_PROFILE || '').trim().toLowerCase() || null;

const NotificationTypes = Object.freeze({
  PURCHASE_ORDER_SUBMITTED: 'PURCHASE_ORDER_SUBMITTED',
  PURCHASE_ORDER_CREATED: 'PURCHASE_ORDER_CREATED',
  PURCHASE_ORDER_PENDING_APPROVAL: 'PURCHASE_ORDER_PENDING_APPROVAL',
  PURCHASE_ORDER_FULLY_APPROVED: 'PURCHASE_ORDER_FULLY_APPROVED',
  PURCHASE_ORDER_REJECTED: 'PURCHASE_ORDER_REJECTED',
  PURCHASE_ORDER_RETURNED: 'PURCHASE_ORDER_RETURNED',
  PURCHASE_ORDER_CANCELLED: 'PURCHASE_ORDER_CANCELLED',
  PURCHASE_ORDER_DELETED: 'PURCHASE_ORDER_DELETED',
  PURCHASE_ORDER_ON_HOLD: 'PURCHASE_ORDER_ON_HOLD',
  PURCHASE_REQUEST_SUBMITTED: 'PURCHASE_REQUEST_SUBMITTED',
  PURCHASE_REQUEST_UPDATED: 'PURCHASE_REQUEST_UPDATED',
  PURCHASE_REQUEST_APPROVED: 'PURCHASE_REQUEST_APPROVED',
  PURCHASE_REQUEST_REJECTED: 'PURCHASE_REQUEST_REJECTED',
  PURCHASE_REQUEST_FULLY_APPROVED: 'PURCHASE_REQUEST_FULLY_APPROVED',
  PURCHASE_REQUEST_RETURNED: 'PURCHASE_REQUEST_RETURNED',
  PURCHASE_REQUEST_CANCELLED: 'PURCHASE_REQUEST_CANCELLED',
  PURCHASE_REQUEST_DELETED: 'PURCHASE_REQUEST_DELETED',
  PURCHASE_REQUEST_ON_HOLD: 'PURCHASE_REQUEST_ON_HOLD',
  PRODUCT_CREATED: 'PRODUCT_CREATED',
  PRODUCT_APPROVED: 'PRODUCT_APPROVED',
  PRODUCT_REJECTED: 'PRODUCT_REJECTED',
  PRODUCT_RETURNED: 'PRODUCT_RETURNED',
  PRODUCT_CANCELLED: 'PRODUCT_CANCELLED',
  PRODUCT_DELETED: 'PRODUCT_DELETED',
  PRODUCT_ON_HOLD: 'PRODUCT_ON_HOLD',
  INVOICE_CREATED: 'INVOICE_CREATED',
  INVOICE_PAYMENT_CLEARED: 'INVOICE_PAYMENT_CLEARED',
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

const buildCeoList = async () => {
  const ceos = await NewUser.findAll({
    where: { role: 'CEO', isActive: true },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone'],
  });
  return ceos;
};

const buildManagerList = async () => {
  const managers = await NewUser.findAll({
    where: { role: 'MANAGER', isActive: true },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department'],
  });
  return managers;
};

const findCeoAccount = async () => {
  // First: try to find a CEO-role user
  const ceoRoleUser = await NewUser.findOne({
    where: { role: 'CEO', isActive: true },
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department'],
    order: [['id', 'ASC']],
  });

  if (ceoRoleUser) return ceoRoleUser;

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

const escapeHtml = (value) => {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const isPlainObject = (value) => {
  return value && typeof value === 'object' && !Array.isArray(value);
};

const normalizeTableMetadata = (value) => {
  if (Array.isArray(value) && value.length > 0 && value.every(isPlainObject)) {
    const columns = Array.from(
      value.reduce((set, row) => {
        Object.keys(row).forEach((key) => set.add(key));
        return set;
      }, new Set())
    );

    const rows = value.map((row) => columns.map((column) => row[column]));
    return { columns, rows };
  }

  if (
    isPlainObject(value)
    && Array.isArray(value.columns)
    && Array.isArray(value.rows)
  ) {
    return {
      columns: value.columns,
      rows: value.rows,
    };
  }

  return null;
};

const formatScalarValue = (value) => {
  if (value === null || value === undefined) return '-';
  if (Array.isArray(value) || isPlainObject(value)) {
    try {
      return JSON.stringify(value);
    } catch (error) {
      return String(value);
    }
  }
  return String(value);
};

const buildHtmlTable = ({ columns, rows }) => {
  const headerCells = columns
    .map((column) => `<th style="border:1px solid #d1d5db;padding:6px 8px;background:#f8fafc;text-align:left;">${escapeHtml(column)}</th>`)
    .join('');

  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((value) => `<td style="border:1px solid #d1d5db;padding:6px 8px;">${escapeHtml(formatScalarValue(value))}</td>`)
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  return `<table style="border-collapse:collapse;width:100%;margin:8px 0 12px 0;"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
};

const buildTextSummary = (message, metadata) => {
  const entries = formatMetadataEntries(metadata);
  if (!entries.length) {
    return message;
  }

  const lines = entries.map(({ key, value }) => {
    const table = normalizeTableMetadata(value);
    if (!table) {
      return `${key}: ${formatScalarValue(value)}`;
    }

    const header = table.columns.join(' | ');
    const rows = table.rows.map((row) => row.map((cell) => formatScalarValue(cell)).join(' | '));
    return `${key}:\n${header}${rows.length ? `\n${rows.join('\n')}` : ''}`;
  });
  return `${message}\n\nDetails:\n${lines.join('\n')}`;
};

const buildHtmlSummary = (message, metadata) => {
  const entries = formatMetadataEntries(metadata);
  if (!entries.length) return `<p>${escapeHtml(message)}</p>`;

  const listItems = [];
  const tableBlocks = [];

  entries.forEach(({ key, value }) => {
    const table = normalizeTableMetadata(value);

    if (table) {
      tableBlocks.push(`<p><strong>${escapeHtml(key)}:</strong></p>${buildHtmlTable(table)}`);
      return;
    }

    listItems.push(`<li><strong>${escapeHtml(key)}:</strong> ${escapeHtml(formatScalarValue(value))}</li>`);
  });

  const detailsIntro = listItems.length || tableBlocks.length ? '<p><strong>Details:</strong></p>' : '';
  const listBlock = listItems.length ? `<ul>${listItems.join('')}</ul>` : '';
  const tablesBlock = tableBlocks.join('');

  return `<p>${escapeHtml(message)}</p>${detailsIntro}${listBlock}${tablesBlock}`;
};

const buildWhatsAppBodyValues = ({ title, message, metadata, type }) => {
  const summary = buildTextSummary(message, metadata);
  const typeLabel = type ? `Type: ${type}` : '';

  return [title, summary, typeLabel].filter(Boolean);
};

const dispatchExternalAlerts = async ({ recipients, title, message, metadata, type }) => {
  const emailReady = isEmailConfigured();
  const whatsappReady = isWhatsAppConfigured();

  if (!emailReady && !whatsappReady) return;

  const baseRecipients = Array.isArray(recipients) ? recipients : [];

  // Resolve missing email or phone for recipients that have an id
  const missingIds = new Set();
  baseRecipients.forEach(r => {
    if (r?.id && (r.email === undefined || r.email === null || r.phone === undefined || r.phone === null)) {
      missingIds.add(r.id);
    }
  });

  const resolvedData = new Map();
  if (missingIds.size > 0) {
    try {
      const users = await NewUser.findAll({
        where: { id: Array.from(missingIds) },
        attributes: ['id', 'email', 'phone'],
      });
      users.forEach(u => {
        resolvedData.set(u.id, { email: u.email, phone: u.phone });
      });
    } catch (error) {
      logger.error('Failed to resolve missing recipient details', { error: error.message, ids: Array.from(missingIds) });
    }
  }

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
    let email = recipient?.email;
    let phone = recipient?.phone;

    if (recipient?.id && resolvedData.has(recipient.id)) {
      const resolved = resolvedData.get(recipient.id);
      if (email === undefined || email === null) email = resolved.email;
      if (phone === undefined || phone === null) phone = resolved.phone;
    }

    if (email) addEmailTarget(email);
    if (phone) addWhatsAppTarget(phone);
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
  const whatsappBodyValues = buildWhatsAppBodyValues({ title, message, metadata, type });

  // Dispatch all notifications
  const jobs = [
    ...Array.from(emailTargets).map(email => 
      sendEmail({ to: email, subject, text: textBody, html: htmlBody, profile: notificationEmailProfile })
    ),
    ...Array.from(whatsappTargets).map(phone => 
      sendWhatsAppMessage({ to: phone, bodyValues: whatsappBodyValues, notificationType: type })
    )
  ];

  if (jobs.length) {
    const settled = await Promise.allSettled(jobs);
    const failed = settled.filter((entry) => {
      if (entry.status === 'rejected') return true;
      const value = entry.value || {};
      return value.success === false;
    });
    const skipped = settled.filter((entry) => entry.status === 'fulfilled' && entry.value?.skipped);

    if (failed.length) {
      logger.warn('External notification dispatch had failures', {
        totalJobs: jobs.length,
        failedJobs: failed.length,
      });
    }

    if (skipped.length) {
      logger.info('External notification dispatch skipped some jobs', {
        totalJobs: jobs.length,
        skippedJobs: skipped.length,
      });
    }
  }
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

    // Dispatch external alerts (email & whatsapp)
    await dispatchExternalAlerts({ recipients, title, message, metadata, type });

    // Dispatch FCM push notifications
    const targetUserIds = payload.map(p => p.recipientId).filter(Boolean);
    if (targetUserIds.length > 0) {
      sendPushNotification({
        userIds: targetUserIds,
        title,
        body: message,
        data: { type: type || 'GENERAL', entityType: entityType || '', entityId: entityId || '' },
      }).catch(err => logger.error('FCM dispatch error', { error: err.message }));
    }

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

    // Also include CEO-role users
    const ceosRoleList = await buildCeoList();
    ceosRoleList.forEach(c => {
      if (!recipients.some(r => r.id === c.id)) recipients.push(c);
    });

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

const notifyCeos = async ({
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
    const ceos = await buildCeoList();
    if (!ceos.length) return [];
    return createAndDispatchNotifications({
      recipients: ceos,
      type, title, message, entityType, entityId, metadata, actorId, includeActor
    });
  } catch (error) {
    logger.error('Failed to notify CEOs', { error: error.message, stack: error.stack });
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
        id: requester.id,
        email: requester.email,
        phone: requester.phone,
      }],
      title,
      message,
      metadata,
      type,
    });

    sendPushNotification({
      userIds: [requester.id],
      title,
      body: message,
      data: { type: type || 'GENERAL', entityType: entityType || '', entityId: entityId || '' },
    }).catch(err => logger.error('FCM dispatch error', { error: err.message }));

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
  notifyCeos,
  notifyRequestOwner,
  notifyUsers,
  getNotificationsForUser,
  markNotificationRead,
  resolveActorLabel,
  notifyPOStakeholders,
  createAndDispatchNotifications,
};
