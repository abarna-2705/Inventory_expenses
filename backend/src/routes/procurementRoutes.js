const express = require('express');
const { PurchaseRequest, PurchaseRequestItem, PurchaseRequestApproval, PurchaseOrder, PurchaseOrderItem, PurchaseOrderApproval, PurchaseRequestVoiceNote } = require('../models/Procurement');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { purchaseRequestValidations, commonValidations, checkValidationResult, voiceNoteValidations } = require('../middleware/validation');
const { body } = require('express-validator');
const { notifyPOStakeholders, notifySuperAdmins, NotificationTypes, resolveActorLabel, notifyManagersAndCeo, notifyRequestOwner, notifyUsers } = require('../services/notificationService');
const { notifySuppliersOfPR, notifyWinningSupplier, notifySupplierOfPOCreation, notifySupplierOfDelivery, notifySupplierOfPOApproval } = require('../services/supplierNotificationService');
const NewUser = require('../models/NewUser');
const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const logger = require('../utils/logger');
const Supplier = require('../models/Supplier');
const { sendEmail } = require('../utils/emailService');
const fs = require('fs');
const { generatePoPdf } = require('../utils/generatePoPdf');
const router = express.Router();
const OrdersBy = require("../models/OrdersBy");
const multer = require("multer");
const path = require("path");
const PurchaseOrderExtra = require('../models/PurchaseOrderExtra');
const uploads = require('../utils/signature_upload');
const EditColumnFormulas = require('../models/PurchaseOrdersField');
const uploadQuote = require('../utils/quoteUpload');
const Products = require('../models/Product');
const SupplierPRQuotes = require('../models/SupplierPRQuotes');


// Set up associations
if (PurchaseOrderExtra.associate) {
  PurchaseOrderExtra.associate({ PurchaseOrder });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/business-logos");
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `logo-${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files allowed"));
    }
    cb(null, true);
  }
});

const purchaseImageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "uploads/purchaseImage";
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `pr-item-${Date.now()}-${Math.floor(Math.random() * 1000)}${ext}`);
  }
});

const uploadPurchaseImage = multer({
  storage: purchaseImageStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files allowed"));
    }
    cb(null, true);
  }
});

// Utility function to format currency
const formatCurrency = (value) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 'INR 0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(numericValue);
};

const toNumberOrZero = (value) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
};

const parseDynamicFields = (dynamicFields) => {
  if (!dynamicFields) return {};
  if (typeof dynamicFields === 'object') return dynamicFields;
  if (typeof dynamicFields === 'string') {
    try {
      const parsed = JSON.parse(dynamicFields);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
};

const resolveTaxAmount = (item, parsedDynamicFields, keys = []) => {
  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null && item?.[key] !== '') {
      return toNumberOrZero(item[key]);
    }
    if (parsedDynamicFields?.[key] !== undefined && parsedDynamicFields?.[key] !== null && parsedDynamicFields?.[key] !== '') {
      return toNumberOrZero(parsedDynamicFields[key]);
    }
  }
  return 0;
};

const buildPrItemsMetadataTable = (items = []) => {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  return items.map((item, index) => ({
    'S.No': index + 1,
    'Item Name': item?.itemDescription || item?.item_description || '-',
    Quality: toNumberOrZero(item?.quantity),
  }));
};

const buildQuotesMetadataTable = (quotes = []) => {
  if (!Array.isArray(quotes) || quotes.length === 0) {
    return [];
  }

  return quotes.map((quote, index) => ({
    'S.No': index + 1,
    'Quote No': quote?.quoteNumber ?? index + 1,
    Supplier: quote?.supplierName || '-',
    'Price (INR)': formatCurrency(toNumberOrZero(quote?.price)),
    Remark: quote?.quote_remark || quote?.quoteRemark || '-',
  }));
};

const formatDateTimeForMetadata = (value) => {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';

  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const buildPoItemsMetadataTable = (items = []) => {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  return items.map((item, index) => {
    const qty = toNumberOrZero(item?.quantity);
    const unitPrice = toNumberOrZero(item?.unitPrice ?? item?.unit_price);
    const gstRate = toNumberOrZero(item?.gstRate ?? item?.gst_rate);
    const totalAmount = toNumberOrZero(item?.totalAmount ?? item?.total_amount ?? item?.amount ?? (qty * unitPrice));

    return {
      'S.No': index + 1,
      'Item Name': item?.itemDescription || item?.item_description || '-',
      Qty: qty,
      'Unit Price': formatCurrency(unitPrice),
      'GST%': `${gstRate.toFixed(2)}%`,
      'Total Amount': formatCurrency(totalAmount),
    };
  });
};

const buildPoSummaryMetadataTable = ({
  poNumber,
  prNumber,
  orderDate,
  orderedBy,
  orderTo,
  requestedBy,
  expectedDeliveryDate,
  totalAmount,
}) => {
  return [{
    'PO Number': poNumber || '-',
    'Purchase Request ID': prNumber || '-',
    'Ordered Date': formatDateTimeForMetadata(orderDate),
    'Ordered By': orderedBy || '-',
    'Order To': orderTo || '-',
    'Requested By': requestedBy || '-',
    'Expected Delivery Date': formatDateTimeForMetadata(expectedDeliveryDate),
    'Total Amount': formatCurrency(toNumberOrZero(totalAmount)),
  }];
};

const buildPoReceiptItemsMetadataTable = (items = [], receivedTotalsByPoItemId = {}) => {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  return items.map((item, index) => {
    const itemId = Number(item?.id);
    const qty = toNumberOrZero(item?.quantity);
    const receivedQty = toNumberOrZero(receivedTotalsByPoItemId[itemId]);
    const pendingQty = Math.max(qty - receivedQty, 0);
    const unitPrice = toNumberOrZero(item?.unitPrice ?? item?.unit_price);
    const gstRate = toNumberOrZero(item?.gstRate ?? item?.gst_rate);
    const totalAmount = toNumberOrZero(item?.totalAmount ?? item?.total_amount ?? item?.amount ?? (qty * unitPrice));

    return {
      'S.No': index + 1,
      'Item Name': item?.itemDescription || item?.item_description || '-',
      Qty: qty,
      Received: receivedQty,
      Pending: pendingQty,
      'Unit Price': formatCurrency(unitPrice),
      'GST%': `${gstRate.toFixed(2)}%`,
      'Total Amount': formatCurrency(totalAmount),
    };
  });
};

const buildProductReceiptMetadataTable = (createdProducts = [], poItemsById = {}) => {
  if (!Array.isArray(createdProducts) || createdProducts.length === 0) {
    return [];
  }

  return createdProducts.map((product, index) => {
    const raw = typeof product?.toJSON === 'function' ? product.toJSON() : product;
    const poItemId = Number(raw?.po_item_id ?? raw?.poItemId);
    const matchingPoItem = poItemsById[poItemId];

    return {
      'S.No': index + 1,
      'Product No': raw?.prdNumber || '-',
      'Item Name': matchingPoItem?.itemDescription || matchingPoItem?.item_description || '-',
      'Received Qty': toNumberOrZero(raw?.received_qty ?? raw?.receivedQty),
      Status: raw?.status || 'DELIVERED',
      'Delivered At': formatDateTimeForMetadata(raw?.delivered_at ?? raw?.deliveredAt),
    };
  });
};

const resolvePrCreatorUser = async (prId) => {
  if (!prId) return null;

  const purchaseRequest = await PurchaseRequest.findByPk(prId, {
    attributes: ['requestedBy'],
  });

  if (!purchaseRequest?.requestedBy) return null;

  return NewUser.findByPk(purchaseRequest.requestedBy, {
    attributes: ['id', 'firstName', 'lastName', 'email', 'phone'],
  });
};

const isCeoUser = (user) => {
  if (!user) return false;

  const role = (user.role || '').toUpperCase();
  const username = (user.username || '').toLowerCase();
  const email = (user.email || '').toLowerCase();
  const dept = (user.department || '').toLowerCase();

  // Explicit CEO Role
  if (role === 'CEO') return true;

  // Configuration-based CEO lookup
  const defaultCeoUsername = "ranjithceo";
  const defaultCeoEmail = "[EMAIL_ADDRESS]";

  if (username === defaultCeoUsername || email === defaultCeoEmail) return true;

  // Department-based CEO lookup (common for Admin-role CEOs)
  if (dept.includes('chief executive') || dept.includes('administration')) {
    // Note: We include 'administration' here because the DB shows the CEO in that dept.
    if (username === 'ranjithceo') return true;
  }

  return false;
};

const resolveManagerAndCeoApprovers = async ({ exclude = [] } = {}) => {
  const exclusions = Array.from(new Set([].concat(exclude).filter((value) => Number.isInteger(value) && value > 0)));

  const managerWhere = {
    role: 'MANAGER',
    isActive: true,
  };

  if (exclusions.length) {
    managerWhere.id = { [Op.notIn]: exclusions };
  }

  const managers = await NewUser.findAll({
    where: managerWhere,
    attributes: ['id'],
  });

  const ceoLookups = [
    { username: 'RanjithCEO' },
    { department: { [Op.like]: '%Chief Executive%' } },
    { department: { [Op.like]: '%Administration%' } }
  ];

  if (process.env.DEFAULT_CEO_EMAIL) {
    ceoLookups.push({ email: process.env.DEFAULT_CEO_EMAIL });
  }
  if (process.env.DEFAULT_CEO_USERNAME) {
    ceoLookups.push({ username: process.env.DEFAULT_CEO_USERNAME });
  }

  const ceoWhere = {
    role: 'CEO', // Strictly CEO only as per user request (exclude ADMIN)
    isActive: true,
    [Op.or]: ceoLookups,
  };

  if (exclusions.length) {
    ceoWhere.id = { [Op.notIn]: exclusions };
  }

  const ceo = await NewUser.findOne({
    where: ceoWhere,
    attributes: ['id'],
    order: [['id', 'ASC']],
  });

  if (!ceo) {
    return {
      managerIds: managers.map((entry) => entry.id),
      ceoId: null,
    };
  }

  return {
    managerIds: managers.map((entry) => entry.id),
    ceoId: ceo.id,
  };
};

const normalizeVoiceNotesPayload = (voiceNotes, prId, userId) => {
  if (!Array.isArray(voiceNotes) || !voiceNotes.length) {
    return [];
  }

  return voiceNotes
    .map((note) => {
      if (!note || typeof note !== 'object') {
        return null;
      }

      const audioBase64 = typeof note.audioContent === 'string' ? note.audioContent.trim() : '';
      const mimeType = typeof note.audioMimeType === 'string' ? note.audioMimeType.trim() : '';

      if (!audioBase64 || !mimeType) {
        return null;
      }

      let audioBuffer;
      try {
        audioBuffer = Buffer.from(audioBase64, 'base64');
      } catch (error) {
        return null;
      }

      if (!audioBuffer || !audioBuffer.length) {
        return null;
      }

      const transcript = typeof note.transcript === 'string' ? note.transcript.trim() : null;
      const durationNumber = Number(note.audioDuration);

      return {
        prId,
        recordedBy: userId,
        transcript: transcript && transcript.length ? transcript : null,
        audioMimeType: mimeType,
        audioDuration: Number.isFinite(durationNumber) ? durationNumber : null,
        audioContent: audioBuffer
      };
    })
    .filter(Boolean);
};

const canUserAccessPurchaseRequest = (purchaseRequest, user) => {
  if (!purchaseRequest || !user) {
    return false;
  }

  if (user.role === 'ADMIN') {
    return true;
  }

  const isRequester = purchaseRequest.requestedBy === user.id;
  const approvals = Array.isArray(purchaseRequest.approvals) ? purchaseRequest.approvals : [];
  const isAssignedApprover = approvals.some((approval) => approval.approverId === user.id);

  if (user.role === 'MANAGER') {
    return isRequester || isAssignedApprover;
  }

  if (user.role === 'STAFF') {
    return isRequester;
  }

  return false;
};

// ============= PURCHASE REQUESTS ROUTES =============

router.get('/purchase-requests/approvers',
  auth,
  requireMinRole('STAFF'),
  asyncHandler(async (req, res) => {
    try {
      const { departmentOnly } = req.query;

      // Return managers and CEO as approvers
      // Exclude regular admin (Charlz Admin) who only uploads quotes
      const approvers = await NewUser.findAll({
        where: {
          [Op.or]: [
            { role: 'MANAGER' },
            {
              role: 'ADMIN',
              department: { [Op.like]: '%Chief Executive%' } // Only CEO, not regular admin
            },
            { role: 'CEO' }, // Also include role='ceo' for CEO user
            { role: 'finance' } // Include finance users as approvers
          ],
          isActive: true
        },
        attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'],
        order: [
          ['role', 'ASC'],
          ['firstName', 'ASC'],
          ['lastName', 'ASC']
        ]
      });

      const filtered = departmentOnly === 'true' && req.user.department
        ? approvers.filter((approver) => approver.role === 'MANAGER' && approver.department === req.user.department)
        : approvers;

      logger.info('Approvers fetched', { count: filtered.length, departmentOnly });

      res.json({
        success: true,
        message: 'Approver list retrieved successfully',
        data: {
          approvers: filtered
        }
      });
    } catch (error) {
      logger.error('Error fetching approvers:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch approvers',
        error: error.message
      });
    }
  })
);

/**
 * @swagger
 * /api/procurement/purchase-requests:
 *   get:
 *     summary: Get all purchase requests
 *     tags: [Procurement - Purchase Requests]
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
 *         description: Number of PRs per page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [DRAFT, SUBMITTED, APPROVED, REJECTED, CONVERTED]
 *         description: Filter by status
 *       - in: query
 *         name: department
 *         schema:
 *           type: string
 *         description: Filter by department
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           enum: [LOW, MEDIUM, HIGH, URGENT]
 *         description: Filter by priority
 *     responses:
 *       200:
 *         description: Purchase requests retrieved successfully
 */





router.get('/purchase-requests',
  auth,
  commonValidations.pagination,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const {
      page = 1,
      limit = 20,
      status,
      department,
      priority,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      _assignedOnly // Query parameter for potential future use
    } = req.query;

    const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (currentPage - 1) * parsedLimit;

    const where = {};

    if (status) {
      where.status = status;
    }

    if (department) {
      where.department = { [Op.like]: `%${department}%` };
    }

    if (priority) {
      where.priority = priority;
    }

    if (req.user.role === 'STAFF') {
      where.requestedBy = req.user.id;
    } else if (req.user.role === 'MANAGER' || req.user.role === 'ADMIN' || req.user.role === 'CEO' || req.user.role === 'finance') {
      // For staff/admin/ceo/finance: show requests they created OR are assigned to approve
      // We need to fetch more records and filter in JavaScript due to Sequelize limitations with associations

      // No WHERE condition needed - we'll handle visibility in JavaScript after fetching
      // Just keep it simple for now
    }

    const sortColumnMap = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      priority: 'priority',
      status: 'status',
      department: 'department',
      prNumber: 'pr_number',
      totalAmount: 'total_amount'
    };

    const normalizedSortOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const orderColumn = sortColumnMap[sortBy] || 'created_at';
    const sequelizeOrder = [[sequelize.literal(`\`PurchaseRequest\`.\`${orderColumn}\``), normalizedSortOrder]];

    const whereCondition = {};

    // if (req.user.role !== 'CEO') {
    //   whereCondition.deletedAt = null;
    // }

    // Fetch all records without pagination first, then apply visibility and pagination
    const allRequests = await PurchaseRequest.findAll({
      where: whereCondition,
      include: [
        {
          model: PurchaseRequestItem,
          as: 'items'
        },
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
            }
          ]
        },
        {
          model: PurchaseRequestVoiceNote,
          as: 'voiceNotes',
          attributes: { exclude: ['audioContent'] },
          include: [
            {
              model: NewUser,
              as: 'author',
              attributes: ['id', 'firstName', 'lastName', 'email']
            }
          ]
        },
        {
          model: NewUser,
          as: 'requester',
          attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
        }
      ],
      order: sequelizeOrder
    });

    // Apply visibility filtering based on user role
    let visibleRequests = allRequests;

    if (req.user.role === 'STAFF') {
      visibleRequests = allRequests.filter(r => r.requestedBy === req.user.id);
    } else if (req.user.role === 'MANAGER' || req.user.role === 'ADMIN' || req.user.role === 'CEO' || req.user.role === 'finance') {
      visibleRequests = allRequests.filter(request => {
        // Show if user created it
        if (request.requestedBy === req.user.id) return true;

        // Show if user is an assigned approver
        const isAssignedApprover = request.approvals?.some(
          approval => approval.approverId === req.user.id
        );
        if (isAssignedApprover) return true;

        // CEO should see all requests that need their approval (SUBMITTED status or higher)
        const isCEOUser = req.user.role === 'ADMIN' && req.user.department?.toLowerCase().includes('chief executive');
        const isCEORole = req.user.role === 'CEO';
        if (isCEOUser || isCEORole) {
          const ceoStatuses = ['SUBMITTED', 'APPROVED', 'QUOTE_PENDING', 'QUOTE_SUBMITTED', 'QUOTE_APPROVED', 'CONVERTED'];
          if (ceoStatuses.includes(request.status)) return true;
        }

        // Admin users (by username 'admin' but not CEO) can see requests in quote-related statuses
        const isQuoteAdminUser = req.user.username?.toLowerCase() === 'admin' && !isCEOUser && !isCEORole;
        if (isQuoteAdminUser) {
          const quoteStatuses = ['QUOTE_PENDING', 'QUOTE_SUBMITTED', 'QUOTE_CEO_APPROVED', 'QUOTE_APPROVED'];
          if (quoteStatuses.includes(request.status)) return true;
        }

        // Finance users should see QUOTE_APPROVED status for PO creation AND QUOTE_SUBMITTED for approval
        if (req.user.role === 'FINANCE' || (req.user.role === 'MANAGER' && (req.user.department?.toLowerCase().includes('finance') || req.user.department?.toLowerCase().includes('accounts')))) {
          if (request.status === 'QUOTE_SUBMITTED' || request.status === 'QUOTE_APPROVED') return true;
        }

        return false;
      });
    }

    // Apply pagination to filtered results
    const count = visibleRequests.length;
    const purchaseRequests = visibleRequests.slice(offset, offset + parsedLimit).map(r => r.toJSON());

    res.json({
      success: true,
      message: 'Purchase requests retrieved successfully',
      data: {
        purchaseRequests,
        pagination: {
          currentPage,
          totalPages: Math.ceil(count / parsedLimit),
          totalPRs: count,
          hasNext: currentPage * parsedLimit < count,
          hasPrev: currentPage > 1
        }
      }
    });
  })
);



router.get(
  '/workflow-data',
  auth, // Γ£à keep this if login required
  commonValidations.pagination,
  checkValidationResult,
  asyncHandler(async (req, res) => {

    const {
      page = 1,
      limit = 20,
      status,
      department,
      priority,
      supplierId,
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;

    const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (currentPage - 1) * parsedLimit;

    const normalizedSortOrder =
      String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    /* =====================================================
       ≡ƒö╡ PURCHASE REQUESTS (NO ROLE FILTERING)
    ===================================================== */

    const prWhere = { deletedAt: null };

    if (status) prWhere.status = status;
    if (department) prWhere.department = { [Op.like]: `%${department}%` };
    if (priority) prWhere.priority = priority;

    const { count: prCount, rows: purchaseRequests } =
      await PurchaseRequest.findAndCountAll({
        where: prWhere,
        include: [
          {
            model: PurchaseRequestItem,
            as: 'items'
          },
          {
            model: PurchaseRequestApproval,
            as: 'approvals',
            include: [
              {
                model: NewUser,
                as: 'approver',
                attributes: [
                  'id',
                  'firstName',
                  'lastName',
                  'email',
                  'department',
                  'role'
                ]
              }
            ]
          },
          {
            model: NewUser,
            as: 'requester',
            attributes: [
              'id',
              'firstName',
              'lastName',
              'email',
              'department',
              'role'
            ]
          }
        ],
        order: [['created_at', normalizedSortOrder]],
        limit: parsedLimit,
        offset
      });

    /* =====================================================
       ≡ƒö╡ PURCHASE ORDERS (NO RESTRICTIONS)
    ===================================================== */

    const poWhere = {};

    if (status) poWhere.status = status;
    if (supplierId) poWhere.supplierId = supplierId;

    const { count: poCount, rows: purchaseOrders } =
      await PurchaseOrder.findAndCountAll({
        where: poWhere,
        include: [
          {
            model: PurchaseOrderItem,
            as: 'items'
          },
          {
            model: PurchaseRequest,
            as: 'purchaseRequest',
            attributes: ['id', 'prNumber']
          },
          {
            model: Supplier,
            as: 'supplier',
            attributes: ['id', 'name']
          },
          {
            model: PurchaseOrderApproval,
            as: 'approvals',
            include: [
              {
                model: NewUser,
                as: 'approver',
                attributes: ['id', 'firstName', 'lastName', 'role']
              }
            ]
          },
          {
            model: NewUser,
            as: 'requester',
            attributes: ['id', 'firstName', 'lastName', 'role']
          }
        ],
        order: [['created_at', normalizedSortOrder]]
      });

    /* =====================================================
       ≡ƒö╡ RESPONSE
    ===================================================== */

    res.json({
      success: true,
      message: 'Workflow data retrieved successfully',
      data: {
        purchaseRequests,
        purchaseOrders,
        counts: {
          totalPRs: prCount,
          totalPOs: poCount
        },
        pagination: {
          currentPage,
          totalPages: Math.ceil(prCount / parsedLimit),
          hasNext: currentPage * parsedLimit < prCount,
          hasPrev: currentPage > 1
        }
      }
    });

  })
);


/**
 * @swagger
 * /api/procurement/purchase-requests/{id}:
 *   get:
 *     summary: Get purchase request by ID
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Request ID
 *     responses:
 *       200:
 *         description: Purchase request retrieved successfully
 *       404:
 *         description: Purchase request not found
 */





router.get('/purchase-requests/:id',
  auth,
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const purchaseRequest = await PurchaseRequest.findByPk(id, {
      include: [
        { model: PurchaseRequestItem, as: 'items' },
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
            }
          ]
        },
        {
          model: PurchaseRequestVoiceNote,
          as: 'voiceNotes',
          attributes: { exclude: ['audioContent'] },
          include: [
            {
              model: NewUser,
              as: 'author',
              attributes: ['id', 'firstName', 'lastName', 'email']
            }
          ]
        },
        {
          model: NewUser,
          as: 'requester',
          attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
        }
      ]
    });

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    // Check access permissions
    const requesterId = purchaseRequest.requestedBy;
    const isRequester = requesterId === req.user.id;
    const isAssignedApprover = purchaseRequest.approvals?.some((approval) => approval.approverId === req.user.id);

    if ((req.user.role === 'STAFF') && !isRequester) {
      return res.status(403).json({
        success: false,
        message: 'You can only view your own purchase requests'
      });
    }

    if (req.user.role === 'MANAGER' && !isRequester && !isAssignedApprover) {
      return res.status(403).json({
        success: false,
        message: 'You can only view purchase requests assigned to you or created by you'
      });
    }

    res.json({
      success: true,
      message: 'Purchase request retrieved successfully',
      data: { purchaseRequest: purchaseRequest.toJSON() }
    });
  })
);

