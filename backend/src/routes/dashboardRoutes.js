const express = require('express');
const { sequelize: db } = require('../config/database');
const { Op, fn, col, literal, where: whereFn } = require('sequelize');
const { Item, Category, StockMovement } = require('../models/Inventory');
const { PurchaseRequest, PurchaseOrder, PurchaseOrderItem } = require('../models/Procurement');
const Supplier = require('../models/Supplier');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Asset = require('../models/Assets');
const Invoice = require('../models/Invoice');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth } = require('../middleware/auth');
const { NewUser } = require('../models');

const router = express.Router();

const DIALECT = db.getDialect();
const isSqlite = DIALECT === 'sqlite';
const inventoryValueLiteral = literal('COALESCE(current_stock, 0) * COALESCE(unit_price, 0)');
const itemValueLiteral = (prefix = 'items') =>
  literal(`COALESCE(${prefix}.current_stock, 0) * COALESCE(${prefix}.unit_price, 0)`);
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
const lowStockOrderLiteral = literal('CASE WHEN reorder_level = 0 THEN 999999 ELSE current_stock / reorder_level END');
const criticalStockOrderLiteral = literal('CASE WHEN minimum_stock = 0 THEN 999999 ELSE current_stock / minimum_stock END');
const onTimeDeliveryRatioLiteral = literal('CASE WHEN COUNT(*) = 0 THEN 0 ELSE SUM(CASE WHEN actual_delivery_date <= expected_delivery_date THEN 1 ELSE 0 END) * 1.0 / COUNT(*) END');
const poAmountLiteral = literal('COALESCE(net_amount, total_amount, 0)');
const poItemsAmountSubquery = isSqlite
  ? literal('(SELECT COALESCE(SUM(poi.total_price), 0) FROM purchase_order_items poi WHERE poi.po_id = "PurchaseOrder"."id")')
  : literal('(SELECT COALESCE(SUM(poi.total_price), 0) FROM purchase_order_items poi WHERE poi.po_id = `PurchaseOrder`.`id`)');
const prItemsAmountSubquery = isSqlite
  ? literal('(SELECT COALESCE(SUM(pri.total_price), 0) FROM purchase_request_items pri WHERE pri.pr_id = "PurchaseRequest"."id")')
  : literal('(SELECT COALESCE(SUM(pri.total_price), 0) FROM purchase_request_items pri WHERE pri.pr_id = `PurchaseRequest`.`id`)');
const supplierIdRef = DIALECT === 'postgres' ? '"Supplier".id' : '`Supplier`.`id`';
const avgLeadTimeExpr = (actualCol = 'actual_delivery_date', createdCol = 'created_at') => {
  if (isSqlite) {
    return `julianday(${actualCol}) - julianday(${createdCol})`;
  }
  if (DIALECT === 'postgres') {
    return `EXTRACT(EPOCH FROM (${actualCol} - ${createdCol})) / 86400`;
  }
  return `DATEDIFF(${actualCol}, ${createdCol})`;
};

/**
 * @swagger
 * /api/dashboard/overview:
 *   get:
 *     summary: Get dashboard overview statistics
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard overview retrieved successfully
 */
