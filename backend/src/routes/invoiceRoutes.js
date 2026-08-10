const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const Invoice = require('../models/Invoice');
// const User = require('../models/User');
const logger = require('../utils/logger');
const generateInvoiceNumber = require('../utils/generateInvoiceNumber');
const Payment = require('../models/Payment');
const InvoiceApproval = require('../models/InvoiceApproval');
const Supplier = require('../models/Supplier');
const { sendEmail } = require('../utils/emailService');
const { notifyManagersAndCeo, notifyRequestOwner, NotificationTypes, resolveActorLabel } = require('../services/notificationService');
const SupplierNotification = require('../models/SupplierNotification');
const { NewUser, PurchaseOrder, PurchaseOrderItem, PurchaseRequest } = require('../models');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads/invoices');
fs.mkdir(uploadsDir, { recursive: true }).catch(err => logger.error('Failed to create uploads directory:', err));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${name}-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF and image files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

const isCeoUser = (user) => {
  if (!user || user.role !== 'ADMIN') {
    return false;
  }

  const dept = (user.department || '').toLowerCase();
  if (dept.includes('chief executive')) {
    return true;
  }

  const defaultCeoUsername = process.env.DEFAULT_CEO_USERNAME?.toLowerCase();
  if (defaultCeoUsername && user.username?.toLowerCase() === defaultCeoUsername) {
    return true;
  }

  const defaultCeoEmail = process.env.DEFAULT_CEO_EMAIL?.toLowerCase();
  if (defaultCeoEmail && user.email?.toLowerCase() === defaultCeoEmail) {
    return true;
  }

  return false;
};

const formatCurrency = (value) => {
  const numeric = Number(value || 0);
  return `INR ${numeric.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatDateValue = (value) => {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString('en-GB');
};

const buildPoItemsMetadataTable = (items = []) => {
  return (items || []).map((item, index) => ({
    'S.No': index + 1,
    'Item Name': item.itemDescription || '-',
    Quantity: Number(item.quantity || 0).toFixed(2),
    'Unit Price': formatCurrency(item.unitPrice),
    'GST%': `${Number(item.gstRate || 0).toFixed(2)}%`,
    IGST: formatCurrency(item.igstAmount || item.igst || 0),
    'Total Amount': formatCurrency(item.totalAmount || 0),
  }));
};

const renderHtmlTable = ({ headers, rows }) => {
  const thead = headers
    .map((header) => `<th style="padding:10px;border:1px solid #d9e2ef;background:#0b79d0;color:#fff;text-align:left;font-size:12px;">${header}</th>`)
    .join('');

  const tbody = rows
    .map((row) => `<tr>${row.map((cell) => `<td style="padding:10px;border:1px solid #d9e2ef;font-size:13px;">${cell}</td>`).join('')}</tr>`)
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin:8px 0 14px;">\
    <thead><tr>${thead}</tr></thead>\
    <tbody>${tbody}</tbody>\
  </table>`;
};

const buildInvoiceCreatedMailHtml = ({
  supplierName,
  invoiceNumber,
  poNumber,
  prNumber,
  invoiceDate,
  poItems,
}) => {
  const poItemsTable = renderHtmlTable({
    headers: ['#', 'Item Name', 'Qty', 'Unit Price', 'GST%', 'IGST', 'Total Amount'],
    rows: (poItems || []).map((item, index) => [
      index + 1,
      item.itemDescription || '-',
      Number(item.quantity || 0).toFixed(2),
      formatCurrency(item.unitPrice),
      `${Number(item.gstRate || 0).toFixed(2)}%`,
      formatCurrency(item.igstAmount || item.igst || 0),
      formatCurrency(item.totalAmount || 0),
    ]),
  });

  return `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:760px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0b79d0;padding:20px;color:#fff;">
        <h2 style="margin:0;font-size:20px;">Invoice Created</h2>
      </div>
      <div style="padding:20px;background:#fff;">
        <p style="margin:0 0 12px;color:#334155;">Hello <strong>${supplierName || 'Supplier'}</strong>,</p>
        <p style="margin:0 0 14px;color:#334155;">A new invoice has been created for your purchase order.</p>
        <p style="margin:0 0 6px;color:#334155;"><strong>Invoice Number:</strong> ${invoiceNumber || '-'}</p>
        <p style="margin:0 0 6px;color:#334155;"><strong>PO Number:</strong> ${poNumber || '-'}</p>
        <p style="margin:0 0 6px;color:#334155;"><strong>PR Number:</strong> ${prNumber || '-'}</p>
        <p style="margin:0 0 16px;color:#334155;"><strong>Invoice Date:</strong> ${formatDateValue(invoiceDate)}</p>
        <p style="margin:0 0 8px;color:#0f172a;font-weight:700;">Purchase Order Items</p>
        ${poItemsTable}
      </div>
    </div>
  `;
};

