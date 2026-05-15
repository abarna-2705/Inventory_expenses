const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { supplierAuth } = require('../middleware/auth');
const {
  getNotificationsForSupplier,
  markNotificationRead,
} = require('../services/supplierNotificationService');

const router = express.Router();

/**
 * @swagger
 * /api/notifications:
 *   get:
 *     summary: Get user notifications
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Notifications retrieved successfully
 */
router.get('/',
  supplierAuth,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 20 } = req.query;
    const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (currentPage - 1) * parsedLimit;

    const { rows, count } = await getNotificationsForSupplier(req.supplier.id, {
      offset,
      limit: parsedLimit,
    });

    res.json({
      success: true,
      message: 'Notifications retrieved successfully',
      data: {
        notifications: rows,
        pagination: {
          currentPage,
          totalPages: Math.ceil(count / parsedLimit),
          totalNotifications: count,
          hasNext: currentPage * parsedLimit < count,
          hasPrev: currentPage > 1,
        },
      },
    });
  })
);

/**
 * @swagger
 * /api/notifications/{id}/read:
 *   put:
 *     summary: Mark notification as read
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Notification ID
 *     responses:
 *       200:
 *         description: Notification marked as read
 */
router.put('/:id/read',
  supplierAuth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const notification = await markNotificationRead(id, req.supplier.id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: { notification },
    });
  })
);

module.exports = router;