router.get('/overview',
  auth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const itemWhere = { isActive: true };
    const poWhereActive = {
      status: {
        [Op.in]: ['PENDING', 'ORDERED', 'PARTIALLY_RECEIVED']
      }
    };
    const prWherePending = { status: 'SUBMITTED' };
    const poWhereApprovedValue = { status: 'ORDERED' };

    if (isStaff) {
      itemWhere.createdBy = req.user.id;
      poWhereActive.createdBy = req.user.id;
      prWherePending.requestedBy = req.user.id;
      poWhereApprovedValue.createdBy = req.user.id;
    } else if (isDeptManager) {
      itemWhere.createdBy = { [Op.in]: managerUserIds };
      poWhereActive.createdBy = { [Op.in]: managerUserIds };
      prWherePending.requestedBy = { [Op.in]: managerUserIds };
      poWhereApprovedValue.createdBy = { [Op.in]: managerUserIds };
    }

    let approvedProductsCount = 0;
    if (isStaff) {
      approvedProductsCount = await PurchaseRequest.count({
        where: {
          status: { [Op.in]: ['APPROVED', 'CONVERTED', 'QUOTE_APPROVED'] },
          requestedBy: req.user.id
        }
      });
    } else if (isDeptManager) {
      approvedProductsCount = await PurchaseRequest.count({
        where: {
          status: { [Op.in]: ['APPROVED', 'CONVERTED', 'QUOTE_APPROVED'] },
          requestedBy: { [Op.in]: managerUserIds }
        }
      });
    } else {
      approvedProductsCount = await PurchaseRequest.count({
        where: {
          status: { [Op.in]: ['APPROVED', 'CONVERTED', 'QUOTE_APPROVED'] }
        }
      });
    }

    const [
      inventoryValueRow,
      lowStockItemsCount,
      activePurchaseOrders,
      pendingApprovals,
      totalSuppliers,
      totalUsers,
      totalApprovedPOValueRow
    ] = await Promise.all([
      Item.findOne({
        attributes: [[fn('SUM', inventoryValueLiteral), 'value']],
        where: itemWhere,
        raw: true
      }),
      Item.count({
        where: {
          ...itemWhere,
          [Op.and]: [
            whereFn(col('current_stock'), Op.lte, col('reorder_level'))
          ]
        }
      }),
      PurchaseOrder.count({
        where: poWhereActive
      }),
      PurchaseRequest.count({
        where: prWherePending
      }),
      Supplier.count({
        where: { isActive: true }
      }),
      User.count({
        where: { isActive: true }
      }),
      PurchaseOrder.findOne({
        attributes: [[fn('SUM', poItemsAmountSubquery), 'value']],
        where: poWhereApprovedValue,
        raw: true
      })
    ]);

    const totalInventoryValue = Number(inventoryValueRow?.value || 0);
    const totalApprovedPOValue = Number(totalApprovedPOValueRow?.value || 0);

    res.json({
      success: true,
      message: 'Dashboard overview retrieved successfully',
      data: {
        kpis: {
          totalInventoryValue,
          totalApprovedPOValue,
          lowStockItems: lowStockItemsCount,
          activePurchaseOrders,
          pendingApprovals,
          totalSuppliers,
          totalUsers,
          approvedProductsCount
        }
      }
    });
  })
);

/**
 * @swagger
 * /api/dashboard/inventory-summary:
 *   get:
 *     summary: Get inventory summary for dashboard
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Inventory summary retrieved successfully
 */
router.get('/inventory-summary',
  auth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const itemWhere = { isActive: true };
    if (isStaff) {
      itemWhere.createdBy = req.user.id;
    } else if (isDeptManager) {
      itemWhere.createdBy = { [Op.in]: managerUserIds };
    }

    const lowStockItems = await Item.findAll({
      where: {
        ...itemWhere,
        [Op.and]: [
          whereFn(col('current_stock'), Op.lte, col('reorder_level'))
        ]
      },
      include: [
        { model: Category, as: 'category' }
      ],
      limit: 10,
      order: [[lowStockOrderLiteral, 'ASC']]
    });

    const inventoryByCategory = await Category.findAll({
      attributes: [
        'id',
        'name',
        [literal('COUNT(items.id)'), 'itemCount'],
        [literal(`SUM(${itemValueLiteral().val})`), 'totalValue']
      ],
      include: [{
        model: Item,
        as: 'items',
        where: itemWhere,
        attributes: [],
        required: true
      }],
      group: ['Category.id', 'Category.name'],
      order: [[literal('totalValue'), 'DESC']],
      limit: 10,
      subQuery: false
    });

    const recentMovements = await StockMovement.findAll({
      include: [{
        model: Item,
        as: 'item',
        attributes: ['itemCode', 'name'],
        where: isStaff ? { createdBy: req.user.id } : (isDeptManager ? { createdBy: { [Op.in]: managerUserIds } } : undefined)
      }],
      order: [['created_at', 'DESC']],
      limit: 10
    });

    res.json({
      success: true,
      message: 'Inventory summary retrieved successfully',
      data: {
        lowStockItems,
        inventoryByCategory,
        recentMovements
      }
    });
  })
);

router.get('/assets_location',
  auth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    try {
      let rows;
      if (isStaff) {
        [rows] = await db.query(`
          SELECT *
          FROM assets
          WHERE assigned_to = :userId OR created_by = :userId
          ORDER BY created_at DESC
          LIMIT 5
        `, { replacements: { userId: req.user.id } });
      } else if (isDeptManager) {
        [rows] = await db.query(`
          SELECT *
          FROM assets
          WHERE assigned_to IN (:userIds) OR created_by IN (:userIds)
          ORDER BY created_at DESC
          LIMIT 5
        `, { replacements: { userIds: managerUserIds } });
      } else {
        [rows] = await db.query(`
          SELECT *
          FROM assets
          ORDER BY created_at DESC
          LIMIT 5
        `);
      }
      res.json({ success: true, data: rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, message: 'Failed to fetch recent assets' });
    }
  })
);

