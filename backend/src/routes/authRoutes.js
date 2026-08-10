const express = require('express');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { sendEmail } = require('../utils/emailService');
const User = require('../models/User');
const { asyncHandler } = require('../middleware/errorHandler');
const { userValidations, checkValidationResult } = require('../middleware/validation');
const { auth } = require('../middleware/auth');
const { notifySuperAdmins, NotificationTypes, resolveActorLabel } = require('../services/notificationService');
const { sendPushNotification } = require('../services/fcmService');
const profileUpload = require('../utils/profileUploads');
const NewUser = require('../models/NewUser');
const Department = require('../models/Department');
const profileUploads = require('../utils/profileUploads');
const { normalizeModulePermission } = require('../utils/modulePermission');

const router = express.Router();

const getFrontendBaseUrl = () => {
  return (
    process.env.FRONTEND_URL
    || process.env.CLIENT_URL
    || process.env.APP_URL
    || 'http://localhost:3000'
  );
};

const getResetSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('Missing JWT secret configuration');
  }
  return process.env.JWT_SECRET;
};

router.post(
  '/register',
  userValidations.register,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const {
      username,
      email,
      password,
      firstName,
      lastName,
      department,
      location,
      phone,
      role,
      managerType,
      managerId,
      modulePermission
    } = req.body;

    // 1️⃣ Check existing user
    const existingUser = await NewUser.findOne({
      where: {
        [Op.or]: [{ email }, { username }]
      }
    });

    if (existingUser) {
      const conflictField = existingUser.email === email ? 'Email' : 'Username';
      return res.status(409).json({
        success: false,
        message: `${conflictField} already in use`
      });
    }

    // 2️⃣ Validate Role Logic

    if (role === 'MANAGER' && !managerType) {
      return res.status(400).json({
        success: false,
        message: 'Manager type is required'
      });
    }

    if (role === 'STAFF') {
      if (!managerType || !managerId) {
        return res.status(400).json({
          success: false,
          message: 'Manager type and manager selection required'
        });
      }

      const manager = await NewUser.findByPk(managerId);

      if (!manager) {
        return res.status(400).json({
          success: false,
          message: 'Manager ID does not exist'
        });
      }

      if (manager.role !== 'MANAGER') {
        return res.status(400).json({
          success: false,
          message: 'Selected user is not a manager'
        });
      }
    }

    // 3️⃣ CEO approval logic
    let isApproved = false;
    let isActive = false;
    let approvedBy = null;
    let approvedAt = null;

    if (role === 'CEO') {
      isApproved = false;
      isActive = true;
    }

    // 4️⃣ Create user
    const user = await NewUser.create({
      username,
      email,
      passwordHash: password,
      firstName,
      lastName,
      department,
      location,
      phone,
      role,
      modulePermission: normalizeModulePermission(modulePermission, role),
      managerType: role === 'MANAGER' || role === 'STAFF' ? managerType : null,
      managerId: role === 'STAFF' ? managerId : null,
      isActive,
      isApproved,
      approvedBy,
      approvedAt
    });

    const safeUser = user.toJSON();

    // Notify all CEO users about the new registration awaiting approval
    try {
      const ceos = await NewUser.findAll({ where: { role: 'CEO', isActive: true } });
      const ceoIds = ceos.map(c => c.id).filter(Boolean);
      const notifTitle = '👤 New User Registration - Awaiting Approval';
      const notifBody = `${firstName} ${lastName} (${role}) just registered and is awaiting your approval to login.`;
      if (ceoIds.length > 0) {
        sendPushNotification({ userIds: ceoIds, title: notifTitle, body: notifBody, data: { type: 'USER_REGISTRATION', userId: String(user.id) } })
          .catch(err => console.error('[FCM] CEO registration notification failed:', err.message));
      }
    } catch (notifErr) {
      console.error('[Notification] Failed to notify CEO of self-registration:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: {
        user: safeUser
      }
    });
  })
);


router.post(
  '/login',
  userValidations.login,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    // Try to find user by username or email
    const user = await NewUser.findOne({
      where: {
        [Op.or]: [
          { username: username },
          { email: username }
        ]
      }
    });

    if (!user || !(await user.checkPassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    if (!user.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'You are not approved to login on Inventory. Please contact the administrator.',
        status: 'not_approved'
      });
    }

    if (user.approvalStatus === 'rejected') {
      return res.status(403).json({
        success: false,
        message: user.rejectionReason || 'Account rejected by administrator',
        status: 'rejected'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account deactivated. Contact administrator.',
        status: 'inactive'
      });
    }

    user.lastLogin = new Date();
    await user.save();

    if (!process.env.JWT_SECRET) {
      const logger = require('../utils/logger');
      logger.error('JWT_SECRET missing. Cannot sign tokens safely.');
      return res.status(500).json({
        success: false,
        message: 'Missing JWT secret configuration'
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        tokenType: 'user'
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    const safeUser = user.toJSON();

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: safeUser.id,
          username: safeUser.username,
          email: safeUser.email,
          firstName: safeUser.firstName,
          lastName: safeUser.lastName,
          role: safeUser.role,
          department: safeUser.department,
          location: safeUser.location,
          managerType: safeUser.managerType,
          managerId: safeUser.managerId,
          modulePermission: normalizeModulePermission(safeUser.modulePermission, safeUser.role),
          phone: safeUser.phone,
          lastLogin: safeUser.lastLogin,
          profileImage: safeUser.profileImage || null
        }
      }
    });
  })
);

