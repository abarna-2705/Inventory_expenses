const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const ChatRoom = require('../models/ChatRoom');
const ChatMessage = require('../models/ChatMessage');
const NewUser = require('../models/NewUser');
const ChatReadStatus = require('../models/ChatReadStatus');
const { notifyChatUsers } = require('../services/chatNotificationService');
const { notifyTaggedUsers } = require('../services/chatNotificationService');
const { PurchaseRequest } = require('../models/Procurement');
const logger = require('../utils/logger');

const router = express.Router();

router.get('/users/search', auth, async (req, res) => {
    try {
        const { query } = req.query;

        const whereCondition = {
            isActive: true,
            id: { [Op.ne]: req.user.id }
        };

        if (query && query.trim().length > 0) {
            whereCondition[Op.or] = [
                { firstName: { [Op.like]: `%${query}%` } },
                { lastName: { [Op.like]: `%${query}%` } },
                { username: { [Op.like]: `%${query}%` } }
            ];
        }

        const users = await NewUser.findAll({
            where: whereCondition,
            attributes: ['id', 'firstName', 'lastName', 'username'],
            limit: 10
        });

        res.json(users);
    } catch (error) {
        console.error('User search error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search users'
        });
    }
});

router.get('/unread-counts', auth, asyncHandler(async (req, res) => {
    try {
        const rooms = await ChatRoom.findAll({
            include: [{
                model: ChatReadStatus,
                as: 'readStatuses',
                where: { userId: req.user.id },
                required: false
            }]
        });

        const results = {};
        for (const room of rooms) {
            const lastReadAt = room.readStatuses && room.readStatuses[0]
                ? room.readStatuses[0].lastReadAt
                : new Date(0);

            const unreadCount = await ChatMessage.count({
                where: {
                    roomId: room.id,
                    senderId: { [Op.ne]: req.user.id },
                    createdAt: { [Op.gt]: lastReadAt }
                }
            });

            if (unreadCount > 0) {
                results[room.prId] = unreadCount;
            }
        }

        res.json(results);
    } catch (error) {
        console.error('Error fetching unread counts:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
}));

router.post('/:prId/read', auth, asyncHandler(async (req, res) => {
    const { prId } = req.params;
    let room = await ChatRoom.findOne({ where: { prId } });

    if (!room) {
        // If room doesn't exist, user definitely hasn't read anything, 
        // but we might as well create it if they are "reading" it.
        room = await ChatRoom.create({ prId });
    }

    // Upsert the read status
    const [readStatus, created] = await ChatReadStatus.findOrCreate({
        where: { userId: req.user.id, roomId: room.id },
        defaults: { lastReadAt: new Date() }
    });

    if (!created) {
        readStatus.lastReadAt = new Date();
        await readStatus.save();
    }

    res.json({ success: true });
}));

router.get('/:prId', auth, async (req, res) => {
    const { prId } = req.params;

    const room = await ChatRoom.findOne({ where: { prId } });
    if (!room) return res.json([]);

    const messages = await ChatMessage.findAll({
        where: { roomId: room.id },
        include: [{ model: NewUser, as: 'sender' }],
        order: [['createdAt', 'ASC']]
    });

    res.json(messages);
});

router.post('/:prId', auth, asyncHandler(async (req, res) => {
    const { prId } = req.params;
    const { message } = req.body;

    let room = await ChatRoom.findOne({ where: { prId } });

    if (!room) {
        room = await ChatRoom.create({ prId });
    }

    const newMessage = await ChatMessage.create({
        roomId: room.id,
        senderId: req.user.id,
        message
    });

    // 🔥 GET PR HERE
    const pr = await PurchaseRequest.findByPk(prId);
    if (!pr) return res.json(newMessage);

    // Trigger external chat notifications; keep message send path non-blocking.
    Promise.allSettled([
        notifyTaggedUsers({
            message,
            senderId: req.user.id,
            pr
        }),
        notifyChatUsers({
            prId,
            senderId: req.user.id,
            message,
        })
    ]).then(([mentionResult, chatResult]) => {
        if (mentionResult.status === 'rejected') {
            logger.warn('Mention notification failed', { prId, error: mentionResult.reason?.message || String(mentionResult.reason) });
        }

        if (chatResult.status === 'rejected') {
            logger.warn('Workflow chat notification failed', { prId, error: chatResult.reason?.message || String(chatResult.reason) });
        }
    }).catch(err => {
        logger.error('Error in background chat notifications processing', { prId, error: err.message });
    });

    res.json(newMessage);
}));

module.exports = router;