/**
 * @swagger
 * /api/dashboard/procurement-summary:
 *   get:
 *     summary: Get procurement summary for dashboard
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Procurement summary retrieved successfully
 */
router.get('/procurement-summary',
  auth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const poWhere = {
      status: { [Op.in]: ['PENDING', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] }
    };
    const recentPoWhere = {};
    const pendingPrWhere = { status: 'SUBMITTED' };
    const recentPrWhere = {};

    if (isStaff) {
      poWhere.createdBy = req.user.id;
      recentPoWhere.createdBy = req.user.id;
      pendingPrWhere.requestedBy = req.user.id;
      recentPrWhere.requestedBy = req.user.id;
    } else if (isDeptManager) {
      poWhere.createdBy = { [Op.in]: managerUserIds };
      recentPoWhere.createdBy = { [Op.in]: managerUserIds };
      pendingPrWhere.requestedBy = { [Op.in]: managerUserIds };
      recentPrWhere.requestedBy = { [Op.in]: managerUserIds };
    }

    // Purchase Order Status Summary
    const poStatusSummary = await PurchaseOrder.findAll({
      attributes: [
        'status',
        [fn('COUNT', col('id')), 'count'],
        [fn('SUM', poAmountLiteral), 'totalValue']
      ],
      where: poWhere,
      group: ['status'],
      order: [['status', 'ASC']]
    });

    // Recent Purchase Orders
    const recentPOs = await PurchaseOrder.findAll({
      where: recentPoWhere,
      include: [
        {
          model: Supplier,
          attributes: ['name'],
          as: 'supplier'
        },
        {
          model: NewUser,
          attributes: ['firstName', 'lastName', 'department'],
          as: 'requester'
        },
        {
          model: PurchaseOrderItem,
          as: 'items',
          attributes: ['itemDescription', 'item_description', 'quantity', 'unitPrice', 'unit_price', 'amount', 'totalAmount']
        }
      ],
      order: [['created_at', 'DESC']],
      limit: 10
    });

    // Purchase Requests awaiting approval
    const pendingPRs = await PurchaseRequest.findAll({
      where: pendingPrWhere,
      include: [{
        model: NewUser,
        attributes: ['firstName', 'lastName', 'department'],
        as: 'requester'
      }],
      order: [['created_at', 'ASC']],
      limit: 10
    });

    // Monthly procurement spending (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const poMonthExpr = monthExpression('PurchaseOrder.created_at');

    const monthlySpendingWhere = {
      created_at: { [Op.gte]: sixMonthsAgo },
      status: { [Op.in]: ['ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] }
    };
    if (isStaff) {
      monthlySpendingWhere.createdBy = req.user.id;
    } else if (isDeptManager) {
      monthlySpendingWhere.createdBy = { [Op.in]: managerUserIds };
    }

    const monthlySpending = await PurchaseOrder.findAll({
      attributes: [
        [poMonthExpr, 'month'],
        [fn('SUM', poAmountLiteral), 'totalSpent']
      ],
      where: monthlySpendingWhere,
      group: ['month'],
      order: [['month', 'ASC']],
      raw: true
    });

    // Recently created Purchase Requests (any status, most recent first)
    const recentPRs = await PurchaseRequest.findAll({
      where: recentPrWhere,
      attributes: {
        include: [[
          fn('COALESCE', col('final_approved_amount'), col('quote_price'), col('total_amount'), prItemsAmountSubquery, 0),
          'estimatedCost'
        ]]
      },
      include: [{
        model: NewUser,
        attributes: ['firstName', 'lastName', 'department'],
        as: 'requester'
      }],
      order: [['created_at', 'DESC']],
      limit: 10
    });

    res.json({
      success: true,
      message: 'Procurement summary retrieved successfully',
      data: {
        poStatusSummary,
        recentPOs,
        pendingPRs,
        recentPRs,
        monthlySpending
      }
    });
  })
);

/**
 * @swagger
 * /api/dashboard/supplier-performance:
 *   get:
 *     summary: Get supplier performance metrics
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Supplier performance retrieved successfully
 */
