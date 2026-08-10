const jwt = require('jsonwebtoken');
const NewUser = require('../models/NewUser');
const Supplier = require('../models/Supplier');
const FcmToken = require('../models/FcmToken');

const getFcmHeader = (req) => {
  return req.header('X-FCM-Token') || req.header('x-fcm-token') || null;
};

const ensureActiveFcmToken = async ({ token, userId, supplierId }) => {
  if (!token) return true;

  const where = { token };
  if (userId) {
    where.userId = userId;
  }
  if (supplierId) {
    where.supplierId = supplierId;
  }

  const record = await FcmToken.findOne({ where });
  return !!record;
};

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await NewUser.findByPk(decoded.id);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user deactivated'
      });
    }

    const fcmToken = getFcmHeader(req);
    const hasFcm = await ensureActiveFcmToken({ token: fcmToken, userId: user.id });
    if (fcmToken && !hasFcm) {
      return res.status(401).json({
        success: false,
        message: 'FCM token invalid or removed. Please login again.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Authentication error'
    });
  }
};

const supplierAuth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const supplier = await Supplier.findByPk(decoded.id);

    if (!supplier || !supplier.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or supplier account deactivated'
      });
    }

    const fcmToken = getFcmHeader(req);
    const hasFcm = await ensureActiveFcmToken({ token: fcmToken, supplierId: supplier.id });
    if (fcmToken && !hasFcm) {
      return res.status(401).json({
        success: false,
        message: 'FCM token invalid or removed. Please login again.'
      });
    }

    req.supplier = supplier;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Authentication error'
    });
  }
};

const authOrSupplierAuth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.tokenType === 'supplier') {
      const supplier = await Supplier.findByPk(decoded.id);
      if (supplier && supplier.isActive) {
        const fcmToken = getFcmHeader(req);
        const hasFcm = await ensureActiveFcmToken({ token: fcmToken, supplierId: supplier.id });
        if (fcmToken && !hasFcm) {
          return res.status(401).json({
            success: false,
            message: 'FCM token invalid or removed. Please login again.'
          });
        }
        req.supplier = supplier;
        return next();
      }
    }

    if (decoded.tokenType === 'user') {
      const user = await NewUser.findByPk(decoded.id);
      if (user && user.isActive) {
        const fcmToken = getFcmHeader(req);
        const hasFcm = await ensureActiveFcmToken({ token: fcmToken, userId: user.id });
        if (fcmToken && !hasFcm) {
          return res.status(401).json({
            success: false,
            message: 'FCM token invalid or removed. Please login again.'
          });
        }
        req.user = user;
        return next();
      }
    }

    const supplier = await Supplier.findByPk(decoded.id);
    if (supplier && supplier.isActive) {
      const fcmToken = getFcmHeader(req);
      const hasFcm = await ensureActiveFcmToken({ token: fcmToken, supplierId: supplier.id });
      if (fcmToken && !hasFcm) {
        return res.status(401).json({
          success: false,
          message: 'FCM token invalid or removed. Please login again.'
        });
      }
      req.supplier = supplier;
      return next();
    }

    const user = await NewUser.findByPk(decoded.id);
    if (user && user.isActive) {
      const fcmToken = getFcmHeader(req);
      const hasFcm = await ensureActiveFcmToken({ token: fcmToken, userId: user.id });
      if (fcmToken && !hasFcm) {
        return res.status(401).json({
          success: false,
          message: 'FCM token invalid or removed. Please login again.'
        });
      }
      req.user = user;
      return next();
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid token or account deactivated'
    });
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Authentication error'
    });
  }
};

// Role hierarchy for permissions
const roleHierarchy = {
  'VIEWER': 1,
  'STAFF': 2,
  'MANAGER': 3,
  'ADMIN': 4,
  'CEO': 4
};

const authorize = (...roles) => {
  // Accept both authorize('admin', 'ceo') and authorize(['ADMIN', 'CEO']) forms
  const roleList = roles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const userRole = req.user.role ? req.user.role.toUpperCase() : '';
    const normalizedRoles = roleList.map(r => r.toUpperCase());

    // CEO gets full access — same hierarchy level as ADMIN
    // If any ADMIN-level role is in the list, also accept CEO (and vice versa)
    const userLevel = roleHierarchy[userRole] || 0;
    const maxAllowedLevel = Math.max(...normalizedRoles.map(r => roleHierarchy[r] || 0));

    if (!normalizedRoles.includes(userRole) && userLevel < maxAllowedLevel) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions'
      });
    }

    next();
  };
};

const requireMinRole = (minRole) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const userRole = req.user.role ? req.user.role.toUpperCase() : '';
    const targetRole = minRole ? minRole.toUpperCase() : '';

    const userRoleLevel = roleHierarchy[userRole] || 0;
    const requiredRoleLevel = roleHierarchy[targetRole] || 0;

    if (userRoleLevel < requiredRoleLevel) {
      return res.status(403).json({
        success: false,
        message: `${minRole} role or higher required`
      });
    }

    next();
  };
};

// Department-based access control
const requireDepartment = (departments) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    // Admin can access all departments
    if (req.user.role === 'ADMIN') {
      return next();
    }

    const userDepartment = req.user.department;
    const allowedDepartments = Array.isArray(departments) ? departments : [departments];

    if (!allowedDepartments.includes(userDepartment)) {
      return res.status(403).json({
        success: false,
        message: 'Department access denied'
      });
    }

    next();
  };
};

// Check if user owns resource or has admin privileges
const requireOwnershipOrAdmin = (getOwnerId) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    // Admin can access all resources
    if (req.user.role === 'ADMIN') {
      return next();
    }

    try {
      const ownerId = await getOwnerId(req);

      if (req.user.id !== ownerId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only access your own resources'
        });
      }

      next();
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error checking resource ownership'
      });
    }
  };
};

module.exports = {
  auth,
  supplierAuth,
  authOrSupplierAuth,
  authorize,
  requireMinRole,
  requireDepartment,
  requireOwnershipOrAdmin
};