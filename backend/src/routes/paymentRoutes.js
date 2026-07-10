const express = require('express');
const { Op } = require('sequelize');
const Payment = require('../models/Payment');
const { PurchaseRequest, PurchaseOrder, PurchaseOrderItem } = require('../models/Procurement');
const Supplier = require('../models/Supplier');
const { auth, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { PaymentGatewayFactory } = require('../services/paymentGatewayService');
const Invoice = require('../models/Invoice');
const { NewUser } = require('../models');
const SupplierNotification = require('../models/SupplierNotification');
const { sendEmail } = require('../utils/emailService');
const { notifyRequestOwner, NotificationTypes } = require('../services/notificationService');

const router = express.Router();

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
    'Total Amount': formatCurrency(item.totalAmount || item.amount || 0),
  }));
};

const renderHtmlTable = ({ headers, rows }) => {
  const head = headers.map((header) => `<th style="padding:10px;border:1px solid #d9e2ef;background:#0b79d0;color:#fff;text-align:left;font-size:12px;">${header}</th>`).join('');
  const body = rows.map((row) => `<tr>${row.map((cell) => `<td style="padding:10px;border:1px solid #d9e2ef;font-size:13px;">${cell}</td>`).join('')}</tr>`).join('');
  return `<table style="width:100%;border-collapse:collapse;margin:8px 0 14px;"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
};

const buildPaymentClearedSupplierHtml = ({ supplierName, invoiceNumber, poNumber, amount, transactionId, paidAt, poItems }) => {
  const itemsTable = renderHtmlTable({
    headers: ['#', 'Item Name', 'Qty', 'Unit Price', 'GST%', 'IGST', 'Total Amount'],
    rows: (poItems || []).map((item, index) => [
      index + 1,
      item.itemDescription || '-',
      Number(item.quantity || 0).toFixed(2),
      formatCurrency(item.unitPrice),
      `${Number(item.gstRate || 0).toFixed(2)}%`,
      formatCurrency(item.igstAmount || item.igst || 0),
      formatCurrency(item.totalAmount || item.amount || 0),
    ]),
  });

  return `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:760px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0b79d0;padding:20px;color:#fff;"><h2 style="margin:0;font-size:20px;">Payment Cleared</h2></div>
      <div style="padding:20px;background:#fff;">
        <p style="margin:0 0 12px;color:#334155;">Hello <strong>${supplierName || 'Supplier'}</strong>,</p>
        <p style="margin:0 0 14px;color:#334155;">Payment for your invoice has been cleared.</p>
        <p style="margin:0 0 6px;color:#334155;"><strong>Invoice Number:</strong> ${invoiceNumber || '-'}</p>
        <p style="margin:0 0 6px;color:#334155;"><strong>PO Number:</strong> ${poNumber || '-'}</p>
        <p style="margin:0 0 6px;color:#334155;"><strong>Payment Amount:</strong> ${formatCurrency(amount)}</p>
        <p style="margin:0 0 6px;color:#334155;"><strong>Transaction ID:</strong> ${transactionId || '-'}</p>
        <p style="margin:0 0 16px;color:#334155;"><strong>Paid At:</strong> ${formatDateValue(paidAt)}</p>
        <p style="margin:0 0 8px;color:#0f172a;font-weight:700;">Purchase Order Items</p>
        ${itemsTable}
      </div>
    </div>
  `;
};

const notifyPaymentCleared = async ({ payment, actorUser }) => {
  const fullPayment = await Payment.findByPk(payment.id, {
    include: [
      {
        model: Invoice,
        as: 'Invoice',
        include: [
          {
            model: PurchaseOrder,
            as: 'purchaseOrder',
            include: [
              {
                model: PurchaseOrderItem,
                as: 'items',
                attributes: ['id', 'itemDescription', 'quantity', 'unitPrice', 'gstRate', 'igstAmount', 'igst', 'totalAmount', 'amount']
              }
            ]
          },
          {
            model: NewUser,
            as: 'uploader',
            attributes: ['id', 'firstName', 'lastName', 'email', 'phone']
          }
        ]
      },
      {
        model: Supplier,
        as: 'supplier',
        attributes: ['id', 'name', 'email']
      },
      {
        model: NewUser,
        as: 'paidByUser',
        attributes: ['id', 'firstName', 'lastName', 'email']
      }
    ]
  });

  if (!fullPayment) return;

  const invoice = fullPayment.Invoice;
  const po = invoice?.purchaseOrder;
  const supplier = fullPayment.supplier;
  const invoiceCreator = invoice?.uploader;
  const poItems = po?.items || [];

  const paymentSummary = [{
    'Invoice Number': invoice?.invoiceNumber || '-',
    'PO Number': po?.poNumber || '-',
    'Payment Amount': formatCurrency(fullPayment.amount),
    Currency: fullPayment.currency || 'INR',
    'Payment Status': fullPayment.paymentStatus,
    'Transaction ID': fullPayment.transactionId || '-',
    'Paid At': formatDateValue(fullPayment.paidAt),
    'Paid By': fullPayment.paidByUser ? `${fullPayment.paidByUser.firstName || ''} ${fullPayment.paidByUser.lastName || ''}`.trim() : '-',
  }];

  if (supplier?.id) {
    await SupplierNotification.create({
      recipientId: supplier.id,
      actorId: actorUser?.id || null,
      type: 'INVOICE_PAYMENT_CLEARED',
      title: `Payment Cleared - ${invoice?.invoiceNumber || 'Invoice'}`,
      message: `Payment has been cleared for invoice ${invoice?.invoiceNumber || '-'}.`,
      entityType: 'payment',
      entityId: fullPayment.id,
      metadata: {
        paymentSummary,
        poItems: buildPoItemsMetadataTable(poItems),
      }
    });
  }

  if (supplier?.email) {
    await sendEmail({
      to: supplier.email,
      subject: `Payment Cleared - ${invoice?.invoiceNumber || 'Invoice'}`,
      html: buildPaymentClearedSupplierHtml({
        supplierName: supplier.name,
        invoiceNumber: invoice?.invoiceNumber,
        poNumber: po?.poNumber,
        amount: fullPayment.amount,
        transactionId: fullPayment.transactionId,
        paidAt: fullPayment.paidAt,
        poItems,
      })
    });
  }

  if (invoiceCreator?.id) {
    await notifyRequestOwner({
      requester: invoiceCreator,
      type: NotificationTypes.INVOICE_PAYMENT_CLEARED,
      title: `Payment Cleared - ${invoice?.invoiceNumber || 'Invoice'}`,
      message: `For your invoice ${invoice?.invoiceNumber || '-'}, payment has been cleared successfully.`,
      entityType: 'payment',
      entityId: fullPayment.id,
      metadata: {
        paymentSummary,
        poItems: buildPoItemsMetadataTable(poItems),
      },
      actorId: actorUser?.id,
    });
  }
};

// Get available payment gateways
router.get('/gateways', auth, authorize(['ADMIN', 'MANAGER','CEO']), asyncHandler(async (req, res) => {
  const gateways = PaymentGatewayFactory.getAvailableGateways();
  
  res.json({
    success: true,
    data: { gateways }
  });
}));

// Get approved purchase requests eligible for payment
router.get('/eligible-purchase-requests', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  // Optimized: Fetch PRs with payments in single query using include
  const eligiblePRs = await PurchaseRequest.findAll({
    where: { status: 'APPROVED' },
    include: [
      {
        model: NewUser,
        as: 'requester',
        attributes: ['id', 'firstName', 'lastName', 'department']
      },
      {
        model: Supplier,
        attributes: ['id', 'name']
      },
      {
        model: Payment,
        as: 'payments',
        attributes: ['id', 'amount', 'paymentStatus'],
        required: false,
        where: {
          paymentStatus: { [Op.in]: ['completed', 'processing'] }
        }
      }
    ],
    order: [['createdAt', 'DESC']]
  });

  // Optimized: Calculate in single iteration
  const unpaidPRs = eligiblePRs
    .map(pr => {
      const totalPaid = (pr.payments || []).reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
      const isPaid = totalPaid >= parseFloat(pr.totalAmount || 0);
      
      return {
        id: pr.id,
        prNumber: pr.prNumber,
        department: pr.department,
        totalAmount: pr.totalAmount,
        requester: pr.requester,
        supplierId: pr.supplierId,
        supplier: pr.Supplier,
        createdAt: pr.createdAt,
        isPaid,
        totalPaid
      };
    })
    .filter(pr => !pr.isPaid);

  res.json({
    success: true,
    data: { purchaseRequests: unpaidPRs }
  });
}));

// Get all active suppliers for dropdown
router.get('/suppliers', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  const suppliers = await Supplier.findAll({
    where: { isActive: true },
    attributes: ['id', 'name', 'contactPerson', 'phone', 'email'],
    order: [['name', 'ASC']]
  });

  res.json({
    success: true,
    data: { suppliers }
  });
}));

// Get all active suppliers for dropdown
router.get('/invoices', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  const invoices = await Invoice.findAll({
    // where: { isActive: true },
    attributes: ['id', 'invoice_number', 'uploaded_by'],
    order: [['invoice_number', 'ASC']]
  });

  res.json({
    success: true,
    data: { invoices }
  });
}));

// Get all payments (Finance team only)
router.get('/', auth, authorize(['ADMIN', 'MANAGER','CEO']), asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    status,
    gateway,
    supplierId,
    invoiceID,
    startDate,
    endDate
  } = req.query;

  const offset = (parseInt(page) - 1) * parseInt(limit);
  const whereClause = {};

  if (status) whereClause.paymentStatus = status;
  if (gateway) whereClause.paymentGateway = gateway;
  if (supplierId) whereClause.supplierId = supplierId;
  if (invoiceID) whereClause.invoiceID = invoiceID;

  if (startDate || endDate) {
    whereClause.createdAt = {};
    if (startDate) whereClause.createdAt[Op.gte] = new Date(startDate);
    if (endDate) whereClause.createdAt[Op.lte] = new Date(endDate);
  }

  const { rows: payments, count } = await Payment.findAndCountAll({
    where: whereClause,
    limit: parseInt(limit),
    offset,
    include: [
      {
        model: Invoice,
        as: 'Invoice',  
        attributes: ['id', 'invoiceNumber']
      },
      {
        model: Supplier,
        as: 'supplier',
        attributes: ['id', 'name', 'email', 'phone']
      },
      {
        model: NewUser,
        as: 'paidByUser',
        attributes: ['id', 'firstName', 'lastName', 'email']
      }
    ],
    order: [['created_at', 'DESC']]
  });

  res.json({
    success: true,
    data: {
      payments,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / parseInt(limit))
      }
    }
  });
}));

// Get payment statistics (Finance team only)
router.get('/stats', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const whereClause = {};

  if (startDate || endDate) {
    whereClause.createdAt = {};
    if (startDate) whereClause.createdAt[Op.gte] = new Date(startDate);
    if (endDate) whereClause.createdAt[Op.lte] = new Date(endDate);
  }

  const [totalStats, statusStats, gatewayStats] = await Promise.all([
    Payment.findOne({
      where: whereClause,
      attributes: [
        [sequelize.fn('COUNT', sequelize.col('id')), 'totalPayments'],
        [sequelize.fn('SUM', sequelize.col('amount')), 'totalAmount'],
        [sequelize.fn('AVG', sequelize.col('amount')), 'averageAmount']
      ],
      raw: true
    }),
    Payment.findAll({
      where: whereClause,
      attributes: [
        'paymentStatus',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
        [sequelize.fn('SUM', sequelize.col('amount')), 'amount']
      ],
      group: ['paymentStatus'],
      raw: true
    }),
    Payment.findAll({
      where: whereClause,
      attributes: [
        'paymentGateway',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
        [sequelize.fn('SUM', sequelize.col('amount')), 'amount']
      ],
      group: ['paymentGateway'],
      raw: true
    })
  ]);

  res.json({
    success: true,
    data: {
      total: totalStats,
      byStatus: statusStats,
      byGateway: gatewayStats
    }
  });
}));

// Create payment order
router.post('/create-order', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  const {
    invoiceID,
    supplierId,
    amount,
    currency = 'INR',
    paymentGateway,
    description,
    dueDate
  } = req.body;

  // Validate purchase request
  // const purchaseRequest = await PurchaseRequest.findByPk(purchaseRequestId);
  // if (!purchaseRequest) {
  //   return res.status(404).json({
  //     success: false,
  //     message: 'Purchase request not found'
  //   });
  // }

  // Create payment record
  const payment = await Payment.create({
    invoiceID,
    supplierId,
    amount,
    currency,
    paymentGateway,
    paymentStatus: 'pending',
    paidBy: req.user.id,
    description,
    dueDate
  });

  let gatewayOrder = null;

  // Create order with payment gateway if online payment
  if (['razorpay', 'stripe', 'paypal'].includes(paymentGateway)) {
    try {
      const gateway = PaymentGatewayFactory.getGateway(paymentGateway);
      
      if (paymentGateway === 'razorpay') {
        gatewayOrder = await gateway.createOrder(
          amount * 100, // Convert to paise
          currency,
          `payment_${payment.id}`,
          { paymentId: payment.id }
        );
        payment.gatewayOrderId = gatewayOrder.id;
      } else if (paymentGateway === 'stripe') {
        gatewayOrder = await gateway.createPaymentIntent(
          amount * 100, // Convert to cents
          currency.toLowerCase(),
          { paymentId: payment.id }
        );
        payment.gatewayOrderId = gatewayOrder.id;
      } else if (paymentGateway === 'paypal') {
        gatewayOrder = await gateway.createOrder(amount, currency);
        payment.gatewayOrderId = gatewayOrder.id;
      }

      await payment.save();
    } catch (error) {
      payment.paymentStatus = 'failed';
      payment.errorMessage = error.message;
      await payment.save();

      return res.status(500).json({
        success: false,
        message: 'Failed to create payment order with gateway',
        error: error.message
      });
    }
  }

  res.status(201).json({
    success: true,
    message: 'Payment order created successfully',
    data: {
      payment,
      gatewayOrder
    }
  });
}));

// Verify and complete payment
router.post('/verify', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  const {
    paymentId,
    gatewayPaymentId,
    gatewayOrderId,
    gatewaySignature,
    paymentMethod,
    paymentDetails
  } = req.body;

  const payment = await Payment.findByPk(paymentId);
  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Payment not found'
    });
  }

  try {
    // Verify payment signature for Razorpay
    if (payment.paymentGateway === 'razorpay') {
      const gateway = PaymentGatewayFactory.getGateway('razorpay');
      const isValid = gateway.verifyPaymentSignature(
        gatewayOrderId,
        gatewayPaymentId,
        gatewaySignature
      );

      if (!isValid) {
        throw new Error('Invalid payment signature');
      }
    }

    // Update payment record
    payment.paymentStatus = 'completed';
    payment.gatewayPaymentId = gatewayPaymentId;
    payment.gatewayOrderId = gatewayOrderId;
    payment.gatewaySignature = gatewaySignature;
    payment.paymentMethod = paymentMethod;
    payment.paymentDetails = paymentDetails;
    payment.paidAt = new Date();
    
    await payment.save();

    await notifyPaymentCleared({ payment, actorUser: req.user });

    res.json({
      success: true,
      message: 'Payment verified and completed successfully',
      data: { payment }
    });
  } catch (error) {
    payment.paymentStatus = 'failed';
    payment.errorMessage = error.message;
    await payment.save();

    res.status(400).json({
      success: false,
      message: 'Payment verification failed',
      error: error.message
    });
  }
}));

// Manual payment confirmation (for offline methods)
router.post('/:id/confirm', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { transactionId, paymentMethod, notes, paidAt } = req.body;

  const payment = await Payment.findByPk(id);
  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Payment not found'
    });
  }

  if (!['bank_transfer', 'cheque', 'cash'].includes(payment.paymentGateway)) {
    return res.status(400).json({
      success: false,
      message: 'This endpoint is only for offline payment methods'
    });
  }

  payment.paymentStatus = 'completed';
  payment.transactionId = transactionId;
  payment.paymentMethod = paymentMethod;
  payment.notes = notes;
  payment.paidAt = paidAt ? new Date(paidAt) : new Date();
  
  await payment.save();

  await notifyPaymentCleared({ payment, actorUser: req.user });

  res.json({
    success: true,
    message: 'Payment confirmed successfully',
    data: { payment }
  });
}));

// Refund payment
router.post('/:id/refund', auth, authorize(['ADMIN']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { amount, reason } = req.body;

  const payment = await Payment.findByPk(id);
  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Payment not found'
    });
  }

  if (payment.paymentStatus !== 'completed') {
    return res.status(400).json({
      success: false,
      message: 'Only completed payments can be refunded'
    });
  }

  try {
    let refundResponse = null;

    if (['razorpay', 'stripe', 'paypal'].includes(payment.paymentGateway)) {
      const gateway = PaymentGatewayFactory.getGateway(payment.paymentGateway);
      
      if (payment.paymentGateway === 'razorpay') {
        refundResponse = await gateway.refundPayment(payment.gatewayPaymentId, amount * 100);
      } else if (payment.paymentGateway === 'stripe') {
        refundResponse = await gateway.refundPayment(payment.gatewayPaymentId, amount * 100);
      } else if (payment.paymentGateway === 'paypal') {
        refundResponse = await gateway.refundCapture(payment.gatewayPaymentId, amount, payment.currency);
      }
    }

    payment.paymentStatus = 'refunded';
    payment.refundAmount = amount;
    payment.refundedAt = new Date();
    payment.notes = (payment.notes || '') + `\nRefund: ${reason}`;
    
    await payment.save();

    res.json({
      success: true,
      message: 'Payment refunded successfully',
      data: {
        payment,
        refundResponse
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Refund failed',
      error: error.message
    });
  }
}));

// Get single payment details
router.get('/:id', auth, authorize(['ADMIN', 'MANAGER', 'CEO', 'FinanceManager']), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const payment = await Payment.findByPk(id, {
    include: [
      {
        model: Invoice,
        as: 'Invoice',
        include: [
          {
            model: PurchaseOrder,
            as: 'purchaseOrder',
            include: [
              {
                model: PurchaseOrderItem,
                as: 'items',
              }
            ]
          }
        ]
      },
      {
        model: Supplier,
        as: 'supplier',
        attributes: ['id', 'name', 'email', 'phone', 'address']
      },
      {
        model: NewUser,
        as: 'paidByUser',
        attributes: ['id', 'firstName', 'lastName', 'email', 'department']
      }
    ]
  });

  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Payment not found'
    });
  }

  res.json({
    success: true,
    data: { payment }
  });
}));

// Cancel payment
router.post('/:id/cancel', auth, authorize(['ADMIN', 'MANAGER']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  const payment = await Payment.findByPk(id);
  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Payment not found'
    });
  }

  if (!['pending', 'processing'].includes(payment.paymentStatus)) {
    return res.status(400).json({
      success: false,
      message: 'Only pending or processing payments can be cancelled'
    });
  }

  payment.paymentStatus = 'cancelled';
  payment.notes = (payment.notes || '') + `\nCancelled: ${reason}`;
  
  await payment.save();

  res.json({
    success: true,
    message: 'Payment cancelled successfully',
    data: { payment }
  });
}));

// Delete payment
router.delete('/:id', auth, authorize(['ADMIN', 'CEO']), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const payment = await Payment.findByPk(id);
  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Payment not found'
    });
  }

  await payment.destroy();

  res.json({
    success: true,
    message: 'Payment deleted permanently'
  });
}));

module.exports = router;