router.get('/supplier-performance',
  auth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    let poFilterSql = "";
    if (isStaff) {
      poFilterSql = `AND created_by = ${req.user.id}`;
    } else if (isDeptManager) {
      poFilterSql = `AND created_by IN (${managerUserIds.join(',')})`;
    }

    // Enhanced Top Suppliers (Unified for Analytics)
    const unifiedSuppliers = await Supplier.findAll({
      attributes: [
        'id', 'name', 'rating', 'category',
        [literal(`(SELECT COUNT(*) FROM purchase_orders WHERE order_to_id = ${supplierIdRef} AND status IN ('RECEIVED', 'CLOSED') ${poFilterSql})`), 'orderCount'],
        [literal(`(SELECT AVG(${avgLeadTimeExpr('actual_delivery_date', 'created_at')}) FROM purchase_orders WHERE order_to_id = ${supplierIdRef} AND status IN ('RECEIVED', 'CLOSED') AND actual_delivery_date IS NOT NULL ${poFilterSql})`), 'avgLeadTime']
      ],
      where: { isActive: true },
      order: [['rating', 'DESC']],
      limit: 10,
      raw: true
    });

    const deliveryWhere = {
      status: { [Op.in]: ['RECEIVED', 'CLOSED'] },
      actualDeliveryDate: { [Op.not]: null },
      expectedDeliveryDate: { [Op.not]: null }
    };
    const spendingWhere = {
      status: { [Op.in]: ['ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] }
    };
    const ecosystemWhere = {
      status: { [Op.in]: ['RECEIVED', 'CLOSED'] },
      actualDeliveryDate: { [Op.not]: null }
    };

    if (isStaff) {
      deliveryWhere.createdBy = req.user.id;
      spendingWhere.createdBy = req.user.id;
      ecosystemWhere.createdBy = req.user.id;
    } else if (isDeptManager) {
      deliveryWhere.createdBy = { [Op.in]: managerUserIds };
      spendingWhere.createdBy = { [Op.in]: managerUserIds };
      ecosystemWhere.createdBy = { [Op.in]: managerUserIds };
    }

    // Supplier performance by delivery
    const supplierDeliveryPerformance = await PurchaseOrder.findAll({
      attributes: [
        'order_to_id',
        [fn('COUNT', col('PurchaseOrder.id')), 'totalOrders'],
        [fn('SUM',
          literal('CASE WHEN actual_delivery_date <= expected_delivery_date THEN 1 ELSE 0 END')
        ), 'onTimeDeliveries'],
        [onTimeDeliveryRatioLiteral, 'onTimeRatio'],
        [
          literal(`AVG(${avgLeadTimeExpr('actual_delivery_date', 'PurchaseOrder.created_at')})`),
          'avgLeadTime'
        ]
      ],
      include: [{
        model: Supplier,
        attributes: ['name'],
        as: 'supplier'
      }],
      where: deliveryWhere,
      group: ['order_to_id'],
      having: whereFn(fn('COUNT', col('PurchaseOrder.id')), Op.gte, 3),
      order: [['onTimeRatio', 'DESC']],
      limit: 10
    });

    // Supplier spending distribution
    const supplierSpending = await PurchaseOrder.findAll({
      attributes: [
        'order_to_id',
        [fn('SUM', col('net_amount')), 'totalSpent'],
        [fn('COUNT', col('PurchaseOrder.id')), 'orderCount']
      ],
      include: [{
        model: Supplier,
        attributes: ['name'],
        as: 'supplier'
      }],
      where: spendingWhere,
      group: ['order_to_id'],
      order: [[fn('SUM', col('net_amount')), 'DESC']],
      limit: 10
    });

    // Ecosystem-wide metrics
    const ecosystemMetrics = await PurchaseOrder.findOne({
      attributes: [
        [literal(`AVG(${avgLeadTimeExpr('actual_delivery_date', 'created_at')})`), 'avgLeadTime']
      ],
      where: ecosystemWhere,
      raw: true
    });

    res.json({
      success: true,
      message: 'Supplier performance retrieved successfully',
      data: {
        topRatedSuppliers: unifiedSuppliers,
        avgLeadTime: ecosystemMetrics?.avgLeadTime || 0,
        deliveryPerformance: supplierDeliveryPerformance, // keep for backward compat
        spendingDistribution: supplierSpending // keep for backward compat
      }
    });
  })
);