router.post('/purchase-requests/:id/voice-notes',
  auth,
  requireMinRole('STAFF'),
  voiceNoteValidations.create,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const purchaseRequest = await PurchaseRequest.findByPk(id, {
      include: [{ model: PurchaseRequestApproval, as: 'approvals', attributes: ['approverId'] }]
    });

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    if (!canUserAccessPurchaseRequest(purchaseRequest, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to add voice notes to this request'
      });
    }

    const normalizedVoiceNotes = normalizeVoiceNotesPayload([req.body], purchaseRequest.id, req.user.id);

    if (!normalizedVoiceNotes.length) {
      return res.status(400).json({
        success: false,
        message: 'Invalid voice note payload'
      });
    }

    const createdVoiceNote = await PurchaseRequestVoiceNote.create(normalizedVoiceNotes[0]);

    const voiceNoteWithAuthor = await PurchaseRequestVoiceNote.findByPk(createdVoiceNote.id, {
      attributes: { exclude: ['audioContent'] },
      include: [
        {
          model: NewUser,
          as: 'author',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Voice note saved successfully',
      data: { voiceNote: voiceNoteWithAuthor }
    });
  })
);

router.get('/purchase-requests/:id/voice-notes/:noteId/audio',
  auth,
  requireMinRole('STAFF'),
  voiceNoteValidations.retrieve,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id, noteId } = req.params;

    const voiceNote = await PurchaseRequestVoiceNote.findOne({
      where: { id: noteId, prId: id },
      include: [
        {
          model: PurchaseRequest,
          as: 'purchaseRequest',
          attributes: ['id', 'requestedBy'],
          include: [
            {
              model: PurchaseRequestApproval,
              as: 'approvals',
              attributes: ['approverId']
            }
          ]
        },
        {
          model: NewUser,
          as: 'author',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    if (!voiceNote || !voiceNote.purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Voice note not found'
      });
    }

    const purchaseRequest = voiceNote.purchaseRequest;

    if (!canUserAccessPurchaseRequest(purchaseRequest, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this voice note'
      });
    }

    const audioBuffer = voiceNote.audioContent;

    if (!audioBuffer || !audioBuffer.length) {
      return res.status(404).json({
        success: false,
        message: 'Voice note audio is unavailable'
      });
    }

    const mimeType = voiceNote.audioMimeType || 'application/octet-stream';
    res.set('Content-Type', mimeType);
    res.set('Cache-Control', 'no-store');
    res.set('Content-Length', audioBuffer.length);

    const extension = mimeType.includes('/') ? mimeType.split('/')[1] : 'audio';
    res.set('Content-Disposition', `inline; filename="pr-${id}-voice-note-${noteId}.${extension}"`);

    return res.send(audioBuffer);
  })
);

/**
 * @swagger
 * /api/procurement/purchase-requests/:id/quote/:fileName:
 *   get:
 *     summary: Download quote file
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 */
router.get('/purchase-requests/:id/quote/:fileName',
  auth,
  asyncHandler(async (req, res) => {
    const { id, fileName } = req.params;

    const purchaseRequest = await PurchaseRequest.findByPk(id, {
      include: [
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          attributes: ['approverId']
        }
      ]
    });

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    // Check permission
    if (!canUserAccessPurchaseRequest(purchaseRequest, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this quote'
      });
    }

    // Parse quote document JSON
    try {
      const quoteData = JSON.parse(purchaseRequest.quoteDocument);
      const quotes = quoteData.quotes || quoteData; // Handle both {quotes: [...]} and direct array

      if (!Array.isArray(quotes)) {
        throw new Error('Invalid quote format');
      }

      // Find the quote with matching fileName
      const quote = quotes.find(q => q.file && q.file.fileName === fileName);
      if (!quote || !quote.file || !quote.file.fileData) {
        return res.status(404).json({
          success: false,
          message: 'Quote file not found'
        });
      }

      // Extract base64 data
      const base64Data = quote.file.fileData.replace(/^data:[^;]+;base64,/, '');
      const fileBuffer = Buffer.from(base64Data, 'base64');

      // Set appropriate headers
      const mimeType = quote.file.fileType || 'application/octet-stream';
      res.set('Content-Type', mimeType);
      res.set('Content-Disposition', `inline; filename="${fileName}"`);
      res.set('Content-Length', fileBuffer.length);
      res.set('Cache-Control', 'private, max-age=3600');

      return res.send(fileBuffer);
    } catch (error) {
      logger.error('Error serving quote file', { error: error.message, prId: id, fileName });
      return res.status(500).json({
        success: false,
        message: 'Error retrieving quote file'
      });
    }
  })
);

/**
 * @swagger
 * /api/procurement/purchase-requests:
 *   post:
 *     summary: Create new purchase request
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - department
 *               - items
 *             properties:
 *               department:
 *                 type: string
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH, URGENT]
 *               justification:
 *                 type: string
 *               requiredDate:
 *                 type: string
 *                 format: date
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     itemDescription:
 *                       type: string
 *                     quantity:
 *                       type: number
 *                     unitPrice:
 *                       type: number
 *                     remarks:
 *                       type: string
 *     responses:
 *       201:
 *         description: Purchase request created successfully
 */
router.post('/purchase-requests',
  auth,
  requireMinRole('STAFF'),
  uploadPurchaseImage.any(),
  // purchaseRequestValidations.create, // Temporarily disabled or need to adjust for FormData
  checkValidationResult,
  asyncHandler(async (req, res) => {
    let { department, priority, justification, requiredDate, items, approverIds, voiceNotes } = req.body;

    // Handle items if sent as string (common with FormData)
    if (typeof items === 'string') {
      try {
        items = JSON.parse(items);
      } catch (e) {
        return res.status(400).json({ success: false, message: 'Invalid items format' });
      }
    }

    if (typeof approverIds === 'string') {
      try {
        approverIds = JSON.parse(approverIds);
      } catch (e) {
        approverIds = [];
      }
    }

    if (typeof voiceNotes === 'string') {
      try {
        voiceNotes = JSON.parse(voiceNotes);
      } catch (e) {
        voiceNotes = [];
      }
    }

    // Generate PR number
    const prNumber = await PurchaseRequest.generatePRNumber();

    // Map files to items
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        if (file.fieldname.startsWith('itemImage_')) {
          const index = parseInt(file.fieldname.split('_')[1], 10);
          if (items[index]) {
            items[index].purchaseImage = file.path.replace(/\\/g, '/');
          }
        }
      });
    }

    // Calculate total amount
    const totalAmount = (items || []).reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const price = parseFloat(item.unitPrice) || 0;
      const gstRate = parseFloat(item.gstRate) || 0;

      const baseAmount = qty * price;
      const gstAmount = (baseAmount * gstRate) / 100;

      return sum + baseAmount + gstAmount;
    }, 0);


    const normalizedPriority = (priority || 'MEDIUM').toUpperCase();

    const approvalHierarchy = [];

    // ≡ƒö╣ STAGE 1 APPROVAL HIERARCHY GENERATION
    // Level 1: Selected "approval person(s)" (Manual)
    // Level 2: Staff department manager (Automatic)
    // CEO: NOT in the mandatory hierarchy (Direct Approval only)

    const manualApproverIds = Array.isArray(approverIds)
      ? Array.from(new Set(
        approverIds
          .map((id) => parseInt(id, 10))
          .filter((id) => Number.isInteger(id) && id > 0 && id !== req.user.id)
      ))
      : [];

    const validatedManualApprovers = manualApproverIds.length
      ? await NewUser.findAll({
        where: {
          id: { [Op.in]: manualApproverIds },
          isActive: true
        },
        attributes: ['id', 'role', 'department']
      })
      : [];

    // Find Department Managers (excluding requester and finance/accounts)
    const deptManagers = await NewUser.findAll({
      where: {
        role: 'MANAGER',
        department: req.user.department || '',
        isActive: true,
        id: { [Op.ne]: req.user.id }
      },
      attributes: ['id', 'department']
    });

    const filteredDeptManagerIds = deptManagers.map(m => m.id);

    // --- Build Sequential Approval Hierarchy (Stage 1 PR Phase) ---
    // Rule Identification: STAFF vs Others
    const isStaffRequester = req.user.role?.toUpperCase() === 'STAFF';

    // Level 1: Selected Approver (if NOT an Accounts/Finance person)
    const nonAccountsManualApprovers = validatedManualApprovers.filter(a =>
      !(a.department?.toLowerCase().includes('accounts') || a.department?.toLowerCase().includes('finance'))
    );
    const accountsManualApprovers = validatedManualApprovers.filter(a =>
      (a.department?.toLowerCase().includes('accounts') || a.department?.toLowerCase().includes('finance'))
    );

    if (nonAccountsManualApprovers.length > 0) {
      nonAccountsManualApprovers.forEach(approver => {
        if (!isCeoUser(approver)) {
          approvalHierarchy.push({ approverId: approver.id, level: 1 });
        }
      });
    }

    // Level 2: Staff Department Manager (Only for STAFF requesters)
    const l2Next = approvalHierarchy.length > 0 ? (Math.max(...approvalHierarchy.map(a => a.level)) + 1) : 1;
    if (isStaffRequester && filteredDeptManagerIds.length > 0) {
      filteredDeptManagerIds.forEach(id => {
        if (!approvalHierarchy.some(a => a.approverId === id)) {
          approvalHierarchy.push({ approverId: id, level: l2Next });
        }
      });
    }

    // Level 3: Selected Approver (if they ARE an Accounts/Finance person - e.g. Asir Sir)
    const maxL = approvalHierarchy.length > 0 ? Math.max(...approvalHierarchy.map(a => a.level)) : 0;
    const l3Next = maxL + 1;
    if (accountsManualApprovers.length > 0) {
      accountsManualApprovers.forEach(approver => {
        if (!isCeoUser(approver) && !approvalHierarchy.some(a => a.approverId === approver.id)) {
          approvalHierarchy.push({ approverId: approver.id, level: l3Next });
        }
      });
    }

    // Level 4: CEO (Always the final gate for PR approval)
    const ceoSearch = await resolveManagerAndCeoApprovers({ exclude: [req.user.id] });
    const finalCeoId = ceoSearch.ceoId;

    // Rule 9/10: If CEO is the requester, they are still the final gate?
    // The user says "CEO => ... => CEO" in rules 9/10, implying a mandatory self-approval Gate.
    const actualCeoId = finalCeoId || (isCeoUser(req.user) ? req.user.id : null);

    if (actualCeoId) {
      const currentMax = approvalHierarchy.length > 0 ? Math.max(...approvalHierarchy.map(a => a.level)) : 0;
      const finalLevel = currentMax + 1;
      if (!approvalHierarchy.some(a => a.approverId === actualCeoId)) {
        approvalHierarchy.push({ approverId: actualCeoId, level: finalLevel });
      }
    }

    // MANDATORY FALLBACK: If no approvers determined yet and user is not CEO, we MUST have at least one approver.
    const isActorCeo = isCeoUser(req.user);
    if (approvalHierarchy.length === 0 && !isActorCeo) {
      if (finalCeoId) {
        approvalHierarchy.push({ approverId: finalCeoId, level: 1 });
      } else {
        // Find any active Admin/CEO as ultimate fallback
        const fallbackAdmin = await NewUser.findOne({ where: { role: { [Op.in]: ['CEO', 'ADMIN'] }, isActive: true } });
        if (fallbackAdmin) approvalHierarchy.push({ approverId: fallbackAdmin.id, level: 1 });
      }
    }

    const actorIsCeo = isCeoUser(req.user);

    const firstManualApproverId = manualApproverIds.length > 0 ? manualApproverIds[0] : null;
    const hasApprovers = approvalHierarchy.length > 0;

    let initialStatus = 'SUBMITTED';

    // Γ£à CONDITION 1 & 2
    // if (actorIsCeo && !hasApprovers) {
    //   // CEO without approvers ΓåÆ Direct to quote
    //   initialStatus = 'QUOTE_PENDING';
    // } else if (actorIsCeo && hasApprovers) {
    //   // CEO with approvers ΓåÆ wait for approvals
    //   initialStatus = 'SUBMITTED';
    // } else if (!actorIsCeo && !hasApprovers) {
    //   initialStatus = 'SUBMITTED';
    // }

    if (actorIsCeo && !hasApprovers) {
      initialStatus = 'QUOTE_PENDING';
    }

    // CEO with approvers ΓåÆ wait for selected approvals
    if (actorIsCeo && hasApprovers) {
      initialStatus = 'SUBMITTED';
    }

    if (!hasApprovers && actorIsCeo) {
      initialStatus = 'QUOTE_PENDING';
    }

    // CEO direct approval case: no approvers selected -> QUOTE_PENDING
    if (!hasApprovers && isCeoUser(req.user)) {
      initialStatus = 'QUOTE_PENDING';
    }


    // Create purchase request
    const purchaseRequest = await PurchaseRequest.create({
      prNumber,
      department,
      requestedBy: req.user.id,
      priority: normalizedPriority,
      justification,
      requiredDate,
      totalAmount,
      selectedApproverId: firstManualApproverId,
      status: initialStatus,
      approvedBy: (isCeoUser(req.user) && !hasApprovers) ? req.user.id : null,
      approvedAt: (isCeoUser(req.user) && !hasApprovers) ? new Date() : null

    });

    // Create purchase request items
    await Promise.all(
      (items || []).map(item =>
        PurchaseRequestItem.create({
          prId: purchaseRequest.id,
          itemDescription: item.itemDescription,
          quantity: item.quantity,
          unitPrice: item.unitPrice || 0,
          gstRate: item.gstRate || 0,
          totalPrice:
            parseFloat(item.quantity || 0) *
            parseFloat(item.unitPrice || 0) *
            (1 + (parseFloat(item.gstRate || 0) / 100))
          ,
          purchaseImage: item.purchaseImage || null,
          imgUrl: item.imgUrl || null,
          remarks: item.remarks
        })
      )
    );

    const normalizedVoiceNotes = normalizeVoiceNotesPayload(voiceNotes, purchaseRequest.id, req.user.id);
    if (normalizedVoiceNotes.length) {
      await PurchaseRequestVoiceNote.bulkCreate(normalizedVoiceNotes);
    }

    if (hasApprovers) {
      await PurchaseRequestApproval.bulkCreate(
        approvalHierarchy.map((approval) => ({
          prId: purchaseRequest.id,
          approverId: approval.approverId,
          approvalLevel: approval.level,
          status: 'PENDING'
        }))
      );
    }

    // Fetch complete PR with items
    const completePR = await PurchaseRequest.findByPk(purchaseRequest.id, {
      include: [
        { model: PurchaseRequestItem, as: 'items' },
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
            }
          ]
        },
        {
          model: PurchaseRequestVoiceNote,
          as: 'voiceNotes',
          attributes: { exclude: ['audioContent'] },
          include: [
            {
              model: NewUser,
              as: 'author',
              attributes: ['id', 'firstName', 'lastName', 'email']
            }
          ]
        },
        {
          model: NewUser,
          as: 'requester',
          attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
        }
      ]
    });

    if (hasApprovers) {
      const actorLabel = resolveActorLabel(req.user);
      await notifyManagersAndCeo({
        type: NotificationTypes.PURCHASE_REQUEST_SUBMITTED,
        title: 'Purchase request submitted for approval',
        message: `${actorLabel} submitted purchase request ${purchaseRequest.prNumber} for approval.`,
        entityType: 'purchaseRequest',
        entityId: purchaseRequest.id,
        metadata: {
          prNumber,
          department,
          priority: normalizedPriority,
          totalAmount,
          requiredDate,
        },
        actorId: req.user.id,
      });
    }

    // Send email and UI notification to suppliers if PR items came from catalog
    await notifySuppliersOfPR(completePR, items);

    res.status(201).json({
      success: true,
      message: 'Purchase request created successfully',
      data: { purchaseRequest: completePR.toJSON() }
    });
  })
);

/**
 * @swagger
 * /api/procurement/purchase-requests/{id}:
 *   put:
 *     summary: Update purchase request
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Request ID
 *     responses:
 *       200:
 *         description: Purchase request updated successfully
 *       404:
 *         description: Purchase request not found
 *       403:
 *         description: Cannot update - invalid status or permissions
 */
router.put('/purchase-requests/:id',
  auth,
  uploadPurchaseImage.any(),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    let { department, priority, justification, requiredDate, items, approverIds, voiceNotes } = req.body;

    // Handle items if sent as string (common with FormData)
    if (typeof items === 'string') {
      try {
        items = JSON.parse(items);
      } catch (e) {
        return res.status(400).json({ success: false, message: 'Invalid items format' });
      }
    }

    if (typeof approverIds === 'string') {
      try {
        approverIds = JSON.parse(approverIds);
      } catch (e) {
        approverIds = [];
      }
    }

    if (typeof voiceNotes === 'string') {
      try {
        voiceNotes = JSON.parse(voiceNotes);
      } catch (e) {
        voiceNotes = [];
      }
    }

    const purchaseRequest = await PurchaseRequest.findByPk(id);

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    const isCEO = isCeoUser(req.user);

    // Check permissions
    if (req.user.role === 'STAFF' && purchaseRequest.requestedBy !== req.user.id && !isCEO) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own purchase requests'
      });
    }

    // Only allow updates for non-final statuses
    const finalStatuses = ['APPROVED', 'CONVERTED', 'QUOTE_APPROVED'];
    if (finalStatuses.includes(purchaseRequest.status)) {
      return res.status(403).json({
        success: false,
        message: 'Cannot update purchase request in its current status'
      });
    }

    // Map files to items
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        if (file.fieldname.startsWith('itemImage_')) {
          const index = parseInt(file.fieldname.split('_')[1], 10);
          if (items[index]) {
            items[index].purchaseImage = file.path.replace(/\\/g, '/');
          }
        }
      });
    }

    // Calculate total amount
    const totalAmount = (items || []).reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const price = parseFloat(item.unitPrice) || 0;
      const gstRate = parseFloat(item.gstRate) || 0;

      const baseAmount = qty * price;
      const gstAmount = (baseAmount * gstRate) / 100;

      return sum + baseAmount + gstAmount;
    }, 0);

    const normalizedPriority = (priority || 'MEDIUM').toUpperCase();
    const actorIsCeo = isCeoUser(req.user);
    const approvalHierarchy = [];

    // Approval logic aligned with POST
    const manualApprovers = Array.isArray(approverIds)
      ? Array.from(new Set(
        approverIds
          .map((id) => parseInt(id, 10))
          .filter((id) => Number.isInteger(id) && id > 0 && id !== req.user.id)
      ))
      : [];

    const validatedManualApprovers = manualApprovers.length
      ? await NewUser.findAll({
        where: {
          id: { [Op.in]: manualApprovers },
          isActive: true
        },
        attributes: ['id', 'role', 'department']
      })
      : [];

    const manualApproverIds = validatedManualApprovers.map((user) => user.id);

    if (manualApproverIds.length > 0) {
      const level1Approvers = [];
      const level2Approvers = [];

      for (const approver of validatedManualApprovers) {
        if (approver.role === 'MANAGER') {
          const dept = (approver.department || '').toLowerCase();
          if (!dept.includes('finance') && !dept.includes('accounts')) {
            level1Approvers.push(approver.id);
          }
        } else if (approver.role === 'CEO' && approver.department?.includes('Chief Executive')) {
          level2Approvers.push(approver.id);
        }
      }

      level1Approvers.forEach(id => {
        approvalHierarchy.push({ approverId: id, level: 1 });
      });

      level2Approvers.forEach(id => {
        approvalHierarchy.push({ approverId: id, level: 2 });
      });

      const ceoExistsInHierarchy = approvalHierarchy.some(a => a.level === 2);
      if (!ceoExistsInHierarchy) {
        const ceoUser = await NewUser.findOne({
          where: { role: 'CEO', isActive: true },
          attributes: ['id']
        });
        if (ceoUser) {
          approvalHierarchy.push({ approverId: ceoUser.id, level: 2 });
        }
      }
    } else {
      if (!actorIsCeo) {
        const { managerIds, ceoId } = await resolveManagerAndCeoApprovers({ exclude: [req.user.id] });
        const financeManagers = await NewUser.findAll({
          where: {
            role: 'MANAGER',
            [Op.or]: [
              { department: 'Finance' },
              { department: 'Accounts' },
              { department: { [Op.like]: '%Finance%' } },
              { department: { [Op.like]: '%Accounts%' } }
            ],
            isActive: true,
            id: { [Op.ne]: req.user.id }
          },
          attributes: ['id']
        });
        const financeManagerIds = financeManagers.map(u => u.id);
        const level1Managers = managerIds.filter(id => !financeManagerIds.includes(id));
        level1Managers.forEach(id => {
          approvalHierarchy.push({ approverId: id, level: 1 });
        });
        if (ceoId) {
          approvalHierarchy.push({ approverId: ceoId, level: 2 });
        }
      }
    }

    const hasApprovers = approvalHierarchy.length > 0;
    let newStatus = purchaseRequest.status;

    // Only update status if it's currently SUBMITTED, PENDING, or QUOTE_PENDING
    if (['SUBMITTED', 'PENDING', 'QUOTE_PENDING'].includes(purchaseRequest.status.toUpperCase())) {
      newStatus = 'SUBMITTED';
      if (actorIsCeo && !hasApprovers) {
        newStatus = 'QUOTE_PENDING';
      }
    }

    // Update PR metadata
    await purchaseRequest.update({
      department,
      priority: normalizedPriority,
      justification,
      requiredDate,
      totalAmount,
      status: newStatus,
      approvedBy: (newStatus === 'QUOTE_PENDING' && actorIsCeo) ? req.user.id : purchaseRequest.approvedBy,
      approvedAt: (newStatus === 'QUOTE_PENDING' && actorIsCeo) ? new Date() : purchaseRequest.approvedAt
    });

    // Update items: delete and recreate
    await PurchaseRequestItem.destroy({ where: { prId: id } });
    await Promise.all(
      (items || []).map(item =>
        PurchaseRequestItem.create({
          prId: id,
          itemDescription: item.itemDescription,
          quantity: item.quantity,
          unitPrice: item.unitPrice || 0,
          gstRate: item.gstRate || 0,
          totalPrice:
            parseFloat(item.quantity || 0) *
            parseFloat(item.unitPrice || 0) *
            (1 + (parseFloat(item.gstRate || 0) / 100)),
          purchaseImage: item.purchaseImage || null,
          remarks: item.remarks
        })
      )
    );

    // Update approvals: delete and recreate
    await PurchaseRequestApproval.destroy({ where: { prId: id } });
    if (hasApprovers) {
      await PurchaseRequestApproval.bulkCreate(
        approvalHierarchy.map((approval) => ({
          prId: id,
          approverId: approval.approverId,
          approvalLevel: approval.level,
          status: 'PENDING'
        }))
      );
    }

    // Add new voice notes
    const normalizedVoiceNotes = normalizeVoiceNotesPayload(voiceNotes, id, req.user.id);
    if (normalizedVoiceNotes.length) {
      await PurchaseRequestVoiceNote.bulkCreate(normalizedVoiceNotes);
    }

    const updatedPR = await PurchaseRequest.findByPk(id, {
      include: [
        { model: PurchaseRequestItem, as: 'items' },
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
            }
          ]
        },
        {
          model: PurchaseRequestVoiceNote,
          as: 'voiceNotes',
          attributes: { exclude: ['audioContent'] },
          include: [
            {
              model: NewUser,
              as: 'author',
              attributes: ['id', 'firstName', 'lastName', 'email']
            }
          ]
        },
        {
          model: NewUser,
          as: 'requester',
          attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
        }
      ]
    });

    // 🔔 Notify suppliers of changes/additions in the update
    await notifySuppliersOfPR(updatedPR, items);

    res.json({
      success: true,
      message: 'Purchase request updated successfully',
      data: { purchaseRequest: updatedPR.toJSON() }
    });
  })
);

