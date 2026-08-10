const express = require('express');
const { body } = require('express-validator');
const { Op } = require('sequelize');
const User = require('../models/User');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, authorize, requireMinRole } = require('../middleware/auth');
const { userValidations, commonValidations, checkValidationResult } = require('../middleware/validation');
const Department = require('../models/Department');
const NewUser = require('../models/NewUser');
const { sendEmail } = require('../utils/emailService');
const { sequelize } = require('../config/database');
const { sendPushNotification } = require('../services/fcmService');
const { notifyManagersAndCeo, NotificationTypes, createAndDispatchNotifications } = require('../services/notificationService');
const { normalizeModulePermission } = require('../utils/modulePermission');

const router = express.Router();

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Get all users (Admin/Manager only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of users per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by name, email, or username
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, manager, staff, viewer]
 *         description: Filter by role
 *       - in: query
 *         name: department
 *         schema:
 *           type: string
 *         description: Filter by department
 *     responses:
 *       200:
 *         description: Users retrieved successfully
 *       403:
 *         description: Insufficient permissions
 */

// Fetch all users
router.get('/users', async (req, res) => {
  try {
    const users = await NewUser.findAll({
      attributes: ['id', 'firstName', 'lastName', 'email']
    });

    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/',
  auth,
  requireMinRole('STAFF'),
  commonValidations.pagination,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const {
      page = 1,
      limit = 20,
      search,
      role,
      department,
      location,
      status = 'active',
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;

    const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (currentPage - 1) * parsedLimit;

    const normalizedStatus = String(status).toLowerCase();

    const statusFilter = {};
    if (normalizedStatus === 'inactive') {
      statusFilter.isActive = false;
    } else if (normalizedStatus === 'pending') {
      // statusFilter.approvalStatus = 'pending';
    } else if (normalizedStatus === 'all') {
      // no-op, include all records
    } else {
      statusFilter.isActive = true;
      // statusFilter.approvalStatus = 'approved';
    }

    const where = { ...statusFilter };

    const trimmedSearch = typeof search === 'string' ? search.trim() : '';

    if (trimmedSearch) {
      where[Op.or] = [
        { firstName: { [Op.like]: `%${trimmedSearch}%` } },
        { lastName: { [Op.like]: `%${trimmedSearch}%` } },
        { email: { [Op.like]: `%${trimmedSearch}%` } },
        { username: { [Op.like]: `%${trimmedSearch}%` } }
      ];
    }

    if (role) {
      where.role = role;
    }

    if (department) {
      where.department = department;
    }

    // If user is manager or staff (not admin/CEO), only show users from same department
    // Exception: Accounts department can see all users (for finance filtering)
    if ((req.user.role === 'MANAGER' || req.user.role === 'STAFF') && req.user.department && req.user.department !== 'Accounts') {
      where.department = req.user.department;
    }
    const sortColumnMap = {
      createdAt: 'created_at',
      firstName: 'first_name',
      lastName: 'last_name',
      email: 'email',
      role: 'role',
      department: 'department',
      location: 'location',
      lastLogin: 'last_login'
    };

    const normalizedSortOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const orderColumn = sortColumnMap[sortBy] || 'created_at';

    const { count, rows: users } = await NewUser.findAndCountAll({
      where,
      limit: parsedLimit,
      offset,
      order: [[orderColumn, normalizedSortOrder]],
      attributes: { exclude: ['passwordHash'] },
      include: [
        {
          model: NewUser,
          as: 'manager',
          attributes: ['id', 'firstName', 'lastName'],
          required: false
        }
      ]
    });

    res.json({
      success: true,
      message: 'Users retrieved successfully',
      data: {
        users,
        pagination: {
          currentPage,
          totalPages: Math.ceil(count / parsedLimit),
          totalUsers: count,
          hasNext: currentPage * parsedLimit < count,
          hasPrev: currentPage > 1
        }
      }
    });
  })
);

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get user by ID
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: User ID
 *     responses:
 *       200:
 *         description: User retrieved successfully
 *       404:
 *         description: User not found
 */

router.get('/managers', async (req, res) => {
  const { type } = req.query;

  try {
    let where;
    if (type) {
      // Legacy: filter by role=MANAGER and managerType
      where = { role: 'MANAGER', managerType: type, isActive: true };
    } else {
      // Return all active MANAGERs and CEOs (for reporting manager assignment)
      where = { role: ['MANAGER', 'CEO'], isActive: true };
    }

    const managers = await NewUser.findAll({
      where,
      attributes: ['id', 'firstName', 'lastName', 'role'],
      order: [['firstName', 'ASC']]
    });

    res.json(managers);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching managers' });
  }
});


router.get('/:id',
  auth,
  requireMinRole('MANAGER'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const user = await NewUser.findOne({
      where: { id, isActive: true },
      attributes: { exclude: ['passwordHash'] }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // If user is manager (not admin), only allow viewing users from same department
    if (req.user.role === 'manager' && req.user.department !== user.department) {
      return res.status(403).json({
        success: false,
        message: 'You can only view users from your department'
      });
    }

    res.json({
      success: true,
      message: 'User retrieved successfully',
      data: { user }
    });
  })
);

/**
 * @swagger
 * /api/users:
 *   post:
 *     summary: Create new user (Admin only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/User'
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Validation error
 *       403:
 *         description: Admin access required
 */
router.post('/', async (req, res) => {
  try {
    const {
      username,
      email,
      password,
      firstName,
      lastName,
      role,
      department,
      location,
      managerType,
      managerId,
      phone,
      modulePermission,
    } = req.body;

    // 🔹 Check if username exists
    const existingUser = await NewUser.findOne({ where: { username } });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username already exists',
      });
    }

    // 🔹 Validate managerId if provided
    let validManagerId = null;

    if (managerId) {
      const manager = await NewUser.findByPk(managerId);

      if (!manager) {
        return res.status(400).json({
          success: false,
          message: 'Selected manager does not exist',
        });
      }

      validManagerId = manager.id;
    }

    // 🔹 Hash password
    // const hashedPassword = await bcrypt.hash(password, 10);

    // 🔹 Create user
    const newUser = await NewUser.create({
      username,
      email,
      passwordHash: password,
      firstName,
      lastName,
      role,
      modulePermission: normalizeModulePermission(modulePermission, role),
      department: department || null,
      location: location || null,
      managerType: managerType || null,
      managerId: validManagerId,
      phone: phone || null,
    });

    // Notify all CEO users about the new account awaiting approval
    try {
      const ceos = await NewUser.findAll({ where: { role: 'CEO', isActive: true } });
      const ceoIds = ceos.map(c => c.id).filter(Boolean);
      const createdByName = req.user ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() : 'Admin';
      const notifTitle = '👤 New User Created - Awaiting Your Approval';
      const notifBody = `${firstName} ${lastName} (${role}) has been created by ${createdByName} and is awaiting your approval to login.`;
      if (ceoIds.length > 0) {
        sendPushNotification({ userIds: ceoIds, title: notifTitle, body: notifBody, data: { type: 'USER_CREATED', userId: String(newUser.id) } })
          .catch(err => console.error('[FCM] New user CEO notification failed:', err.message));
      }
    } catch (notifErr) {
      console.error('[Notification] Failed to notify CEO of new user:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      user: newUser,
    });

  } catch (error) {
    console.error("ACTUAL ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
      error: error.name,
      stack: error.stack,
    });
  }
});

