const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const PurchaseRequestSupplier = sequelize.define('PurchaseRequestSupplier', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  prId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'pr_id',
    // references: { model: 'purchase_requests', key: 'id' }
  },
  supplierId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'supplier_id',
    // references: { model: 'suppliers', key: 'id' }
  },
  invitedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'invited_at'
  }
}, {
  tableName: 'purchase_request_suppliers',
  timestamps: false
});

module.exports = PurchaseRequestSupplier;