/**
 * @swagger
 * /api/procurement/purchase-requests/{id}/submit:
 *   post:
 *     summary: Submit purchase request for approval
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Request ID
 *     responses:
 *       200:
 *         description: Purchase request submitted successfully
 *       404:
 *         description: Purchase request not found
 *       403:
 *         description: Cannot submit - invalid status or permissions
 */
router.post('/purchase-orders/:id/submit',
  auth,
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { approverIds } = req.body || {};

    const purchaseOrders = await PurchaseOrder.findByPk(id, {
      include: [{ model: PurchaseOrderApproval, as: 'approvals' }]
    });

    if (!purchaseOrders) {
      return res.status(404).json({
        success: false,
        message: 'Purchase Order not found'
      });
    }

    // Check permissions
    if (req.user.role === 'STAFF' && purchaseOrders.requestedBy !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only submit your own purchase Orders'
      });
    }

    if (purchaseOrders.status !== 'DRAFT') {
      return res.status(403).json({
        success: false,
        message: 'Purchase Order has already been submitted'
      });
    }

    let manualApproverIds = [];

    if (Array.isArray(approverIds)) {
      const normalized = Array.from(new Set(
        approverIds
          .map((candidate) => parseInt(candidate, 10))
          .filter((candidate) => Number.isInteger(candidate) && candidate > 0 && candidate !== req.user.id)
      ));

      if (normalized.length) {
        const found = await NewUser.findAll({
          where: {
            id: { [Op.in]: normalized },
            isActive: true
          },
          attributes: ['id']
        });
        manualApproverIds = found.map((entry) => entry.id);
      }
    }

    const { managerIds, ceoId } = await resolveManagerAndCeoApprovers({ exclude: [req.user.id] });
    const automaticApprovers = ceoId ? [...managerIds, ceoId] : managerIds;

    const combinedApprovers = new Set([...manualApproverIds, ...automaticApprovers]);
    combinedApprovers.delete(req.user.id);

    const finalApproverIds = Array.from(combinedApprovers);

    await PurchaseOrderApproval.destroy({ where: { prId: purchaseOrders.id } });

    if (finalApproverIds.length) {
      // Get all approver user details to determine their roles
      const approvers = await NewUser.findAll({
        where: { id: { [Op.in]: finalApproverIds } },
        attributes: ['id', 'role', 'department']
      });

      // Create approval records with proper levels
      const approvalRecords = approvers.map((approver) => {
        let approvalLevel = 1; // Default to manager level

        // Determine approval level based on role
        if (approver.role === 'MANAGER') {
          approvalLevel = 1;
        } else if (approver.role === 'CEO' || approver.id === ceoId) {
          approvalLevel = 2;
        } else if (approver.role === 'finance') {
          approvalLevel = 3;
        } else if (approver.role === 'ADMIN') {
          // Check if this admin is the CEO
          const dept = (approver.department || '').toLowerCase();
          if (dept.includes('Cheif Executive') || approver.id === ceoId) {
            approvalLevel = 2;
          } else {
            approvalLevel = 1;
          }
        }

        return {
          prId: purchaseOrders.id,
          approverId: approver.id,
          status: 'PENDING',
          approvalLevel
        };
      });

      await PurchaseOrderApproval.bulkCreate(approvalRecords);
      await purchaseOrders.update({ status: 'SUBMITTED', approvedBy: null, approvedAt: null });
    } else {
      await purchaseOrders.update({
        status: 'APPROVED',
        approvedBy: req.user.id,
        approvedAt: new Date(),
        rejectionReason: null
      });
    }

    await purchaseOrders.reload({
      include: [
        { model: PurchaseOrderItem, as: 'items' },
        { model: PurchaseOrderExtra, as: 'extra' },
        { model: OrdersBy, as: 'orderedBy' },
        { model: Supplier, as: 'supplier' },
        {
          model: PurchaseOrderApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
            }
          ]
        },
        {
          model: NewUser,
          as: 'requester',
          attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
        }
      ]
    });

    if (finalApproverIds.length) {
      const actorLabel = resolveActorLabel(req.user);
      await notifyManagersAndCeo({
        type: NotificationTypes.PURCHASE_ORDER_SUBMITTED,
        title: 'Purchase Order resubmitted for approval',
        message: `${actorLabel} submitted purchase order ${purchaseOrders.prNumber} for approval.`,
        entityType: 'purchaseOrders',
        entityId: purchaseOrders.id,
        metadata: {
          poNumber: purchaseOrders.poNumber,
          prNumber: purchaseOrders.prNumber,
          OrderTo: purchaseOrders.OrderTo,
          totalAmount: purchaseOrders.totalAmount,
          requiredDate: purchaseOrders.requiredDate,
        },
        actorId: req.user.id,
      });
    }

    res.json({
      success: true,
      message: 'Purchase Order submitted successfully',
      data: { purchaseOrders: purchaseOrders.toJSON() }
    });
  })
);

/**
 * @swagger
 * /api/procurement/purchase-requests/{id}/approve:
 *   post:
 *     summary: Approve purchase request
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Request ID
 *     responses:
 *       200:
 *         description: Purchase request approved successfully
 *       404:
 *         description: Purchase request not found
 *       403:
 *         description: Insufficient permissions
 */

router.post(
  '/purchase-requests/:prId/quotes/:quoteNumber/approve',
  auth,
  asyncHandler(async (req, res) => {
    const { prId, quoteNumber } = req.params;
    const { reason } = req.body;

    const pr = await PurchaseRequest.findByPk(prId, {
      include: [
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [{ model: NewUser, as: 'approver' }]
        }
      ]
    });

    if (!pr || !pr.quoteDocument) {
      return res.status(404).json({
        success: false,
        message: 'PR or quotes not found'
      });
    }

    let quoteData =
      typeof pr.quoteDocument === 'string'
        ? JSON.parse(pr.quoteDocument)
        : pr.quoteDocument;

    let quotes = quoteData.quotes || [];

    // Find the currently pending approval for this user in the quote stage
    let pendingApprovals = pr.approvals.filter(
      a => Number(a.approverId) === Number(req.user.id) && a.status === 'PENDING' && a.approvalLevel >= 1 && a.approvalLevel <= 5
    );

    // Sort to ensure we pick the earliest level first if a user occupies multiple roles (e.g. Admin and CEO)
    pendingApprovals.sort((a, b) => a.approvalLevel - b.approvalLevel);
    let approval = pendingApprovals[0];

    // Fallback if none pending (to return the 'already processed' correctly)
    if (!approval) {
      approval = pr.approvals.find(a => Number(a.approverId) === Number(req.user.id));
    }

    if (!approval) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to approve this PR'
      });
    }

    if (approval.status !== 'PENDING') {
      return res.status(409).json({
        success: false,
        message: 'You already processed this approval'
      });
    }

    const level = approval.approvalLevel;
    const isCEO = isCeoUser(req.user);
    const maxLevel = pr.approvals.length > 0 ? Math.max(...pr.approvals.map(a => a.approvalLevel)) : 0;

    // ==========================================
    // 🔒 SEQUENTIAL LEVEL VALIDATION (NON-CEO)
    // ==========================================
    if (level > 1) {
      const pendingPrevious = (pr.approvals || []).filter(
        a => a.approvalLevel >= 1 && a.approvalLevel < level && a.status === 'PENDING'
      );

      if (pendingPrevious.length > 0) {
        const blockedLevel = Math.min(...pendingPrevious.map(a => a.approvalLevel));
        return res.status(403).json({
          success: false,
          message: `Cannot approve yet. Waiting for Level ${blockedLevel} approval first.`
        });
      }
    }

    // ==========================================
    // ≡ƒƒó LEVEL 1 - ADMIN
    // ==========================================
    if (level === 1) {
      quotes = quotes.map(q => {
        return {
          ...q,
          status: q.quoteNumber == quoteNumber ? 'ADMIN_SELECTED' : 'NOT_SELECTED',
          adminApprovedBy: q.quoteNumber == quoteNumber ? req.user.id : null,
          adminApprovalReason: reason,
          adminApprovedAt: q.quoteNumber == quoteNumber ? new Date() : null,
        };
      });
      pr.adminSelectedQuoteIndex = quotes.findIndex(q => q.quoteNumber == quoteNumber);
    }

    // ================================================================
    // LEVEL 2 - SELECTED NON-ACCOUNTS / STAFF DEPT MANAGER
    // ================================================================
    if (level === 2) {
      const incomingPrice = req.body.price ? parseFloat(req.body.price) : null;

      quotes = quotes.map(q => {
        if (q.quoteNumber == quoteNumber) {
          return {
            ...q,
            status: 'APPROVER_APPROVED',
            approverApprovedBy: req.user.id,
            approverApprovedByName: `${req.user.firstName} ${req.user.lastName}`,
            approverApprovalReason: reason,
            approverApprovedAt: new Date(),
            approverApprovedPrice: incomingPrice || q.price
          };
        }
        return q;
      });

      if (incomingPrice && incomingPrice !== quotes.find(q => q.quoteNumber == quoteNumber)?.price) {
        pr.approverNegotiatedAmount = incomingPrice;
      }
    }

    // ================================================================
    // LEVEL 3 - PR CREATOR (MANAGER)
    // ================================================================
    if (level === 3) {
      const incomingPrice = req.body.price ? parseFloat(req.body.price) : null;
      const targetQuote = quotes.find(q => q.quoteNumber == quoteNumber);
      const baselinePrice = targetQuote?.approverApprovedPrice || targetQuote?.price;

      quotes = quotes.map(q => {
        if (q.quoteNumber == quoteNumber) {
          return {
            ...q,
            status: 'MANAGER_APPROVED',
            managerApprovedBy: req.user.id,
            managerApprovedByName: `${req.user.firstName} ${req.user.lastName}`,
            managerApprovalReason: reason,
            managerApprovedAt: new Date(),
            managerApprovedPrice: incomingPrice || baselinePrice
          };
        }
        return q;
      });

      if (incomingPrice && incomingPrice !== baselinePrice) {
        pr.managerNegotiatedAmount = incomingPrice;
      }
    }

    // ================================================================
    // LEVEL 4 - ACCOUNTS/FINANCE MANAGER
    // ================================================================
    if (level === 4) {
      const incomingPrice = req.body.price ? parseFloat(req.body.price) : null;
      const targetQuote = quotes.find(q => q.quoteNumber == quoteNumber);
      // Baseline: walk back through previous approvals
      const baselinePrice = targetQuote?.managerApprovedPrice || targetQuote?.approverApprovedPrice || targetQuote?.price;

      quotes = quotes.map(q => {
        if (q.quoteNumber == quoteNumber) {
          return {
            ...q,
            status: 'ACCOUNTS_APPROVED',
            accountsApprovedBy: req.user.id,
            accountsApprovedByName: `${req.user.firstName} ${req.user.lastName}`,
            accountsApprovalReason: reason,
            accountsApprovedAt: new Date(),
            accountsApprovedPrice: incomingPrice || baselinePrice
          };
        }
        return q;
      });

      if (incomingPrice && incomingPrice !== baselinePrice) {
        pr.accountsNegotiatedAmount = incomingPrice;
      }
    }

    // ================================================================
    // 👑 FINAL LEVEL PROCESSING (CEO GATE)
    // ================================================================
    // Only set QUOTE_APPROVED if this is the final level OR if the approver is CEO
    const isActuallyFinal = level === maxLevel;

    if (isActuallyFinal) {
      const incomingPrice = req.body.price ? parseFloat(req.body.price) : null;

      quotes = quotes.map(q => {
        if (!quoteNumber || q.quoteNumber == quoteNumber) {
          const baselinePrice = incomingPrice
              || q.accountsApprovedPrice
              || pr.accountsNegotiatedAmount
              || q.managerApprovedPrice
              || pr.managerNegotiatedAmount
              || q.approverApprovedPrice
              || pr.approverNegotiatedAmount
              || q.price;
          return {
            ...q,
            status: 'CEO_APPROVED',
            ceoApprovedBy: req.user.id,
            ceoApprovedByName: `${req.user.firstName} ${req.user.lastName}`,
            ceoApprovalReason: typeof reason === 'object' ? JSON.stringify(reason) : reason,
            ceoApprovedAt: new Date(),
            ceoApprovedPrice: incomingPrice || baselinePrice
          };
        }
        return {
          ...q,
          status: q.status === 'ACCOUNTS_APPROVED' || q.status === 'APPROVER_APPROVED' ? 'CEO_REJECTED' : 'NOT_SELECTED'
        };
      });

      // Build final price: prefer the most downstream negotiated amount in the chain.
      // Chain: accounts > manager > approver (admin-level negotiation) > original quote price.
      // CEO's own incoming price overrides all.
      let finalPriceToSave = incomingPrice
        || pr.accountsNegotiatedAmount
        || pr.managerNegotiatedAmount
        || pr.approverNegotiatedAmount
        || pr.quotePrice;

      if (finalPriceToSave) {
        pr.ceoNegotiatedAmount = parseFloat(finalPriceToSave);
        pr.finalApprovedAmount = parseFloat(finalPriceToSave);

        await PurchaseRequestItem.update(
          { finalQuotePrice: parseFloat(finalPriceToSave), totalPrice: parseFloat(finalPriceToSave) },
          { where: { prId: pr.id } }
        );
      }

      pr.status = 'QUOTE_APPROVED';
      pr.approvedBy = req.user.id;
      pr.approvedAt = new Date();
    }

    // ==========================================
    // Γ£à UPDATE APPROVAL TABLE
    // ==========================================

    let remarkText = '';
    if (typeof reason === 'object' && reason !== null) {
      remarkText = Object.entries(reason).map(([quoteNo, text]) => `Quote ${quoteNo}: ${text}`).join(' | ');
    } else {
      remarkText = reason || 'Approved';
    }

    await approval.update({
      status: 'APPROVED',
      remark: remarkText,
      decidedAt: new Date()
    });

    // ==========================================
    // ≡ƒÆ╛ SAVE QUOTE DOCUMENT
    // ==========================================

    quoteData.quotes = quotes;

    pr.quoteDocument = JSON.stringify(quoteData);
    if (pr.status) {
      pr.status = pr.status;
    }

    await pr.save();

    // ==========================================
    // 🔔 NOTIFY ALL PR LOOP MEMBERS on final approval
    // ==========================================
    if (pr.status === 'QUOTE_APPROVED') {
      try {
        const prItems = await PurchaseRequestItem.findAll({
          where: { prId: pr.id },
          attributes: ['itemDescription', 'quantity'],
          order: [['id', 'ASC']],
        });

        // Collect unique users from all approvals
        const loopUserMap = new Map();
        (pr.approvals || []).forEach(a => {
          if (a.approver && !loopUserMap.has(a.approver.id)) {
            loopUserMap.set(a.approver.id, a.approver);
          }
        });
        // Also include the PR requester
        const requester = await NewUser.findByPk(pr.requestedBy, {
          attributes: ['id', 'firstName', 'lastName', 'email', 'phone']
        });
        if (requester && !loopUserMap.has(requester.id)) {
          loopUserMap.set(requester.id, requester);
        }
        const loopUsers = Array.from(loopUserMap.values());
        if (loopUsers.length > 0) {
          await notifyUsers({
            users: loopUsers,
            type: NotificationTypes.PURCHASE_REQUEST_FULLY_APPROVED,
            title: `PR ${pr.prNumber} — Quote Fully Approved ✅`,
            message: `Purchase Request ${pr.prNumber} has been fully approved by all levels. A Purchase Order can now be raised.`,
            entityType: 'purchaseRequest',
            entityId: pr.id,
            metadata: {
              prNumber: pr.prNumber,
              approvedBy: resolveActorLabel(req.user),
              finalAmount: pr.finalApprovedAmount || pr.ceoNegotiatedAmount || pr.approverNegotiatedAmount || pr.quotePrice,
              prItems: buildPrItemsMetadataTable(prItems),
              quoteDetails: buildQuotesMetadataTable(quotes)
            },
            actorId: req.user.id
          });
        }
      } catch (notifyErr) {
        logger.warn('QUOTE_APPROVED: loop notification failed (non-fatal)', { prId: pr.id, error: notifyErr.message });
      }
    }

    // Notify next level approvers
    const nextLevel = level + 1;
    const nextLevelApprovals = pr.approvals.filter(a => a.approvalLevel === nextLevel && a.status === 'PENDING');

    if (nextLevelApprovals.length > 0) {
      const uniqueNextApprovers = new Map();
      nextLevelApprovals.forEach(a => {
        if (a.approver && !uniqueNextApprovers.has(a.approverId)) {
          uniqueNextApprovers.set(a.approverId, a.approver);
        }
      });

      await Promise.all(
        Array.from(uniqueNextApprovers.values()).map(nextApprover =>
          notifyRequestOwner({
            requester: nextApprover,
            type: NotificationTypes.PURCHASE_REQUEST_SUBMITTED,
            title: `Quote Approval Required (Level ${nextLevel})`,
            message: `PR ${pr.prNumber} is ready for Level ${nextLevel} approval from you.`,
            entityType: 'purchaseRequest',
            entityId: pr.id,
            metadata: {
              prNumber: pr.prNumber,
              approvedBy: resolveActorLabel(req.user),
              currentLevel: level,
              nextLevel: nextLevel
            },
            actorId: req.user.id
          })
        )
      );
    }

    // 🔔 Notify Winning Supplier on Final Approval
    if (pr.status === 'QUOTE_APPROVED') {
      const approvedQuote = quotes.find(q => q.quoteNumber == quoteNumber);
      if (approvedQuote) {
        await notifyWinningSupplier(pr, approvedQuote);
      }
    }

    return res.json({
      success: true,
      message: 'Quote approved successfully'
    });
  })
);


