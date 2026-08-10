const express = require('express');
const { fn, col, literal, Op, where: whereFn, QueryTypes } = require('sequelize');
const { Category, Unit, Item, StockMovement } = require('../models/Inventory');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { itemValidations, commonValidations, checkValidationResult } = require('../middleware/validation');
const { body } = require('express-validator');
const { sequelize: db } = require('../config/database');
const { notifySuperAdmins, NotificationTypes, resolveActorLabel } = require('../services/notificationService');
const { PurchaseOrder, PurchaseOrderItem, PurchaseRequest } = require('../models/Procurement');
const Asset = require('../models/Assets');
const Supplier = require('../models/Supplier');
const Payment = require('../models/Payment');
const Invoice = require('../models/Invoice');

const DIALECT = db.getDialect();
const isSqlite = DIALECT === 'sqlite';
const inventoryValueLiteral = literal('COALESCE(current_stock, 0) * COALESCE(unit_price, 0)');
const itemValueLiteral = (alias = 'items') =>
  literal(`COALESCE(${alias}.current_stock, 0) * COALESCE(${alias}.unit_price, 0)`);
const monthExpression = (qualifiedColumn) => {
  const column = Array.isArray(qualifiedColumn) ? qualifiedColumn.join('.') : qualifiedColumn;
  if (DIALECT === 'postgres') {
    return fn('to_char', col(column), 'YYYY-MM');
  }
  if (isSqlite) {
    return fn('strftime', '%Y-%m', col(column));
  }
  return fn('DATE_FORMAT', col(column), '%Y-%m');
};
const poAmountLiteral = literal('COALESCE(net_amount, total_amount, 0)');
const poItemsAmountSubquery = isSqlite
  ? literal('(SELECT COALESCE(SUM(poi.total_price), 0) FROM purchase_order_items poi WHERE poi.po_id = "PurchaseOrder"."id")')
  : literal('(SELECT COALESCE(SUM(poi.total_price), 0) FROM purchase_order_items poi WHERE poi.po_id = `PurchaseOrder`.`id`)');

const router = express.Router();

// ============= CATEGORIES ROUTES =============

/**
 * @swagger
 * /api/inventory/categories:
 *   get:
 *     summary: Get all categories
 *     tags: [Inventory - Categories]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Categories retrieved successfully
 */
// router.get('/categories',
//   auth,
//   asyncHandler(async (req, res) => {
//     const categories = await Category.findAll({
//       where: { isActive: true },
//       include: [
//         { model: Category, as: 'subcategories', where: { isActive: true }, required: false },
//         { model: Category, as: 'parent', required: false }
//       ],
//       order: [['name', 'ASC']]
//     });

//     res.json({
//       success: true,
//       message: 'Categories retrieved successfully',
//       data: { categories }
//     });
//   })
// );

/**
 * @swagger
 * /api/inventory/categories:
 *   post:
 *     summary: Create new category
 *     tags: [Inventory - Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               parentId:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Category created successfully
 */
// router.post('/categories',
//   auth,
//   requireMinRole('staff'),
//   [
//     body('name').isLength({ min: 1, max: 100 }).withMessage('Name must be 1-100 characters'),
//     body('description').optional().isLength({ max: 500 }).withMessage('Description must not exceed 500 characters'),
//     body('parentId').optional().isInt({ min: 1 }).withMessage('Parent ID must be a positive integer')
//   ],
//   checkValidationResult,
//   asyncHandler(async (req, res) => {
//     const { name, description, parentId } = req.body;

//     const category = await Category.create({
//       name,
//       description,
//       parentId
//     });

//     const actorLabel = resolveActorLabel(req.user);

//     await notifySuperAdmins({
//       type: NotificationTypes.CATEGORY_CREATED,
//       title: 'New category created',
//       message: `${actorLabel} created category ${category.name}.`,
//       entityType: 'category',
//       entityId: category.id,
//       metadata: {
//         categoryId: category.id,
//         parentId: category.parentId,
//       },
//       actorId: req.user.id,
//       includeActor: true,
//     });

//     res.status(201).json({
//       success: true,
//       message: 'Category created successfully',
//       data: { category }
//     });
//   })
// );

// ============= UNITS ROUTES =============

/**
 * @swagger
 * /api/inventory/units:
 *   get:
 *     summary: Get all units
 *     tags: [Inventory - Units]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Units retrieved successfully
 */
router.get('/units',
  auth,
  asyncHandler(async (req, res) => {
    const units = await Unit.findAll({
      order: [['name', 'ASC']]
    });

    res.json({
      success: true,
      message: 'Units retrieved successfully',
      data: { units }
    });
  })
);

/**
 * @swagger
 * /api/inventory/units:
 *   post:
 *     summary: Create new unit
 *     tags: [Inventory - Units]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - abbreviation
 *             properties:
 *               name:
 *                 type: string
 *               abbreviation:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Unit created successfully
 */
router.post('/units',
  auth,
  requireMinRole('manager'),
  [
    body('name').isLength({ min: 1, max: 50 }).withMessage('Name must be 1-50 characters'),
    body('abbreviation').isLength({ min: 1, max: 10 }).withMessage('Abbreviation must be 1-10 characters'),
    body('description').optional().isLength({ max: 500 }).withMessage('Description must not exceed 500 characters')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { name, abbreviation, description } = req.body;

    const unit = await Unit.create({
      name,
      abbreviation,
      description
    });

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.UNIT_CREATED,
      title: 'New unit created',
      message: `${actorLabel} added unit ${unit.name} (${unit.abbreviation}).`,
      entityType: 'unit',
      entityId: unit.id,
      metadata: {
        unitId: unit.id,
        abbreviation: unit.abbreviation,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.status(201).json({
      success: true,
      message: 'Unit created successfully',
      data: { unit }
    });
  })
);

