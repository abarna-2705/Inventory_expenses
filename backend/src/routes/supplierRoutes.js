const express = require('express');
const { body } = require('express-validator');
const Supplier = require('../models/Supplier');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { supplierValidations, commonValidations, checkValidationResult } = require('../middleware/validation');
const supplierService = require('../services/supplierService');
const { notifySuperAdmins, NotificationTypes, resolveActorLabel } = require('../services/notificationService');
const SupplierCategories = require('../models/SupplierCategories');
const SupplierDepartment = require('../models/SupplierDepartment');

const router = express.Router();

// Normalize contactNumber from the payload to the underlying phone column
const normalizeContactNumber = (req, res, next) => {
  if (req.body && !req.body.phone && req.body.contactNumber) {
    req.body.phone = req.body.contactNumber;
  }
  next();
};

// Robust middleware to check if user has permission to view supplier details
const checkViewPermission = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  const userRole = req.user.role ? req.user.role.toUpperCase() : '';
  const userDept = req.user.department ? req.user.department.toLowerCase() : '';

  // Allowed if:
  // 1. Role is CEO, ADMIN, or MANAGER
  // 2. Department name contains 'accounts' (e.g., 'Accounts', 'Accounts Department', 'Finance & Accounts')
  if (['CEO', 'ADMIN', 'MANAGER','STAFF'].includes(userRole) || userDept.includes('accounts')) {
    return next();
  }

  return res.status(403).json({ success: false, message: 'Access denied: Insufficient permissions to view supplier details' });
};

router.get(
  '/',
  auth,
  checkViewPermission,
  commonValidations.pagination,
  commonValidations.search,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    // Only CEO and ADMIN can request inactive suppliers
    const userRole = req.user.role ? req.user.role.toUpperCase() : '';
    const query = { ...req.query };

    if (query.active === 'false' && !['CEO', 'ADMIN'].includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions to view inactive suppliers'
      });
    }

    // itemId and categoryId are passed as part of req.query
    const result = await supplierService.listSuppliers(req.query);

    res.json({
      success: true,
      message: 'Suppliers retrieved successfully',
      data: result
    });
  })
);

router.get(
  '/supplier_id',
  auth,
  checkViewPermission,
  asyncHandler(async (req, res) => {
    const suppliers = await Supplier.findAll({
      attributes: ['id', 'name'],
      order: [['created_at', 'DESC']]
    });

    res.status(200).json(suppliers);
  })
);

router.get(
  '/search',
  auth,
  checkViewPermission,
  asyncHandler(async (req, res) => {
    const { q } = req.query;

    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search term must be at least 2 characters long'
      });
    }

    const suppliers = await supplierService.searchSuppliers(q.trim());

    res.json({
      success: true,
      message: 'Search completed successfully',
      data: { suppliers }
    });
  })
);

router.get(
  '/stats',
  auth,
  checkViewPermission,
  asyncHandler(async (req, res) => {
    const stats = await supplierService.getSupplierStats();

    res.json({
      success: true,
      message: 'Supplier statistics retrieved successfully',
      data: stats
    });
  })
);

router.get('/supplier-category', auth, checkViewPermission, asyncHandler(async (req, res) => {
  const supplierCategories = await SupplierCategories.findAll();
  res.json({
    success: true,
    message: 'Supplier categories retrieved successfully',
    data: { supplierCategories }
  });
}))

const { Op } = require('sequelize');

router.get(
  '/supplier-department',
  auth,
  checkViewPermission,
  asyncHandler(async (req, res) => {

    const { q, includeInactive } = req.query;
    const where = {};

    // SEARCH CONDITION
    if (q && q.trim()) {
      const searchTerm = `%${q.trim()}%`;

      where[Op.or] = [
        { dept_name: { [Op.like]: searchTerm } },
        { code: { [Op.like]: searchTerm } },
        { description: { [Op.like]: searchTerm } }
      ];

      // When searching → allow both active & inactive
    } else {

      // No search → follow toggle
      if (includeInactive === 'true') {
        where.isActive = false;
      } else {
        where.isActive = true;
      }

    }

    const supplierDepartment = await SupplierDepartment.findAll({
      where,
      order: [['dept_name', 'ASC']]
    });

    res.json({
      success: true,
      message: 'Supplier department retrieved successfully',
      data: { supplierDepartment }
    });

  })
);