/**
 * @swagger
 * /api/procurement/invoices:
 *   get:
 *     summary: Get all invoices
 *     tags: [Procurement - Invoices]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of invoices retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/invoices',
  auth,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, status, sortBy = 'createdAt', sortOrder = 'DESC' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    if (status) {
      where.status = status;
    }

    const sortColumnMap = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      supplierId: 'supplier_id'
    };

    const normalizedSortOrder =
      String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const orderColumn = sortColumnMap[sortBy] || 'created_at';

    const { count, rows: invoices } = await Invoice.findAndCountAll({
      where,
      include: [
        {
          model: NewUser,
          as: 'uploader',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: Payment,
          as: 'payments',
          attributes: ['id', 'payment_status'],
          separate: true,
          order: [['id', 'DESC']]
        },
        {
          model: InvoiceApproval,
          as: 'approvals',
          include: [
            {
              model: NewUser,
              as: 'approver',
              attributes: ['id', 'firstName', 'lastName']
            }
          ]
        },
        {
          model: Supplier,
          as: 'supplier',
          attributes: ['id', 'name', 'address', 'city', 'state', 'pinCode', 'country', 'gstNumber', 'panNumber', 'profile_image']
        }
      ],
      limit: parseInt(limit),
      offset,
      order: [[orderColumn, normalizedSortOrder]]
    });

    res.json({
      success: true,
      message: 'Invoices retrieved successfully',
      data: {
        invoices,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / parseInt(limit)),
          totalInvoices: count,
          hasNext: offset + parseInt(limit) < count,
          hasPrev: parseInt(page) > 1
        }
      }
    });
  })
);

router.get(
  '/invoices/purchase-orders',
  auth,
  asyncHandler(async (req, res) => {
    const { supplierId } = req.query;

    const { PurchaseOrder, PurchaseRequest, OrdersBy, Supplier, PurchaseOrderItem, Invoice } = require('../models');

    const purchaseOrders = await PurchaseOrder.findAll({
      where: { orderToId: supplierId }, // filter by selected supplier

      include: [
        {
          model: PurchaseRequest,
          as: 'purchaseRequest'
        },
        {
          model: OrdersBy,
          as: 'orderedBy'
        },
        {
          model: Supplier,
          as: 'supplier'
        },
        {
          model: PurchaseOrderItem,
          as: 'items'
        },
        {
          model: Invoice,
          as: 'invoices',
          attributes: ['id']
        }
      ],

      order: [['created_at', 'DESC']]
    });

    // Filter out POs that already have an invoice
    const filteredPurchaseOrders = purchaseOrders.filter(po => !po.invoices || po.invoices.length === 0);

    res.json({
      success: true,
      data: { purchaseOrders: filteredPurchaseOrders }
    });
  })
);



router.get('/supplierInvoices',
  auth,
  asyncHandler(async (req, res) => {
    const { Invoice, Payment, NewUser } = require('../models');
    const { Op } = require('sequelize');

    // Fetch invoices that belong to the logged-in supplier
    const invoices = await Invoice.findAll({

      include: [
        {
          model: NewUser,
          as: 'uploader',
          attributes: ['id', 'firstName', 'lastName']
        },
        {
          model: PurchaseOrder,
          as: 'purchaseOrder',
          attributes: ['id', 'poNumber'],
          include: [
            {
              model: PurchaseOrderItem,
              as: 'items',
            }
          ]
        },
        {
          model: Payment,
          as: 'payments',
          attributes: ['id', 'paymentStatus', 'amount', 'paidAt'],
          separate: true,
          order: [['id', 'DESC']]
        },
        {
          model: Supplier,
          as: 'supplier',
          attributes: ['id', 'name', 'address', 'city', 'state', 'pinCode', 'country', 'gstNumber', 'panNumber', 'profile_image']
        }

      ],
      order: [['created_at', 'DESC']]
    });

    res.json({
      success: true,
      message: 'Invoices retrieved successfully',
      data: { invoices }
    });
  })
)

router.get(
  '/supplierInvoices/:id',
  auth,
  asyncHandler(async (req, res) => {

    const { id } = req.params;
    const { Invoice, Payment, NewUser, PurchaseOrder, PurchaseOrderItem } = require('../models');

    const invoice = await Invoice.findOne({
      where: { id: id },

      include: [
        {
          model: NewUser,
          as: 'uploader',
          attributes: ['id', 'firstName', 'lastName']
        },
        {
          model: PurchaseOrder,
          as: 'purchaseOrder',
          attributes: ['id', 'poNumber'],
          include: [
            {
              model: PurchaseOrderItem,
              as: 'items'
            }
          ]
        },
        {
          model: Payment,
          as: 'payments',
          attributes: ['id', 'paymentStatus', 'amount', 'paidAt'],
          separate: true,
          order: [['id', 'DESC']]
        },
        {
          model: Supplier,
          as: 'supplier',
          attributes: ['id', 'name', 'address', 'city', 'state', 'pinCode', 'country', 'gstNumber', 'panNumber', 'profile_image']
        }
      ]
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    // Supplier ownership check
    if (invoice.supplier_id !== req.supplier.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Success response
    res.json({
      success: true,
      message: 'Invoice details retrieved successfully',
      data: invoice
    });

  })
);

router.post('/invoices/:id/approve',
  auth,
  requireMinRole('MANAGER'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const invoices = await Invoice.findByPk(id, {
      include: [{ model: InvoiceApproval, as: 'approvals' }]
    });

    if (!invoices) {
      return res.status(404).json({
        success: false,
        message: 'Invoices not found'
      });
    }

    const actorIsCeo = isCeoUser(req.user);

    if (invoices.status === 'REJECTED') {
      return res.status(409).json({
        success: false,
        message: 'Invoice has already been rejected'
      });
    }

    if (invoices.status === 'APPROVED') {
      return res.status(200).json({
        success: true,
        message: 'Invoice already approved',
        data: { invoices: invoices.toJSON() }
      });
    }

    let approval = invoices.approvals?.find((entry) => entry.approverId === req.user.id);

    if (!approval && req.user.role === 'ADMIN') {
      if (!Array.isArray(invoices.approvals)) {
        invoices.approvals = [];
      }
      approval = await InvoiceApproval.create({
        poId: invoices.id,
        approverId: req.user.id,
        approvalLevel: 1,
        status: 'PENDING'
      });
      invoices.approvals.push(approval);
    }

    if (!approval) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to approve this Invoice'
      });
    }

    // Check sequential approval workflow
    const currentLevel = approval.approvalLevel || 1;

    // Check if previous levels are complete
    if (currentLevel > 1) {
      const previousLevelApprovals = invoices.approvals
        ?.filter((entry) => entry.approvalLevel < currentLevel);

      const hasPendingPreviousLevel = previousLevelApprovals?.some(
        (entry) => entry.status === 'PENDING'
      );

      if (hasPendingPreviousLevel) {
        const levelName = currentLevel === 2 ? 'MANAGER' : 'CEO';
        return res.status(409).json({
          success: false,
          message: `Awaiting ${levelName} approvals before you can approve this invoices`
        });
      }
    }

    if (approval.status === 'REJECTED') {
      return res.status(409).json({
        success: false,
        message: 'This Invoice was already rejected'
      });
    }

    if (approval.status !== 'APPROVED') {
      approval.status = 'APPROVED';
      approval.decidedAt = new Date();
      approval.remark = null;
      await approval.save();
    }

    await invoices.reload({
      include: [{ model: InvoiceApproval, as: 'approvals' }]
    });

    const hasRejected = invoices.approvals.some(a => a.status === 'REJECTED');
    const hasPending = invoices.approvals.some(a => a.status === 'PENDING');

    //Get CEO and Finance Approvers
    const ceoApproval = invoices.approvals.find(a => a.approvalLevel === 2);
    const financeApprovals = invoices.approvals.filter(a => a.approvalLevel === 3);

    // Check if all managers (level 1) have approved
    const managerApprovals = invoices.approvals.filter(a => a.approvalLevel === 1);
    const allManagersApproved = managerApprovals.length > 0 &&
      managerApprovals.every(a => a.status === 'APPROVED');

    //Notify CEO when all managers approve
    if (allManagersApproved && ceoApproval && ceoApproval.status === 'PENDING' && currentLevel === 1) {
      const actorLabel = resolveActorLabel(req.user);
      await notifyManagersAndCeo({
        type: NotificationTypes.PURCHASE_ORDER_PENDING_APPROVAL,
        title: 'Invoices Ready for CEO Approval',
        message: `All managers have approved ${invoices.invoiceNumber}. CEO approval is now requirred.`,
        entityType: 'invoices',
        entityId: invoices.id,
        metadata: {
          invoiceNumber: invoices.invoiceNumber
        },
        actorId: req.user.id
      });
    }

    // Check if CEO has approved (level 2)
    const ceoApproved = ceoApproval && ceoApproval.status === 'APPROVED';

    // Notify Finance when CEO approves
    if (ceoApproved && currentLevel === 2) {
      for (const financeApproval of financeApprovals) {
        if (financeApproval.status === 'PENDING') {
          const actorLabel = resolveActorLabel(req.user);
          await notifyManagersAndCeo({
            type: NotificationTypes.PURCHASE_ORDER_PENDING_APPROVAL,
            title: 'Invoice Ready for Payment Processing',
            message: `CEO has approved ${invoices.invoiceNumber}. Finance manager can now process payment.`,
            entityType: 'invoices',
            entityId: invoices.id,
            metadata: {
              invoiceNumber: invoices.invoiceNumber,
            },
            actorId: req.user.id
          });
        }
      }
    }

    if (hasRejected) {
      await invoices.update({ status: 'REJECTED', approvedBy: null, approvedAt: null });
    } else if (!hasPending) {
      // All approved → mark final
      console.log('✅ All approvals completed');
      await invoices.update({ status: 'APPROVED', approvedBy: req.user.id, approvedAt: new Date() });
      // 🔥 GET CEO ADMINS (FIXED QUERY)
    } else {
      // Some pending → leave as PENDING
      await invoices.update({ status: 'PENDING' }); // instead of SUBMITTED
    }

    await invoices.reload({
      include: [
        {
          model: InvoiceApproval,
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
          as: 'uploader',
          attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
        },
      ]
    });

    const message = invoices.status === 'APPROVED'
      ? 'Invoice fully approved.'
      : 'Approval captured. Awaiting additional approvals.';

    if (invoices.status === 'APPROVED' && actorIsCeo) {
      const actorLabel = resolveActorLabel(req.user);
      await notifyRequestOwner({
        requester: invoices.uploader,
        type: NotificationTypes.PURCHASE_ORDER_FULLY_APPROVED,
        title: 'Invoice approved',
        message: `${actorLabel} approved Invoice ${invoices.invoice_number}.`,
        entityType: 'invoices',
        entityId: invoices.id,
        metadata: {
          invoiceNumber: invoices.invoiceNumber,
          approvedAt: invoices.approvedAt,
        },
        actorId: req.user.id,
      });
    }

    res.json({
      success: true,
      message,
      data: { invoices: invoices.toJSON() }
    });
  })
)

/**
 * @swagger
 * /api/procurement/invoices/upload:
 *   post:
 *     summary: Upload a new invoice
 *     tags: [Procurement - Invoices]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               invoiceNumber:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Invoice uploaded successfully
 *       400:
 *         description: Invalid input or file
 *       401:
 *         description: Unauthorized
 */