// ============= ITEMS ROUTES =============

/**
 * @swagger
 * /api/inventory/items:
 *   get:
 *     summary: Get all items
 *     tags: [Inventory - Items]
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
 *         description: Number of items per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by name or item code
 *       - in: query
 *         name: categoryId
 *         schema:
 *           type: integer
 *         description: Filter by category ID
 *       - in: query
 *         name: lowStock
 *         schema:
 *           type: boolean
 *         description: Filter items with low stock
 *     responses:
 *       200:
 *         description: Items retrieved successfully
 */
router.get('/items',
  auth,
  commonValidations.pagination,
  commonValidations.search,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, search, categoryId, lowStock, sortBy = 'name', sortOrder = 'ASC' } = req.query;

    const offset = (page - 1) * limit;
    const { Op, sequelize } = require('sequelize');

    // Build where clause
    const where = { isActive: true };

    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { itemCode: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } }
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (lowStock === 'true') {
      where[Op.and] = [
        sequelize.where(
          sequelize.col('current_stock'),
          Op.lte,
          sequelize.col('reorder_level')
        )
      ];
    }

    const { count, rows: items } = await Item.findAndCountAll({
      where,
      include: [
        { model: Category, as: 'category' },
        { model: Unit, as: 'unit' }
      ],
      limit: parseInt(limit),
      offset,
      order: [[sortBy, sortOrder]]
    });

    res.json({
      success: true,
      message: 'Items retrieved successfully',
      data: {
        items,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / limit),
          totalItems: count,
          hasNext: page * limit < count,
          hasPrev: page > 1
        }
      }
    });
  })
);

/**
 * @swagger
 * /api/inventory/items/{id}:
 *   get:
 *     summary: Get item by ID
 *     tags: [Inventory - Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Item ID
 *     responses:
 *       200:
 *         description: Item retrieved successfully
 *       404:
 *         description: Item not found
 */
router.get('/items/:id',
  auth,
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const item = await Item.findOne({
      where: { id, isActive: true },
      include: [
        { model: Category, as: 'category' },
        { model: Unit, as: 'unit' }
      ]
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    res.json({
      success: true,
      message: 'Item retrieved successfully',
      data: { item }
    });
  })
);

/**
 * @swagger
 * /api/inventory/items:
 *   post:
 *     summary: Create new item
 *     tags: [Inventory - Items]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - itemCode
 *               - name
 *               - categoryId
 *               - unitId
 *             properties:
 *               itemCode:
 *                 type: string
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               categoryId:
 *                 type: integer
 *               unitId:
 *                 type: integer
 *               minimumStock:
 *                 type: number
 *               reorderLevel:
 *                 type: number
 *               maximumStock:
 *                 type: number
 *               unitPrice:
 *                 type: number
 *               location:
 *                 type: string
 *     responses:
 *       201:
 *         description: Item created successfully
 */
router.post('/items',
  auth,
  requireMinRole('staff'),
  itemValidations.create,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const {
      itemCode, name, description, categoryId, unitId,
      minimumStock, reorderLevel, maximumStock, unitPrice, location
    } = req.body;

    // Check if item code already exists
    const existingItem = await Item.findOne({ where: { itemCode } });
    if (existingItem) {
      return res.status(409).json({
        success: false,
        message: 'Item with this code already exists'
      });
    }

    const item = await Item.create({
      itemCode,
      name,
      description,
      categoryId,
      unitId,
      minimumStock: minimumStock || 0,
      reorderLevel: reorderLevel || 0,
      maximumStock: maximumStock || 0,
      unitPrice: unitPrice || 0,
      location,
      createdBy: req.user.id
    });

    const itemWithAssociations = await Item.findByPk(item.id, {
      include: [
        { model: Category, as: 'category' },
        { model: Unit, as: 'unit' }
      ]
    });

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.INVENTORY_CREATED,
      title: 'Inventory item added',
      message: `${actorLabel} added inventory item ${itemWithAssociations.name} (${itemWithAssociations.itemCode}).`,
      entityType: 'inventoryItem',
      entityId: item.id,
      metadata: {
        itemId: item.id,
        itemCode: item.itemCode,
        categoryId,
        unitId,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.status(201).json({
      success: true,
      message: 'Item created successfully',
      data: { item: itemWithAssociations }
    });
  })
);

/**
 * @swagger
 * /api/inventory/items/{id}:
 *   put:
 *     summary: Update item
 *     tags: [Inventory - Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Item ID
 *     responses:
 *       200:
 *         description: Item updated successfully
 *       404:
 *         description: Item not found
 */
router.put('/items/:id',
  auth,
  requireMinRole('staff'),
  commonValidations.id,
  itemValidations.update,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const updateData = req.body;

    const item = await Item.findByPk(id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    await item.update(updateData);

    const updatedItem = await Item.findByPk(id, {
      include: [
        { model: Category, as: 'category' },
        { model: Unit, as: 'unit' }
      ]
    });

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.INVENTORY_UPDATED,
      title: 'Inventory item updated',
      message: `${actorLabel} updated inventory item ${updatedItem.name} (${updatedItem.itemCode}).`,
      entityType: 'inventoryItem',
      entityId: updatedItem.id,
      metadata: {
        itemId: updatedItem.id,
        itemCode: updatedItem.itemCode,
        changes: updateData,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({
      success: true,
      message: 'Item updated successfully',
      data: { item: updatedItem }
    });
  })
);