router.get("/AllpoItem",
  auth,
  checkViewPermission,
  asyncHandler(async (req, res) => {
    const allpoItem = await supplierService.getAllpoItem();
    res.json({
      success: true,
      message: 'All PO items retrieved successfully',
      data: { allpoItem }
    });
  })
)

router.get("/supDepartment",
  auth,
  checkViewPermission,
  asyncHandler(async (req, res) => {
    const supDepartment = await supplierService.getSupDepartment();
    res.json({
      success: true,
      message: 'Supplier department retrieved successfully',
      data: { supDepartment }
    });
  })
)

router.get(
  '/:id',
  auth,
  checkViewPermission,
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const supplier = await supplierService.getSupplierById(req.params.id);

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    res.json({
      success: true,
      message: 'Supplier retrieved successfully',
      data: { supplier }
    });
  })
);

router.post(
  '/',
  auth,
  requireMinRole('staff'),
  normalizeContactNumber,
  supplierValidations.create,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const supplier = await supplierService.createSupplier(req.body);

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.SUPPLIER_CREATED,
      title: 'Supplier created',
      message: `${actorLabel} added supplier ${supplier.name}.`,
      entityType: 'supplier',
      entityId: supplier.sNo,
      metadata: {
        supplierId: supplier.sNo,
        category: supplier.category,
        department: supplier.department,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      data: { supplier }
    });
  })
);

router.put(
  '/:id',
  auth,
  requireMinRole('staff'),
  commonValidations.id,
  normalizeContactNumber,
  supplierValidations.update,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const supplier = await supplierService.updateSupplier(req.params.id, req.body);

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.SUPPLIER_UPDATED,
      title: 'Supplier updated',
      message: `${actorLabel} updated supplier ${supplier.name}.`,
      entityType: 'supplier',
      entityId: supplier.sNo,
      metadata: {
        supplierId: supplier.sNo,
        changes: req.body,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({
      success: true,
      message: 'Supplier updated successfully',
      data: { supplier }
    });
  })
);

router.delete(
  '/:id',
  auth,
  requireMinRole('manager'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const deleted = await supplierService.deleteSupplier(req.params.id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.SUPPLIER_DEACTIVATED,
      title: 'Supplier deactivated',
      message: `${actorLabel} deactivated supplier ID ${req.params.id}.`,
      entityType: 'supplier',
      entityId: Number(req.params.id),
      metadata: {
        supplierId: Number(req.params.id),
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({
      success: true,
      message: 'Supplier deactivated successfully'
    });
  })
);

router.delete(
  '/:id/permanent',
  auth,
  requireMinRole('CEO'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { Supplier, PurchaseOrder, Invoice, Payment, SupplierPRQuotes } = require('../models');
    const { sequelize } = require('../config/database');
    const supplierId = Number(req.params.id);

    const supplier = await Supplier.findByPk(supplierId);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    const supplierName = supplier.name;

    // Null out FK references on related records before deleting the supplier
    await sequelize.transaction(async (t) => {
      await PurchaseOrder.update({ orderToId: null }, { where: { orderToId: supplierId }, transaction: t });
      await Invoice.update({ supplier_id: null }, { where: { supplier_id: supplierId }, transaction: t });
      await Payment.update({ supplierId: null }, { where: { supplierId: supplierId }, transaction: t });
      await SupplierPRQuotes.destroy({ where: { supplierId: supplierId }, transaction: t });
      await supplier.destroy({ transaction: t });
    });

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.SUPPLIER_DEACTIVATED,
      title: 'Supplier permanently deleted',
      message: `${actorLabel} permanently deleted supplier "${supplierName}" (ID ${supplierId}).`,
      entityType: 'supplier',
      entityId: supplierId,
      metadata: { supplierId },
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({ success: true, message: 'Supplier permanently deleted' });
  })
);

router.post(
  '/:id/rating',
  auth,
  requireMinRole('staff'),
  commonValidations.id,
  [
    body('rating')
      .isFloat({ min: 0, max: 5 })
      .withMessage('Rating must be between 0 and 5'),
    body('comments')
      .optional()
      .isLength({ max: 500 })
      .withMessage('Comments must not exceed 500 characters')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { rating } = req.body;

    const supplier = await Supplier.findByPk(id);

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    await supplier.updateRating(rating);
    const updated = await supplierService.getSupplierById(id);

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.SUPPLIER_RATING_UPDATED,
      title: 'Supplier rating updated',
      message: `${actorLabel} updated the rating for ${updated.name} to ${rating}.`,
      entityType: 'supplier',
      entityId: updated.sNo,
      metadata: {
        supplierId: updated.sNo,
        rating,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({
      success: true,
      message: 'Supplier rating updated successfully',
      data: { supplier: updated }
    });
  })
);

