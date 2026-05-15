const Notification = require('../models/Notification');
const NewUser = require('../models/NewUser');
const { PurchaseRequest } = require('../models/Procurement');
const ChatRoom = require('../models/ChatRoom');
const ChatMessage = require('../models/ChatMessage');
const { Op } = require('sequelize');
const { sendEmail } = require('../utils/emailService');

async function notifyChatUsers({ prId, senderId, message }) {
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
    const shortMessage =
        message.length > 100 ? message.substring(0, 100) + '...' : message;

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


    // ✅ ONLY SAVE NOTIFICATION
    await Notification.bulkCreate(notifications);
}

function extractMentions(message) {
  const matches = message.match(/@(\w+)/g);
  if (!matches) return [];
  return matches.map(m => m.replace('@', ''));
}

async function notifyTaggedUsers({ message, senderId, pr }) {

  const usernames = extractMentions(message);
  if (!usernames.length) return;

  const taggedUsers = await NewUser.findAll({
    where: {
      username: { [Op.in]: usernames },
      isActive: true
    }
  });

  if (!taggedUsers.length) return;

  const sender = await NewUser.findByPk(senderId);

  for (const user of taggedUsers) {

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

    // 📧 Send Email
    if (user.email) {
      await sendEmail({
        to: user.email,
        subject: `You were tagged in Workflow – ${pr.prNumber}`,
        html: `
          <p>Hello ${user.firstName},</p>
          <p><strong>${sender.firstName} ${sender.lastName}</strong> tagged you in workflow chat.</p>
          <p><b>Message:</b> ${message}</p>
          <p>Please login to check the workflow.</p>
        `
      });
    }
  }
}

module.exports = { notifyChatUsers, notifyTaggedUsers };