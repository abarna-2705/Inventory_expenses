const Notification = require('../models/Notification');
const NewUser = require('../models/NewUser');
const { PurchaseRequest } = require('../models/Procurement');
const { Op, fn, col, where } = require('sequelize');
const { isEmailConfigured, sendEmail } = require('./emailService');
const { isWhatsAppConfigured, sendWhatsAppMessage } = require('./interaktService');
const { sendPushNotification } = require('./fcmService');
const logger = require('../utils/logger');

const notificationEmailProfile = (process.env.NOTIFICATION_EMAIL_PROFILE || '').trim().toLowerCase() || null;

const buildShortMessage = (value, max = 160) => {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.length > max ? `${text.substring(0, max)}...` : text;
};

const notifyExternalChannels = async ({ user, subject, html, whatsappText, whatsappNotificationType }) => {
  const jobs = [];

  logger.info('Attempting chat external notification', {
    userId: user?.id || null,
    email: user?.email || null,
    phone: user?.phone || null,
    emailConfigured: isEmailConfigured(),
    whatsappConfigured: isWhatsAppConfigured()
  });

  if (isEmailConfigured() && user?.email) {
    jobs.push(sendEmail({
      to: user.email,
      subject,
      html,
      text: whatsappText,
      profile: notificationEmailProfile,
    }));
  } else if (!isEmailConfigured()) {
    logger.warn('Chat email skipped: email transport is not configured', { userId: user?.id || null });
  } else if (!user?.email) {
    logger.warn('Chat email skipped: recipient has no email', { userId: user?.id || null });
  }

  if (isWhatsAppConfigured() && user?.phone) {
    jobs.push(sendWhatsAppMessage({
      to: user.phone,
      body: whatsappText,
      notificationType: whatsappNotificationType,
    }));
  }

  if (!jobs.length) {
    logger.info('Chat external notification skipped: no email/phone target', { userId: user?.id || null });
    return;
  }

  const settled = await Promise.allSettled(jobs);

  settled.forEach((result, idx) => {
    if (result.status === 'rejected') {
      logger.error(`Notification job ${idx} threw an exception`, { error: result.reason?.message || String(result.reason) });
    } else if (result.value?.success === false) {
      logger.error(`Notification job ${idx} failed`, { error: result.value.error?.message || result.value.reason || 'Unknown error' });
    } else if (result.value?.skipped) {
      logger.warn(`Notification job ${idx} skipped`, { reason: result.value.reason || 'Skipped' });
    }
  });

  const failed = settled.filter((entry) => {
    if (entry.status === 'rejected') return true;
    return entry.value?.success === false;
  }).length;
  const skipped = settled.filter((entry) => entry.status === 'fulfilled' && entry.value?.skipped).length;

  logger.info('Chat external notification result', {
    userId: user?.id || null,
    totalJobs: jobs.length,
    failedJobs: failed,
    skippedJobs: skipped,
  });
};

async function notifyChatUsers({ prId, senderId, message }) {
  try {
    // 🔹 Get PR with related users (ONLY existing associations)
    const pr = await PurchaseRequest.findByPk(prId, {
      include: [
        { association: 'requester' },
        {
          association: 'approvals',
          include: [{ association: 'approver' }]
        }
      ]
    });

    if (!pr) return;

    const userIds = new Set();

    // Add requester
    if (pr.requesterId) {
      userIds.add(pr.requesterId);
    }

    // Add approvers
    pr.approvals?.forEach(a => {
      if (a.approverId) {
        userIds.add(a.approverId);
      }
    });

    // 🔹 Get ALL active users to notify everyone
    const allActiveUsers = await NewUser.findAll({
      where: {
        isActive: true,
        id: { [Op.ne]: senderId }
      },
      attributes: ['id'],
      raw: true
    });

    allActiveUsers.forEach(u => userIds.add(u.id));

    if (userIds.size === 0) return;

    // 🔹 Get sender details
    const sender = await NewUser.findByPk(senderId);

    const title = `New message in ${pr.prNumber}`;
    const shortMessage = buildShortMessage(message, 100);

    const notifications = [];

    for (const userId of userIds) {
      notifications.push({
        recipientId: userId,
        actorId: senderId,
        type: 'WORKFLOW_CHAT',
        title,
        message: `${sender.firstName} ${sender.lastName} sent a message: "${shortMessage}"`,
        entityType: 'PURCHASE_REQUEST',
        entityId: prId,
        metadata: {
          prNumber: pr.prNumber
        }
      });
    }


    // Save in-app notifications
    await Notification.bulkCreate(notifications);

    // Send FCM Push Notifications
    const userIdsArray = Array.from(userIds);
    if (userIdsArray.length > 0) {
      sendPushNotification({
        userIds: userIdsArray,
        title,
        body: `${sender.firstName} ${sender.lastName} sent a message: "${shortMessage}"`,
        data: { type: 'WORKFLOW_CHAT', prId: String(prId) }
      }).catch(err => logger.error('FCM dispatch error for chat', { error: err.message }));
    }

    const recipients = await NewUser.findAll({
      where: {
        id: { [Op.in]: Array.from(userIds) },
        isActive: true,
      },
      attributes: ['id', 'firstName', 'lastName', 'email', 'phone'],
      raw: true,
    });

    const senderName = `${sender?.firstName || ''} ${sender?.lastName || ''}`.trim() || 'A user';
    const whatsappText = `${senderName} sent a message in ${pr.prNumber}: "${shortMessage}"`;

    await Promise.allSettled(recipients.map((user) => {
      const html = `
        <p>Hello ${user.firstName || 'User'},</p>
        <p><strong>${senderName}</strong> sent a new workflow chat message in <strong>${pr.prNumber}</strong>.</p>
        <p><b>Message:</b> ${shortMessage}</p>
        <p>Please login to review and respond.</p>
      `;

      return notifyExternalChannels({
        user,
        subject: `Workflow chat update - ${pr.prNumber}`,
        html,
        whatsappText,
        whatsappNotificationType: 'WORKFLOW_CHAT',
      });
    }));
  } catch (error) {
    logger.error('notifyChatUsers failed', { error: error.message, stack: error.stack, prId });
  }
}