router.get('/invoices/next-number', async (req, res) => {
  const invoiceNumber = await generateInvoiceNumber();
  res.json({ invoiceNumber });
});

router.get(
  '/invoice-numbers',
  auth,
  asyncHandler(async (req, res) => {
    const invoices = await Invoice.findAll({
      attributes: ['id', 'invoice_number'],
      where: {
        status: "APPROVED"
      },
      order: [['created_at', 'DESC']]
    });

    res.status(200).json(invoices);
  })
);


// router.post('/invoices/upload',
//   auth,
//   requireMinRole('MANAGER'),
//   upload.single('file'),

//   [
//     body('invoiceNumber').trim().notEmpty().withMessage('Invoice number is required')
//   ],
//   asyncHandler(async (req, res) => {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({
//         success: false,
//         message: 'Validation failed',
//         errors: errors.array()
//       });
//     }

//     if (!req.file) {
//       return res.status(400).json({
//         success: false,
//         message: 'No file uploaded'
//       });
//     }

//     const { invoiceNumber, description, po_id, invoiceDate } = req.body;

//     const approvedBy = Array.isArray(req.body.approvedBy)
//       ? req.body.approvedBy.map(Number)
//       : [];

//     // Check if invoice number already exists
//     const existingInvoice = await Invoice.findOne({
//       where: { invoiceNumber }
//     });