/**
 * @swagger
 * /api/users/{id}:
 *   put:
 *     summary: Update user
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: User ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [admin, manager, staff, viewer]
 *               department:
 *                 type: string
 *               phone:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User updated successfully
 *       404:
 *         description: User not found
 *       403:
 *         description: Insufficient permissions
 */
router.put('/:id',
  auth,
  requireMinRole('MANAGER'),
  commonValidations.id,
  userValidations.updateProfile,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { firstName, lastName, role, department, phone, email, isActive, profileImage, managerId, modulePermission } = req.body;

    const user = await NewUser.findByPk(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Role and isActive can only be changed by admin
    const updateData = { firstName, lastName, department, phone };
    if (email !== undefined && email !== null) updateData.email = email.trim();

    if (profileImage !== undefined) {
      if (profileImage === null) {
        updateData.profileImage = null;
      } else if (typeof profileImage === 'string') {
        const trimmedImage = profileImage.trim();
        updateData.profileImage = trimmedImage.length === 0 ? null : trimmedImage;
      }
    }

    if (req.user.role === 'ADMIN' || req.user.role === 'CEO') {

      if (role !== undefined) updateData.role = role;
      if (modulePermission !== undefined) {
        updateData.modulePermission = normalizeModulePermission(modulePermission, role || user.role);
      }

      if (managerId !== undefined) updateData.managerId = managerId ? Number(managerId) : null;

      if (isActive !== undefined) {

        updateData.isActive = isActive;

        if (isActive === true && user.isApproved === false) {
          if (user.role === 'CEO') {
            const isDefaultCeo = (req.user.email && req.user.email.toLowerCase() === 'ceo@company.com') || (req.user.username && req.user.username.toLowerCase() === 'ceo') || req.user.id === 2;
            
            if (!isDefaultCeo) {
              return res.status(403).json({
                success: false,
                message: 'Only the default CEO is authorized to approve new CEO accounts'
              });
            }
          }
        }

        // CEO approving user
        if (req.user.role === "CEO" && isActive === true && user.isApproved === false) {

          updateData.isApproved = true;
          updateData.approvedBy = req.user.id;
          updateData.approvedAt = new Date();

        }
        await user.update(updateData);

        // Send mail if CEO approved
        if (
          req.user.role === "CEO" &&
          updateData.isApproved === true
        ) {

          const subject = `${process.env.NOTIFICATION_EMAIL_SUBJECT_PREFIX} Account Approved`;

          const html = `
    <h2>Your Account Has Been Approved</h2>

    <p>Hello ${user.firstName},</p>

    <p>Your account has been successfully approved by the CEO.</p>

    <p>You can now login to the Inventory Management Application.</p>

    <h3>Your Login Credentials</h3>

    <p><b>Username:</b> ${user.username}</p>
    <p><b>Password:</b> Your registered password</p>

    <br/>

    <p>Thank you for registering with our Inventory Management Application.</p>

    <br/>

    <p>
    Regards,<br/>
    <b>NINJA MEDIA</b>
    </p>
  `;

          try {
            await sendEmail({
              to: user.email,
              subject,
              html
            });
          } catch (err) {
            console.error("Approval email failed:", err);
          }

          // Send push notification to the newly approved user
          sendPushNotification({
            userIds: [user.id],
            title: '✅ Account Approved!',
            body: `Welcome! Your account has been approved by the CEO. You can now login to the Inventory Management Application.`,
            data: { type: 'USER_APPROVED', userId: String(user.id) }
          }).catch(err => console.error('[FCM] Approval push notification failed:', err.message));
        }

      }
    } else if (req.user.role === 'MANAGER') {
      // Managers can only update users in their department
      if (req.user.department !== user.department) {
        return res.status(403).json({
          success: false,
          message: 'You can only update users from your department'
        });
      }
    }

    await user.update(updateData);

    res.json({
      success: true,
      message: 'User updated successfully',
      data: { user: user.toJSON() }
    });
  })
);