router.post('/supplier-category', auth, requireMinRole('CEO'), asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const supplierCategory = await SupplierCategories.create({ name, description });
  res.json({
    success: true,
    message: 'Supplier category created successfully',
    data: { supplierCategory }
  });
}))

router.put('/supplier-category/:id', auth, requireMinRole('CEO'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;
  const supplierCategory = await SupplierCategories.findByPk(id);
  if (!supplierCategory) {
    return res.status(404).json({
      success: false,
      message: 'Supplier category not found'
    });
  }
  supplierCategory.name = name;
  supplierCategory.description = description;
  await supplierCategory.save();
  res.json({
    success: true,
    message: 'Supplier category updated successfully',
    data: { supplierCategory }
  });
}))

router.delete('/supplier-category/:id', auth, requireMinRole('CEO'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supplierCategory = await SupplierCategories.findByPk(id);
  if (!supplierCategory) {
    return res.status(404).json({
      success: false,
      message: 'Supplier category not found'
    });
  }
  await supplierCategory.destroy();
  res.json({
    success: true,
    message: 'Supplier category deleted successfully'
  });
}))

router.post('/supplier-department', auth, requireMinRole('CEO'), asyncHandler(async (req, res) => {
  const { dept_name, description, code, isActive } = req.body;
  const supplierDepartment = await SupplierDepartment.create({ dept_name, code, description, isActive });
  res.json({
    success: true,
    message: 'Supplier department created successfully',
    data: { supplierDepartment }
  });
}))

router.put('/supplier-department/:id', auth, requireMinRole('CEO'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { dept_name, description, code, isActive } = req.body;
  const supplierDepartment = await SupplierDepartment.findByPk(id);
  if (!supplierDepartment) {
    return res.status(404).json({
      success: false,
      message: 'Supplier department not found'
    });
  }
  supplierDepartment.dept_name = dept_name;
  supplierDepartment.description = description;
  supplierDepartment.code = code;
  supplierDepartment.isActive = isActive;
  await supplierDepartment.save();
  res.json({
    success: true,
    message: 'Supplier department updated successfully',
    data: { supplierDepartment }
  });
}))

router.delete('/supplier-department/:id', auth, requireMinRole('CEO'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supplierDepartment = await SupplierDepartment.findByPk(id);
  if (!supplierDepartment) {
    return res.status(404).json({
      success: false,
      message: 'Supplier department not found'
    });
  }
  await supplierDepartment.destroy();
  res.json({
    success: true,
    message: 'Supplier department deleted successfully'
  });
}))

router.post(
  '/approve/:id',
  auth,
  requireMinRole('admin'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const supplier = await supplierService.approveSupplier(req.params.id);

    const actorLabel = resolveActorLabel(req.user);
    await notifySuperAdmins({
      type: NotificationTypes.SUPPLIER_UPDATED,
      title: 'Supplier approved',
      message: `Ninja media Creation approved supplier ${supplier.name}.`,
      entityType: 'supplier',
      entityId: supplier.sNo,
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({
      success: true,
      message: 'Supplier approved successfully',
      data: { supplier }
    });
  })
);

router.post(
  '/reject/:id',
  auth,
  requireMinRole('admin'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    await supplierService.rejectSupplier(req.params.id);

    res.json({
      success: true,
      message: 'Supplier rejected and removed successfully'
    });
  })
);

router.post(
  '/:id/pending-reason',
  auth,
  requireMinRole('admin'),
  commonValidations.id,
  [
    body('pendingReason')
      .trim()
      .isLength({ min: 1, max: 1000 })
      .withMessage('Pending reason is required and must be less than 1000 characters')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const supplier = await supplierService.setSupplierPendingReason(req.params.id, req.body.pendingReason, req.user);

    res.json({
      success: true,
      message: 'Supplier pending reason saved successfully',
      data: { supplier }
    });
  })
);

module.exports = router;