/**
 * @swagger
 * /api/dashboard/department-spending:
 *   get:
 *     summary: Get department-wise spending analysis
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Department spending analysis retrieved successfully
 */
router.get('/department-spending',
  auth,
  asyncHandler(async (req, res) => {
    const prSpendLiteral = literal('COALESCE(total_amount, quote_price, 0)');
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    // Current month department spending
    const currentMonth = new Date();
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);

    const monthWhere = {
      created_at: { [Op.gte]: firstDayOfMonth },
      [Op.and]: [
        whereFn(fn('LOWER', col('status')), {
          [Op.in]: ['approved', 'converted', 'quote_approved']
        })
      ]
    };

    if (isStaff || isDeptManager) {
      monthWhere.department = req.user.department || '';
    }

    const departmentSpendingThisMonth = await PurchaseRequest.findAll({
      attributes: [
        'department',
        [fn('SUM', prSpendLiteral), 'totalSpent'],
        [fn('COUNT', col('id')), 'requestCount']
      ],
      where: monthWhere,
      group: ['department'],
      order: [[fn('SUM', prSpendLiteral), 'DESC']],
      raw: true
    });

    // Last 6 months department trend
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const prMonthExpr = monthExpression('PurchaseRequest.created_at');

    const trendsWhere = {
      created_at: { [Op.gte]: sixMonthsAgo },
      [Op.and]: [
        whereFn(fn('LOWER', col('status')), {
          [Op.in]: ['approved', 'converted', 'quote_approved']
        })
      ]
    };

    if (isStaff || isDeptManager) {
      trendsWhere.department = req.user.department || '';
    }

    const departmentTrends = await PurchaseRequest.findAll({
      attributes: [
        'department',
        [prMonthExpr, 'month'],
        [fn('SUM', prSpendLiteral), 'monthlySpent']
      ],
      where: trendsWhere,
      group: ['department', 'month'],
      order: [
        ['department', 'ASC'],
        ['month', 'ASC']
      ],
      raw: true
    });

    res.json({
      success: true,
      message: 'Department spending analysis retrieved successfully',
      data: {
        currentMonthSpending: departmentSpendingThisMonth,
        sixMonthTrends: departmentTrends
      }
    });
  })
);

/**
 * @swagger
 * /api/dashboard/alerts:
 *   get:
 *     summary: Get dashboard alerts and notifications
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard alerts retrieved successfully
 */
router.get('/alerts',
  auth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const itemWhere = { isActive: true };
    const prWhere = { status: 'SUBMITTED' };
    const poWhere = {
      status: { [Op.in]: ['ORDERED', 'PARTIALLY_RECEIVED'] },
      expectedDeliveryDate: { [Op.lt]: new Date() }
    };
    const criticalWhere = { isActive: true };

    if (isStaff) {
      itemWhere.createdBy = req.user.id;
      prWhere.requestedBy = req.user.id;
      poWhere.createdBy = req.user.id;
      criticalWhere.createdBy = req.user.id;
    } else if (isDeptManager) {
      itemWhere.createdBy = { [Op.in]: managerUserIds };
      prWhere.requestedBy = { [Op.in]: managerUserIds };
      poWhere.createdBy = { [Op.in]: managerUserIds };
      criticalWhere.createdBy = { [Op.in]: managerUserIds };
    }

    // Low stock alerts
    const lowStockAlerts = await Item.count({
      where: {
        ...itemWhere,
        [Op.and]: [
          whereFn(
            col('current_stock'),
            Op.lte,
            col('reorder_level')
          )
        ]
      }
    });

    // Pending approvals
    const pendingApprovals = await PurchaseRequest.count({
      where: prWhere
    });

    // Overdue deliveries
    const overdueDeliveries = await PurchaseOrder.count({
      where: poWhere
    });

    // Recent critical items (very low stock)
    const criticalItems = await Item.findAll({
      where: {
        ...criticalWhere,
        [Op.and]: [
          whereFn(
            col('current_stock'),
            Op.lte,
            col('minimum_stock')
          )
        ]
      },
      include: [
        { model: Category, as: 'category' }
      ],
      limit: 5,
      order: [[criticalStockOrderLiteral, 'ASC']]
    });

    res.json({
      success: true,
      message: 'Dashboard alerts retrieved successfully',
      data: {
        alertCounts: {
          lowStock: lowStockAlerts,
          pendingApprovals,
          overdueDeliveries
        },
        criticalItems
      }
    });
  })
);

