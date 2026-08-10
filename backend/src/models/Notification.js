const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Notification = sequelize.define('Notification', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  recipientId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'recipient_id',
  },
  actorId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'actor_id',
  },
  type: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false,
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  entityType: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'entity_type',
  },
  entityId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'entity_id',
  },
  metadata: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const rawValue = this.getDataValue('metadata');
      if (!rawValue) {
        return null;
      }
      try {
        return JSON.parse(rawValue);
      } catch (error) {
        return rawValue;
      }
    },
    set(value) {
      if (value === null || value === undefined) {
        this.setDataValue('metadata', null);
      } else {
        this.setDataValue('metadata', JSON.stringify(value));
      }
    },
  },
  isRead: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_read',
  },
  readAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'read_at',
  },
}, {
  tableName: 'notifications',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  hooks: {
    afterCreate: async (notification, options) => {
      try {
        const { sendPushNotification } = require('../services/fcmService');
        if (notification.recipientId) {
          sendPushNotification({
            userIds: [notification.recipientId],
            title: notification.title || 'Inventory Notification',
            body: notification.message || '',
            data: { 
              type: notification.type || 'GENERAL', 
              entityType: notification.entityType || '', 
              entityId: notification.entityId ? String(notification.entityId) : '' 
            }
          }).catch(err => console.error('FCM AfterCreate Hook Error:', err.message));
        }
      } catch (err) {
        console.error('FCM AfterCreate Hook Error:', err.message);
      }
    },
    afterBulkCreate: async (notifications, options) => {
      try {
        const { sendPushNotification } = require('../services/fcmService');
        // Group by title/body to avoid sending 100 individual push calls if they share content,
        // but for simplicity, we can do it individually or extract one common title/body.
        // Actually, let's group by title + message
        const groups = {};
        for (const notif of notifications) {
          const key = `${notif.title}|${notif.message}`;
          if (!groups[key]) {
            groups[key] = {
              title: notif.title,
              message: notif.message,
              type: notif.type,
              entityType: notif.entityType,
              entityId: notif.entityId,
              userIds: new Set()
            };
          }
          if (notif.recipientId) groups[key].userIds.add(notif.recipientId);
        }

        for (const key in groups) {
          const group = groups[key];
          if (group.userIds.size > 0) {
            sendPushNotification({
              userIds: Array.from(group.userIds),
              title: group.title || 'Inventory Notification',
              body: group.message || '',
              data: {
                type: group.type || 'GENERAL',
                entityType: group.entityType || '',
                entityId: group.entityId ? String(group.entityId) : ''
              }
            }).catch(err => console.error('FCM AfterBulkCreate Hook Error:', err.message));
          }
        }
      } catch (err) {
        console.error('FCM AfterBulkCreate Hook Error:', err.message);
      }
    }
  }
});

module.exports = Notification;