function extractMentions(message) {
  const matches = String(message || '').match(/@([a-zA-Z0-9._-]+)/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map((match) => match.replace('@', '').trim()).filter(Boolean)));
}

async function notifyTaggedUsers({ message, senderId, pr }) {
  try {

    const usernames = extractMentions(message);
    console.log('[CHAT_TAG_MENTIONS]', { prId: pr?.id || null, mentions: usernames });
    if (!usernames.length) return;

    const loweredMentions = usernames.map((entry) => entry.toLowerCase());

    const taggedUsers = await NewUser.findAll({
      where: {
        [Op.or]: [
          { username: { [Op.in]: usernames } },
          where(fn('LOWER', col('username')), { [Op.in]: loweredMentions }),
          where(fn('LOWER', col('first_name')), { [Op.in]: loweredMentions }),
        ],
        isActive: true
      }
    });

    if (!taggedUsers.length) {
      console.log('[CHAT_TAG_RESOLVE_NONE]', { prId: pr?.id || null, mentions: usernames });
      logger.warn('No tagged users resolved from chat message mentions', { prId: pr?.id, mentions: usernames });
      return;
    }

    console.log('[CHAT_TAG_RESOLVED]', {
      prId: pr?.id || null,
      recipients: taggedUsers.map((u) => ({ id: u.id, username: u.username, email: u.email || null })),
    });

    logger.info('Tagged users resolved', { prId: pr?.id, mentionCount: usernames.length, taggedUsers: taggedUsers.map((u) => u.username) });

    const sender = await NewUser.findByPk(senderId);
    const senderName = `${sender?.firstName || ''} ${sender?.lastName || ''}`.trim() || 'A user';
    const shortMessage = buildShortMessage(message, 160);

    for (const userInstance of taggedUsers) {
      const user = userInstance.get({ plain: true });

      // 🔔 Create Notification
      await Notification.create({
        recipientId: user.id,
        actorId: senderId,
        type: 'MENTION',
        title: `You were mentioned in ${pr.prNumber}`,
        message: `${sender.firstName} ${sender.lastName} mentioned you in workflow chat`,
        entityType: 'PURCHASE_REQUEST',
        entityId: pr.id
      });

      const html = `
      <p>Hello ${user.firstName || 'User'},</p>
      <p><strong>${senderName}</strong> tagged you in workflow chat for <strong>${pr.prNumber}</strong>.</p>
      <p><b>Message:</b> ${shortMessage}</p>
      <p>Please login to check the workflow.</p>
    `;

      await notifyExternalChannels({
        user,
        subject: `You were tagged in workflow - ${pr.prNumber}`,
        html,
        whatsappText: `${senderName} tagged you in ${pr.prNumber}. Message: "${shortMessage}"`,
        whatsappNotificationType: 'WORKFLOW_TAGGED_CHAT',
      });
    }

    // Send FCM Push Notifications for all tagged users
    const taggedUserIds = taggedUsers.map(u => u.id);
    if (taggedUserIds.length > 0) {
      sendPushNotification({
        userIds: taggedUserIds,
        title: `You were mentioned in ${pr.prNumber}`,
        body: `${sender.firstName} ${sender.lastName} mentioned you in workflow chat. Message: "${shortMessage}"`,
        data: { type: 'WORKFLOW_MENTION', prId: String(pr.id) }
      }).catch(err => logger.error('FCM dispatch error for mentions', { error: err.message }));
    }
  } catch (error) {
    logger.error('Tagged-user chat notification failed', { error: error.message, stack: error.stack, prId: pr?.id });
  }
}

module.exports = { notifyChatUsers, notifyTaggedUsers };