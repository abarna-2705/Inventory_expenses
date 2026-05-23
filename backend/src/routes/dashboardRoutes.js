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
        where: { isActive: true },
        raw: true
      }),
      Item.count({
        where: {
          isActive: true,
          [Op.and]: [
            whereFn(col('current_stock'), Op.lte, col('reorder_level'))
          ]
        }
      }),
      PurchaseOrder.count({
        where: {
          status: {
            [Op.in]: ['PENDING', 'ORDERED', 'PARTIALLY_RECEIVED']
          }
        }
      }),
      PurchaseRequest.count({
        where: { status: 'SUBMITTED' }
      }),
      Supplier.count({
        where: { isActive: true }
      }),
      User.count({
        where: { isActive: true }
      }),
      PurchaseOrder.findOne({
        attributes: [[fn('SUM', poItemsAmountSubquery), 'value']],
        where: { status: 'ORDERED' },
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
          totalUsers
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
    const lowStockItems = await Item.findAll({
      where: {
        isActive: true,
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
        where: { isActive: true },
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
        attributes: ['itemCode', 'name']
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
    try {
      const [rows] = await db.query(`
      SELECT
        state,
        assets_type,
        COUNT(*) AS total
      FROM assets
      GROUP BY state, assets_type
      ORDER BY state
    `);

      res.json({
        success: true,
        data: rows,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch station-wise assets',
      });
    }
  })
)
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
    // Purchase Order Status Summary
    const poStatusSummary = await PurchaseOrder.findAll({
      attributes: [
        'status',
        [fn('COUNT', col('id')), 'count'],
        [fn('SUM', poAmountLiteral), 'totalValue']
      ],
      where: {
        status: { [Op.in]: ['PENDING', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] }
      },
      group: ['status'],
      order: [['status', 'ASC']]
    });

    // Recent Purchase Orders
    const recentPOs = await PurchaseOrder.findAll({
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
      where: { status: 'SUBMITTED' },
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
    const monthlySpending = await PurchaseOrder.findAll({
      attributes: [
        [poMonthExpr, 'month'],
        [fn('SUM', poAmountLiteral), 'totalSpent']
      ],
      where: {
        created_at: { [Op.gte]: sixMonthsAgo },
        status: { [Op.in]: ['ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] }
      },
      group: ['month'],
      order: [['month', 'ASC']],
      raw: true
    });

    // Recently created Purchase Requests (any status, most recent first)
    const recentPRs = await PurchaseRequest.findAll({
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
    // Enhanced Top Suppliers (Unified for Analytics)
    const unifiedSuppliers = await Supplier.findAll({
      attributes: [
        'id', 'name', 'rating', 'category',
        [literal(`(SELECT COUNT(*) FROM purchase_orders WHERE order_to_id = ${supplierIdRef} AND status IN ('RECEIVED', 'CLOSED'))`), 'orderCount'],
        [literal(`(SELECT AVG(${avgLeadTimeExpr('actual_delivery_date', 'created_at')}) FROM purchase_orders WHERE order_to_id = ${supplierIdRef} AND status IN ('RECEIVED', 'CLOSED') AND actual_delivery_date IS NOT NULL)`), 'avgLeadTime']
      ],
      where: { isActive: true },
      order: [['rating', 'DESC']],
      limit: 10,
      raw: true
    });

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
      where: {
        status: { [Op.in]: ['RECEIVED', 'CLOSED'] },
        actualDeliveryDate: { [Op.not]: null },
        expectedDeliveryDate: { [Op.not]: null }
      },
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
      where: {
        status: { [Op.in]: ['ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] }
      },
      group: ['order_to_id'],
      order: [[fn('SUM', col('net_amount')), 'DESC']],
      limit: 10
    });

    // Ecosystem-wide metrics
    const ecosystemMetrics = await PurchaseOrder.findOne({
      attributes: [
        [literal(`AVG(${avgLeadTimeExpr('actual_delivery_date', 'created_at')})`), 'avgLeadTime']
      ],
      where: {
        status: { [Op.in]: ['RECEIVED', 'CLOSED'] },
        actualDeliveryDate: { [Op.not]: null }
      },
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

    // Current month department spending
    const currentMonth = new Date();
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);

    const departmentSpendingThisMonth = await PurchaseRequest.findAll({
      attributes: [
        'department',
        [fn('SUM', prSpendLiteral), 'totalSpent'],
        [fn('COUNT', col('id')), 'requestCount']
      ],
      where: {
        created_at: { [Op.gte]: firstDayOfMonth },
        [Op.and]: [
          whereFn(fn('LOWER', col('status')), {
            [Op.in]: ['approved', 'converted', 'quote_approved']
          })
        ]
      },
      group: ['department'],
      order: [[fn('SUM', prSpendLiteral), 'DESC']],
      raw: true
    });

    // Last 6 months department trend
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const prMonthExpr = monthExpression('PurchaseRequest.created_at');
    const departmentTrends = await PurchaseRequest.findAll({
      attributes: [
        'department',
        [prMonthExpr, 'month'],
        [fn('SUM', prSpendLiteral), 'monthlySpent']
      ],
      where: {
        created_at: { [Op.gte]: sixMonthsAgo },
        [Op.and]: [
          whereFn(fn('LOWER', col('status')), {
            [Op.in]: ['approved', 'converted', 'quote_approved']
          })
        ]
      },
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
    // Low stock alerts
    const lowStockAlerts = await Item.count({
      where: {
        isActive: true,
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
      where: { status: 'SUBMITTED' }
    });

    // Overdue deliveries
    const overdueDeliveries = await PurchaseOrder.count({
      where: {
        status: { [Op.in]: ['ORDERED', 'PARTIALLY_RECEIVED'] },
        expectedDeliveryDate: { [Op.lt]: new Date() }
      }
    });

    // Recent critical items (very low stock)
    const criticalItems = await Item.findAll({
      where: {
        isActive: true,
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

    // Today's statistics
    const todayStats = await Promise.all([
      // Purchase Requests created today
      PurchaseRequest.count({
        where: { created_at: { [Op.gte]: startOfToday } }
      }),

      // Purchase Orders created today
      PurchaseOrder.count({
        where: { created_at: { [Op.gte]: startOfToday } }
      }),

      // Items with stock movements today
      StockMovement.count({
        distinct: true,
        col: 'item_id',
        where: { created_at: { [Op.gte]: startOfToday } }
      }),

      // Products received today
      StockMovement.count({
        where: {
          movementType: 'IN',
          created_at: { [Op.gte]: startOfToday }
        }
      })
    ]);

    // Month statistics
    const monthStats = await Promise.all([
      // This month's approved PR value
      PurchaseRequest.sum('total_amount', {
        where: {
          created_at: { [Op.gte]: startOfMonth },
          status: { [Op.in]: ['APPROVED', 'CONVERTED'] }
        }
      }),

      // This month's PO value
      PurchaseOrder.sum('net_amount', {
        where: {
          created_at: { [Op.gte]: startOfMonth }
        }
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
    const assets = await Asset.findAll({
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

    // Get products grouped by month and status for month-wise status charting.
    const results = await Products.findAll({
      attributes: [
        [monthExpr, 'month'],
        'status',
        [fn('COUNT', col('id')), 'count'],
        [fn('SUM', col('received_qty')), 'totalQuantity']
      ],
      where: {
        created_at: { [Op.gte]: yearStart, [Op.lt]: nextYearStart },
        status: { [Op.in]: ['DELIVERED', 'PENDING', 'REJECTED'] }
      },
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