// Permanent delete must be defined BEFORE /:id to avoid route conflict
router.delete('/:id/permanent',
  auth,
  authorize('admin'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot permanently delete your own account'
      });
    }

    const user = await NewUser.findByPk(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const isSqlite = sequelize.options.dialect === 'sqlite';

    if (isSqlite) {
      // Use sqlite3 directly so we can disable FK enforcement before the transaction
      const sqlite3 = require('sqlite3');
      const dbPath = process.env.SQLITE_STORAGE || sequelize.options.storage;
      await new Promise((resolve, reject) => {
        const db = new sqlite3.Database(dbPath);
        const run = (sql, params) => new Promise((res, rej) =>
          db.run(sql, params || [], function(e) { e ? rej(e) : res(this); })
        );
        const all = (sql, params) => new Promise((res, rej) =>
          db.all(sql, params || [], (e, rows) => e ? rej(e) : res(rows))
        );

        (async () => {
          // Dynamically discover all FK references to new_users
          const tables = await all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
          const cleanupPlan = [];
          for (const { name: tableName } of tables) {
            const fks = await all(`PRAGMA foreign_key_list("${tableName}")`);
            const refs = fks.filter(fk => fk.table === 'new_users');
            if (!refs.length) continue;
            const cols = await all(`PRAGMA table_info("${tableName}")`);
            const colMap = {};
            cols.forEach(c => { colMap[c.name] = c; });
            for (const fk of refs) {
              cleanupPlan.push({
                tableName,
                colName: fk.from,
                isNotNull: colMap[fk.from]?.notnull === 1
              });
            }
          }

          // Disable FK enforcement (must be outside any transaction in SQLite)
          await run('PRAGMA foreign_keys = OFF');
          await run('BEGIN');
          try {
            // First DELETE rows where FK column is NOT NULL
            for (const { tableName, colName, isNotNull } of cleanupPlan) {
              if (isNotNull) {
                await run(`DELETE FROM "${tableName}" WHERE "${colName}" = ?`, [id]);
              }
            }
            // Then nullify nullable FK columns
            for (const { tableName, colName, isNotNull } of cleanupPlan) {
              if (!isNotNull) {
                await run(`UPDATE "${tableName}" SET "${colName}" = NULL WHERE "${colName}" = ?`, [id]);
              }
            }
            await run('DELETE FROM new_users WHERE id = ?', [id]);
            await run('COMMIT');
          } catch (e) {
            await run('ROLLBACK');
            throw e;
          } finally {
            await run('PRAGMA foreign_keys = ON');
            db.close();
          }
        })().then(resolve).catch(reject);
      });
    } else {
      // MySQL or other dialect
      // Dynamically discover all FK references to new_users using INFORMATION_SCHEMA
      const cleanupPlan = await sequelize.query(`
        SELECT 
          k.TABLE_NAME AS tableName,
          k.COLUMN_NAME AS colName,
          c.IS_NULLABLE AS isNullable
        FROM
          INFORMATION_SCHEMA.KEY_COLUMN_USAGE k
        JOIN
          INFORMATION_SCHEMA.COLUMNS c ON k.TABLE_NAME = c.TABLE_NAME AND k.COLUMN_NAME = c.COLUMN_NAME AND k.CONSTRAINT_SCHEMA = c.TABLE_SCHEMA
        WHERE
          k.REFERENCED_TABLE_NAME = 'new_users' AND
          k.REFERENCED_TABLE_SCHEMA = DATABASE();
      `, { type: sequelize.QueryTypes.SELECT });

      const transaction = await sequelize.transaction();
      try {
        // Disabling foreign key checks in MySQL for safe delete
        await sequelize.query('SET FOREIGN_KEY_CHECKS = 0', { transaction });

        // First DELETE rows where FK column is NOT NULL (isNullable === 'NO')
        for (const { tableName, colName, isNullable } of cleanupPlan) {
          if (isNullable === 'NO') {
            await sequelize.query(`DELETE FROM \`${tableName}\` WHERE \`${colName}\` = :id`, {
              replacements: { id },
              transaction
            });
          }
        }

        // Then nullify nullable FK columns (isNullable === 'YES')
        for (const { tableName, colName, isNullable } of cleanupPlan) {
          if (isNullable === 'YES') {
            await sequelize.query(`UPDATE \`${tableName}\` SET \`${colName}\` = NULL WHERE \`${colName}\` = :id`, {
              replacements: { id },
              transaction
            });
          }
        }

        // Finally delete from new_users
        await sequelize.query('DELETE FROM new_users WHERE id = :id', {
          replacements: { id },
          transaction
        });

        await sequelize.query('SET FOREIGN_KEY_CHECKS = 1', { transaction });
        await transaction.commit();
      } catch (err) {
        await sequelize.query('SET FOREIGN_KEY_CHECKS = 1', { transaction }).catch(() => {});
        await transaction.rollback();
        throw err;
      }
    }

    res.json({
      success: true,
      message: 'User permanently deleted'
    });
  })
);