router.delete('/items/:id',
  auth,
  requireMinRole('manager'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const item = await Item.findByPk(id);

    if (!item || !item.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    await item.update({ isActive: false });

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.INVENTORY_DEACTIVATED,
      title: 'Inventory item deactivated',
      message: `${actorLabel} deactivated inventory item ${item.name} (${item.itemCode}).`,
      entityType: 'inventoryItem',
      entityId: item.id,
      metadata: {
        itemId: item.id,
        itemCode: item.itemCode,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({
      success: true,
      message: 'Item deleted successfully'
    });
  })
);

/**
 * @swagger
 * /api/inventory/items/{id}/stock:
 *   post:
 *     summary: Update item stock
 *     tags: [Inventory - Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Item ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - quantity
 *               - movementType
 *               - referenceType
 *             properties:
 *               quantity:
 *                 type: number
 *                 description: Quantity to add/subtract/adjust
 *               movementType:
 *                 type: string
 *                 enum: [IN, OUT, ADJUSTMENT]
 *                 description: Type of stock movement
 *               referenceType:
 *                 type: string
 *                 enum: [GRN, ISSUE, RETURN, ADJUSTMENT]
 *                 description: Reference type for the movement
 *               referenceId:
 *                 type: integer
 *                 description: Reference ID (optional)
 *               unitPrice:
 *                 type: number
 *                 description: Unit price for the movement
 *               remarks:
 *                 type: string
 *                 description: Additional remarks
 *     responses:
 *       200:
 *         description: Stock updated successfully
 */
router.post('/items/:id/stock',
  auth,
  requireMinRole('staff'),
  commonValidations.id,
  [
    body('quantity').isFloat({ min: 0.01 }).withMessage('Quantity must be greater than 0'),
    body('movementType').isIn(['IN', 'OUT', 'ADJUSTMENT']).withMessage('Invalid movement type'),
    body('referenceType').isIn(['GRN', 'ISSUE', 'RETURN', 'ADJUSTMENT']).withMessage('Invalid reference type'),
    body('referenceId').optional().isInt({ min: 1 }).withMessage('Reference ID must be a positive integer'),
    body('unitPrice').optional().isFloat({ min: 0 }).withMessage('Unit price must be a positive number'),
    body('remarks').optional().isLength({ max: 500 }).withMessage('Remarks must not exceed 500 characters')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { quantity, movementType, referenceType, referenceId, unitPrice } = req.body;

    const item = await Item.findByPk(id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    // Check if sufficient stock for OUT movements
    if (movementType === 'OUT' && item.currentStock < quantity) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient stock for this operation'
      });
    }

    await item.updateStock(
      quantity,
      movementType,
      referenceType,
      referenceId,
      req.user.id,
      unitPrice
    );

    await item.reload();

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.INVENTORY_STOCK_UPDATED,
      title: 'Inventory stock updated',
      message: `${actorLabel} recorded a ${movementType} movement for ${item.name} (${item.itemCode}).`,
      entityType: 'inventoryItem',
      entityId: item.id,
      metadata: {
        itemId: item.id,
        movementType,
        referenceType,
        referenceId,
        quantity,
        currentStock: item.currentStock,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    res.json({
      success: true,
      message: 'Stock updated successfully',
      data: {
        item: {
          id: item.id,
          itemCode: item.itemCode,
          name: item.name,
          currentStock: item.currentStock,
          isLowStock: item.isLowStock()
        }
      }
    });
  })
);

/**
 * @swagger
 * /api/inventory/items/low-stock:
 *   get:
 *     summary: Get items with low stock
 *     tags: [Inventory - Items]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Low stock items retrieved successfully
 */
router.get('/items/low-stock',
  auth,
  asyncHandler(async (req, res) => {
    const lowStockItems = await Item.findLowStock();

    res.json({
      success: true,
      message: 'Low stock items retrieved successfully',
      data: {
        items: lowStockItems,
        count: lowStockItems.length
      }
    });
  })
);

/**
 * @swagger
 * /api/inventory/items/{id}/movements:
 *   get:
 *     summary: Get stock movements for an item
 *     tags: [Inventory - Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Item ID
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of movements per page
 *     responses:
 *       200:
 *         description: Stock movements retrieved successfully
 */
router.get('/items/:id/movements',
  auth,
  commonValidations.id,
  commonValidations.pagination,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const offset = (page - 1) * limit;

    const { count, rows: movements } = await StockMovement.findAndCountAll({
      where: { itemId: id },
      limit: parseInt(limit),
      offset,
      order: [['createdAt', 'DESC']]
    });

    res.json({
      success: true,
      message: 'Stock movements retrieved successfully',
      data: {
        movements,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / limit),
          totalMovements: count,
          hasNext: page * limit < count,
          hasPrev: page > 1
        }
      }
    });
  })
);

