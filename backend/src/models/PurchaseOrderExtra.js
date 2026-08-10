const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const PurchaseOrderExtra = sequelize.define(
  'PurchaseOrderExtra',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    purchaseOrderId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'purchase_order_id',
    },

    currency: DataTypes.JSON,
    signature: DataTypes.JSON,
    notes: DataTypes.JSON,
    attachment: DataTypes.JSON,

    additionalInfo: {
      type: DataTypes.JSON,
      field: 'additional_info',
    },

    termsAndConditions: {
      type: DataTypes.JSON,
      field: 'terms_and_conditions',
    },

    paymentTerms: {
      type: DataTypes.JSON,
      field: 'payment_terms',
    },

    advancedOptions: {
      type: DataTypes.JSON,
      field: 'advanced_options',
    },

    catalogProductInfo: {
      type: DataTypes.JSON,
      field: 'catalog_product_info',
    },

    poID: {
      type: DataTypes.INTEGER,
      field: 'po_id',
    },
  },
  {
    tableName: 'purchase_orders_extra',
    timestamps: true,
    underscored: true,
    freezeTableName: true,
  }
);

module.exports = PurchaseOrderExtra;