//     if (existingInvoice) {
//       // Delete uploaded file
//       fs.unlink(req.file.path).catch(err => logger.error('Failed to delete file:', err));
//       return res.status(409).json({
//         success: false,
//         message: 'Invoice number already exists'
//       });
//     }

//     try {
//       const invoiceNumber = await generateInvoiceNumber();
//       const fileExt = path.extname(req.file.originalname).substring(1);
//       const invoice = await Invoice.create({
//         invoiceNumber: invoiceNumber,
//         poId: po_id,
//         invoiceDate: invoiceDate,
//         fileName: req.file.filename,
//         fileType: fileExt,
//         fileSize: req.file.size,
//         filePath: `uploads/invoices/${req.file.filename}`,
//         approvedBy: req.user.id,
//         description: description || null,
//         status: 'PENDING',

//       });

//       // Determine approval targets
//       let approvalDepartment = req.user.department || null;
//       let linkedOrder = null;
//       if (invoiceNumber) {
//         linkedOrder = await Invoice.findByPk(invoiceNumber);
//         if (linkedOrder?.department) {
//           approvalDepartment = linkedOrder.department;
//         }
//       }

//       const managerWhere = { role: 'MANAGER', isActive: true };
//       if (approvalDepartment) {
//         managerWhere.department = approvalDepartment;
//       }