/**
 * @swagger
 * /api/dashboard/quick-stats:
 *   get:
 *     summary: Get quick statistics for dashboard widgets
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Quick stats retrieved successfully
 */
router.get('/quick-stats',
  auth,
  asyncHandler(async (req, res) => {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const prTodayWhere = { created_at: { [Op.gte]: startOfToday } };
    const poTodayWhere = { created_at: { [Op.gte]: startOfToday } };
    const stockTodayWhere = { created_at: { [Op.gte]: startOfToday } };
    const receivedTodayWhere = {
      movementType: 'IN',
      created_at: { [Op.gte]: startOfToday }
    };

    const prMonthWhere = {
      created_at: { [Op.gte]: startOfMonth },
      status: { [Op.in]: ['APPROVED', 'CONVERTED'] }
    };
    const poMonthWhere = {
      created_at: { [Op.gte]: startOfMonth }
    };

    if (isStaff || isDeptManager) {
      // Today stats show their own creation/movement
      prTodayWhere.requestedBy = req.user.id;
      poTodayWhere.createdBy = req.user.id;
      stockTodayWhere.performedBy = req.user.id;
      receivedTodayWhere.performedBy = req.user.id;

      if (isStaff) {
        prMonthWhere.requestedBy = req.user.id;
        poMonthWhere.createdBy = req.user.id;
      } else { // Dept Manager gets department staff details for monthly statistics
        prMonthWhere.requestedBy = { [Op.in]: managerUserIds };
        poMonthWhere.createdBy = { [Op.in]: managerUserIds };
      }
    }

    // Today's statistics
    const todayStats = await Promise.all([
      // Purchase Requests created today
      PurchaseRequest.count({
        where: prTodayWhere
      }),

      // Purchase Orders created today
      PurchaseOrder.count({
        where: poTodayWhere
      }),

      // Items with stock movements today
      StockMovement.count({
        distinct: true,
        col: 'item_id',
        where: stockTodayWhere
      }),

      // Products received today
      StockMovement.count({
        where: receivedTodayWhere
      })
    ]);

    // Month statistics
    const monthStats = await Promise.all([
      // This month's approved PR value
      PurchaseRequest.sum('total_amount', {
        where: prMonthWhere
      }),

      // This month's PO value
      PurchaseOrder.sum('net_amount', {
        where: poMonthWhere
      })
    ]);

    res.json({
      success: true,
      message: 'Quick stats retrieved successfully',
      data: {
        today: {
          newPRs: todayStats[0],
          newPOs: todayStats[1],
          itemsWithMovements: todayStats[2],
          todayReceivedProducts: todayStats[3]
        },
        thisMonth: {
          approvedPRValue: Number(monthStats[0] || 0),
          totalPOValue: Number(monthStats[1] || 0)
        }
      }
    });
  })
);

/**
 * @swagger
 * /api/dashboard/financial-summary:
 *   get:
 *     summary: Get financial analytics for dashboard
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Financial summary retrieved successfully
 */