router.get('/analytics',
  auth,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const monthsWindow = 6;
    const monthCursor = new Date(now.getFullYear(), now.getMonth() - (monthsWindow - 1), 1);
    const monthKeys = [];
    for (let i = 0; i < monthsWindow; i += 1) {
      monthKeys.push(`${monthCursor.getFullYear()}-${String(monthCursor.getMonth() + 1).padStart(2, '0')}`);
      monthCursor.setMonth(monthCursor.getMonth() + 1);
    }

    const rollingWindowDays = 30;
    const velocityWindowStart = new Date(now);
    velocityWindowStart.setDate(velocityWindowStart.getDate() - rollingWindowDays);

    const overviewPromise = Item.findOne({
      attributes: [
        [fn('COUNT', col('id')), 'skuCount'],
        [fn('SUM', col('current_stock')), 'totalUnits'],
        [fn('SUM', inventoryValueLiteral), 'inventoryValue']
      ],
      where: { isActive: true },
      raw: true
    });

    const lowStockCountPromise = Item.count({
      where: {
        isActive: true,
        [Op.and]: [
          whereFn(col('current_stock'), Op.lte, col('reorder_level'))
        ]
      }
    });

    const overstockCountPromise = Item.count({
      where: {
        isActive: true,
        maximumStock: { [Op.gt]: 0 },
        [Op.and]: [
          whereFn(col('current_stock'), Op.gt, col('maximum_stock'))
        ]
      }
    });

    const criticalItemsPromise = Item.findAll({
      where: {
        isActive: true,
        [Op.and]: [
          whereFn(col('current_stock'), Op.lte, col('reorder_level'))
        ]
      },
      include: [{ model: Category, as: 'category', attributes: ['name'] }, { model: Unit, as: 'unit', attributes: ['name', 'abbreviation'] }],
      order: [[inventoryValueLiteral, 'ASC']],
      limit: 5
    });

    const topValuedItemsPromise = Item.findAll({
      where: { isActive: true },
      attributes: [
        'id',
        'itemCode',
        'name',
        'currentStock',
        'unitPrice',
        'location',
        [inventoryValueLiteral, 'inventoryValue']
      ],
      include: [{ model: Category, as: 'category', attributes: ['name'] }, { model: Unit, as: 'unit', attributes: ['name', 'abbreviation'] }],
      order: [[inventoryValueLiteral, 'DESC']],
      limit: 5
    });

    const categoryBreakdownPromise = Category.findAll({
      attributes: [
        'id',
        'name',
        [fn('COUNT', col('items.id')), 'itemCount'],
        [fn('SUM', col('items.current_stock')), 'totalUnits'],
        [fn('SUM', itemValueLiteral('items')), 'inventoryValue']
      ],
      include: [{
        model: Item,
        as: 'items',
        required: false,
        where: { isActive: true },
        attributes: []
      }],
      group: ['Category.id'],
      order: [[fn('SUM', itemValueLiteral('items')), 'DESC']],
      raw: true
    });

    const uncategorizedTotalsPromise = Item.findOne({
      attributes: [
        [fn('COUNT', col('id')), 'itemCount'],
        [fn('SUM', col('current_stock')), 'totalUnits'],
        [fn('SUM', inventoryValueLiteral), 'inventoryValue']
      ],
      where: { isActive: true, categoryId: null },
      raw: true
    });

    const locationBreakdownPromise = Item.findAll({
      attributes: [
        'location',
        [fn('COUNT', col('id')), 'itemCount'],
        [fn('SUM', col('current_stock')), 'totalUnits'],
        [fn('SUM', inventoryValueLiteral), 'inventoryValue']
      ],
      where: { isActive: true },
      group: ['location'],
      order: [[literal('SUM(COALESCE(current_stock, 0) * COALESCE(unit_price, 0))'), 'DESC']],
      raw: true
    });

    const movementMonthExpr = monthExpression('StockMovement.created_at');

    const movementStart = new Date(now.getFullYear(), now.getMonth() - (monthsWindow - 1), 1);

    const movementTrendsPromise = StockMovement.findAll({
      attributes: [
        [movementMonthExpr, 'month'],
        [fn('SUM', literal("CASE WHEN movement_type = 'IN' THEN quantity ELSE 0 END")), 'inboundQuantity'],
        [fn('SUM', literal("CASE WHEN movement_type = 'OUT' THEN quantity ELSE 0 END")), 'outboundQuantity']
      ],
      where: {
        [Op.and]: [
          whereFn(col('StockMovement.created_at'), Op.gte, movementStart)
        ]
      },
      group: [movementMonthExpr],
      order: [[movementMonthExpr, 'ASC']],
      raw: true
    });

    const movementVelocityPromise = StockMovement.findOne({
      attributes: [
        [fn('SUM', literal("CASE WHEN movement_type = 'IN' THEN quantity ELSE 0 END")), 'inboundQuantity'],
        [fn('SUM', literal("CASE WHEN movement_type = 'OUT' THEN quantity ELSE 0 END")), 'outboundQuantity']
      ],
      where: {
        [Op.and]: [
          whereFn(col('StockMovement.created_at'), Op.gte, velocityWindowStart)
        ]
      },
      raw: true
    });

    const [
      overviewRow,
      lowStockCount,
      overstockCount,
      criticalItems,
      topValuedItems,
      categoryBreakdownRaw,
      uncategorizedTotals,
      locationBreakdownRaw,
      movementTrendsRaw,
      movementVelocityRaw
    ] = await Promise.all([
      overviewPromise,
      lowStockCountPromise,
      overstockCountPromise,
      criticalItemsPromise,
      topValuedItemsPromise,
      categoryBreakdownPromise,
      uncategorizedTotalsPromise,
      locationBreakdownPromise,
      movementTrendsPromise,
      movementVelocityPromise
    ]);

    const overview = {
      totalSkus: Number(overviewRow?.skuCount || 0),
      totalUnits: Number(overviewRow?.totalUnits || 0),
      totalValue: Number(overviewRow?.inventoryValue || 0),
      lowStock: Number(lowStockCount || 0),
      overstock: Number(overstockCount || 0)
    };
    overview.avgUnitValue = overview.totalUnits > 0 ? overview.totalValue / overview.totalUnits : 0;
    overview.valuePerSku = overview.totalSkus > 0 ? overview.totalValue / overview.totalSkus : 0;

    const categoryBreakdown = categoryBreakdownRaw.map((row) => {
      const totalValue = Number(row.inventoryValue || 0);
      const totalUnits = Number(row.totalUnits || 0);
      const itemCount = Number(row.itemCount || 0);
      return {
        id: row.id,
        name: row.name,
        itemCount,
        totalUnits,
        inventoryValue: totalValue,
        valueShare: overview.totalValue > 0 ? totalValue / overview.totalValue : 0,
        averageUnitValue: totalUnits > 0 ? totalValue / totalUnits : 0
      };
    });

    if (uncategorizedTotals && (Number(uncategorizedTotals.itemCount || 0) > 0)) {
      const totalValue = Number(uncategorizedTotals.inventoryValue || 0);
      const totalUnits = Number(uncategorizedTotals.totalUnits || 0);
      categoryBreakdown.push({
        id: null,
        name: 'Uncategorized',
        itemCount: Number(uncategorizedTotals.itemCount || 0),
        totalUnits,
        inventoryValue: totalValue,
        valueShare: overview.totalValue > 0 ? totalValue / overview.totalValue : 0,
        averageUnitValue: totalUnits > 0 ? totalValue / totalUnits : 0
      });
    }

    const locationBreakdown = locationBreakdownRaw.map((row) => {
      const totalValue = Number(row.inventoryValue || 0);
      const totalUnits = Number(row.totalUnits || 0);
      return {
        location: row.location || 'Unassigned',
        itemCount: Number(row.itemCount || 0),
        totalUnits,
        inventoryValue: totalValue,
        valueShare: overview.totalValue > 0 ? totalValue / overview.totalValue : 0,
        averageUnitValue: totalUnits > 0 ? totalValue / totalUnits : 0
      };
    });

    const movementMap = new Map(
      movementTrendsRaw.map((row) => [row.month, {
        inbound: Number(row.inboundQuantity || 0),
        outbound: Number(row.outboundQuantity || 0)
      }])
    );

    const movementTrends = monthKeys.map((monthKey) => {
      const row = movementMap.get(monthKey) || { inbound: 0, outbound: 0 };
      return {
        month: monthKey,
        inbound: row.inbound,
        outbound: row.outbound,
        net: row.inbound - row.outbound
      };
    });

    const inboundVelocity = Number(movementVelocityRaw?.inboundQuantity || 0);
    const outboundVelocity = Number(movementVelocityRaw?.outboundQuantity || 0);

    overview.turnoverRate = overview.totalUnits > 0 ? outboundVelocity / overview.totalUnits : 0;

    const velocity = {
      windowDays: rollingWindowDays,
      inboundUnits: inboundVelocity,
      outboundUnits: outboundVelocity,
      avgDailyInbound: inboundVelocity / rollingWindowDays,
      avgDailyOutbound: outboundVelocity / rollingWindowDays
    };

    const criticalStock = criticalItems.map((item) => {
      const data = item.toJSON();
      return {
        id: data.id,
        itemCode: data.itemCode,
        name: data.name,
        currentStock: Number(data.currentStock || 0),
        reorderLevel: Number(data.reorderLevel || 0),
        unit: data.unit,
        category: data.category,
        inventoryValue: Number(data.inventoryValue || (Number(data.currentStock || 0) * Number(data.unitPrice || 0)))
      };
    });

    const topItemsByValue = topValuedItems.map((item) => {
      const data = item.toJSON();
      return {
        id: data.id,
        itemCode: data.itemCode,
        name: data.name,
        location: data.location || 'Unassigned',
        currentStock: Number(data.currentStock || 0),
        unitPrice: Number(data.unitPrice || 0),
        category: data.category,
        unit: data.unit,
        inventoryValue: Number(data.inventoryValue || (Number(data.currentStock || 0) * Number(data.unitPrice || 0)))
      };
    });

    // 4. Stockout Risk (Items that will run out in < 7 days based on current velocity)
    const stockoutRiskItems = await Item.findAll({
      where: {
        isActive: true,
        current_stock: { [Op.gt]: 0 }
      },
      include: [{ model: Category, as: 'category', attributes: ['name'] }],
      limit: 10
    }).then(items => {
      return items.filter(item => {
        // We'd ideally want per-item velocity here, but using global relative velocity for simplicity
        // or a more complex query. For now, let's just mark very low stock items as risk.
        return item.currentStock <= (item.reorderLevel * 0.5); 
      }).map(item => ({
        id: item.id,
        name: item.name,
        currentStock: item.currentStock,
        reorderLevel: item.reorderLevel,
        category: item.category?.name
      }));
    });

    const highlights = [
      {
        label: 'Coverage (days)',
        value: velocity.avgDailyOutbound > 0 ? (overview.totalUnits / velocity.avgDailyOutbound) : null
      },
      {
        label: 'Top Value Item',
        value: topItemsByValue[0]?.name || null,
        extra: topItemsByValue[0] ? topItemsByValue[0].inventoryValue : null
      },
      {
        label: 'Low Stock Items',
        value: overview.lowStock
      }
    ];

    res.json({
      success: true,
      message: 'Inventory analytics compiled successfully',
      data: {
        overview,
        highlights,
        categoryBreakdown,
        locationBreakdown,
        movement: {
          trends: movementTrends,
          velocity
        },
        financials: {
          topItemsByValue,
          criticalStock,
          stockoutRiskItems
        }
      }
    });
  })
);

