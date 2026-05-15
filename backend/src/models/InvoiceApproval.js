const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');
const Invoice = require('./Invoice');

const InvoiceApproval = sequelize.define('InvoiceApproval', {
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
  approverId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'approver_id',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  status: {
    type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
    defaultValue: 'PENDING'
  },
  remark: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  decidedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'decided_at'
  }
}, {
  tableName: 'invoice_approvals',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});


module.exports = InvoiceApproval;