//       let managerCandidates = await NewUser.findAll({
//         where: managerWhere,
//         attributes: ['id'],
//         raw: true,
//       });

//       if (!managerCandidates.length) {
//         managerCandidates = await NewUser.findAll({
//           where: { role: 'MANAGER', isActive: true },
//           attributes: ['id'],
//           raw: true,
//         });
//       }

//       if (!Array.isArray(approvedBy) || approvedBy.length === 0) {
//         return res.status(400).json({
//           success: false,
//           message: 'At least one approver must be selected',
//         });
//       }

//       const approvalRecords = approvedBy
//         .filter(id => id !== req.user.id)
//         .map(id => ({
//           invoice_id: invoice.id,
//           approverId: id,
//           status: 'PENDING'
//         }));

//       if (approvalRecords.length) {
//         await InvoiceApproval.bulkCreate(approvalRecords);

//         await invoice.update({
//           status: 'PENDING'
//         });
//       } else {
//         // Auto-approved if uploader is the only approver
//         await invoice.update({
//           status: 'APPROVED',
//           approvedBy: req.user.id,
//           approvedAt: new Date()
//         });
//       }

//       // Fetch with associations
//       const invoiceWithUser = await Invoice.findByPk(invoice.id, {
//         include: [
//           {
//             model: NewUser,
//             as: 'uploader',
//             attributes: ['id', 'firstName', 'lastName', 'email']
//           },
//           {
//             model: InvoiceApproval,
//             as: 'approvals',
//             include: [
//               {
//                 model: NewUser,
//                 as: 'approver',
//                 attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'role']
//               }
//             ]
//           },
//         ]
//       });

//       logger.info('Invoice uploaded successfully', {
//         invoiceId: invoice.id,
//         invoiceNumber: invoice.invoiceNumber,
//         approvedBy: req.user.id
//       });

//       res.status(201).json({
//         success: true,
//         message: 'Invoice uploaded successfully',
//         data: invoiceWithUser
//       });
//     } catch (error) {
//       // Delete uploaded file on error
//       if (req.file) {
//         fs.unlink(req.file.path).catch(err => logger.error('Failed to delete file:', err));
//       }
//       throw error;
//     }
//   })
// );