/**
 * @swagger
 * /api/inventory/stats:
 *   get:
 *     summary: Get inventory statistics
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 */
router.get('/stats',
  auth,
  asyncHandler(async (req, res) => {
    const { sequelize } = require('../config/database');

    const totalItems = await Item.count({ where: { isActive: true } });
    const lowStockItems = await Item.count({
      where: {
        isActive: true,
        [sequelize.Sequelize.Op.and]: [
          sequelize.where(
            sequelize.col('current_stock'),
            sequelize.Sequelize.Op.lte,
            sequelize.col('reorder_level')
          )
        ]
      }
    });

    const totalInventoryValue = await Item.sum('current_stock * unit_price', {
      where: { isActive: true }
    });

    const categoryStats = await Category.findAll({
      attributes: [
        'name',
        [sequelize.fn('COUNT', sequelize.col('items.id')), 'itemCount']
      ],
      include: [{
        model: Item,
        as: 'items',
        where: { isActive: true },
        attributes: []
      }],
      group: ['Category.id'],
      order: [[sequelize.fn('COUNT', sequelize.col('items.id')), 'DESC']]
    });

    res.json({
      success: true,
      message: 'Inventory statistics retrieved successfully',
      data: {
        totalItems,
        lowStockItems,
        totalInventoryValue: totalInventoryValue || 0,
        categoryStats
      }
    });
  })
);

