const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Payment = sequelize.define('Payment', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  invoiceID: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'invoice_id',
    // references: {
    //   model: 'Invoice',
    //   key: 'id'
    // }
  },
  supplierId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'supplier_id',
    // references: {
    //   model: 'suppliers',
    //   key: 'id'
    // }
  },
  paymentGateway: {
    type: DataTypes.ENUM('razorpay', 'stripe', 'paypal', 'bank_transfer', 'cheque', 'cash'),
    allowNull: false,
    defaultValue: 'razorpay',
    field: 'payment_gateway'
  },
  amount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: false,
    validate: {
      min: 0
    }
  },
  currency: {
    type: DataTypes.STRING(3),
    allowNull: false,
    defaultValue: 'INR'
  },
  paymentStatus: {
    type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed', 'refunded', 'cancelled'),
    allowNull: false,
    defaultValue: 'pending',
    field: 'payment_status'
  },
  transactionId: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'transaction_id'
  },
  gatewayOrderId: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'gateway_order_id'
  },
  gatewayPaymentId: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'gateway_payment_id'
  },
  gatewaySignature: {
    type: DataTypes.STRING(512),
    allowNull: true,
    field: 'gateway_signature'
  },
  paymentMethod: {
    type: DataTypes.STRING(50),
    allowNull: true,
    field: 'payment_method',
    comment: 'card, netbanking, upi, wallet, etc.'
  },
  paymentDetails: {
    type: DataTypes.JSON,
    allowNull: true,
    field: 'payment_details',
    comment: 'Additional gateway-specific details'
  },
  paidBy: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'paid_by',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  paidAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'paid_at'
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  dueDate: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'due_date'
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  refundAmount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    defaultValue: 0,
    field: 'refund_amount'
  },
  refundedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'refunded_at'
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'error_message'
  }
}, {
  tableName: 'payments',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  // indexes: [
  //   { fields: ['invoice_id'] },
  //   { fields: ['supplier_id'] },
  //   { fields: ['payment_status'] },
  //   { fields: ['transaction_id'] },
  //   { fields: ['gateway_order_id'] },
  //   { fields: ['paid_by'] },
  //   { fields: ['created_at'] }
  // ]
});

module.exports = Payment;
