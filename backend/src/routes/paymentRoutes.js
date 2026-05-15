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

const router = express.Router();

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

module.exports = router;