router.get(
  '/monthly-po',
  auth,
  asyncHandler(async (req, res) => {
    const year = String(req.query.year || new Date().getFullYear());
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;
    const monthExpr = isSqlite
      ? fn('strftime', '%m', col('created_at'))
      : fn('DATE_FORMAT', col('created_at'), '%m');

    const data = await PurchaseOrder.findAll({
      attributes: [
        [monthExpr, 'month'],
        [fn('COUNT', col('id')), 'count']
      ],
      where: {
        status: 'ORDERED',
        created_at: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
      },
      group: [monthExpr],
      order: [[monthExpr, 'ASC']],
      raw: true
    });

    console.log('YEAR:', year);
    console.log('MONTHLY DATA:', data);

    res.json({
      success: true,
      data: { year, monthlyPurchaseOrders: data }
    });
  })
);

router.get(
  '/top-items-value',
  auth,
  asyncHandler(async (req, res) => {
    const currentYear = new Date().getFullYear();
    const yearStart = `${currentYear}-01-01`;
    const nextYearStart = `${currentYear + 1}-01-01`;

    const data = await PurchaseOrderItem.findAll({
      attributes: [
        'item_description',
        'quantity',
        'unit_price',
        [col('purchaseOrder.total_amount'), 'total_amount'],
        [col('purchaseOrder.net_amount'), 'net_amount'],
      ],
      include: [
        {
          model: PurchaseOrder,
          as: 'purchaseOrder',
          attributes: [],
          where: {
            status: 'ORDERED',
            created_at: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
          },
        },
      ],
      order: [[col('purchaseOrder.net_amount'), 'DESC']], // ✅ MOST IMPORTANT
      limit: 3,                                           // ✅ TOP 3 ONLY
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

router.get(
  '/quoted-price-by-department',
  auth,
  asyncHandler(async (req, res) => {
    const currentYear = new Date().getFullYear();
    const yearStart = `${currentYear}-01-01`;
    const nextYearStart = `${currentYear + 1}-01-01`;

    const data = await PurchaseRequest.findAll({
      attributes: [
        'department',
        [
          fn('SUM', col('quote_price')),
          'totalQuotedPrice'
        ],
      ],
      where: {
        created_at: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
      },
      group: ['department'],
      order: [[fn('SUM', col('quote_price')), 'DESC']],
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

router.get(
  '/assets/yearly',
  auth,
  asyncHandler(async (req, res) => {
    const currentYear = new Date().getFullYear();
    const yearStart = `${currentYear}-01-01`;
    const nextYearStart = `${currentYear + 1}-01-01`;

    const data = await Asset.findAll({
      attributes: [
        'assets_type',
        [
          fn('SUM', col('purchase_cost')),
          'totalPurchaseCost'
        ],
      ],
      where: {
        created_at: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
      },
      group: ['assets_type'],
      order: [[fn('SUM', col('purchase_cost')), 'DESC']],
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

router.get(
  '/assets/monthly',
  auth,
  asyncHandler(async (req, res) => {
    const year = String(req.query.year || new Date().getFullYear());
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;
    const purchaseMonthExpr = DIALECT === 'postgres'
      ? fn('to_char', col('purchase_date'), 'MM')
      : isSqlite
        ? fn('strftime', '%m', col('purchase_date'))
        : fn('DATE_FORMAT', col('purchase_date'), '%m');

    const data = await Asset.findAll({
      attributes: [
        [purchaseMonthExpr, 'month'],
        [fn('SUM', col('purchase_cost')), 'totalCost'],
      ],
      where: {
        purchase_date: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
      },
      group: [purchaseMonthExpr],
      order: [[purchaseMonthExpr, 'ASC']],
      raw: true,
    });

    res.json({ success: true, data });
  })
);

router.get(
  '/assets/station-wise',
  auth,
  asyncHandler(async (req, res) => {
    const data = await Asset.findAll({
      attributes: [
        'station_name',
        'assets_type',
        [fn('COUNT', col('id')), 'assetCount'],
      ],
      where: {
        station_name: { [Op.ne]: null },
        assets_type: { [Op.ne]: null },
      },
      group: ['station_name', 'assets_type'],
      order: [
        ['station_name', 'ASC'],
        ['assets_type', 'ASC'],
      ],
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

router.get(
  '/assets/category-models',
  auth,
  asyncHandler(async (req, res) => {
    const data = await Asset.findAll({
      attributes: [
        'category',
        [fn('COUNT', col('assets_type')), 'assetsCount'],
      ],
      where: {
        category: { [Op.ne]: null },
        model: { [Op.ne]: null },
      },
      group: ['category'],
      order: [[fn('COUNT', col('model')), 'DESC']],
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

router.get(
  '/monthly-approved-cost',
  auth,
  asyncHandler(async (req, res) => {
    const year = String(req.query.year || new Date().getFullYear());
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;
    const monthExpr = isSqlite
      ? fn('strftime', '%m', fn('COALESCE', col('order_date'), col('created_at')))
      : fn('DATE_FORMAT', fn('COALESCE', col('order_date'), col('created_at')), '%m');

    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const { NewUser } = require('../models');
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const whereConditions = [
      whereFn(fn('LOWER', col('status')), {
        [Op.in]: ['ordered', 'partially_received', 'received', 'closed'],
      }),
      whereFn(fn('COALESCE', col('order_date'), col('created_at')), {
        [Op.gte]: yearStart,
        [Op.lt]: nextYearStart,
      }),
    ];

    if (isStaff) {
      whereConditions.push({ createdBy: req.user.id });
    } else if (isDeptManager) {
      whereConditions.push({ createdBy: { [Op.in]: managerUserIds } });
    }

    const data = await PurchaseOrder.findAll({
      attributes: [
        [monthExpr, 'month'],
        [fn('COUNT', col('id')), 'count'],
        [fn('SUM', poItemsAmountSubquery), 'totalValue'],
      ],
      where: {
        [Op.and]: whereConditions,
      },
      group: [monthExpr],
      order: [[monthExpr, 'ASC']],
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

router.get(
  '/purchase-requests/top-quoted',
  auth,
  asyncHandler(async (req, res) => {
    const data = await PurchaseRequest.findAll({
      attributes: [
        'id',
        'pr_number',
        'department',
        'quote_price',
        'created_at',
      ],
      where: {
        quote_price: { [Op.ne]: null },
        status: 'QUOTE_APPROVED', // ✅ ONLY APPROVED QUOTES
      },
      order: [['quote_price', 'DESC']],
      limit: 3,
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);


router.get(
  '/suppliers/worldwide',
  auth,
  asyncHandler(async (req, res) => {
    const data = await Supplier.findAll({
      attributes: [
        'state',
        [fn('COUNT', col('id')), 'supplierCount'],
      ],
      where: {
        state: { [Op.ne]: null },
      },
      group: ['state'],
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

// GET /invoices/payments
router.get(
  '/invoicePayment',
  auth,
  asyncHandler(async (req, res) => {
    // Fetch total payments per invoice
    const data = await Payment.findAll({
      attributes: [
        'invoice_id',
        [fn('SUM', col('amount')), 'paymentAmount'], // total payment per invoice
      ],
      include: [
        {
          model: Invoice,
          attributes: ['invoice_number'], // get invoice number
          as:'Invoice'
        },
      ],
      group: ['invoice_id', 'Invoice.invoice_number'], // group by invoice
      raw: true,
      nest: true, // so included Invoice is nested
    });

    // Transform data to flatten invoice_number
    const response = data.map((item) => ({
      invoiceNumber: item.Invoice.invoice_number,
      paymentAmount: parseFloat(item.paymentAmount),
    }));

    res.json({
      success: true,
      data: response,
    });
  })
);

router.post(
    '/category',
    auth,
    requireMinRole('manager'),
    [
        body('name').notEmpty().withMessage('Name is required'),
        body('description').notEmpty().withMessage('Description is required')

    ],
    // upload.single('assets_document'), 
    asyncHandler(async (req, res) => {
        const {
            name,
            description
        } = req.body;

        // console.log('BODY:', req.body);
        // console.log('FILE:', req.file);

        const categories = await Category.create({
            name,
            description,
            createdBy: req.user.id
        });

        res.status(201).json({
            success: true,
            message: 'Category created successfully',
            data: { categories }
        });

    })
);

router.get('/category', auth, async (req, res) => {
    const categories = await Category.findAll({
        attributes: ['name', 'description', 'id']
    });

    res.json({
        success: true,
        data: categories
    });
});


router.get(
  '/monthly-pr',
  auth,
  asyncHandler(async (req, res) => {
    const year = String(req.query.year || new Date().getFullYear());
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;
    const monthExpr = isSqlite
      ? fn('strftime', '%m', col('created_at'))
      : fn('DATE_FORMAT', col('created_at'), '%m');

    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const { NewUser } = require('../models');
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const where = {
      created_at: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
    };

    if (isStaff) {
      where.requestedBy = req.user.id;
    } else if (isDeptManager) {
      where.requestedBy = { [Op.in]: managerUserIds };
    }

    const data = await PurchaseRequest.findAll({
      attributes: [
        [monthExpr, 'month'],
        [fn('COUNT', col('id')), 'count'],
      ],
      where,
      group: [monthExpr],
      order: [[monthExpr, 'ASC']],
      raw: true,
    });

    res.json({
      success: true,
      data,
    });
  })
);

router.get(
  '/pr-analytics',
  auth,
  asyncHandler(async (req, res) => {
    const year = String(req.query.year || new Date().getFullYear());
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;
    const monthExprSql = DIALECT === 'postgres'
      ? "to_char(pr.created_at, 'MM')"
      : isSqlite
        ? "strftime('%m', pr.created_at)"
        : "DATE_FORMAT(pr.created_at, '%m')";

    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const { NewUser } = require('../models');
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    let filterSqlPr = "";
    const filterReplacements = {};
    if (isStaff) {
      filterSqlPr = " AND pr.requested_by = :userId ";
      filterReplacements.userId = req.user.id;
    } else if (isDeptManager) {
      filterSqlPr = " AND pr.requested_by IN (:userIds) ";
      filterReplacements.userIds = managerUserIds;
    }

    const [approvedMonthlyUserwise, statusWise, departmentWise, quoteStatusWise] = await Promise.all([
      db.query(
        `
          SELECT
            ${monthExprSql} AS month,
            pr.requested_by AS requestedBy,
            CONCAT(COALESCE(nu.first_name, ''), ' ', COALESCE(nu.last_name, '')) AS userName,
            COUNT(DISTINCT pr.id) AS approvedCount,
            COALESCE(SUM(pri.total_price), 0) AS approvedAmount
          FROM purchase_requests pr
          LEFT JOIN purchase_request_items pri ON pri.pr_id = pr.id
          LEFT JOIN new_users nu ON nu.id = pr.requested_by
          WHERE
            pr.status IN ('APPROVED', 'QUOTE_APPROVED')
            AND pr.created_at >= :yearStart
            AND pr.created_at < :nextYearStart
            ${filterSqlPr}
          GROUP BY ${monthExprSql}, pr.requested_by, nu.first_name, nu.last_name
          ORDER BY month ASC, requestedBy ASC
        `,
        {
          replacements: { yearStart, nextYearStart, ...filterReplacements },
          type: QueryTypes.SELECT,
        }
      ),
      db.query(
        `
          SELECT
            CASE WHEN pr.status = 'QUOTE_APPROVED' THEN 'APPROVED' ELSE pr.status END AS status,
            COUNT(*) AS count
          FROM purchase_requests pr
          WHERE
            pr.status IN ('SUBMITTED','APPROVED', 'REJECTED', 'CONVERTED', 'QUOTE_PENDING', 'QUOTE_SUBMITTED', 'QUOTE_APPROVED')
            AND pr.created_at >= :yearStart
            AND pr.created_at < :nextYearStart
            ${filterSqlPr}
          GROUP BY CASE WHEN pr.status = 'QUOTE_APPROVED' THEN 'APPROVED' ELSE pr.status END
          ORDER BY status ASC
        `,
        {
          replacements: { yearStart, nextYearStart, ...filterReplacements },
          type: QueryTypes.SELECT,
        }
      ),
      db.query(
        `
          SELECT
            pr.department AS department,
            COUNT(*) AS count
          FROM purchase_requests pr
          WHERE
            pr.created_at >= :yearStart
            AND pr.created_at < :nextYearStart
            ${filterSqlPr}
          GROUP BY pr.department
          ORDER BY count DESC
        `,
        {
          replacements: { yearStart, nextYearStart, ...filterReplacements },
          type: QueryTypes.SELECT,
        }
      ),
      db.query(
        `
          SELECT
            pr.status AS status,
            COUNT(*) AS count,
            COALESCE(SUM(pr.quote_price), 0) AS totalQuotePrice
          FROM purchase_requests pr
          WHERE
            pr.status IN ('QUOTE_APPROVED', 'QUOTE_PENDING', 'QUOTE_SUBMITTED')
            AND pr.created_at >= :yearStart
            AND pr.created_at < :nextYearStart
            ${filterSqlPr}
          GROUP BY pr.status
          ORDER BY pr.status ASC
        `,
        {
          replacements: { yearStart, nextYearStart, ...filterReplacements },
          type: QueryTypes.SELECT,
        }
      ),
    ]);

    res.json({
      success: true,
      data: {
        approvedMonthlyUserwise,
        statusWise,
        departmentWise,
        quoteStatusWise,
      },
    });
  })
);

// ============= PO ANALYTICS =============

router.get(
  '/po-analytics',
  auth,
  asyncHandler(async (req, res) => {
    const year = String(req.query.year || new Date().getFullYear());
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;

    const monthExprSql = DIALECT === 'postgres'
      ? "to_char(po.created_at, 'MM')"
      : isSqlite
        ? "strftime('%m', po.created_at)"
        : "DATE_FORMAT(po.created_at, '%m')";

    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const { NewUser } = require('../models');
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    let filterSqlPo = "";
    const filterReplacements = {};
    if (isStaff) {
      filterSqlPo = " AND po.created_by = :userId ";
      filterReplacements.userId = req.user.id;
    } else if (isDeptManager) {
      filterSqlPo = " AND po.created_by IN (:userIds) ";
      filterReplacements.userIds = managerUserIds;
    }

    const [approvedMonthlyUserwise, supplierWise] = await Promise.all([
      // Monthly user-wise approved POs with amount from purchase_order_items
      db.query(
        `
          SELECT
            ${monthExprSql} AS month,
            po.created_by AS createdBy,
            CONCAT(COALESCE(nu.first_name, ''), ' ', COALESCE(nu.last_name, '')) AS userName,
            COUNT(DISTINCT po.id) AS approvedCount,
            COALESCE(SUM(poi.total_price), 0) AS approvedAmount
          FROM purchase_orders po
          LEFT JOIN purchase_order_items poi ON poi.po_id = po.id
          LEFT JOIN new_users nu ON nu.id = po.created_by
          WHERE
            po.status IN ('APPROVED', 'RECEIVED', 'CLOSED', 'ORDERED', 'PARTIALLY_RECEIVED')
            AND po.created_at >= :yearStart
            AND po.created_at < :nextYearStart
            ${filterSqlPo}
          GROUP BY ${monthExprSql}, po.created_by, nu.first_name, nu.last_name
          ORDER BY month ASC, createdBy ASC
        `,
        { replacements: { yearStart, nextYearStart, ...filterReplacements }, type: QueryTypes.SELECT }
      ),

      // Supplier-wise PO breakdown: delivered vs pending with amounts
      db.query(
        `
          SELECT
            s.id AS supplierId,
            s.name AS supplierName,
            COUNT(DISTINCT po.id) AS totalPOs,
            SUM(CASE WHEN po.status IN ('RECEIVED', 'CLOSED') THEN 1 ELSE 0 END) AS deliveredCount,
            SUM(CASE WHEN po.status NOT IN ('RECEIVED', 'CLOSED', 'CANCELLED') THEN 1 ELSE 0 END) AS pendingCount,
            COALESCE(SUM(poi.total_price), 0) AS totalAmount,
            COALESCE(SUM(CASE WHEN po.status IN ('RECEIVED', 'CLOSED') THEN poi.total_price ELSE 0 END), 0) AS deliveredAmount,
            COALESCE(SUM(CASE WHEN po.status NOT IN ('RECEIVED', 'CLOSED', 'CANCELLED') THEN poi.total_price ELSE 0 END), 0) AS pendingAmount
          FROM suppliers s
          INNER JOIN purchase_orders po ON po.order_to_id = s.id
            AND po.created_at >= :yearStart
            AND po.created_at < :nextYearStart
            ${filterSqlPo}
          LEFT JOIN purchase_order_items poi ON poi.po_id = po.id
          GROUP BY s.id, s.name
          ORDER BY totalPOs DESC
        `,
        { replacements: { yearStart, nextYearStart, ...filterReplacements }, type: QueryTypes.SELECT }
      ),
    ]);

    res.json({
      success: true,
      data: {
        approvedMonthlyUserwise,
        supplierWise,
      },
    });
  })
);

module.exports = router;
