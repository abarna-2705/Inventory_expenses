const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');
const FcmToken = require('../models/FcmToken');
const logger = require('../utils/logger');

let firebaseAdminInitialized = false;

function initFirebaseAdmin() {
  if (firebaseAdminInitialized) return true;

  const possiblePaths = [
    path.join(__dirname, '../../firebase-service-account.json'),
    path.join(__dirname, '../../firebase-service-account.json.json'),
  ];

  let serviceAccountPath = possiblePaths.find(p => fs.existsSync(p));

  if (!serviceAccountPath) {
    logger.warn('FCM: firebase-service-account.json not found in backend root. Push notifications disabled.');
    return false;
  }

  try {
    const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    firebaseAdminInitialized = true;
    logger.info('FCM: Firebase Admin SDK initialized successfully');
    return true;
  } catch (error) {
    logger.error('FCM: Failed to initialize Firebase Admin SDK', { error: error.message });
    return false;
  }
}

// Try initializing on startup
initFirebaseAdmin();

/**
 * Register or update an FCM token for a user or supplier
 */
const saveFcmToken = async ({ userId, supplierId, token, platform = 'web', app }) => {
  if (!token) return null;
  const resolvedApp = app || (supplierId ? 'ninjasuppliers' : 'invexpenses');
  try {
    const [fcmTokenRec] = await FcmToken.findOrCreate({
      where: { token },
      defaults: { userId, supplierId, platform, app: resolvedApp },
    });

    // Update owner if changed
    if (fcmTokenRec.userId !== userId || fcmTokenRec.supplierId !== supplierId || fcmTokenRec.platform !== platform || fcmTokenRec.app !== resolvedApp) {
      fcmTokenRec.userId = userId;
      fcmTokenRec.supplierId = supplierId;
      fcmTokenRec.platform = platform;
      fcmTokenRec.app = resolvedApp;
      await fcmTokenRec.save();
    }
    return fcmTokenRec;
  } catch (error) {
    logger.error('FCM: Failed to save FCM token', { error: error.message });
    return null;
  }
};

/**
 * Unregister an FCM token
 */
const removeFcmToken = async (token) => {
  try {
    await FcmToken.destroy({ where: { token } });
  } catch (error) {
    logger.error('FCM: Failed to remove FCM token', { error: error.message });
  }
};

/**
 * Send push notification to target user IDs or supplier IDs
 */
const sendPushNotification = async ({ userIds = [], supplierIds = [], title, body, data = {}, app }) => {
  if (!initFirebaseAdmin()) return;

  const resolvedApp = app || (supplierIds.length ? 'ninjasuppliers' : 'invexpenses');
  try {
    const whereConditions = [];
    if (userIds.length > 0) whereConditions.push({ userId: userIds });
    if (supplierIds.length > 0) whereConditions.push({ supplierId: supplierIds });

    if (whereConditions.length === 0) return;

    const { Op } = require('sequelize');
    const tokensRecs = await FcmToken.findAll({
      where: {
        [Op.and]: [
          { app: resolvedApp },
          { [Op.or]: whereConditions }
        ]
      },
      order: [['updated_at', 'DESC']],
      attributes: ['userId', 'supplierId', 'token'],
    });

    const tokens = Array.from(new Set(
      tokensRecs
        .map((rec) => rec.token)
        .filter(Boolean)
    ));
    if (tokens.length === 0) {
      logger.info('FCM: No valid tokens found for the requested recipients');
      return { success: true, successCount: 0, failureCount: 0, staleTokens: [] };
    }

    // Firebase multicast supports up to 500 tokens per call
    const batchSize = 500;
    const stringData = {};
    Object.keys(data || {}).forEach(k => {
      stringData[k] = typeof data[k] === 'object' ? JSON.stringify(data[k]) : String(data[k]);
    });

    let totalSuccessCount = 0;
    let totalFailureCount = 0;
    const staleTokens = [];

    for (let i = 0; i < tokens.length; i += batchSize) {
      const batchTokens = tokens.slice(i, i + batchSize);
      const safeTitle = String(title || 'Inventory Notification').slice(0, 100);
      const safeBody = String(body || '').slice(0, 200);
      const appIcon = resolvedApp === 'ninjasuppliers' ? '/ninjalogo-black.png' : '/invexpenses-icon.png';
      const appBadge = resolvedApp === 'ninjasuppliers' ? '/ninjalogo-black.png' : '/invexpenses-icon.png';
      const apnsTopic = resolvedApp === 'ninjasuppliers'
        ? 'com.ninjamedia.ninjasuppliers'
        : 'com.ninjamedia.invexpenses';

      const message = {
        tokens: batchTokens,
        notification: {
          title: safeTitle,
          body: safeBody,
        },
        data: {
          ...stringData,
          title: safeTitle,
          body: safeBody,
          sound: 'default',
          type: stringData.type || 'GENERAL',
          app: resolvedApp,
        },
        webpush: {
          notification: {
            icon: appIcon,
            badge: appBadge,
            title: safeTitle,
            body: safeBody,
          },
        },
        android: {
          notification: {
            sound: 'default',
            priority: 'high',
            title: safeTitle,
            body: safeBody,
          },
        },
        apns: {
          headers: {
            'apns-priority': '10',
            'apns-push-type': 'alert',
            'apns-topic': apnsTopic,
          },
          payload: {
            aps: {
              alert: {
                title: safeTitle,
                body: safeBody,
              },
              sound: 'default',
              badge: 1,
              'content-available': 1,
              'mutable-content': 1,
            },
          },
        },
      };

      const response = await admin.messaging().sendEachForMulticast(message);
      totalSuccessCount += response.successCount || 0;
      totalFailureCount += response.failureCount || 0;
      logger.info(`FCM: Sent ${response.successCount} push notifications (${response.failureCount} failed)`);

      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          console.log('❌ FCM FAILURE DETAIL:', {
            tokenPreview: batchTokens[idx].substring(0, 25) + '...',
            errorCode: resp.error?.code,
            errorMessage: resp.error?.message,
            fullError: JSON.stringify(resp.error)
          });
        } else {
          console.log('✅ FCM SUCCESS:', {
            tokenPreview: batchTokens[idx].substring(0, 25) + '...',
            messageId: resp.messageId
          });
        }
      });

      // Clean up invalid / unregistered tokens
      if (response.failureCount > 0) {
        const failedTokens = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success) {
            const errCode = resp.error?.code;
            if (errCode === 'messaging/invalid-registration-token' ||
              errCode === 'messaging/registration-token-not-registered') {
              failedTokens.push(batchTokens[idx]);
            }
          }
        });
        if (failedTokens.length > 0) {
          await FcmToken.destroy({ where: { token: failedTokens } });
          staleTokens.push(...failedTokens);
          logger.info(`FCM: Cleaned up ${failedTokens.length} stale tokens`);
        }
      }
    }

    return {
      success: totalFailureCount === 0,
      successCount: totalSuccessCount,
      failureCount: totalFailureCount,
      staleTokens
    };
  } catch (error) {
    logger.error('FCM: Error sending push notification', { error: error.message });
    return { success: false, error: error.message, successCount: 0, failureCount: 0, staleTokens: [] };
  }
};

module.exports = {
  saveFcmToken,
  removeFcmToken,
  sendPushNotification,
};