router.post('/purchase-requests/:id/approve',
  auth,
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { remark, negotiatedAmount, selectedQuoteIndex } = req.body;

    const purchaseRequest = await PurchaseRequest.findByPk(id, {
      include: [
        { model: PurchaseRequestApproval, as: 'approvals' },
        { model: PurchaseRequestItem, as: 'items' },
        { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }
      ]
    });

    if (!purchaseRequest) {
      return res.status(404).json({ success: false, message: 'Purchase request not found' });
    }

    const actorIsCeo = isCeoUser(req.user);
    const userRole = (req.user.role || '').toUpperCase();
    const userDept = (req.user.department || '').toLowerCase();
    const actorIsFinance = (userDept.includes('finance') || userDept.includes('accounts')) && userRole === 'MANAGER';
    const actorIsManager = userRole === 'MANAGER' && !actorIsFinance;

    // Block Regular Admin from PR Approval (Admin only uploads quotes)
    if (userRole === 'ADMIN' && !actorIsCeo) {
      return res.status(403).json({ success: false, message: 'Admins are not authorized to approve Purchase Requests. They only manage quotations.' });
    }

    if (purchaseRequest.status === 'REJECTED') {
      return res.status(409).json({ success: false, message: 'This purchase request has already been rejected' });
    }
    if (purchaseRequest.status === 'QUOTE_APPROVED') {
      return res.status(200).json({ success: true, message: 'This purchase request is already fully approved', data: { purchaseRequest: purchaseRequest.toJSON() } });
    }

    // ================================================================
    // STAGE 1: PR INITIAL APPROVAL (SUBMITTED / DRAFT)
    //  - CEO => override immediately to QUOTE_PENDING
    //  - No selectedApproverId: any Manager approval => QUOTE_PENDING
    //  - With selectedApproverId: Manager AND selected approver => QUOTE_PENDING
    // ================================================================
    if (purchaseRequest.status === 'SUBMITTED' || purchaseRequest.status === 'DRAFT') {

      if (actorIsCeo) {
        logger.info('CEO override - moving to QUOTE_PENDING', { prNumber: purchaseRequest.prNumber });
        await PurchaseRequestApproval.update(
          { status: 'APPROVED', decidedAt: new Date(), remark: remark || null },
          { where: { prId: purchaseRequest.id, status: 'PENDING' } }
        );
        await purchaseRequest.update({ status: 'QUOTE_PENDING', approvedBy: req.user.id, approvedAt: new Date() });

        logger.info('CEO override successful - notifying requester', { prId: purchaseRequest.id });
        await notifyRequestOwner({
          requester: purchaseRequest.requester,
          type: NotificationTypes.PURCHASE_REQUEST_APPROVED,
          title: 'Purchase request approved by CEO',
          message: `Your purchase request ${purchaseRequest.prNumber} has been approved by CEO. Admin will collect quotes.`,
          entityType: 'purchaseRequest', entityId: purchaseRequest.id,
          metadata: {
            prNumber: purchaseRequest.prNumber,
            prItems: buildPrItemsMetadataTable(purchaseRequest.items)
          },
          actorId: req.user.id
        });

        await purchaseRequest.reload({
          include: [
            { model: PurchaseRequestApproval, as: 'approvals' },
            { model: PurchaseRequestItem, as: 'items' },
            { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }
          ]
        });
        return res.json({ success: true, message: 'CEO approved — moved to Quote Pending', data: { purchaseRequest: purchaseRequest.toJSON() } });
      }

      let approval = await PurchaseRequestApproval.findOne({
        where: { prId: purchaseRequest.id, approverId: req.user.id, status: 'PENDING' }
      });

      if (!approval) {
        return res.status(404).json({ success: false, message: 'Approval not found' });
      }

      // Stage 1 Sequential Validation
      const myLevel = approval.approvalLevel;
      const isCEO = isCeoUser(req.user);

      if (myLevel > 1 && !isCEO) {
        const previousLevels = purchaseRequest.approvals.filter(a => a.approvalLevel < myLevel);
        const pendingPrevious = previousLevels.some(a => a.status === 'PENDING');
        if (pendingPrevious) {
          return res.status(409).json({ success: false, message: 'Previous level approvals not completed' });
        }
      }

      await approval.update({ status: 'APPROVED', decidedAt: new Date(), remark: remark || null });

      // Check if all current Stage 1 levels are satisfied
      await purchaseRequest.reload({ include: [{ model: PurchaseRequestApproval, as: 'approvals' }] });
      const currentApprovals = purchaseRequest.approvals;

      // Are all pending levels finished?
      const allLevelsApproved = currentApprovals.every(a => a.status === 'APPROVED');

      if (allLevelsApproved) {
        await purchaseRequest.update({ status: 'QUOTE_PENDING', approvedBy: req.user.id, approvedAt: new Date() });
        await notifyRequestOwner({
          requester: purchaseRequest.requester,
          type: NotificationTypes.PURCHASE_REQUEST_APPROVED,
          title: 'Purchase request approved',
          message: `Your purchase request ${purchaseRequest.prNumber} has been fully approved. Admin will collect vendor quotes.`,
          entityType: 'purchaseRequest', entityId: purchaseRequest.id,
          metadata: { prNumber: purchaseRequest.prNumber }, actorId: req.user.id
        });
        await purchaseRequest.reload({ include: [{ model: PurchaseRequestApproval, as: 'approvals' }, { model: PurchaseRequestItem, as: 'items' }] });
        return res.json({ success: true, message: 'Approved — PR moved to Quote Pending', data: { purchaseRequest: purchaseRequest.toJSON() } });
      }

      await purchaseRequest.reload({ include: [{ model: PurchaseRequestApproval, as: 'approvals' }, { model: PurchaseRequestItem, as: 'items' }] });
      return res.json({ success: true, message: 'Approval recorded. Waiting for other required approvals.', data: { purchaseRequest: purchaseRequest.toJSON() } });

    }



    return res.status(409).json({ success: false, message: "Cannot approve in current status: " + purchaseRequest.status });
  })
);

router.post('/purchase-requests/:id/reject',
  auth,
  requireMinRole('MANAGER'),
  commonValidations.id,
  [
    body('rejectionReason')
      .isLength({ min: 10, max: 500 })
      .withMessage('Rejection reason must be 10-500 characters')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    const purchaseRequest = await PurchaseRequest.findByPk(id, {
      include: [{ model: PurchaseRequestApproval, as: 'approvals' }]
    });

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    let approval = purchaseRequest.approvals?.find((entry) => entry.approverId === req.user.id);

    if (!approval && req.user.role === 'ADMIN') {
      if (!Array.isArray(purchaseRequest.approvals)) {
        purchaseRequest.approvals = [];
      }
      approval = await PurchaseRequestApproval.create({
        prId: purchaseRequest.id,
        approverId: req.user.id,
        status: 'PENDING'
      });
      purchaseRequest.approvals.push(approval);
    }

    if (!approval) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to decide on this purchase request'
      });
    }

    approval.status = 'REJECTED';
    approval.remark = rejectionReason;
    approval.decidedAt = new Date();
    await approval.save();

    const isQuoteStage = purchaseRequest.status === 'QUOTE_PENDING'
      || purchaseRequest.status === 'QUOTE_SUBMITTED';

    if (isQuoteStage) {

      // ≡ƒöÑ Clear Quote Data
      await purchaseRequest.update({
        status: 'QUOTE_REJECTED',

        // Remove quote fields
        quotePrice: null,
        quoteRemark: null,
        quoteDocument: null,
        quoteUploadedBy: null,
        quoteUploadedAt: null,

        // Store deletion tracking
        quoteDeletedBy: req.user.id,
        quoteDeletedAt: new Date(),

        // Optional: store rejection reason
        rejectionReason
      });

    } else {

      // ≡ƒö╡ Normal PR rejection
      await purchaseRequest.update({
        status: 'REJECTED',
        rejectionReason,
        approvedBy: null,
        approvedAt: null
      });

    }


    await purchaseRequest.reload({
      include: [
        { model: PurchaseRequestItem, as: 'items' },
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
            }
          ]
        },
        {
          model: NewUser,
          as: 'requester',
          attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role']
        }
      ]
    });

    const actorLabel = resolveActorLabel(req.user);
    const rejectionMetadata = {
      prNumber: purchaseRequest.prNumber,
      rejectedBy: actorLabel,
      rejectionReason,
    };

    await Promise.all([
      notifyManagersAndCeo({
        type: NotificationTypes.PURCHASE_REQUEST_REJECTED,
        title: 'Purchase request rejected',
        message: `${actorLabel} rejected purchase request ${purchaseRequest.prNumber}.`,
        entityType: 'purchaseRequest',
        entityId: purchaseRequest.id,
        metadata: rejectionMetadata,
        actorId: req.user.id,
        includeActor: true,
      }),
      notifyRequestOwner({
        requester: purchaseRequest.requester,
        type: NotificationTypes.PURCHASE_REQUEST_REJECTED,
        title: 'Purchase request rejected',
        message: `${actorLabel} rejected your purchase request ${purchaseRequest.prNumber}.`,
        entityType: 'purchaseRequest',
        entityId: purchaseRequest.id,
        metadata: rejectionMetadata,
        actorId: req.user.id,
      }),
    ]);

    res.json({
      success: true,
      message: 'Purchase request rejected successfully',
      data: { purchaseRequest: purchaseRequest.toJSON() }
    });
  })
);

// ============= PURCHASE ORDERS ROUTES =============

/**
 * @swagger
 * /api/procurement/purchase-orders:
 *   get:
 *     summary: Get all purchase orders
 *     tags: [Procurement - Purchase Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Purchase orders retrieved successfully
 */


router.get('/purchase-orders',
  auth,
  commonValidations.pagination,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, status, supplierId, sortBy = 'createdAt', sortOrder = 'DESC' } = req.query;

    const offset = (page - 1) * limit;
    const where = {};

    if (status) {
      where.status = status;
    }

    if (supplierId) {
      where.supplierId = supplierId;
    }

    const sortColumnMap = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      // poNumber: 'po_number',
      status: 'status',
      totalAmount: 'total_amount',
      supplierId: 'supplier_id'
    };

    const normalizedSortOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const orderColumn = sortColumnMap[sortBy] || 'created_at';

    const { count, rows: purchaseOrders } = await PurchaseOrder.findAndCountAll({
      where,
      include: [
        {
          model: PurchaseOrderItem,
          as: 'items'
        },
        {
          model: PurchaseRequest,
          as: 'purchaseRequest',
          attributes: ['id', 'prNumber'],
        },
        {
          model: Supplier,
          as: 'supplier',
          attributes: ['id', 'name', 'gstNumber', 'panNumber', 'address'],
        },
        {
          model: PurchaseOrderApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName', 'role'],
            },
          ],
        },
        {
          model: NewUser,
          as: 'requester',
          attributes: ['id', 'firstName', 'lastName', 'role']
        },
        {
          model: OrdersBy,
          as: 'orderedBy',
          attributes: ['id', 'businessName', 'address', 'gstin', 'pan']
        },
        {
          model: Products,
          as: 'products',
          attributes: ['id', 'status', 'po_id', 'po_item_id', 'received_qty']
        }
      ],
      limit: parseInt(limit),
      offset,
      order: [[orderColumn, normalizedSortOrder]],
    });

    res.json({
      success: true,
      message: 'Purchase orders retrieved successfully',
      data: {
        purchaseOrders,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / limit),
          totalPOs: count,
          hasNext: page * limit < count,
          hasPrev: page > 1
        }
      }
    });
  })
);

router.put('/purchase-orders/:id/status', auth, async (req, res) => {
  const { status } = req.body;

  const po = await PurchaseOrder.findByPk(req.params.id, {
    include: [
      {
        model: PurchaseOrderApproval,
        as: "approvals",
        include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }]
      },
      {
        model: NewUser,
        as: "requester",
        attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role']
      }
    ]
  });

  if (!po) {
    return res.status(404).json({ message: 'Purchase Order not found' });
  }

  po.status = status;
  await po.save();

  // Send status change notifications
  try {
    const actorLabel = resolveActorLabel(req.user);
    let notifType;
    let notifTitle = `Purchase Order status updated to ${status}`;
    let notifBody = `Purchase Order ${po.poNumber} has been updated to "${status}" by ${actorLabel}.`;

    if (status === 'CANCELLED') {
      notifType = NotificationTypes.PURCHASE_ORDER_CANCELLED;
      notifTitle = '🚫 Purchase Order Cancelled';
    } else if (status === 'ON_HOLD') {
      notifType = NotificationTypes.PURCHASE_ORDER_ON_HOLD;
      notifTitle = '⏳ Purchase Order On Hold';
    } else if (status === 'RETURNED') {
      notifType = NotificationTypes.PURCHASE_ORDER_RETURNED;
      notifTitle = '↩️ Purchase Order Returned';
    } else if (status === 'APPROVED') {
       notifType = NotificationTypes.PURCHASE_ORDER_FULLY_APPROVED;
       notifTitle = '✅ Purchase Order Approved';
    } else if (status === 'REJECTED') {
       notifType = NotificationTypes.PURCHASE_ORDER_REJECTED;
       notifTitle = '❌ Purchase Order Rejected';
    }

    if (notifType) {
      await notifyPOStakeholders({
        purchaseOrder: po,
        approvers: po.approvals?.map(a => a.approver) || [],
        creator: po.requester,
        type: notifType,
        title: notifTitle,
        message: notifBody,
        metadata: { poNumber: po.poNumber, status, changedBy: actorLabel },
        actorId: req.user.id
      });
    }
  } catch (err) {
    logger.error('Failed to notify PO status change', { error: err.message });
  }

  res.json({ success: true, data: po });
});

router.put('/purchase-requests/:id/status', auth, async (req, res) => {
  const { status } = req.body;

  const pr = await PurchaseRequest.findByPk(req.params.id, {
    include: [
      {
        model: PurchaseRequestApproval,
        as: "approvals",
        include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }]
      },
      {
        model: NewUser,
        as: "requester",
        attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role']
      }
    ]
  });

  if (!pr) {
    return res.status(404).json({ message: 'Purchase Request not found' });
  }

  pr.status = status;
  await pr.save();

  // Send status change notifications
  try {
    const actorLabel = resolveActorLabel(req.user);
    let notifType;
    let notifTitle = `Purchase Request status updated to ${status}`;
    let notifBody = `Purchase Request ${pr.prNumber} has been updated to "${status}" by ${actorLabel}.`;

    if (status === 'CANCELLED') {
      notifType = NotificationTypes.PURCHASE_REQUEST_CANCELLED;
      notifTitle = '🚫 Purchase Request Cancelled';
    } else if (status === 'ON_HOLD') {
      notifType = NotificationTypes.PURCHASE_REQUEST_ON_HOLD;
      notifTitle = '⏳ Purchase Request On Hold';
    } else if (status === 'RETURNED') {
      notifType = NotificationTypes.PURCHASE_REQUEST_RETURNED;
      notifTitle = '↩️ Purchase Request Returned';
    } else if (status === 'APPROVED') {
       notifType = NotificationTypes.PURCHASE_REQUEST_APPROVED;
       notifTitle = '✅ Purchase Request Approved';
    } else if (status === 'REJECTED') {
       notifType = NotificationTypes.PURCHASE_REQUEST_REJECTED;
       notifTitle = '❌ Purchase Request Rejected';
    }

    if (notifType) {
      await Promise.all([
        notifyRequestOwner({
          requester: pr.requester,
          type: notifType,
          title: notifTitle,
          message: notifBody,
          entityType: 'purchaseRequest',
          entityId: pr.id,
          metadata: { prNumber: pr.prNumber, status, changedBy: actorLabel },
          actorId: req.user.id
        }),
        notifyManagersAndCeo({
          type: notifType,
          title: notifTitle,
          message: notifBody,
          entityType: 'purchaseRequest',
          entityId: pr.id,
          metadata: { prNumber: pr.prNumber, status, changedBy: actorLabel },
          actorId: req.user.id
        })
      ]);
    }
  } catch (err) {
    logger.error('Failed to notify PR status change', { error: err.message });
  }

  res.json({ success: true, data: pr });
});

/**
 * @swagger
 * /api/procurement/purchase-requests/{id}/upload-quote:
 *   post:
 *     summary: Upload quote price for a purchase request
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Request ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - quotePrice
 *             properties:
 *               quotePrice:
 *                 type: number
 *                 description: Quote price amount
 *               quoteDocument:
 *                 type: string
 *                 description: Quote document reference or URL
 *     responses:
 *       200:
 *         description: Quote uploaded successfully and sent for re-approval
 */