router.post(
  "/invoices/upload",
  auth,
  upload.single('file'),
  [
    body("invoiceNumber").notEmpty().withMessage("Invoice Number is required"),
    body("invoiceDate").notEmpty().withMessage("Invoice date is required"),
    // poId is now OPTIONAL — no .notEmpty() check
    body("poId").optional({ checkFalsy: true }).isInt().withMessage("Invalid PO ID"),
    // require either an existing supplierId OR a manually typed supplierName
    body().custom((value, { req }) => {
      if (!req.body.supplierId && !req.body.supplierName) {
        throw new Error('Select a supplier or enter a supplier name');
      }
      return true;
    }),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: "Validation failed", errors: errors.array() });
    }

    const {
      invoiceNumber,
      poId,
      supplierId,
      supplierName,
      invoiceDate,
      invoiceDescription,
      invoiceAmount,
    } = req.body;

    const file = req.file;

    try {
      const fileExt = file ? path.extname(file.originalname).substring(1) : null;

      const invoice = await Invoice.create({
        invoiceNumber,
        poId: poId || null,
        supplier_id: supplierId || null,
        supplierName: supplierId ? null : (supplierName || null), // only store typed name when no linked supplier
        invoiceDate,
        invoiceDescription: invoiceDescription || null,
        invoiceAmount: poId ? null : (invoiceAmount || null),
        fileName: file ? file.filename : null,
        fileType: fileExt,
        fileSize: file ? file.size : null,
        filePath: file ? `uploads/invoices/${file.filename}` : null,
        approvedBy: req.user?.id || null,
        status: "APPROVED",
      });

      // Everything below (PO lookup, notifications, emails) only runs when there IS a linked PO
      if (poId) {
        const linkedPo = await PurchaseOrder.findByPk(poId, {
          include: [
            { model: PurchaseOrderItem, as: 'items', attributes: ['id', 'itemDescription', 'quantity', 'unitPrice', 'gstRate', 'igstAmount', 'igst', 'totalAmount'] },
            { model: PurchaseRequest, as: 'purchaseRequest', attributes: ['id', 'prNumber', 'requestedBy'], include: [{ model: NewUser, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] }] },
            { model: Supplier, as: 'supplier', attributes: ['id', 'name', 'email'] }
          ]
        });

        const selectedSupplier = linkedPo?.supplier || (supplierId ? await Supplier.findByPk(supplierId) : null);
        const poItems = linkedPo?.items || [];
        const prCreator = linkedPo?.purchaseRequest?.requester || null;
        const prNumber = linkedPo?.purchaseRequest?.prNumber || '-';
        const poNumber = linkedPo?.poNumber || '-';

        if (selectedSupplier?.id) {
          await SupplierNotification.create({
            recipientId: selectedSupplier.id,
            actorId: req.user?.id || null,
            type: 'INVOICE_CREATED',
            title: `Invoice Created - ${invoice.invoiceNumber}`,
            message: `Invoice ${invoice.invoiceNumber} was created for PO ${poNumber}.`,
            entityType: 'invoice',
            entityId: invoice.id,
            metadata: { invoiceNumber: invoice.invoiceNumber, poNumber, prNumber, poItems: buildPoItemsMetadataTable(poItems) }
          });
        }

        if (selectedSupplier?.email) {
          await sendEmail({
            to: selectedSupplier.email,
            subject: `Invoice Created - ${invoice.invoiceNumber}`,
            html: buildInvoiceCreatedMailHtml({ supplierName: selectedSupplier.name, invoiceNumber: invoice.invoiceNumber, poNumber, prNumber, invoiceDate, poItems })
          });
        }

        if (prCreator?.id) {
          const actorLabel = resolveActorLabel(req.user);
          await notifyRequestOwner({
            requester: prCreator,
            type: NotificationTypes.INVOICE_CREATED,
            title: `Invoice Created - ${invoice.invoiceNumber}`,
            message: `${actorLabel} created invoice ${invoice.invoiceNumber} for PO ${poNumber}.`,
            entityType: 'invoice',
            entityId: invoice.id,
            metadata: {
              invoiceSummary: [{
                'Invoice Number': invoice.invoiceNumber, 'PO Number': poNumber, 'PR Number': prNumber,
                'Invoice Date': formatDateValue(invoice.invoiceDate), 'Invoice Status': invoice.status,
                'Supplier Name': selectedSupplier?.name || '-',
              }],
              poItems: buildPoItemsMetadataTable(poItems),
            },
            actorId: req.user?.id,
          });
        }
      } else if (supplierId) {
        // No PO, but an existing supplier was picked — still notify them
        const existingSupplier = await Supplier.findByPk(supplierId);
        if (existingSupplier?.id) {
          await SupplierNotification.create({
            recipientId: existingSupplier.id,
            actorId: req.user?.id || null,
            type: 'INVOICE_CREATED',
            title: `Invoice Created - ${invoice.invoiceNumber}`,
            message: `Invoice ${invoice.invoiceNumber} was created without a linked PO.`,
            entityType: 'invoice',
            entityId: invoice.id,
            metadata: { invoiceNumber: invoice.invoiceNumber, invoiceAmount: invoiceAmount || '-' }
          });
        }
      }
      // If supplierName was typed manually (no supplierId, no poId), no notification recipient exists — that's expected.

      res.status(201).json({ success: true, message: "Invoice uploaded successfully", data: invoice });

    } catch (error) {
      console.error("Invoice Upload Error:", error);
      if (error.name === 'SequelizeUniqueConstraintError') {
        return res.status(409).json({ success: false, message: "Invoice number already exists" });
      }
      res.status(500).json({ success: false, message: error.message || "Internal server error" });
    }
  })
);