router.get('/financial-summary',
  auth,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const agingBucketCase = DIALECT === 'postgres'
      ? `
          CASE
            WHEN due_date < CURRENT_DATE THEN 'Overdue'
            WHEN due_date <= (CURRENT_DATE + INTERVAL '30 day') THEN '0-30 Days'
            WHEN due_date <= (CURRENT_DATE + INTERVAL '60 day') THEN '31-60 Days'
            ELSE '60+ Days'
          END
        `
      : isSqlite
        ? `
            CASE
              WHEN due_date < date('now') THEN 'Overdue'
              WHEN due_date <= date('now', '+30 days') THEN '0-30 Days'
              WHEN due_date <= date('now', '+60 days') THEN '31-60 Days'
              ELSE '60+ Days'
            END
          `
        : `
            CASE
              WHEN due_date < CURDATE() THEN 'Overdue'
              WHEN due_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN '0-30 Days'
              WHEN due_date <= DATE_ADD(CURDATE(), INTERVAL 60 DAY) THEN '31-60 Days'
              ELSE '60+ Days'
            END
          `;

    // 1. Aging Accounts Payable (Pending Payments by Due Date age)
    const agingPayables = await Payment.findAll({
      attributes: [
        [
          literal(agingBucketCase),
          'category'
        ],
        [fn('SUM', col('amount')), 'total'],
        [fn('COUNT', col('id')), 'count']
      ],
      where: {
        paymentStatus: 'pending'
      },
      group: [literal(agingBucketCase)],
      raw: true
    });

    // 2. Monthly Cash Outflow (Last 6 months + Current)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const paymentMonthExpr = monthExpression('Payment.paid_at');

    const cashOutflow = await Payment.findAll({
      attributes: [
        [paymentMonthExpr, 'month'],
        [fn('SUM', col('amount')), 'total']
      ],
      where: {
        paymentStatus: 'completed',
        paidAt: { [Op.gte]: sixMonthsAgo }
      },
      group: ['month'],
      order: [['month', 'ASC']],
      raw: true
    });

    // 3. Projected Outflow (Next 3 months based on due date)
    const nextThreeMonths = new Date();
    nextThreeMonths.setMonth(nextThreeMonths.getMonth() + 3);
    const dueMonthExpr = monthExpression('Payment.due_date');

    const projectedOutflow = await Payment.findAll({
      attributes: [
        [dueMonthExpr, 'month'],
        [fn('SUM', col('amount')), 'total']
      ],
      where: {
        paymentStatus: 'pending',
        dueDate: { [Op.between]: [now, nextThreeMonths] }
      },
      group: ['month'],
      order: [['month', 'ASC']],
      raw: true
    });

    res.json({
      success: true,
      data: {
        agingPayables,
        cashOutflow,
        projectedOutflow
      }
    });
  })
);

router.get('/recent-assets',
  auth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    let managerUserIds = [];
    if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
    }

    const where = {};
    if (isStaff) {
      where[Op.or] = [{ assigned_to: req.user.id }, { createdBy: req.user.id }];
    } else if (isDeptManager) {
      where[Op.or] = [
        { assigned_to: { [Op.in]: managerUserIds } },
        { createdBy: { [Op.in]: managerUserIds } }
      ];
    }

    const assets = await Asset.findAll({
      where,
      limit: 10,
      order: [['created_at', 'DESC']]
    });

    res.json({
      success: true,
      data: assets
    });
  })
);

router.get('/monthly-received-products',
  auth,
  asyncHandler(async (req, res) => {
    const Products = require('../models/Product');
    const year = String(req.query.year || new Date().getFullYear());
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;
    const monthExpr = monthExpression('Products.created_at');

    const isStaff = req.user.role === 'STAFF';
    const isUnrestricted = ['ADMIN', 'CEO'].includes(req.user.role) ||
                           ['ACCOUNTS', 'FINANCE', 'ACCOUNT', 'ACCOUNT MANAGER', 'ACCOUNTS MANAGER'].includes(String(req.user.department).toUpperCase()) ||
                           ['ACCOUNTS MANAGER', 'ACCOUNT MANAGER'].includes(String(req.user.role).toUpperCase());
    const isDeptManager = req.user.role === 'MANAGER' && !isUnrestricted;

    const where = {
      created_at: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
      status: { [Op.in]: ['DELIVERED', 'PENDING', 'REJECTED'] }
    };

    if (isStaff) {
      const prs = await PurchaseRequest.findAll({
        attributes: ['id'],
        where: { requestedBy: req.user.id },
        raw: true
      });
      const prIds = prs.map(p => p.id);
      where.pr_id = { [Op.in]: prIds };
    } else if (isDeptManager) {
      const deptUsers = await NewUser.findAll({
        attributes: ['id'],
        where: { department: req.user.department },
        raw: true
      });
      const managerUserIds = [req.user.id, ...deptUsers.map(u => u.id)];
      const prs = await PurchaseRequest.findAll({
        attributes: ['id'],
        where: { requestedBy: { [Op.in]: managerUserIds } },
        raw: true
      });
      const prIds = prs.map(p => p.id);
      where.pr_id = { [Op.in]: prIds };
    }

    // Get products grouped by month and status for month-wise status charting.
    const results = await Products.findAll({
      attributes: [
        [monthExpr, 'month'],
        'status',
        [fn('COUNT', col('id')), 'count'],
        [fn('SUM', col('received_qty')), 'totalQuantity']
      ],
      where,
      group: [monthExpr, 'status'],
      order: [[monthExpr, 'ASC'], ['status', 'ASC']],
      raw: true
    });

    res.json({
      success: true,
      data: results
    });
  })
);

module.exports = router;