router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const rawIdentifier = (req.body?.email || req.body?.username || '').trim();

    if (!rawIdentifier) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await NewUser.findOne({
      where: {
        [Op.or]: [
          { email: rawIdentifier },
          { username: rawIdentifier }
        ]
      }
    });

    if (user?.email) {
      const resetToken = jwt.sign(
        {
          sub: user.id,
          type: 'USER_PASSWORD_RESET',
          email: user.email,
          pv: (user.passwordHash || '').slice(-16)
        },
        getResetSecret(),
        { expiresIn: process.env.PASSWORD_RESET_EXPIRES_IN || '30m' }
      );

      const resetUrl = `${getFrontendBaseUrl()}/reset-password?token=${encodeURIComponent(resetToken)}`;

      await sendEmail({
        to: user.email,
        subject: 'Reset your password',
        html: `
          <p>Hello ${user.firstName || user.username || 'User'},</p>
          <p>We received a request to reset your password.</p>
          <p><a href="${resetUrl}" target="_blank" rel="noopener noreferrer">Create new password</a></p>
          <p>This link will expire in 30 minutes.</p>
          <p>If you did not request this, you can safely ignore this email.</p>
        `,
      });
    }

    return res.json({
      success: true,
      message: 'If an account exists for this email, a reset link has been sent.'
    });
  })
);

router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const token = (req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '').trim();

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Token and new password are required'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, getResetSecret());
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset link'
      });
    }

    if (payload?.type !== 'USER_PASSWORD_RESET' || !payload?.sub) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reset token'
      });
    }

    const user = await NewUser.findByPk(payload.sub);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    if (payload.email !== user.email || payload.pv !== (user.passwordHash || '').slice(-16)) {
      return res.status(400).json({
        success: false,
        message: 'Reset link is no longer valid'
      });
    }

    user.passwordHash = newPassword;
    await user.save();

    return res.json({
      success: true,
      message: 'Password reset successful. Please login with your new password.'
    });
  })
);

router.get(
  '/verify-token',
  auth,
  asyncHandler(async (req, res) => {
    const user = await NewUser.findByPk(req.user.id, {
      attributes: { exclude: ['passwordHash'] }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: {
        user
      }
    });
  })
);

router.get(
  '/profile',
  auth,
  asyncHandler(async (req, res) => {
    const user = await NewUser.findByPk(req.user.id, {
      attributes: { exclude: ['passwordHash'] }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Profile retrieved successfully',
      data: {
        user
      }
    });
  })
);

router.put(
  '/update-profile',
  auth,
  profileUploads.single('profileImage'),
  userValidations.updateProfile,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { firstName, lastName, department, phone, removeProfileImage } = req.body;

    const updates = {};

    if (typeof firstName === 'string') {
      updates.firstName = firstName.trim();
    }

    if (typeof lastName === 'string') {
      updates.lastName = lastName.trim();
    }

    if (department !== undefined) {
      updates.department = department === null ? null : department.trim();
    }

    if (phone !== undefined) {
      updates.phone = phone === null ? null : phone.trim();
    }

    if (req.file) {
      if (req.user.profileImage) {
        fs.unlink(path.join(__dirname, '../../', req.user.profileImage), () => { });
      }
      updates.profileImage = `uploads/profileImage/${req.file.filename}`;
    } else if (removeProfileImage === 'true') {
      if (req.user.profileImage) {
        fs.unlink(path.join(__dirname, '../../', req.user.profileImage), () => { });
      }
      updates.profileImage = null;
    }

    if (Object.keys(updates).length > 0) {
      await req.user.update(updates);

      const actorLabel = resolveActorLabel(req.user);

      await notifySuperAdmins({
        type: NotificationTypes.USER_PROFILE_UPDATED,
        title: 'User profile updated',
        message: `${actorLabel} updated their profile details.`,
        entityType: 'user',
        entityId: req.user.id,
        metadata: {
          userId: req.user.id,
          changes: updates,
        },
        actorId: req.user.id,
        includeActor: true,
      });
    }

    const refreshedUser = await NewUser.findByPk(req.user.id, {
      attributes: { exclude: ['passwordHash'] }
    });

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: refreshedUser
      }
    });
  })
);