router.post('/purchase-requests/:id/upload-quote',
  auth,
  requireMinRole('ADMIN'),
  uploadQuote.array('quoteFiles'),
  commonValidations.id,
  [
    body('quotes')
      .optional({ nullable: true, checkFalsy: true })
      .custom((value) => {
        if (!value) return true;

        const parsed = typeof value === 'string'
          ? JSON.parse(value)
          : value;

        if (!Array.isArray(parsed)) {
          throw new Error('Quotes must be an array');
        }

        return true;
      }),
    body('quotePrice')
      .optional({ nullable: true, checkFalsy: true })
      .isFloat({ min: 0.01 })
      .withMessage('Quote price must be a positive number (minimum 0.01)'),
    body('supplierName')
      .optional({ nullable: true, checkFalsy: true })
      .isString()
      .withMessage('Supplier name must be a string'),
    body('quote_remark')
      .optional({ nullable: true, checkFalsy: true })
      .isString()
      .withMessage('Quote Remark must be a string'),
    body('quoteDocument')
      .optional({ nullable: true, checkFalsy: true })
      .isString()
      .withMessage('Quote document must be a string'),
    body('quoteFiles')
      .optional({ nullable: true, checkFalsy: true })
      .isArray()
      .withMessage('Quote files must be an array'),
    body('quoteFileName')
      .optional({ nullable: true, checkFalsy: true })
      .isString()
      .withMessage('Quote file name must be a string')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { quotes, quotePrice, quote_remark, quoteDocument, quoteFileName, quoteFiles, quoteFileData, supplierName } = req.body;
    const uploadedFiles = req.files;

    // Log the request data for debugging
    logger.info('Quote upload request received', {
      prId: id,
      userId: req.user.id,
      quotePrice: quotePrice,
      supplierName: supplierName,
      quote_remark: quote_remark,
      quotePriceType: typeof quotePrice,
      hasQuoteDocument: !!quoteDocument,
      hasQuoteFileName: uploadedFiles && uploadedFiles.length > 0 ? `uploads/Quotes_Document/${uploadedFiles[0].filename}` : null,
      numberOfFiles: uploadedFiles ? uploadedFiles.length : 0
    });

    logger.info('Quote upload attempt', {
      prId: id,
      userId: req.user.id,
      username: req.user.username,
      quotePrice,
      supplierName: supplierName,
      quote_remark,
      hasFile: !!quoteFileName
    });

    const purchaseRequest = await PurchaseRequest.findByPk(id, {
      include: [
        { model: PurchaseRequestItem, as: 'items' },
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'] }]
        },
        { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department'] }
      ]
    });

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    // Check if user has permission to upload quote
    // Only admin (not CEO) can upload quotes
    const isCEO = isCeoUser(req.user);

    // Block CEO from uploading quotes
    if (isCEO) {
      logger.warn('Quote upload denied - CEO cannot upload quotes', {
        userId: req.user.id,
        username: req.user.username
      });
      return res.status(403).json({
        success: false,
        message: 'CEO cannot upload quotes. Only designated admin can upload quotes.'
      });
    }

    // Allow admin user (username='admin') or role='admin' (but not CEO)
    const isAdminRole = req.user.role?.toUpperCase() === 'ADMIN';
    const isAdminUsername = req.user.username?.toLowerCase() === 'admin';

    if (!isAdminRole && !isAdminUsername) {
      logger.warn('Quote upload permission denied - Only admin can upload', {
        userId: req.user.id,
        username: req.user.username,
        role: req.user.role,
        isAdminRole,
        isAdminUsername
      });
      return res.status(403).json({
        success: false,
        message: 'Only designated admin can upload quotes for purchase requests'
      });
    }

    logger.info('Quote upload permission granted', {
      userId: req.user.id,
      username: req.user.username,
      role: req.user.role
    });

    if (purchaseRequest.status !== 'QUOTE_PENDING') {
      logger.warn('Quote upload - invalid status', {
        prId: id,
        status: purchaseRequest.status
      });
      return res.status(400).json({
        success: false,
        message: 'Purchase request is not awaiting quote upload'
      });
    }

    // New format: multiple quote entries
    let storedQuoteDocument;
    let finalQuotePrice;

    // Parse quotes (FormData sends string)
    let parsedQuotes = [];

    if (quotes) {
      parsedQuotes = typeof quotes === 'string'
        ? JSON.parse(quotes)
        : quotes;
    }

    if (parsedQuotes.length > 0) {

      storedQuoteDocument = JSON.stringify({
        quotes: parsedQuotes.map((quote, index) => {

          const file = uploadedFiles && uploadedFiles[index];

          return {
            quoteNumber: index + 1,
            price: parseFloat(quote.price),
            supplierName: quote.supplierName,
            quote_remark: quote.quote_remark,
            document: file
              ? `uploads/Quotes_Document/${file.filename}`
              : null,
            file: file
              ? `uploads/Quotes_Document/${file.filename}`
              : null,
            uploadedAt: new Date().toISOString()
          };
        }),
        uploadedBy: req.user.username,
        totalQuotes: parsedQuotes.length
      });

      finalQuotePrice = Math.min(
        ...parsedQuotes.map(q => parseFloat(q.price))
      );

    } else {
      return res.status(400).json({
        success: false,
        message: 'Quote information is required'
      });
    }

    // Update PR with quote information
    await purchaseRequest.update({
      quotePrice: finalQuotePrice,
      supplierName: supplierName,
      quote_remark: quote_remark,
      quoteDocument: storedQuoteDocument,
      quoteUploadedBy: req.user.id,
      quoteUploadedAt: new Date(),
      approvalReason: null,
      status: 'QUOTE_SUBMITTED'
    });

    // ================================================================
    //  QUOTATION APPROVAL HIERARCHY (11 SCENARIOS)
    // ================================================================
    let newApprovals = [];
    const addedApproverIds = new Set();
    const requesterRole = purchaseRequest.requester?.role?.toUpperCase() || 'STAFF';
    const requesterId = purchaseRequest.requestedBy;

    // 1. Admin (Level 1) - The user uploading quotes
    newApprovals.push({
      prId: purchaseRequest.id,
      approverId: req.user.id,
      approvalLevel: 1,
      status: 'PENDING'
    });
    addedApproverIds.add(Number(req.user.id));

    // Identify Selected Approver
    let selectedApprover = null;
    if (purchaseRequest.selectedApproverId) {
      selectedApprover = await NewUser.findByPk(purchaseRequest.selectedApproverId);
    }
    const isSelectedApproverAccounts = selectedApprover && (
      (selectedApprover.department?.toLowerCase().includes('accounts') ||
        selectedApprover.department?.toLowerCase().includes('finance'))
    );
    const isSelectedApproverCeo = selectedApprover && isCeoUser(selectedApprover);

    // ================================================================
    //  QUOTATION APPROVAL HIERARCHY (STRICT 5-LEVEL SEQUENCE)
    // ================================================================
    // Level 1: Admin (Already added above)
    // Level 2: Selected Non-Accounts OR Staff Dept Manager
    // Level 3: PR Creator (Only if Manager, skip if CEO)
    // Level 4: Accounts Department Manager
    // Level 5: CEO Final Gate 

    let level2Added = false;
    // Level 2: Selected Non-Accounts (Skip if CEO or Accounts to ensure correct hierarchy)
    if (selectedApprover && !isSelectedApproverAccounts && !isSelectedApproverCeo && !addedApproverIds.has(Number(selectedApprover.id))) {
      newApprovals.push({ prId: purchaseRequest.id, approverId: selectedApprover.id, approvalLevel: 2, status: 'PENDING' });
      addedApproverIds.add(Number(selectedApprover.id));
      level2Added = true;
    }
    // Level 2: Staff Dept Manager (Always added for Staff requesters)
    if (requesterRole === 'STAFF') {
      const deptManagers = await NewUser.findAll({
        where: { role: 'MANAGER', department: purchaseRequest.requester?.department || '', isActive: true }
      });
      if (deptManagers.length > 0) {
        deptManagers.forEach(dm => {
          if (!addedApproverIds.has(Number(dm.id))) {
            newApprovals.push({ prId: purchaseRequest.id, approverId: dm.id, approvalLevel: 2, status: 'PENDING' });
            addedApproverIds.add(Number(dm.id));
            level2Added = true;
          }
        });
      }
    }

    // Level 3: PR Creator (Only if role is strictly MANAGER)
    const creatorIsManager = requesterRole === 'MANAGER';
    if (creatorIsManager && !addedApproverIds.has(Number(requesterId))) {
      newApprovals.push({ prId: purchaseRequest.id, approverId: requesterId, approvalLevel: 3, status: 'PENDING' });
      addedApproverIds.add(Number(requesterId));
    }

    // Level 4: Accounts Department Manager (Mandatory pre-CEO gate)
    const accountsManagers = await NewUser.findAll({
      where: {
        role: 'MANAGER',
        department: { [Op.or]: [{ [Op.like]: '%Accounts%' }, { [Op.like]: '%Finance%' }] },
        isActive: true
      }
    });

    if (accountsManagers.length > 0) {
      accountsManagers.forEach(am => {
        if (!addedApproverIds.has(Number(am.id))) {
          newApprovals.push({ prId: purchaseRequest.id, approverId: am.id, approvalLevel: 4, status: 'PENDING' });
          addedApproverIds.add(Number(am.id));
        }
      });
    }

    // Level 5: CEO (Mandatory final gate)
    const ceoSearch = await resolveManagerAndCeoApprovers({ exclude: [] });
    const actualCeoId = ceoSearch.ceoId || (purchaseRequest.requester?.role?.toUpperCase() === 'CEO' ? requesterId : null);

    if (actualCeoId) {
      // Ensure CEO is Level 5 (even if already added at a different level for some reason, though logic now prevents that)
      newApprovals.push({
        prId: purchaseRequest.id,
        approverId: actualCeoId,
        approvalLevel: 5,
        status: 'PENDING'
      });
    }

    if (newApprovals.length > 0) {
      await PurchaseRequestApproval.bulkCreate(newApprovals);
    }

    // Reload with updated data
    await purchaseRequest.reload({
      include: [
        { model: PurchaseRequestItem, as: 'items' },
        {
          model: PurchaseRequestApproval,
          as: 'approvals',
          include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'department'] }]
        },
        { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] }
      ]
    });

    // Notify creator about quote upload (non-critical — don't fail the upload if notification throws)
    try {
      await notifyRequestOwner({
        requester: purchaseRequest.requester,
        type: NotificationTypes.PURCHASE_REQUEST_UPDATED,
        title: 'Quote uploaded for your purchase request',
        message: parsedQuotes.length > 1
          ? `${parsedQuotes.length} quotes have been uploaded for PR ${purchaseRequest.prNumber}. Lowest quote: ${formatCurrency(finalQuotePrice)}`
          : `Quote of ${formatCurrency(finalQuotePrice)} has been uploaded for PR ${purchaseRequest.prNumber} and sent for approval.`,
        entityType: 'purchaseRequest',
        entityId: purchaseRequest.id,
        metadata: {
          prNumber: purchaseRequest.prNumber,
          quotePrice: finalQuotePrice,
          supplierName: supplierName,
          quote_remark: quote_remark,
          numberOfQuotes: parsedQuotes.length,
          uploadedBy: resolveActorLabel(req.user),
          quoteDetails: buildQuotesMetadataTable(parsedQuotes)
        },
        actorId: req.user.id
      });
    } catch (notifyErr) {
      logger.warn('Quote upload: creator notification failed (non-fatal)', { prId: id, error: notifyErr.message });
    }

    // Notify approvers about quote for re-approval (Level 1 only for sequential flow)
    try {
      if (purchaseRequest.approvals && purchaseRequest.approvals.length > 0) {
        // Find level 1 approvers for sequential start (Admin Selection)
        const level1Approvals = purchaseRequest.approvals.filter(a => a.approvalLevel === 1 && a.status === 'PENDING');

        const uniqueApprovers = new Map();
        level1Approvals.forEach(approval => {
          if (approval.approver && !uniqueApprovers.has(approval.approver.id)) {
            uniqueApprovers.set(approval.approver.id, approval.approver);
          }
        });

        if (uniqueApprovers.size > 0) {
          await Promise.all(
            Array.from(uniqueApprovers.values()).map(approver =>
              notifyRequestOwner({
                requester: approver,
                type: NotificationTypes.PURCHASE_REQUEST_SUBMITTED,
                title: 'Quote submitted for selection (Level 1)',
                message: `Quote of ${formatCurrency(finalQuotePrice)} has been uploaded for PR ${purchaseRequest.prNumber}. Please review and select a quote.`,
                entityType: 'purchaseRequest',
                entityId: purchaseRequest.id,
                metadata: {
                  prNumber: purchaseRequest.prNumber,
                  quotePrice: finalQuotePrice,
                  supplierName: supplierName,
                  quote_remark: quote_remark,
                  department: purchaseRequest.department
                },
                actorId: req.user.id
              })
            )
          );
        }
      }
    } catch (notifyErr) {
      logger.warn('Quote upload: approver notification failed (non-fatal)', { prId: id, error: notifyErr.message });
    }

    logger.info('Quote uploaded successfully', {
      prId: id,
      prNumber: purchaseRequest.prNumber,
      quotePrice,
      supplierName: supplierName,
      quote_remark,
      approverCount: purchaseRequest.approvals?.length || 0
    });

    res.json({
      success: true,
      message: 'Quote uploaded successfully and sent for approval',
      data: { purchaseRequest: purchaseRequest.toJSON() }
    });
  })
);



router.put(
  '/purchase-requests/:id/update-quote',
  auth,
  requireMinRole('ADMIN'),
  uploadQuote.array('quoteFiles'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { quotes, quote_remark, supplierName } = req.body;
    const uploadedFiles = req.files;

    const purchaseRequest = await PurchaseRequest.findByPk(id);

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    // ≡ƒÜ½ Only allow update if already submitted
    if (purchaseRequest.status !== 'QUOTE_SUBMITTED') {
      return res.status(400).json({
        success: false,
        message: 'Quotes can only be updated after submission'
      });
    }

    // ≡ƒÜ½ CEO cannot update
    const isCEO = isCeoUser(req.user);
    if (isCEO) {
      return res.status(403).json({
        success: false,
        message: 'CEO cannot update quotes'
      });
    }

    const isAdminRole = req.user.role?.toUpperCase() === 'ADMIN';
    const isAdminUsername = req.user.username?.toLowerCase() === 'admin';

    if (!isAdminRole && !isAdminUsername) {
      return res.status(403).json({
        success: false,
        message: 'Only admin can update quotes'
      });
    }

    // Parse incoming quotes
    let parsedQuotes = [];

    if (quotes) {
      parsedQuotes = typeof quotes === 'string'
        ? JSON.parse(quotes)
        : quotes;
    }

    if (!Array.isArray(parsedQuotes) || parsedQuotes.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Quotes are required'
      });
    }

    // Get existing stored quotes (to preserve old files if not replaced)
    let existingQuotesData = {};
    try {
      existingQuotesData = JSON.parse(purchaseRequest.quoteDocument || '{}');
    } catch {
      existingQuotesData = {};
    }

    const existingQuotes = existingQuotesData.quotes || [];

    // ≡ƒöÑ Build updated quote document
    const updatedQuoteDocument = JSON.stringify({
      quotes: parsedQuotes.map((quote, index) => {

        const uploadedFile = uploadedFiles && uploadedFiles[index];

        // Preserve old file if no new file uploaded
        const existingQuote = existingQuotes.find(
          q => q.quoteNumber === quote.quoteNumber
        );

        return {
          quoteNumber: quote.quoteNumber || index + 1,
          price: parseFloat(quote.price),
          quote_remark: quote.quote_remark || quote.remark || existingQuote?.quote_remark || existingQuote?.remark || '',
          supplierName: quote.supplierName || quote.supplier_name || existingQuote?.supplierName || purchaseRequest.supplierName || '',
          document: uploadedFile
            ? `uploads/Quotes_Document/${uploadedFile.filename}`
            : (existingQuote?.document || existingQuote?.file || null),
          // if new file uploaded ΓåÆ use it
          // else ΓåÆ keep old file
          file: uploadedFile
            ? `uploads/Quotes_Document/${uploadedFile.filename}`
            : existingQuote?.file || null,

          uploadedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      }),
      uploadedBy: purchaseRequest.quoteUploadedBy,
      updatedBy: req.user.username,
      totalQuotes: parsedQuotes.length
    });

    // ≡ƒöÑ Recalculate lowest quote
    const finalQuotePrice = Math.min(
      ...parsedQuotes.map(q => parseFloat(q.price))
    );

    // Γ£à Only update fields (NO approval reset)
    await purchaseRequest.update({
      quotePrice: finalQuotePrice,
      quote_remark: quote_remark,
      supplierName: supplierName,
      quoteDocument: updatedQuoteDocument,
      quoteUploadedAt: new Date()
    });

    res.json({
      success: true,
      message: 'Quotes updated successfully',
      data: purchaseRequest
    });
  })
);

/**
 * @swagger
 * /api/procurement/purchase-orders:
 *   post:
 *     summary: Create new purchase order
 *     tags: [Procurement - Purchase Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - supplierId
 *               - items
 *             properties:
 *               supplierId:
 *                 type: integer
 *               prId:
 *                 type: integer
 *               expectedDeliveryDate:
 *                 type: string
 *                 format: date
 *               paymentTerms:
 *                 type: string
 *               deliveryAddress:
 *                 type: string
 *               specialInstructions:
 *                 type: string
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     itemDescription:
 *                       type: string
 *                     quantity:
 *                       type: number
 *                     unitPrice:
 *                       type: number
 *                     taxRate:
 *                       type: number
 *                     discountRate:
 *                       type: number
 *     responses:
 *       201:
 *         description: Purchase order created successfully
 */

router.get(
  '/purchaseReqID',
  auth,
  asyncHandler(async (req, res) => {

    // ≡ƒöÑ Step 1: Get all PR IDs already used in PO
    const existingPOs = await PurchaseOrder.findAll({
      attributes: ['prId']
    });

    const usedPrIds = existingPOs.map(po => po.prId).filter(id => id !== null);

    // ≡ƒöÑ Step 2: Fetch only QUOTE_APPROVED PRs not used in PO
    const purchaseReqs = await PurchaseRequest.findAll({
      attributes: ['id', 'pr_number', 'status', 'created_at', 'quoteDocument', 'adminSelectedQuoteIndex'],
      where: {
        status: 'QUOTE_APPROVED',
        id: {
          [Op.notIn]: usedPrIds.length ? usedPrIds : [0] // avoid empty array issue
        }
      },
      include: [
        {
          model: PurchaseRequestItem,
          as: 'items',
          attributes: [
            'id',
            'item_description',
            'quantity',
            'unit_price',
            'finalQuotePrice',
            'remarks',
            'total_price',
            'purchaseImage',
            'imgUrl'
          ],
        },
      ],
      order: [['created_at', 'DESC']],
    });

    // 🔍 Step 3: Enrich each PR item with matching SupplierCatalog product data
    const { SupplierCatalog } = require('../models');

    const enrichedPRs = await Promise.all(
      purchaseReqs.map(async (pr) => {
        const prJson = pr.toJSON();

        const enrichedItems = await Promise.all(
          (prJson.items || []).map(async (item) => {
            const desc = (item.item_description || '').trim().toLowerCase();
            if (!desc) return { ...item, catalogProduct: null };

            // Build keyword search terms from item description
            const keywords = desc.split(/[^a-zA-Z0-9]+/).filter(w => w.length >= 3);
            const searchTerms = Array.from(new Set([desc, ...keywords]));

            try {
              const matchedProduct = await SupplierCatalog.findOne({
                where: {
                  [Op.or]: searchTerms.flatMap(term => [
                    sequelize.where(
                      sequelize.fn('LOWER', sequelize.col('SupplierCatalog.product_name')),
                      { [Op.like]: `%${term}%` }
                    ),
                  ])
                },
                include: [{
                  model: Supplier,
                  as: 'supplier',
                  attributes: ['id', 'name', 'payment_terms']
                }],
                attributes: [
                  'id', 'productName', 'supplierId',
                  'warranty', 'warrantyValue', 'warrantyUnit',
                  'returnPolicy', 'returnPolicyDays',
                  'cashOnDelivery', 'expectedDeliveryDays',
                  'termsAndConditions', 'paymentTerms'
                ],
                order: [['created_at', 'DESC']]
              });

              return {
                ...item,
                catalogProduct: matchedProduct ? matchedProduct.toJSON() : null
              };
            } catch (e) {
              return { ...item, catalogProduct: null };
            }
          })
        );

        return { ...prJson, items: enrichedItems };
      })
    );

    res.status(200).json(enrichedPRs);
  })
);

router.get(
  '/purchase-requests/:id/quotes',
  auth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const quotes = await SupplierPRQuotes.findAll({
      where: { prId: id },
      include: [
        {
          model: Supplier,
          as: 'supplier',
          attributes: ['id', 'name']
        },
        {
          model: PurchaseRequestItem,
          as: 'item',
          attributes: ['id', 'itemDescription']
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    if (quotes.length === 0) {
      const pr = await PurchaseRequest.findByPk(id);
      if (pr && pr.quoteDocument) {
        try {
          const quoteData = JSON.parse(pr.quoteDocument);
          const formattedQuotes = (quoteData.quotes || []).map((q, idx) => ({
            id: `json-${idx}`,
            prId: id,
            supplier: { name: q.supplierName || 'Unknown' },
            supplierName: q.supplierName,
            quotePrice: q.price,
            totalAmount: q.price,
            status: pr.adminSelectedQuoteIndex === idx ? 'SELECTED' : 'UPLOADED',
            isFromJson: true
          }));
          return res.status(200).json(formattedQuotes);
        } catch (e) {
          console.error("Error parsing quoteDocument in fallback:", e);
        }
      }
    }

    res.status(200).json(quotes);
  })
);

router.put(
  '/purchase-requests/:id/quotes/select',
  auth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { supplierId } = req.body;

    if (!supplierId) {
      return res.status(400).json({ message: 'Supplier ID is required' });
    }

    // 1. Mark the selected supplier's quotes as 'SELECTED'
    await SupplierPRQuotes.update(
      { status: 'SELECTED' },
      { where: { prId: id, supplierId: supplierId } }
    );

    // 2. Optionally, reset other quotes for this PR back to 'UPLOADED' if they were 'SELECTED'
    await SupplierPRQuotes.update(
      { status: 'UPLOADED' },
      {
        where: {
          prId: id,
          supplierId: { [Op.ne]: supplierId },
          status: 'SELECTED'
        }
      }
    );

    res.status(200).json({ message: 'Quotation selected successfully' });
  })
);