router.get(
  '/invoices/all-po-items',
  auth,
  asyncHandler(async (req, res) => {
    const { PurchaseOrder, PurchaseOrderItem } = require('../models');

    const poItems = await PurchaseOrderItem.findAll({
      include: [
        {
          model: PurchaseOrder,
          as: 'purchaseOrder',
          attributes: ['id', 'poNumber']
        }
      ],
      order: [['created_at', 'DESC']]
    });

    res.json({
      success: true,
      message: 'All PO items retrieved successfully',
      data: { allpoItem: poItems }
    });
  })
);

router.put(
  "/invoices/:id",
  upload.single("file"),
  async (req, res) => {
    try {
      const { id } = req.params;

      const invoice = await Invoice.findByPk(id);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      const updateData = {
        invoiceNumber: req.body.invoiceNumber,
        description: req.body.description,
      };

      // If new file uploaded → update file fields
      if (req.file) {
        const fileExt = path.extname(req.file.originalname).substring(1);
        updateData.fileName = req.file.filename;
        updateData.fileType = fileExt;
        updateData.fileSize = req.file.size;
        updateData.filePath = `uploads/invoices/${req.file.filename}`;
      }

      await invoice.update(updateData);

      res.json({ success: true, message: "Invoice updated successfully" });

    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

/**
 * @swagger
 * /api/procurement/invoices/{id}:
 *   get:
 *     summary: Get invoice by ID
 *     tags: [Procurement - Invoices]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Invoice retrieved successfully
 *       404:
 *         description: Invoice not found
 */
router.get('/invoices/:id',
  auth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const invoice = await Invoice.findByPk(id, {
      include: [
        {
          model: NewUser,
          as: 'uploader',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    res.json({
      success: true,
      message: 'Invoice retrieved successfully',
      data: invoice
    });
  })
);


/**
 * 
 * @swagger
 * /api/procurement/invoices/{id}/download:
 *   get:
 *     summary: Download invoice file
 *     tags: [Procurement - Invoices]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: File downloaded successfully
 *       404:
 *         description: Invoice not found
 */
router.get('/invoices/:id/download',
  auth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const invoice = await Invoice.findByPk(id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    try {
      await fs.access(invoice.filePath); // async check if file exists
    } catch {
      return res.status(404).json({
        success: false,
        message: 'Invoice file not found'
      });
    }

    res.download(invoice.filePath, invoice.fileName);
  })
);
/**
 * @swagger
 * /api/procurement/invoices/{id}:
 *   delete:
 *     summary: Delete invoice
 *     tags: [Procurement - Invoices]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Invoice deleted successfully
 *       404:
 *         description: Invoice not found
 *       403:
 *         description: Insufficient permissions
 */
router.delete('/invoices/:id',
  auth,
  requireMinRole('MANAGER'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const invoice = await Invoice.findByPk(id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    // Check permissions - only uploader or admin can delete
    if (invoice.approvedBy !== req.user.id && req.user.role !== 'ADMIN' && req.user.role !== 'CEO') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this invoice'
      });
    }

    // Delete file
    if (invoice.filePath) {
      fs.unlink(invoice.filePath).catch(err => logger.error('Failed to delete file:', err));
    }

    // Delete database record
    await invoice.destroy();

    logger.info('Invoice deleted successfully', {
      invoiceId: id,
      deletedBy: req.user.id
    });

    res.json({
      success: true,
      message: 'Invoice deleted successfully'
    });
  })
);

module.exports = router;