router.get(
  '/pending-users',
  auth,
  asyncHandler(async (req, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin privileges required'
      });
    }

    const users = await NewUser.findPendingUsers();

    res.json({
      success: true,
      data: {
        users: users.map((user) => ({
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          department: user.department,
          location: user.location,
          phone: user.phone,
          profileImage: user.profileImage,
          createdAt: user.created_at
        }))
      }
    });
  })
);

router.post(
  '/approve-user/:userId',
  auth,
  asyncHandler(async (req, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin privileges required'
      });
    }

    const { userId } = req.params;
    const { role = 'staff' } = req.body;

    const user = await NewUser.findByPk(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.approvalStatus !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'User is not pending approval'
      });
    }

    user.role = role;
    await user.approve(req.user.id);
    await user.reload();

    const safeUser = user.toJSON();

    res.json({
      success: true,
      message: 'User approved successfully',
      data: {
        user: {
          id: safeUser.id,
          username: safeUser.username,
          email: safeUser.email,
          firstName: safeUser.firstName,
          lastName: safeUser.lastName,
          role: safeUser.role,
          department: safeUser.department,
          location: safeUser.location,
          approvalStatus: safeUser.approvalStatus,
          approvedAt: safeUser.approvedAt,
          approvedBy: safeUser.approvedBy,
          profileImage: safeUser.profileImage || null
        }
      }
    });
  })
);

router.post(
  '/reject-user/:userId',
  auth,
  asyncHandler(async (req, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin privileges required'
      });
    }

    const { userId } = req.params;
    const { reason = 'Rejected by administrator' } = req.body;

    const user = await NewUser.findByPk(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.approvalStatus !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'User is not pending approval'
      });
    }

    await user.reject(req.user.id, reason);
    await user.reload();

    const safeUser = user.toJSON();

    res.json({
      success: true,
      message: 'User rejected successfully',
      data: {
        user: {
          id: safeUser.id,
          username: safeUser.username,
          email: safeUser.email,
          firstName: safeUser.firstName,
          lastName: safeUser.lastName,
          // approvalStatus: safeUser.approvalStatus,
          rejectionReason: safeUser.rejectionReason,
          profileImage: safeUser.profileImage || null
        }
      }
    });
  })
);

router.post(
  '/create-initial-admin',
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({
        success: false,
        message: 'Endpoint disabled in production environments'
      });
    }

    const desiredPassword = typeof req.body?.password === 'string' && req.body.password.trim().length > 0
      ? req.body.password.trim()
      : 'admin123';
    const shouldResetPassword = req.body?.resetPassword !== false;

    const defaults = {
      username: 'admin',
      email: 'admin@company.com',
      passwordHash: desiredPassword,
      firstName: 'System',
      lastName: 'Administrator',
      role: 'admin',
      department: 'Administration',
      location: 'Head Office',
      phone: null,
      isActive: true,
      approvalStatus: 'approved',
      approvedAt: new Date(),
      approvedBy: null,
      rejectionReason: null
    };

    const [adminUser, created] = await NewUser.findOrCreate({
      where: { email: defaults.email },
      defaults
    });

    if (!created) {
      adminUser.username = defaults.username;
      adminUser.firstName = defaults.firstName;
      adminUser.lastName = defaults.lastName;
      adminUser.role = defaults.role;
      adminUser.department = defaults.department;
      adminUser.location = defaults.location;
      adminUser.phone = defaults.phone;
      adminUser.isActive = true;
      adminUser.approvalStatus = 'approved';
      adminUser.approvedAt = adminUser.approvedAt || new Date();
      adminUser.approvedBy = defaults.approvedBy;
      adminUser.rejectionReason = null;

      if (shouldResetPassword) {
        adminUser.passwordHash = desiredPassword;
      }

      await adminUser.save();
    }

    const safeUser = adminUser.toJSON();

    res.json({
      success: true,
      message: created ? 'Initial admin created' : 'Initial admin refreshed',
      data: {
        credentials: {
          email: defaults.email,
          password: shouldResetPassword ? desiredPassword : '(unchanged)'
        },
        user: {
          id: safeUser.id,
          username: safeUser.username,
          email: safeUser.email,
          firstName: safeUser.firstName,
          lastName: safeUser.lastName,
          role: safeUser.role
        }
      }
    });
  })
);

router.get(
  '/departments',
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

router.get('/managers', async (req, res) => {
  const { type } = req.query;

  try {
    const managers = await NewUser.findAll({
      where: {
        role: 'MANAGER',
        managerType: type
      },
      attributes: ['id', 'firstName', 'lastName']
    });

    res.json(managers);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching managers' });
  }
});

module.exports = router;