router.post(
  '/purchase-orders',
  auth,
  requireMinRole('MANAGER'),
  uploads.any(),
  asyncHandler(async (req, res) => {
    const items = req.body.items ? JSON.parse(req.body.items) : [];
    const approvedBy = req.body.approvedBy ? JSON.parse(req.body.approvedBy) : [];
    const additionalInfo = req.body.additionalInfo ? JSON.parse(req.body.additionalInfo) : [];
    const termsAndConditions = req.body.termsAndConditions ? JSON.parse(req.body.termsAndConditions) : null;
    const paymentTermsData = req.body.paymentTermsData ? JSON.parse(req.body.paymentTermsData) : null;
    const advancedOptions = req.body.advancedOptions ? JSON.parse(req.body.advancedOptions) : null;
    const currency = req.body.currency ? JSON.parse(req.body.currency) : null;
    const catalogProductInfo = req.body.catalogProductInfo
      ? JSON.parse(req.body.catalogProductInfo)
      : null;
    const totalInWords = req.body.totalInWords ? JSON.parse(req.body.totalInWords) : null;

    const {
      prId,
      order_by,
      order_to,
      expectedDeliveryDate,
      taxAmount,
      discountAmount,
      netAmount,
      totalAmount,
      totalDiscountAmount,
      notesTitle,
      notesContent,
      attachmentTitle,
    } = req.body;

    // ≡ƒö╣ Save file paths
    const files = req.files || [];

    const signatureFile = files.find(f => f.fieldname === 'signatureFile');
    const attachmentFile = files.find(f => f.fieldname === 'attachmentFile');

    const signaturePath = signatureFile
      ? `/uploads/signatures/${signatureFile.filename}`
      : null;

    const attachmentPath = attachmentFile
      ? `/uploads/attachments/${attachmentFile.filename}`
      : null;

    // ≡ƒöÑ Map item images dynamically
    const itemImageMap = {};

    files.forEach(file => {
      if (file.fieldname.startsWith("purchaseImage_")) {
        const index = file.fieldname.split("_")[1];
        itemImageMap[index] = `/uploads/itemImages/${file.filename}`;
      }
    });


    if (!items.length) return res.status(400).json({ success: false, message: 'Items required' });

    const { PurchaseRequest } = require('../models/Procurement');
    const NewUser = require('../models/NewUser');

    const prExists = prId && (await PurchaseRequest.findByPk(prId));
    if (!prExists) return res.status(400).json({ success: false, message: 'Invalid prId' });

    const orderByExists = order_by && (await OrdersBy.findByPk(order_by));
    if (!orderByExists) return res.status(400).json({ success: false, message: 'Invalid order_by entity' });

    const orderToExists = order_to && (await Supplier.findByPk(order_to));
    if (!orderToExists) return res.status(400).json({ success: false, message: 'Invalid order_to supplier' });

    const createdByExists = req.user?.id && (await NewUser.findByPk(req.user.id));
    if (!createdByExists) return res.status(400).json({ success: false, message: 'Invalid user' });

    // ≡ƒöÑ Check if PO already exists for this PR
    const existingPO = await PurchaseOrder.findOne({ where: { prId } });
    if (existingPO) return res.status(400).json({ success: false, message: 'Purchase Order is already created for this PR' });

    // ≡ƒö╣ Generate PO number
    const poNumber = await PurchaseOrder.generatePONumber();

    const purchaseOrder = await PurchaseOrder.create({
      poNumber,
      prId,
      orderById: order_by,
      orderToId: order_to,
      orderDate: new Date(),
      expectedDeliveryDate,
      totalAmount,
      totalDiscountAmount,
      totalExtraChargeAmount: 0,
      taxAmount,
      discountAmount,
      netAmount,
      createdBy: req.user.id,
      totalInWords,
      status: 'PENDING'
    });

    // ≡ƒö╣ Create Items
    await Promise.all(
      items.map((item, index) => {

        // ≡ƒöÑ Decide image path
        let finalImagePath = item.purchaseImage || null;

        // If new image uploaded
        if (item.purchaseImage?.startsWith("purchaseImage_")) {
          finalImagePath = itemImageMap[index] || null;
        }

        const normalizedDynamicFields = parseDynamicFields(item.dynamicFields);
        const cgstAmount = resolveTaxAmount(item, normalizedDynamicFields, ['cgst', 'cgstAmount', 'CGST']);
        const sgstAmount = resolveTaxAmount(item, normalizedDynamicFields, ['sgst', 'sgstAmount', 'SGST']);
        const igstAmount = resolveTaxAmount(item, normalizedDynamicFields, ['igst', 'igstAmount', 'IGST']);

        return PurchaseOrderItem.create({
          poId: purchaseOrder.id,
          itemId: item.itemId,
          itemDescription: item.itemDescription,
          purchaseImage: finalImagePath,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount: item.amount,
          remarks: item.remarks,
          imgUrl: item.imgUrl,
          gstRate: item.gstRate,
          cgstAmount,
          sgstAmount,
          igstAmount,
          dynamicFields: normalizedDynamicFields,
          taxDiscountAmount: item.discountAmount ?? 0,
          // taxExtraChargeAmount: 0,
          discountAmount: totalDiscountAmount ?? 0,
          // extraChargeAmount: 0,
          totalAmount: item.netAmount
        });
      })
    );

    // ≡ƒö╣ Extras
    const purchaseOrderExtra = await PurchaseOrderExtra.create({
      purchaseOrderId: purchaseOrder.id,
      currency,
      signature: signaturePath ? { path: signaturePath, title: notesTitle } : null,
      notes: notesContent ? { title: notesTitle, content: notesContent } : null,
      attachment: attachmentPath ? { path: attachmentPath, title: attachmentTitle } : null,
      additionalInfo: additionalInfo.length ? additionalInfo : null,
      termsAndConditions,
      paymentTerms: paymentTermsData,
      advancedOptions,
      catalogProductInfo,
    });

    await purchaseOrder.update({ extraTableId: purchaseOrderExtra.id });

    // Create Approvals with correct sequential levels:
    // Level 1 = non-CEO approvers (Managers, Accounts, etc.)
    // Level 2 = CEO (must approve last)
    const approvalRecords = approvedBy
      .map(uid => ({ poId: purchaseOrder.id, approverId: uid, approvalLevel: 1, status: 'PENDING' }));

    // Resolve CEO (prefer configured CEO; fallback to creator if CEO)
    let finalCeoId = null;
    try {
      const ceoSearch = await resolveManagerAndCeoApprovers({ exclude: [req.user.id] });
      finalCeoId = ceoSearch?.ceoId || null;
    } catch (err) {
      finalCeoId = null;
    }
    if (!finalCeoId && isCeoUser(req.user)) finalCeoId = req.user.id;

    // Create level-1 approvers if any
    if (approvalRecords.length > 0) {
      await PurchaseOrderApproval.bulkCreate(approvalRecords);

      // If any selected approver is CEO, promote them to level 2
      const approverIds = approvalRecords.map(r => r.approverId);
      const approverUsers = await NewUser.findAll({
        where: { id: approverIds },
        attributes: ['id', 'role', 'username', 'email', 'department']
      });
      for (const approverUser of approverUsers) {
        if (isCeoUser(approverUser)) {
          await PurchaseOrderApproval.update(
            { approvalLevel: 2 },
            { where: { poId: purchaseOrder.id, approverId: approverUser.id } }
          );
        }
      }
    }

    // Ensure CEO final approver exists (even if CEO created the PO)
    if (finalCeoId) {
      const existing = await PurchaseOrderApproval.findOne({ where: { poId: purchaseOrder.id, approverId: finalCeoId } });
      if (!existing) {
        await PurchaseOrderApproval.create({ poId: purchaseOrder.id, approverId: finalCeoId, approvalLevel: 2, status: 'PENDING' });
      } else if (existing.approvalLevel !== 2) {
        await existing.update({ approvalLevel: 2 });
      }
    }

    // If there are no approvals at all and creator is Accounts and no CEO available -> ORDERED
    const approvalsCount = await PurchaseOrderApproval.count({ where: { poId: purchaseOrder.id } });
    if (approvalsCount === 0 && req.user.department?.toLowerCase().includes('accounts')) {
      await purchaseOrder.update({ status: 'ORDERED', approvedBy: req.user.id, approvedAt: new Date() });
      await sendFinalApprovalEmail(purchaseOrder);
    } else {
      await purchaseOrder.update({ status: 'PENDING' });
    }

    const fullPO = await PurchaseOrder.findByPk(purchaseOrder.id, {
      include: ['items', 'extras', 'approvals']
    });

    if (orderToExists) {
      await notifySupplierOfPOCreation(fullPO, orderToExists);
    }

    const prdApproverUsers = typeof approverUsers !== 'undefined' ? approverUsers : [];
    const prCreatorUser = await resolvePrCreatorUser(prId);
    const poCreatedRecipients = [
      ...prdApproverUsers,
      ...(prCreatorUser ? [prCreatorUser] : []),
    ];

    const poCreationMetadata = {
      poSummary: buildPoSummaryMetadataTable({
        poNumber: fullPO.poNumber,
        prNumber: prExists?.prNumber || `PR-${prId}`,
        orderDate: fullPO.orderDate || new Date(),
        orderedBy: orderByExists?.businessName,
        orderTo: orderToExists?.name,
        requestedBy: `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.username || req.user.email || '-',
        expectedDeliveryDate: fullPO.expectedDeliveryDate || expectedDeliveryDate,
        totalAmount: fullPO.totalAmount,
      }),
      poItems: buildPoItemsMetadataTable(fullPO.items || []),
    };

    await notifyPOStakeholders({
      purchaseOrder: fullPO,
      approvers: poCreatedRecipients,
      creator: req.user,
      type: NotificationTypes.PURCHASE_ORDER_CREATED,
      title: 'New Purchase Order Created',
      message: `A new Purchase Order (${fullPO.poNumber || 'pending'}) has been created by ${req.user.firstName || 'a user'}.`,
      metadata: poCreationMetadata,
      actorId: req.user.id
    });

    if (fullPO.status === 'ORDERED') {
      await notifyPOStakeholders({
        purchaseOrder: fullPO,
        approvers: poCreatedRecipients,
        creator: req.user,
        type: NotificationTypes.PURCHASE_ORDER_FULLY_APPROVED,
        title: 'Purchase Order Fully Approved',
        message: `Purchase Order ${fullPO.poNumber} is approved and marked as ORDERED.`,
        metadata: {
          ...poCreationMetadata,
          approvedBy: resolveActorLabel(req.user),
        },
        actorId: req.user.id
      });
    }

    res.status(201).json({
      success: true,
      message: 'Purchase order created',
      data: fullPO
    });
  })
);

router.get(
  "/purchase-orders/:poId",
  auth,
  asyncHandler(async (req, res) => {

    const purchaseOrder = await PurchaseOrder.findOne({
      where: { id: req.params.poId },
      include: [
        { model: PurchaseOrderItem, as: "items" },
        { model: OrdersBy, as: "orderedBy" },
        { model: PurchaseOrderExtra, as: "extra" },
        { model: Supplier, as: "supplier" },
        { model: PurchaseOrderApproval, as: "approvals" },
        { model: PurchaseRequest, as: "purchaseRequest" }
      ]
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: "Purchase Order not found"
      });
    }

    const columns = await EditColumnFormulas.findAll({
      where: {
        module: "purchase_order",
        hidden_status: false
      },
      order: [["id", "ASC"]]
    });

    res.json({
      success: true,
      poData: {
        ...purchaseOrder.toJSON(),
        columns
      }
    });
  })
);

router.put(
  "/purchase-orders/:id",
  auth,
  requireMinRole('MANAGER'),
  uploads.any(),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const items = req.body.items ? JSON.parse(req.body.items) : [];
    const approvedBy = req.body.approvedBy ? JSON.parse(req.body.approvedBy) : [];
    const additionalInfo = req.body.additionalInfo ? JSON.parse(req.body.additionalInfo) : [];
    const termsAndConditions = req.body.termsAndConditions ? JSON.parse(req.body.termsAndConditions) : null;
    const paymentTermsData = req.body.paymentTermsData ? JSON.parse(req.body.paymentTermsData) : null;
    const advancedOptions = req.body.advancedOptions ? JSON.parse(req.body.advancedOptions) : null;
    const currency = req.body.currency ? JSON.parse(req.body.currency) : null;
    const catalogProductInfo = req.body.catalogProductInfo
      ? JSON.parse(req.body.catalogProductInfo)
      : null;
    const totalInWords = req.body.totalInWords ? JSON.parse(req.body.totalInWords) : null;

    const {
      prId,
      order_by,
      order_to,
      expectedDeliveryDate,
      taxAmount,
      discountAmount,
      netAmount,
      totalAmount,
      totalDiscountAmount,
      notesTitle,
      notesContent,
      attachmentTitle,
    } = req.body;

    const purchaseOrder = await PurchaseOrder.findByPk(id);
    if (!purchaseOrder) return res.status(404).json({ success: false, message: 'Purchase Order not found' });

    // ≡ƒö╣ Save file paths
    const files = req.files || [];
    const signatureFile = files.find(f => f.fieldname === 'signatureFile');
    const attachmentFile = files.find(f => f.fieldname === 'attachmentFile');

    // ≡ƒöÑ Map item images dynamically
    const itemImageMap = {};
    files.forEach(file => {
      if (file.fieldname.startsWith("purchaseImage_")) {
        const index = file.fieldname.split("_")[1];
        itemImageMap[index] = `/uploads/itemImages/${file.filename}`;
      }
    });

    // Update main PO
    await purchaseOrder.update({
      prId: prId ? Number(prId) : purchaseOrder.prId,
      orderById: order_by,
      orderToId: order_to,
      expectedDeliveryDate,
      totalAmount,
      totalDiscountAmount,
      taxAmount,
      discountAmount,
      netAmount,
      totalInWords
    });

    // Update Items: Delete and Recreate
    await PurchaseOrderItem.destroy({ where: { poId: id } });
    await Promise.all(
      items.map((item, index) => {
        let finalImagePath = item.purchaseImage || null;
        if (item.purchaseImage?.startsWith("purchaseImage_")) {
          finalImagePath = itemImageMap[index] || null;
        }

        const normalizedDynamicFields = parseDynamicFields(item.dynamicFields);
        const cgstAmount = resolveTaxAmount(item, normalizedDynamicFields, ['cgst', 'cgstAmount', 'CGST']);
        const sgstAmount = resolveTaxAmount(item, normalizedDynamicFields, ['sgst', 'sgstAmount', 'SGST']);
        const igstAmount = resolveTaxAmount(item, normalizedDynamicFields, ['igst', 'igstAmount', 'IGST']);

        return PurchaseOrderItem.create({
          poId: purchaseOrder.id,
          itemId: item.itemId,
          itemDescription: item.itemDescription,
          purchaseImage: finalImagePath,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount: item.amount,
          remarks: item.remarks,
          imgUrl: item.imgUrl,
          gstRate: item.gstRate,
          cgstAmount,
          sgstAmount,
          igstAmount,
          dynamicFields: normalizedDynamicFields,
          taxDiscountAmount: item.discountAmount ?? 0,
          discountAmount: item.discountAmount ?? 0,
          totalAmount: item.netAmount
        });
      })
    );

    // Update Extras
    const extra = await PurchaseOrderExtra.findOne({ where: { purchaseOrderId: id } });
    if (extra) {
      const updateData = {
        currency,
        additionalInfo: additionalInfo.length ? additionalInfo : null,
        termsAndConditions,
        paymentTerms: paymentTermsData,
        advancedOptions,
        catalogProductInfo,
        notes: notesContent ? { title: notesTitle, content: notesContent } : extra.notes,
      };

      if (signatureFile) {
        updateData.signature = { path: `/uploads/signatures/${signatureFile.filename}`, title: notesTitle };
      }
      if (attachmentFile) {
        updateData.attachment = { path: `/uploads/attachments/${attachmentFile.filename}`, title: attachmentTitle };
      }

      await extra.update(updateData);
    }

    // Rebuild approvals with correct sequential levels
    const rawApprovalIds = approvedBy;
    const approvalsList = rawApprovalIds.map(uid => ({ poId: id, approverId: uid, approvalLevel: 1, status: 'PENDING' }));

    if (approvalsList.length) {
      await PurchaseOrderApproval.bulkCreate(approvalsList);

      // Promote CEO to level 2
      const { NewUser } = require('../models');
      const approverUsers = await NewUser.findAll({
        where: { id: rawApprovalIds },
        attributes: ['id', 'role', 'username', 'email', 'department']
      });
      for (const approverUser of approverUsers) {
        if (isCeoUser(approverUser)) {
          await PurchaseOrderApproval.update(
            { approvalLevel: 2 },
            { where: { poId: id, approverId: approverUser.id } }
          );
        }
      }

      await purchaseOrder.update({ status: 'PENDING' });
    } else if (req.user.department?.toLowerCase().includes('accounts')) {
      await purchaseOrder.update({
        status: 'ORDERED',
        approvedBy: req.user.id,
        approvedAt: new Date()
      });
      await sendFinalApprovalEmail(purchaseOrder);
    }

    res.json({
      success: true,
      message: 'Purchase order updated successfully',
      data: purchaseOrder
    });
  })
);

router.delete(
  "/purchase-orders/:id",
  auth,
  requireMinRole('CEO'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const purchaseOrder = await PurchaseOrder.findByPk(id);

    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found'
      });
    }

    const poNumber = purchaseOrder.poNumber || `PO-${id}`;

    await PurchaseOrderApproval.destroy({ where: { poId: id } });
    await PurchaseOrderItem.destroy({ where: { poId: id } });
    await PurchaseOrderExtra.destroy({ where: { purchaseOrderId: id } });
    await Products.destroy({ where: { po_id: id } });
    await PurchaseOrder.destroy({ where: { id } });

    logger.info('Purchase order deleted', {
      poId: id,
      poNumber,
      deletedBy: req.user.id,
      deletedByUsername: req.user.username
    });

    return res.json({
      success: true,
      message: `Purchase order ${poNumber} has been deleted successfully`
    });
  })
);



/**
 * @swagger
 * /api/procurement/purchase-orders/{id}/approve:
 *   post:
 *     summary: Approve purchase order
 *     tags: [Procurement - Purchase Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Order ID
 *     responses:
 *       200:
 *         description: Approval captured
 */

router.post(
  "/products-to-received",
  auth,
  uploads.any(),
  async (req, res) => {

    try {

      let { po_id, pr_id } = req.body;

      if (!po_id || po_id === 'undefined' || po_id === 'null') {
        return res.status(400).json({
          success: false,
          message: "PO ID is required"
        });
      }

      if (!pr_id || pr_id === 'undefined' || pr_id === 'null') {
        const po = await PurchaseOrder.findByPk(po_id);
        if (po) pr_id = po.prId; // Sequelize uses camelCase property names
      }

      const items = JSON.parse(req.body.items || "[]");

      const createdProducts = [];

      // Last product number
      const lastProduct = await Products.findOne({
        order: [["id", "DESC"]]
      });

      let nextNumber = 1;

      if (lastProduct?.prdNumber) {
        const lastNumber = parseInt(lastProduct.prdNumber.split("-")[1]);
        nextNumber = lastNumber + 1;
      }

      for (let i = 0; i < items.length; i++) {

        const item = items[i];

        if (!item.received_qty || item.received_qty == 0) {
          continue;
        }

        // ≡ƒö╣ Get ordered quantity from PO items table
        const poItem = await PurchaseOrderItem.findByPk(item.po_item_id);

        if (!poItem) {
          return res.status(400).json({
            success: false,
            message: "PO Item not found"
          });
        }

        const orderedQty = poItem.quantity;

        // ≡ƒö╣ Get already received qty
        const receivedSum = await Products.sum("received_qty", {
          where: { po_item_id: item.po_item_id }
        });

        const alreadyReceived = receivedSum || 0;

        const newTotal = alreadyReceived + Number(item.received_qty);

        // ≡ƒö┤ VALIDATION
        if (newTotal > orderedQty) {

          const itemName = poItem.itemDescription || "Unknown Item";

          const remaining = orderedQty - alreadyReceived;

          return res.status(400).json({
            success: false,
            message: `${itemName} cannot receive ${item.received_qty}, because it is already fully received. Only ${remaining} item(s) remaining.`
          });

        }

        // Find uploaded image
        const file = req.files?.find(
          f => f.fieldname === `image_${i}`
        );

        const imagePath = file
          ? `uploads/products/${file.filename}`
          : null;

        const prdNumber = `PRD-${String(nextNumber).padStart(5, "0")}`;

        nextNumber++;

        const product = await Products.create({

          prdNumber,
          pr_id,
          po_id,
          po_item_id: item.po_item_id,
          received_qty: item.received_qty,
          status: "DELIVERED",
          product_image: imagePath,
          delivered_by: req.user.id,
          delivered_at: new Date()

        });

        createdProducts.push(product);

        // Update SupplierCatalog status to out of stock
        const { SupplierCatalog } = require('../models');
        const po = await PurchaseOrder.findByPk(po_id);
        if (po && po.orderToId && poItem && poItem.itemDescription) {
          const supplierCatalogItem = await SupplierCatalog.findOne({
            where: {
              supplierId: po.orderToId,
              productName: poItem.itemDescription
            }
          });
          if (supplierCatalogItem) {
            supplierCatalogItem.isAvailable = false;
            supplierCatalogItem.isRefilled = false;
            await supplierCatalogItem.save();
          }
        }

      }

      // ≡ƒöä Update PO status based on new receipts
      const po = await PurchaseOrder.findByPk(po_id, {
        include: [
          { model: PurchaseOrderApproval, as: "approvals", include: ['approver'] },
          { model: NewUser, as: "requester" },
          { model: Supplier, as: "supplier" }
        ]
      });

      if (po) {
        await po.updateStatus();
        await po.reload({ include: [{ model: NewUser, as: 'requester' }, { model: Supplier, as: 'supplier' }] });

        const isFullyDelivered = po.status === 'RECEIVED';
        const numItems = createdProducts.length;
        const effectivePrId = pr_id || po.prId;

        const [prCreator, prRecord, prItems, poItems] = await Promise.all([
          resolvePrCreatorUser(effectivePrId),
          effectivePrId
            ? PurchaseRequest.findByPk(effectivePrId, { attributes: ['id', 'prNumber'] })
            : null,
          effectivePrId
            ? PurchaseRequestItem.findAll({
              where: { prId: effectivePrId },
              attributes: ['id', 'itemDescription', 'quantity'],
              order: [['id', 'ASC']]
            })
            : [],
          PurchaseOrderItem.findAll({
            where: { poId: po_id },
            attributes: ['id', 'itemDescription', 'quantity', 'unitPrice', 'gstRate', 'totalAmount'],
            order: [['id', 'ASC']]
          })
        ]);

        const receivedTotalsByPoItemId = {};
        await Promise.all(
          poItems.map(async (poItem) => {
            const receivedQty = await Products.sum('received_qty', {
              where: { po_item_id: poItem.id }
            });
            receivedTotalsByPoItemId[poItem.id] = toNumberOrZero(receivedQty);
          })
        );

        const poItemsById = poItems.reduce((acc, item) => {
          acc[item.id] = item;
          return acc;
        }, {});

        const receivedQtyThisUpdate = createdProducts.reduce((sum, entry) => {
          const raw = typeof entry?.toJSON === 'function' ? entry.toJSON() : entry;
          return sum + toNumberOrZero(raw?.received_qty ?? raw?.receivedQty);
        }, 0);

        // Notify internal stakeholders
        await notifyPOStakeholders({
          purchaseOrder: po,
          approvers: po.approvals?.map(a => a.approver) || [],
          creator: po.requester,
          type: NotificationTypes.INVENTORY_STOCK_UPDATED,
          title: isFullyDelivered ? 'Purchase Order Fully Received' : 'Partial Delivery Received',
          message: `${numItems} items were received. ${isFullyDelivered ? 'The PO is now completely fulfilled.' : 'Awaiting remaining items.'}`,
          actorId: req.user.id
        });

        if (prCreator?.id && numItems > 0) {
          const receiptMetadata = {
            poNumber: po.poNumber || `PO-${po_id}`,
            prNumber: prRecord?.prNumber || (effectivePrId ? `PR-${effectivePrId}` : '-'),
            poStatus: po.status,
            receivedLineItems: numItems,
            receivedQtyThisUpdate,
            prItems: buildPrItemsMetadataTable(prItems),
            poItems: buildPoReceiptItemsMetadataTable(poItems, receivedTotalsByPoItemId),
            receivedProducts: buildProductReceiptMetadataTable(createdProducts, poItemsById),
          };

          await notifyRequestOwner({
            requester: prCreator,
            type: NotificationTypes.INVENTORY_STOCK_UPDATED,
            title: isFullyDelivered ? 'Your purchase order products fully received' : 'Your purchase order received products',
            message: isFullyDelivered
              ? `All products for PO ${po.poNumber || po_id} are fully received.`
              : `Products were received for PO ${po.poNumber || po_id}. Remaining items are pending delivery.`,
            entityType: 'purchaseOrder',
            entityId: po.id,
            metadata: receiptMetadata,
            actorId: req.user.id,
          });
        }

        // Notify supplier
        if (po.supplier) {
          await notifySupplierOfDelivery(po, po.supplier, numItems, isFullyDelivered);
        }
      }

      return res.json({
        success: true,
        message: "Products received successfully",
        data: createdProducts
      });

    } catch (error) {

      console.error("Receive Product Error:", error);

      res.status(500).json({
        success: false,
        message: "Server error: " + error.message,
        stack: error.stack
      });

    }

  }
);

router.post('/purchase-orders/:id/approve',
  auth,
  requireMinRole('STAFF'),  // Allow CEOs and all roles to access this route
  commonValidations.id,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const purchaseOrder = await PurchaseOrder.findByPk(id, {
      include: [{ model: PurchaseOrderApproval, as: 'approvals' }]
    });

    if (!purchaseOrder) return res.status(404).json({ success: false, message: 'Purchase Order not found' });

    const actorIsCeo = isCeoUser(req.user);
    const actorIsAccounts = req.user.department?.toLowerCase().includes('accounts');

    if (purchaseOrder.status === 'REJECTED') {
      return res.status(409).json({ success: false, message: 'Purchase Order has already been rejected' });
    }

    if (purchaseOrder.status === 'ORDERED') {
      return res.status(200).json({ success: true, message: 'Purchase Orders already approved', data: { purchaseOrder: purchaseOrder.toJSON() } });
    }

    let approval = purchaseOrder.approvals?.find((entry) => entry.approverId === req.user.id);

    if (!approval && req.user.role === 'ADMIN') {
      if (!Array.isArray(purchaseOrder.approvals)) purchaseOrder.approvals = [];
      approval = await PurchaseOrderApproval.create({ poId: purchaseOrder.id, approverId: req.user.id, approvalLevel: 1, status: 'PENDING' });
      purchaseOrder.approvals.push(approval);
    }

    if (!approval) return res.status(403).json({ success: false, message: 'You are not assigned to approve this purchase request' });

    const currentLevel = approval.approvalLevel || 1;

    if (currentLevel > 1) {
      const previousLevelApprovals = purchaseOrder.approvals?.filter((entry) => entry.approvalLevel < currentLevel);
      const hasPendingPreviousLevel = previousLevelApprovals?.some((entry) => entry.status === 'PENDING');
      if (hasPendingPreviousLevel) {
        const levelName = currentLevel === 2 ? 'MANAGER' : 'CEO';
        return res.status(409).json({ success: false, message: `Awaiting ${levelName} approvals before you can approve this purchase order` });
      }
    }

    if (approval.status === 'REJECTED') return res.status(409).json({ success: false, message: 'This purchase Order was already rejected' });

    if (approval.status !== 'APPROVED') {
      approval.status = 'APPROVED';
      approval.decidedAt = new Date();
      approval.remark = null;
      await approval.save();
    }

    await purchaseOrder.reload({ include: [{ model: PurchaseOrderApproval, as: 'approvals' }] });

    const hasRejected = purchaseOrder.approvals.some(a => a.status === 'REJECTED');
    const hasPending = purchaseOrder.approvals.some(a => a.status === 'PENDING');

    const ceoApproval = purchaseOrder.approvals.find(a => a.approvalLevel === 2);
    const accountsApprovals = purchaseOrder.approvals.filter(a => a.approver?.department?.toLowerCase().includes('accounts'));
    const managerApprovals = purchaseOrder.approvals.filter(a => a.approvalLevel === 1);
    const allManagersApproved = managerApprovals.length > 0 && managerApprovals.every(a => a.status === 'APPROVED');

    // Notify CEO when all managers approve
    if (allManagersApproved && ceoApproval && ceoApproval.status === 'PENDING' && currentLevel === 1) {
      await notifyManagersAndCeo({
        type: NotificationTypes.PURCHASE_ORDER_PENDING_APPROVAL,
        title: 'Purchase Order Ready for CEO Approval',
        message: `All managers have approved ${purchaseOrder.poNumber}. CEO approval is now required.`,
        entityType: 'purchaseOrder',
        entityId: purchaseOrder.id,
        metadata: { poNumber: purchaseOrder.poNumber, orderName: purchaseOrder.orderName, totalAmount: purchaseOrder.totalAmount },
        actorId: req.user.id
      });
    }

    // Notify Accounts when CEO approves
    const ceoApproved = ceoApproval && ceoApproval.status === 'APPROVED';
    if (ceoApproved && currentLevel === 2) {
      for (const accApproval of accountsApprovals) {
        if (accApproval.status === 'PENDING') {
          await notifyManagersAndCeo({
            type: NotificationTypes.PURCHASE_ORDER_PENDING_APPROVAL,
            title: 'Purchase Order Ready for Accounts Processing',
            message: `CEO has approved ${purchaseOrder.prNumber}. Accounts department can now process the order.`,
            entityType: 'purchaseOrder',
            entityId: purchaseOrder.id,
            metadata: { poNumber: purchaseOrder.poNumber, orderName: purchaseOrder.orderName, totalAmount: purchaseOrder.totalAmount },
            actorId: req.user.id
          });
        }
      }
    }

    // Determine final status
    if (hasRejected) {
      await purchaseOrder.update({ status: 'REJECTED', approvedBy: null, approvedAt: null });
    } else if (!hasPending) {
      const allAssignedApproved = purchaseOrder.approvals.length > 0 &&
        purchaseOrder.approvals.every(a => a.status === 'APPROVED');


      // Accounts Manager created PO without assigned users
      if (purchaseOrder.approvals.length === 0 && actorIsAccounts) {
        await purchaseOrder.update({ status: 'ORDERED', approvedBy: req.user.id, approvedAt: new Date() });
        await sendFinalApprovalEmail(purchaseOrder);
      }
      // Waiting for Accounts approvals
      else if (!allAssignedApproved) {
        await purchaseOrder.update({ status: 'ORDERED', approvedBy: req.user.id, approvedAt: new Date() });
        await sendFinalApprovalEmail(purchaseOrder);
      }
      // All approvals done ΓåÆ ORDERED
      else {
        await purchaseOrder.update({ status: 'ORDERED', approvedBy: req.user.id, approvedAt: new Date() });
        await sendFinalApprovalEmail(purchaseOrder);
      }
    } else {
      await purchaseOrder.update({ status: 'PENDING' });
    }

    await purchaseOrder.reload({
      include: [
        { model: PurchaseOrderItem, as: 'items' },
        {
          model: PurchaseOrderApproval,
          as: 'approvals',
          include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role'] }]
        },
        { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] },
        { model: Supplier, as: 'supplier', attributes: ['id', 'name', 'email'] }
      ]
    });

    const isFullyApproved = purchaseOrder.status === 'ORDERED';
    const message = isFullyApproved
      ? 'Purchase order fully approved and ordered.'
      : 'Approval captured. Awaiting additional approvals.';

    const actorLabel = resolveActorLabel(req.user);
    const prCreatorUser = isFullyApproved ? await resolvePrCreatorUser(purchaseOrder.prId) : null;
    const poOrderedRecipients = [
      ...(purchaseOrder.approvals?.map(a => a.approver) || []),
      ...(prCreatorUser ? [prCreatorUser] : []),
    ];
    const poApprovalMetadata = {
      poSummary: buildPoSummaryMetadataTable({
        poNumber: purchaseOrder.poNumber,
        prNumber: purchaseOrder.prNumber || (purchaseOrder.prId ? `PR-${purchaseOrder.prId}` : '-'),
        orderDate: purchaseOrder.orderDate,
        orderedBy: purchaseOrder.orderName || '-',
        orderTo: purchaseOrder.supplier?.name,
        requestedBy: `${purchaseOrder.requester?.firstName || ''} ${purchaseOrder.requester?.lastName || ''}`.trim() || purchaseOrder.requester?.email || '-',
        expectedDeliveryDate: purchaseOrder.expectedDeliveryDate,
        totalAmount: purchaseOrder.totalAmount,
      }),
      poItems: buildPoItemsMetadataTable(purchaseOrder.items || []),
      approvedBy: actorLabel,
    };

    // Notify ALL internal stakeholders of the approval step or final authorization
    await notifyPOStakeholders({
      purchaseOrder: purchaseOrder,
      approvers: poOrderedRecipients,
      creator: purchaseOrder.requester,
      type: isFullyApproved ? NotificationTypes.PURCHASE_ORDER_FULLY_APPROVED : NotificationTypes.PURCHASE_ORDER_PENDING_APPROVAL,
      title: isFullyApproved ? 'Purchase Order Fully Approved' : 'Purchase Order Approval Updated',
      message: isFullyApproved
        ? `Purchase Order ${purchaseOrder.poNumber} has been fully approved by ${actorLabel}.`
        : `Purchase Order ${purchaseOrder.poNumber} was approved by ${actorLabel} and is pending further approvals.`,
      metadata: poApprovalMetadata,
      actorId: req.user.id
    });

    if (isFullyApproved && purchaseOrder.supplier) {
      await notifySupplierOfPOApproval(purchaseOrder, purchaseOrder.supplier);
    }

    res.json({ success: true, message, data: { purchaseOrder: purchaseOrder.toJSON() } });
  })
);

const sendFinalApprovalEmail = async (purchaseOrder) => {

  console.log('≡ƒôº Sending final ORDERED email...');

  const ceoAdmins = await NewUser.findAll({
    where: {
      role: 'ADMIN',
      isActive: true,
      department: {
        [Op.or]: [
          { [Op.like]: '%CEO%' },
          { [Op.like]: '%Executive%' },
          { [Op.like]: '%Chief%' }
        ]
      }
    },
    attributes: ['email', 'firstName', 'department']
  });

  const emails = ceoAdmins.map(u => u.email).filter(Boolean);

  if (emails.length === 0) {
    console.error('Γ¥î No CEO emails found ΓÇö mail skipped');
    return;
  }

  const poWithPdf = await PurchaseOrder.findByPk(purchaseOrder.id);

  if (!poWithPdf.pdfPath) {
    throw new Error('PDF not found for this Purchase Order');
  }

  const pdfAbsolutePath = path.resolve(
    __dirname,
    '..',
    poWithPdf.pdfPath.replace(/^\/+/, '')
  );

  if (!fs.existsSync(pdfAbsolutePath)) {
    throw new Error('PDF file missing at path: ' + pdfAbsolutePath);
  }

  await sendEmail({
    to: emails,
    profile: 'ninjacorp',
    subject: `Purchase Order Approved ΓÇô ${purchaseOrder.poNumber}`,
    html: `
      <p>Dear CEO,</p>

      <p>The following purchase order has been <strong>fully approved by Accounts</strong>:</p>

      <table border="1" cellpadding="6" cellspacing="0">
        <tr><td><b>PO Number</b></td><td>${purchaseOrder.poNumber}</td></tr>
        <tr><td><b>Order Name</b></td><td>${purchaseOrder.orderName}</td></tr>
        <tr><td><b>Total Amount</b></td><td>Γé╣${purchaseOrder.netAmount}</td></tr>
        <tr><td><b>Approved At</b></td><td>${new Date().toLocaleString()}</td></tr>
      </table>

      <p>Regards,<br/>Inventory Management System</p>

      <p>
      <a href="https://api.inventory.indianrailwayads.com${poWithPdf.pdfPath}" target="_blank">
      Download Purchase Order PDF ΓÇô ${poWithPdf.poNumber}.pdf
      </a>
      </p>
    `,
    attachments: [
      {
        filename: `Purchase Order ΓÇô ${poWithPdf.poNumber}.pdf`,
        path: pdfAbsolutePath,
        contentType: 'application/pdf'
      }
    ]
  });

};

router.get("/products", auth, async (req, res) => {
  try {
    const products = await Products.findAll({
      where: {
        status: "DELIVERED", // Γ£à Only delivered
      },
      include: [
        {
          model: PurchaseRequest,
          as: "purchaseRequest",
          include: [
            { model: NewUser, as: "requester" },
            {
              model: PurchaseRequestApproval,
              as: "approvals",
              include: [
                {
                  model: NewUser,
                  as: "approver",
                  attributes: ["id", "firstName", "lastName", "role"]
                }
              ]
            },
            {
              model: PurchaseRequestItem,
              as: "items"
            }
          ],
        },
        {
          model: PurchaseOrder,
          as: "purchaseOrder",
          include: [
            { model: Supplier, as: "supplier" },
            { model: NewUser, as: "requester" },
            { model: OrdersBy, as: "orderedBy" },
            { model: PurchaseOrderItem, as: "items" },
            { model: PurchaseOrderExtra, as: "extra" },
            {
              model: PurchaseOrderApproval, as: "approvals",
              include: [
                {
                  model: NewUser,
                  as: "approver",
                  attributes: ["id", "firstName", "lastName", "role"]
                }
              ]
            },
          ],
        },
        {
          model: NewUser,
          as: "deliveredBy",
        },
        {
          model: NewUser,
          as: "rejectedBy",
        },
      ],
      order: [["created_at", "DESC"]],
    });

    res.json({
      success: true,
      data: products,
    });
  } catch (error) {
    console.error("Full error:", error.message);  // Add this
    console.error(error);
    res.status(500).json({
      success: false,
      message: error.message,  // Temporarily return real error
    });
  }
});

router.put("/products/:id/status", auth, async (req, res) => {
  const { status, rejected_reason } = req.body;
  try {
    const product = await Products.findByPk(req.params.id, {
      include: [
        {
          model: PurchaseRequest,
          as: "purchaseRequest",
          include: [{ model: NewUser, as: "requester", attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }]
        },
        {
          model: PurchaseOrder,
          as: "purchaseOrder",
          include: [
            { model: NewUser, as: "requester", attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] },
            { model: PurchaseOrderApproval, as: "approvals", include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }] }
          ]
        }
      ]
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    product.status = status;
    if (status === 'REJECTED') {
      product.rejected_by = req.user.id;
      product.rejected_at = new Date();
      product.rejected_reason = rejected_reason || "No reason provided";
    }
    await product.save();

    // Trigger push notification standardizing
    try {
      const actorLabel = resolveActorLabel(req.user);
      let notifType;
      let notifTitle = `Product status updated to ${status}`;
      let notifBody = `Product ${product.prdNumber} has been updated to "${status}" by ${actorLabel}.`;

      if (status === 'RECEIVED') {
        notifType = NotificationTypes.PRODUCT_APPROVED;
        notifTitle = '✅ Product Received & Approved';
      } else if (status === 'REJECTED') {
        notifType = NotificationTypes.PRODUCT_REJECTED;
        notifTitle = '❌ Product Rejected';
        notifBody = `Product ${product.prdNumber} was rejected by ${actorLabel}. Reason: ${rejected_reason || "None"}`;
      } else if (status === 'CANCELLED') {
        notifType = NotificationTypes.PRODUCT_CANCELLED;
        notifTitle = '🚫 Product Cancelled';
      } else if (status === 'ON_HOLD') {
        notifType = NotificationTypes.PRODUCT_ON_HOLD;
        notifTitle = '⏳ Product On Hold';
      } else if (status === 'DELIVERED') {
        notifType = NotificationTypes.PRODUCT_CREATED;
        notifTitle = '📦 Product Delivered';
      }

      if (notifType) {
        // Notify PR Requester
        if (product.purchaseRequest?.requester) {
          await notifyRequestOwner({
            requester: product.purchaseRequest.requester,
            type: notifType,
            title: notifTitle,
            message: notifBody,
            entityType: 'product',
            entityId: product.id,
            metadata: { prdNumber: product.prdNumber, status, changedBy: actorLabel },
            actorId: req.user.id
          });
        }

        // Notify PO Stakeholders
        if (product.purchaseOrder) {
          await notifyPOStakeholders({
            purchaseOrder: product.purchaseOrder,
            approvers: product.purchaseOrder.approvals?.map(a => a.approver) || [],
            creator: product.purchaseOrder.requester,
            type: notifType,
            title: notifTitle,
            message: notifBody,
            metadata: { prdNumber: product.prdNumber, status, changedBy: actorLabel },
            actorId: req.user.id
          });
        }
      }
    } catch (err) {
      logger.error('Failed to notify product status change', { error: err.message });
    }

    res.json({ success: true, data: product });
  } catch (error) {
    logger.error('Product status update error', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete("/products/:id", auth, async (req, res) => {
  try {
    const product = await Products.findByPk(req.params.id, {
      include: [
        {
          model: PurchaseRequest,
          as: "purchaseRequest",
          include: [{ model: NewUser, as: "requester", attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }]
        },
        {
          model: PurchaseOrder,
          as: "purchaseOrder",
          include: [
            { model: NewUser, as: "requester", attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] },
            { model: PurchaseOrderApproval, as: "approvals", include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'department', 'role'] }] }
          ]
        }
      ]
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const prdNumber = product.prdNumber;
    
    // CEO can permanently delete or soft delete
    const isCEO = req.user.role === 'CEO';
    if (isCEO) {
      await product.destroy({ force: true });
    } else {
      product.status = 'REJECTED'; 
      await product.destroy(); 
    }

    // Trigger push notification
    try {
      const actorLabel = resolveActorLabel(req.user);
      const notifType = NotificationTypes.PRODUCT_DELETED;
      const notifTitle = '❌ Product Deleted';
      const notifBody = `Product ${prdNumber} has been deleted by ${actorLabel}.`;

      if (product.purchaseRequest?.requester) {
        await notifyRequestOwner({
          requester: product.purchaseRequest.requester,
          type: notifType,
          title: notifTitle,
          message: notifBody,
          entityType: 'product',
          entityId: product.id,
          metadata: { prdNumber, deletedBy: actorLabel },
          actorId: req.user.id
        });
      }

      if (product.purchaseOrder) {
        await notifyPOStakeholders({
          purchaseOrder: product.purchaseOrder,
          approvers: product.purchaseOrder.approvals?.map(a => a.approver) || [],
          creator: product.purchaseOrder.requester,
          type: notifType,
          title: notifTitle,
          message: notifBody,
          metadata: { prdNumber, deletedBy: actorLabel },
          actorId: req.user.id
        });
      }
    } catch (err) {
      logger.error('Failed to notify product deletion', { error: err.message });
    }

    res.json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    logger.error('Product deletion error', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});
/**
 * @swagger
 * /api/procurement/purchase-orders/{id}/reject:
 *   post:
 *     summary: Reject purchase order
 *     tags: [Procurement - Purchase Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Order ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               remark:
 *                 type: string
 *     responses:
 *       200:
 *         description: Purchase order rejected
 */
router.post('/purchase-orders/:id/reject',
  auth,
  requireMinRole('MANAGER'),
  [
    body('remark').isLength({ min: 5, max: 1000 }).withMessage('Rejection remark must be provided'),
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { remark } = req.body;

    const purchaseOrder = await PurchaseOrder.findByPk(id, {
      include: [{ model: PurchaseOrderApproval, as: 'approvals' }],
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found',
      });
    }

    if (purchaseOrder.status === 'CANCELLED') {
      return res.status(409).json({
        success: false,
        message: 'Purchase order has already been cancelled',
      });
    }

    if (purchaseOrder.status === 'ORDERED') {
      return res.status(409).json({
        success: false,
        message: 'Purchase order has already been fully approved',
      });
    }

    let approval = purchaseOrder.approvals.find(
      (entry) => entry.approverId === req.user.id
    );

    // CEO override (CEO can reject even if not approver)
    if (!approval && req.user.role !== 'CEO') {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to decide on this purchase order',
      });
    }

    // If CEO but not approver, create a temporary approval record
    if (!approval && req.user.role === 'CEO') {
      approval = await PurchaseOrderApproval.create({
        poId: purchaseOrder.id,
        approverId: req.user.id,
        status: 'REJECTED',
        remark,
        decidedAt: new Date(),
        rejectedBy: req.user.id,
        rejectedAt: new Date(),
      });
    } else {
      await approval.update({
        status: 'REJECTED',
        remark,
        decidedAt: new Date(),
        rejectedBy: req.user.id,
        rejectedAt: new Date(),
      });
    }

    // Γ¡É UPDATE PO STATUS HERE
    await purchaseOrder.update({
      status: 'REJECTED',
      approvedBy: null,
      approvedAt: null
    });

    if (purchaseOrder.status === 'REJECTED') {
      return res.status(409).json({
        success: false,
        message: 'Purchase order has already been rejected',
      });
    }

    const actorLabel = resolveActorLabel(req.user);

    await notifySuperAdmins({
      type: NotificationTypes.PURCHASE_ORDER_REJECTED,
      title: 'Purchase order rejected',
      message: `${actorLabel} rejected purchase order ${purchaseOrder.poNumber}.`,
      entityType: 'purchaseOrder',
      entityId: purchaseOrder.id,
      metadata: {
        poNumber: purchaseOrder.poNumber,
        remark,
      },
      actorId: req.user.id,
      includeActor: true,
    });

    await purchaseOrder.reload({
      include: [
        { model: PurchaseOrderItem, as: 'items' },
        {
          model: PurchaseOrderApproval,
          as: 'approvals',
          include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'email', 'department'] }],
        },
      ],
    });

    res.json({
      success: true,
      message: 'Purchase order rejected with remark logged.',
      data: { purchaseOrder },
    });
  })
);

// router.get('/purchase_orders/:id', auth, async (req, res) => {
//   const po = await PurchaseOrder.findByPk(req.params.id, {
//     include: [
//       { model: PurchaseOrderItem, as: 'items' }
//     ]
//   });

//   res.json({ success: true, data: po });
// });

router.get('/purchase_orders/:id', auth, asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findByPk(req.params.id, {
    include: [
      {
        model: PurchaseOrderItem,
        as: 'items'
      },
      {
        model: Supplier,
        as: 'supplier',
        attributes: ['id', 'name', 'gst_number', 'pan_number']
      }
    ]
  });

  if (!po) {
    return res.status(404).json({
      success: false,
      message: 'PO not found'
    });
  }

  res.json({
    success: true,
    data: po
  });
}));



/**
 * @swagger
 * /api/procurement/stats:
 *   get:
 *     summary: Get procurement statistics
 *     tags: [Procurement]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 */
router.get('/stats',
  auth,
  asyncHandler(async (req, res) => {
    const { Op, sequelize } = require('sequelize');

    // Purchase Request Stats
    const totalPRs = await PurchaseRequest.count();
    const pendingPRs = await PurchaseRequest.count({
      where: { status: 'SUBMITTED' }
    });
    const approvedPRs = await PurchaseRequest.count({
      where: { status: 'APPROVED' }
    });

    // Purchase Order Stats
    const totalPOs = await PurchaseOrder.count();
    const activePOs = await PurchaseOrder.count({
      where: {
        status: {
          [Op.in]: ['PENDING', 'ORDERED', 'PARTIALLY_RECEIVED']
        }
      }
    });

    const totalPOValue = await PurchaseOrder.sum('netAmount') || 0;

    // Monthly PR trends (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyPRs = await PurchaseRequest.findAll({
      attributes: [
        [sequelize.fn('DATE_FORMAT', sequelize.col('created_at'), '%Y-%m'), 'month'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      where: {
        createdAt: { [Op.gte]: sixMonthsAgo }
      },
      group: [sequelize.fn('DATE_FORMAT', sequelize.col('created_at'), '%Y-%m')],
      order: [[sequelize.fn('DATE_FORMAT', sequelize.col('created_at'), '%Y-%m'), 'ASC']]
    });

    res.json({
      success: true,
      message: 'Procurement statistics retrieved successfully',
      data: {
        purchaseRequests: {
          total: totalPRs,
          pending: pendingPRs,
          approved: approvedPRs
        },
        purchaseOrders: {
          total: totalPOs,
          active: activePOs,
          totalValue: totalPOValue
        },
        trends: {
          monthlyPRs
        }
      }
    });
  })
);

/**
 * @swagger
 * /api/procurement/purchase-requests/{id}:
 *   delete:
 *     summary: Delete a purchase request
 *     tags: [Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Request ID
 *     responses:
 *       200:
 *         description: Purchase request deleted successfully
 *       404:
 *         description: Purchase request not found
 *       403:
 *         description: Insufficient permissions
 */
// ─────────────────────────────────────────────────────────────
// PR Supplier Invitations
// ─────────────────────────────────────────────────────────────

// GET /purchase-requests/:id/invited-suppliers
router.get('/purchase-requests/:id/invited-suppliers',
  auth,
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { PurchaseRequestSupplier, Supplier } = require('../models');
    const invitations = await PurchaseRequestSupplier.findAll({ where: { prId: req.params.id } });
    const supplierIds = invitations.map(i => i.supplierId);
    const suppliers = supplierIds.length > 0
      ? await Supplier.findAll({ where: { id: supplierIds }, attributes: ['id', 'name', 'email', 'phone'] })
      : [];
    res.json({ success: true, data: { suppliers } });
  })
);

// POST /purchase-requests/:id/invite-suppliers  body: { supplierIds: [1,2,3] }
router.post('/purchase-requests/:id/invite-suppliers',
  auth,
  requireMinRole('manager'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { PurchaseRequestSupplier } = require('../models');
    const { supplierIds } = req.body;

    if (!Array.isArray(supplierIds) || supplierIds.length === 0) {
      return res.status(400).json({ success: false, message: 'supplierIds must be a non-empty array' });
    }

    // Remove existing invitations for this PR and re-insert
    await PurchaseRequestSupplier.destroy({ where: { prId: req.params.id } });
    await PurchaseRequestSupplier.bulkCreate(
      supplierIds.map(sid => ({ prId: Number(req.params.id), supplierId: Number(sid) })),
      { ignoreDuplicates: true }
    );

    res.json({ success: true, message: 'Suppliers invited successfully' });
  })
);

router.delete('/purchase-requests/:id',
  auth,
  requireMinRole('CEO'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const purchaseRequest = await PurchaseRequest.findByPk(id, {
      include: [
        { model: PurchaseRequestItem, as: 'items' },
        { model: PurchaseRequestApproval, as: 'approvals' },
        { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName'] }
      ]
    });

    if (!purchaseRequest) {
      return res.status(404).json({
        success: false,
        message: 'Purchase request not found'
      });
    }

    // Check permissions: Only request creator or CEO can delete
    const isCreator = purchaseRequest.requesterId === req.user.id ||
      purchaseRequest.requestedBy === req.user.id;
    const isCEO = isCeoUser(req.user);
    const isAdmin = req.user.role === 'ADMIN';

    if (!isCreator && !isCEO && !isAdmin) {
      logger.warn('Delete PR permission denied', {
        prId: id,
        userId: req.user.id,
        isCreator,
        isCEO
      });
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this purchase request'
      });
    }

    // Prevent deletion of approved or converted PRs
    if (purchaseRequest.status === 'APPROVED' || purchaseRequest.status === 'QUOTE_APPROVED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete approved purchase requests. Please contact administrator.'
      });
    }

    if (purchaseRequest.status === 'CONVERTED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete converted purchase requests as they have associated purchase orders'
      });
    }

    // Check for associated RFQs or Purchase Orders
    const associatedPO = await PurchaseOrder.findOne({ where: { prId: id } });
    if (associatedPO) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete purchase request with associated purchase orders. Please delete the purchase order first.'
      });
    }

    const prNumber = purchaseRequest.prNumber;

    // Delete associated records first (cascade)
    await PurchaseRequestApproval.destroy({ where: { prId: id } });
    await PurchaseRequestItem.destroy({ where: { prId: id } });

    // Delete voice notes if any
    await PurchaseRequestVoiceNote.destroy({ where: { prId: id } });

    // Delete the purchase request
    // await purchaseRequest.destroy();
    // purchaseRequest.status = 'DELETED';
    purchaseRequest.deletedAt = new Date();
    purchaseRequest.deletedBy = req.user.id;

    await purchaseRequest.save();

    // Send notifications for PR deletion
    try {
      const actorLabel = resolveActorLabel(req.user);
      await Promise.all([
        notifyManagersAndCeo({
          type: NotificationTypes.PURCHASE_REQUEST_DELETED,
          title: '❌ Purchase Request Deleted',
          message: `${actorLabel} deleted purchase request ${prNumber}.`,
          entityType: 'purchaseRequest',
          entityId: purchaseRequest.id,
          metadata: { prNumber, deletedBy: actorLabel },
          actorId: req.user.id
        }),
        notifyRequestOwner({
          requester: purchaseRequest.requester,
          type: NotificationTypes.PURCHASE_REQUEST_DELETED,
          title: '❌ Purchase Request Deleted',
          message: `Your purchase request ${prNumber} has been deleted by ${actorLabel}.`,
          entityType: 'purchaseRequest',
          entityId: purchaseRequest.id,
          metadata: { prNumber, deletedBy: actorLabel },
          actorId: req.user.id
        })
      ]);
    } catch (notifErr) {
      logger.error('Failed to dispatch PR delete notifications', { error: notifErr.message });
    }

    logger.info('Purchase request deleted', {
      prNumber,
      prId: id,
      deletedBy: req.user.id,
      deletedByUsername: req.user.username
    });

    res.json({
      success: true,
      message: `Purchase request ${prNumber} has been deleted successfully`,
      data: { prNumber }
    });
  })
);

router.delete(
  '/purchase-requests/:id/permanent-delete',
  auth,
  requireMinRole('CEO'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const pr = await PurchaseRequest.findByPk(id);

    if (!pr) {
      return res.status(404).json({ message: 'PR not found' });
    }

    await pr.destroy({ force: true }); // ≡ƒöÑ Hard delete

    res.json({ message: 'Purchase Request permanently deleted' });
  })
);


router.post(
  "/business/orderBy",
  upload.single("logo"),
  async (req, res) => {
    try {
      const {
        businessName,
        address,
        city,
        state,
        country,
        pincode,
        phone,
        email,
        gstin,
        pan
      } = req.body;

      // Basic validation
      if (!businessName || !address || !phone || !email) {
        return res.status(400).json({
          message: "Required fields missing"
        });
      }

      // Save record
      const orderBy = await OrdersBy.create({
        businessName,
        address,
        city,
        state,
        country,
        pincode,
        phone,
        email,
        gstin,
        pan,
        logoFile: req.file
          ? `uploads/business-logos/${req.file.filename}`
          : null
      });

      return res.status(201).json({
        message: "Order By business saved successfully",
        data: orderBy
      });
    } catch (error) {
      console.error("OrderBy save error:", error);

      return res.status(500).json({
        message: "Failed to save Order By details",
        error: error.message
      });
    }
  }
);

router.get("/getBusinessDetails", async (req, res) => {
  try {
    const businesses = await OrdersBy.findAll();
    res.json(businesses);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/suppliers", async (req, res) => {
  try {
    const suppliers = await Supplier.findAll();
    res.json(suppliers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put(
  "/business/:id",
  upload.single("logo"),
  async (req, res) => {
    try {
      const { id } = req.params;

      const business = await OrdersBy.findByPk(id);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      const {
        businessName,
        address,
        phone,
        email,
        gstin,
        pan,
        city,
        state,
        country,
        pincode
      } = req.body;

      // update fields safely — use !== undefined so user can explicitly clear values
      if (businessName !== undefined) business.businessName = businessName;
      if (address !== undefined) business.address = address;
      if (phone !== undefined) business.phone = phone;
      if (email !== undefined) business.email = email;
      if (city !== undefined) business.city = city;
      if (state !== undefined) business.state = state;
      if (country !== undefined) business.country = country;
      if (pincode !== undefined) business.pincode = pincode;

      // Allow clearing gstin and pan (empty string = remove)
      if (gstin !== undefined) business.gstin = gstin || null;
      if (pan !== undefined) business.pan = pan || null;

      // Γ£à correct logo field
      if (req.file) {
        business.logoFile = `uploads/business-logos/${req.file.filename}`;
      }

      await business.save();

      return res.json({
        message: "Business updated successfully",
        data: business
      });

    } catch (error) {
      console.error("Update error:", error);
      return res.status(500).json({
        message: "Failed to update business details",
        error: error.message
      });
    }
  }
);


/**
 * @swagger
 * /api/procurement/purchase-requests/{id}/quotes/{quoteNumber}/approve:
 *   post:
 *     summary: Approve a specific quote for a purchase request
 *     tags: [Procurement - Purchase Requests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Purchase Request ID
 *       - in: path
 *         name: quoteNumber
 *         required: true
 *         schema:
 *           type: integer
 *         description: Quote Number to approve
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Quote approved successfully
 *       404:
 *         description: Purchase request or quote not found
 */


/**
 * @swagger
 * /api/procurement/purchase-requests/{id}/negotiate:
 *   post:
 *     tags:
 *       - Procurement
 *     summary: Negotiate quotes
 */
router.post('/purchase-requests/:id/negotiate', auth, requireMinRole('STAFF'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { negotiatedAmount, itemizedPrices } = req.body;

  const pr = await PurchaseRequest.findByPk(id, {
    include: [{ model: PurchaseRequestItem, as: 'items' }]
  });

  if (!pr) {
    return res.status(404).json({ success: false, message: 'PR not found' });
  }

  // Determine current actor to save negotiation properly
  const isCeo = isCeoUser(req.user);
  const isManager = req.user.role?.toUpperCase() === 'MANAGER';
  const isAccounts = req.user.department?.toLowerCase().includes('accounts') || req.user.department?.toLowerCase().includes('finance');

  let activeAmountObj = {};
  let nameField = '';
  const fullName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.username;

  if (isCeo) {
    activeAmountObj.ceoNegotiatedAmount = negotiatedAmount;
    nameField = 'ceoApprovedByName';
  } else if (isAccounts) {
    activeAmountObj.accountsNegotiatedAmount = negotiatedAmount;
    nameField = 'accountsApprovedByName';
  } else if (isManager) {
    activeAmountObj.managerNegotiatedAmount = negotiatedAmount;
    nameField = 'managerApprovedByName';
  } else {
    activeAmountObj.approverNegotiatedAmount = negotiatedAmount;
    nameField = 'approverApprovedByName';
  }

  if (nameField) {
    activeAmountObj[nameField] = fullName;
  }

  await pr.update(activeAmountObj);

  // Log negotiation in PurchaseRequestApproval for history
  await PurchaseRequestApproval.create({
    prId: id,
    approverId: req.user.id,
    approvalLevel: req.user.approvalLevel || 1,
    status: 'NEGOTIATED',
    remark: req.body.remark || 'Price Negotiation',
    negotiatedPrice: negotiatedAmount,
    decidedAt: new Date()
  });

  // Update Itemized Prices if provided
  if (itemizedPrices && typeof itemizedPrices === 'object') {
    for (const [index, price] of Object.entries(itemizedPrices)) {
      if (pr.items[index]) {
        await pr.items[index].update({ totalPrice: price, finalQuotePrice: price });
      }
    }
  }

  // Fetch updated PR with all necessary associations
  const updatedPR = await PurchaseRequest.findByPk(id, {
    include: [
      { model: PurchaseRequestItem, as: 'items' },
      {
        model: PurchaseRequestApproval,
        as: 'approvals',
        include: [{ model: NewUser, as: 'approver', attributes: ['id', 'firstName', 'lastName', 'role', 'department'] }]
      },
      { model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'role', 'phone', 'department'] }
    ]
  });

  return res.json({
    success: true,
    message: 'Negotiation saved successfully',
    data: { purchaseRequest: updatedPR }
  });
}));

// ─── ADMIN: All Supplier Catalog Products ────────────────────────────────────
router.get('/supplier-catalog', auth, asyncHandler(async (req, res) => {
  const { SupplierCatalog, Supplier } = require('../models');
  const products = await SupplierCatalog.findAll({
    include: [{
      model: Supplier,
      as: 'supplier',
      attributes: ['id', 'name', 'email', 'phone']
    }],
    order: [['created_at', 'DESC']]
  });
  res.json({ success: true, data: { products } });
}));

// ─── CART NOTIFICATION: Notify supplier when product is added to cart ─────────
router.post('/cart-notification', auth, asyncHandler(async (req, res) => {
  const { SupplierCatalog, Supplier } = require('../models');
  const { productId, qty = 1 } = req.body;

  if (!productId) {
    return res.status(400).json({ success: false, message: 'productId is required' });
  }

  const product = await SupplierCatalog.findOne({
    where: { id: productId },
    include: [{ model: Supplier, as: 'supplier', attributes: ['id', 'name', 'email', 'phone'] }]
  });

  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  const buyer = req.user;
  const buyerName = [buyer.firstName, buyer.lastName].filter(Boolean).join(' ') || buyer.username || 'A user';
  const supplierEmail = product.supplier?.email;
  const supplierName = product.supplier?.name || 'Supplier';
  const displayPrice = product.offerPrice || product.mrpPrice;
  const priceText = displayPrice
    ? `₹${Number(displayPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    : 'Price on request';

  // Send email to supplier if configured
  if (supplierEmail) {
    try {
      await sendEmail({
        to: supplierEmail,
        subject: `Cart Interest: ${product.productName}`,
        html: `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #0085db, #1565c0); padding: 24px 28px;">
              <h2 style="margin: 0; color: #fff; font-size: 18px; font-weight: 700;">Product Added to Cart</h2>
              <p style="margin: 4px 0 0; color: rgba(255,255,255,0.8); font-size: 13px;">Ninja Inventory — Supplier Kart</p>
            </div>
            <div style="padding: 24px 28px; background: #fff;">
              <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
                Hello <strong>${supplierName}</strong>,
              </p>
              <p style="margin: 0 0 20px; color: #374151; font-size: 14px;">
                <strong>${buyerName}</strong> has added your product to their cart on the Supplier Kart. Here are the details:
              </p>
              <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border-radius: 8px; overflow: hidden; margin-bottom: 20px;">
                <tr>
                  <td style="padding: 10px 14px; font-size: 12px; color: #64748b; width: 40%; border-bottom: 1px solid #e2e8f0;">Product</td>
                  <td style="padding: 10px 14px; font-size: 13px; color: #1e293b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">${product.productName}</td>
                </tr>
                ${product.sku ? `<tr>
                  <td style="padding: 10px 14px; font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0;">SKU</td>
                  <td style="padding: 10px 14px; font-size: 13px; color: #1e293b; border-bottom: 1px solid #e2e8f0;">${product.sku}</td>
                </tr>` : ''}
                <tr>
                  <td style="padding: 10px 14px; font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0;">Quantity</td>
                  <td style="padding: 10px 14px; font-size: 13px; color: #1e293b; border-bottom: 1px solid #e2e8f0;">${qty} ${product.unit || 'unit(s)'}</td>
                </tr>
                <tr>
                  <td style="padding: 10px 14px; font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0;">Price</td>
                  <td style="padding: 10px 14px; font-size: 13px; color: #10b981; font-weight: 700; border-bottom: 1px solid #e2e8f0;">${priceText}</td>
                </tr>
                <tr>
                  <td style="padding: 10px 14px; font-size: 12px; color: #64748b;">Added by</td>
                  <td style="padding: 10px 14px; font-size: 13px; color: #1e293b;">${buyerName}</td>
                </tr>
              </table>
              <p style="margin: 0; color: #94a3b8; font-size: 12px;">This is an automated notification from Ninja Inventory. The buyer may follow up with a formal quote request.</p>
            </div>
          </div>
        `
      });
    } catch (emailErr) {
      logger.warn('Cart notification email failed', { error: emailErr.message, supplierId: product.supplierId });
    }
  }

  res.json({ success: true, message: 'Supplier notified successfully' });
}));

// ─── CART: Fetch User Cart ──────────────────────────────────────────────────
router.get('/cart', auth, asyncHandler(async (req, res) => {
  const { CartItem, SupplierCatalog, Supplier } = require('../models');
  const items = await CartItem.findAll({
    where: { userId: req.user.id },
    include: [{
      model: SupplierCatalog,
      as: 'product',
      include: [{ model: Supplier, as: 'supplier', attributes: ['id', 'name'] }]
    }],
    order: [['created_at', 'DESC']]
  });
  res.json({ success: true, data: { items } });
}));

// ─── CART: Add/Update Item ──────────────────────────────────────────────────
router.post('/cart', auth, asyncHandler(async (req, res) => {
  const { CartItem } = require('../models');
  const { productId, quantity = 1 } = req.body;

  if (!productId) return res.status(400).json({ success: false, message: 'productId is required' });

  let item = await CartItem.findOne({
    where: { userId: req.user.id, productId }
  });

  if (item) {
    item.quantity = quantity;
    await item.save();
  } else {
    item = await CartItem.create({
      userId: req.user.id,
      productId,
      quantity
    });
  }

  res.json({ success: true, data: { item } });
}));

// ─── CART: Remove Item ─────────────────────────────────────────────────────
router.delete('/cart/:id', auth, asyncHandler(async (req, res) => {
  const { CartItem } = require('../models');
  const deleted = await CartItem.destroy({
    where: { id: req.params.id, userId: req.user.id }
  });

  if (!deleted) return res.status(404).json({ success: false, message: 'Item not found' });
  res.json({ success: true, message: 'Item removed from cart' });
}));

// ─── CART: Purchase Workflow ───────────────────────────────────────────────
router.post('/cart/purchase', auth, asyncHandler(async (req, res) => {
  const { CartItem, SupplierCatalog, Supplier } = require('../models');
  const items = await CartItem.findAll({
    where: { userId: req.user.id },
    include: [{
      model: SupplierCatalog,
      as: 'product',
      include: [{ model: Supplier, as: 'supplier' }]
    }]
  });

  if (items.length === 0) return res.status(400).json({ success: false, message: 'Cart is empty' });

  // In a real scenario, this would create a PurchaseRequest or notify suppliers
  // For now, we simulate the notification and clear the cart.

  // Clear cart after "purchase"
  await CartItem.destroy({ where: { userId: req.user.id } });

  res.json({
    success: true,
    message: 'Purchase request initiated successfully. Suppliers have been notified.'
  });
}));

router.get('/recommended-products', auth, asyncHandler(async (req, res) => {
  const { prId } = req.query;
  const { PurchaseRequestItem, SupplierCatalog, Supplier } = require('../models');

  if (!prId) return res.status(400).json({ success: false, message: 'PR ID is required' });

  // 1. Fetch items for this PR
  const prItems = await PurchaseRequestItem.findAll({
    where: { prId: Number(prId) },
    attributes: ['id', 'itemDescription']
  });

  if (!prItems || prItems.length === 0) {
    return res.json({ success: true, data: { products: [] } });
  }

  // 2. Build search conditions (Amazon-style: match any word in name or category)
  const searchTerms = new Set();
  prItems.forEach(item => {
    const fullDesc = (item.itemDescription || "").trim().toLowerCase();
    if (fullDesc) {
      // Add the full description as a search term
      searchTerms.add(fullDesc);

      // Also add individual keywords (3+ characters)
      const keywords = fullDesc.split(/[^a-zA-Z0-9]+/).filter(w => w.length >= 3);
      keywords.forEach(kw => searchTerms.add(kw));
    }
  });

  const uniqueTerms = Array.from(searchTerms);

  if (uniqueTerms.length === 0) {
    return res.json({ success: true, data: { products: [] } });
  }

  // 3. Query SupplierCatalog - Robust search in both ProductName and Category
  const products = await SupplierCatalog.findAll({
    where: {
      [Op.or]: uniqueTerms.flatMap(term => [
        // Match in Product Name (Case-Insensitive using LOWER)
        sequelize.where(
          sequelize.fn('LOWER', sequelize.col('SupplierCatalog.product_name')),
          { [Op.like]: `%${term}%` }
        ),
        // Match in Category (Case-Insensitive using LOWER)
        sequelize.where(
          sequelize.fn('LOWER', sequelize.col('SupplierCatalog.category')),
          { [Op.like]: `%${term}%` }
        )
      ])
    },
    include: [{
      model: Supplier,
      as: 'supplier',
      attributes: ['id', 'name']
    }],
    limit: 30, // Show plenty of results like Amazon
    order: [['created_at', 'DESC']]
  });

  // 4. Query Previous Products History (DELIVERED or RECEIVED)
  const previousProducts = await require('../models/Product').findAll({
    where: {
      status: { [Op.in]: ['DELIVERED', 'RECEIVED'] }
    },
    include: [
      {
        model: require('../models/Procurement').PurchaseOrderItem,
        as: 'poItem',
        where: {
          [Op.or]: uniqueTerms.map(term => sequelize.where(
            sequelize.fn('LOWER', sequelize.col('poItem.item_description')),
            { [Op.like]: `%${term}%` }
          ))
        },
        attributes: ['itemDescription', 'unitPrice', 'totalAmount', 'purchaseImage', 'imgUrl']
      },
      {
        model: require('../models/Procurement').PurchaseOrder,
        as: 'purchaseOrder',
        include: [{
          model: Supplier,
          as: 'supplier',
          attributes: ['name']
        }],
        attributes: ['poNumber', 'orderDate']
      }
    ],
    limit: 10,
    order: [['created_at', 'DESC']]
  });

  res.json({ success: true, data: { products, previousProducts } });
}));

router.post('/refill-subscribe', auth, asyncHandler(async (req, res) => {
  const { productId } = req.body;
  if (!productId) {
    return res.status(400).json({ success: false, message: 'Product ID is required' });
  }

  const { RefillSubscription } = require('../models');

  const existing = await RefillSubscription.findOne({
    where: {
      userId: req.user.id,
      productId: Number(productId)
    }
  });

  if (existing) {
    return res.json({ success: true, message: 'Already subscribed' });
  }

  await RefillSubscription.create({
    userId: req.user.id,
    productId: Number(productId)
  });

  res.json({ success: true, message: 'Subscribed successfully for refill notification' });
}));

module.exports = router;