/**
 * @swagger
 * /api/users/{id}:
 *   delete:
 *     summary: Deactivate user (Admin only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: User ID
 *     responses:
 *       200:
 *         description: User deactivated successfully
 *       404:
 *         description: User not found
 *       403:
 *         description: Admin access required
 */
router.delete('/:id',
  auth,
  authorize('admin'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own account'
      });
    }

    const user = await NewUser.findByPk(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    await user.update({ isActive: false });

    res.json({
      success: true,
      message: 'User deactivated successfully'
    });
  })
);

/**
 * @swagger
 * /api/users/departments:
 *   get:
 *     summary: Get list of departments
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Departments retrieved successfully
 */
router.get('/departments',
  auth,
  asyncHandler(async (req, res) => {
    const departments = await NewUser.findAll({
      attributes: ['department'],
      where: {
        isActive: true,
        department: { [Op.not]: null }
      },
      group: ['department'],
      raw: true
    });

    const departmentList = departments.map(d => d.department).filter(d => d);

    res.json({
      success: true,
      message: 'Departments retrieved successfully',
      data: { departments: departmentList }
    });
  })
);

router.get(
  '/department',
  asyncHandler(async (req, res) => {
    const departments = await Department.findAll({
      attributes: ['id', 'name'],
      order: [['name', 'ASC']]
    });

    res.status(200).json({
      success: true,
      message: 'Departments fetched successfully',
      data: departments
    });
  })
);

/**
 * @swagger
 * /api/users/{id}/reset-password:
 *   post:
 *     summary: Reset user password (Admin only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: User ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - newPassword
 *             properties:
 *               newPassword:
 *                 type: string
 *                 minLength: 6
 *     responses:
 *       200:
 *         description: Password reset successfully
 *       404:
 *         description: User not found
 *       403:
 *         description: Admin access required
 */
router.post('/:id/reset-password',
  auth,
  authorize(['CEO']),
  commonValidations.id,
  [
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters long')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('New password must contain at least one lowercase letter, one uppercase letter, and one number')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { newPassword } = req.body;

    const user = await NewUser.findByPk(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from resetting their own password through this endpoint
    if (user.id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Use the profile page to change your own password'
      });
    }

    user.passwordHash = newPassword; // Will be hashed by model hook
    await user.save();

    res.json({
      success: true,
      message: `Password reset successfully for ${user.username}`,
      data: {
        username: user.username,
        email: user.email
      }
    });
  })
);



module.exports = router;