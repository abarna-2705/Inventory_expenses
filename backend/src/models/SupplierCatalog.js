const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SupplierCatalog = sequelize.define('SupplierCatalog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  supplierId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'supplier_id',
  },
  productName: {
    type: DataTypes.STRING(300),
    allowNull: false,
    field: 'product_name',
  },
  category: {
    type: DataTypes.STRING(200),
    allowNull: true,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  sku: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0,
  },
  mrpPrice: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true,
    field: 'mrp_price',
  },
  offerPrice: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true,
    field: 'offer_price',
  },
  offerType: {
    type: DataTypes.ENUM('RUPEE', 'PERCENTAGE'),
    allowNull: false,
    defaultValue: 'RUPEE',
    field: 'offer_type',
  },
  totalPrice: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true,
    field: 'total_price',
  },
  unit: {
    type: DataTypes.STRING(50),
    allowNull: true,
  },
  minOrderQty: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 1,
    field: 'min_order_qty',
  },
  images: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const raw = this.getDataValue('images');
      if (!raw) return [];
      try { return JSON.parse(raw); } catch { return []; }
    },
    set(value) {
      this.setDataValue('images', Array.isArray(value) ? JSON.stringify(value) : JSON.stringify([]));
    },
  },
  isAvailable: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'is_available',
  },
  isRefilled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'is_refilled',
  },
  returnPolicy: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'return_policy',
  },
  returnPolicyDays: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'return_policy_days',
  },
  expectedDeliveryDays: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'expected_delivery_days',
  },
  cashOnDelivery: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'cash_on_delivery',
  },
  warranty: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  warrantyValue: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'warranty_value',
  },
  warrantyUnit: {
    type: DataTypes.ENUM('DAY', 'MONTH', 'YEAR'),
    allowNull: true,
    field: 'warranty_unit',
  },
  // Stored as JSON text, exposed as an array e.g. ["WALL MOUNT FREE", "3 Years REPLACEMENT Warranty"]
  termsAndConditions: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'terms_and_conditions',
    get() {
      const raw = this.getDataValue('termsAndConditions');
      if (!raw) return [];
      try { return JSON.parse(raw); } catch { return []; }
    },
    set(value) {
      this.setDataValue('termsAndConditions', Array.isArray(value) ? JSON.stringify(value) : JSON.stringify([]));
    },
  },
  // Stored as JSON text, exposed as an array e.g. ["50% advance, 50% on delivery"]
  paymentTerms: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'payment_terms',
    get() {
      const raw = this.getDataValue('paymentTerms');
      if (!raw) return [];
      try { return JSON.parse(raw); } catch { return []; }
    },
    set(value) {
      this.setDataValue('paymentTerms', Array.isArray(value) ? JSON.stringify(value) : JSON.stringify([]));
    },
  },
}, {
  tableName: 'supplier_catalog',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = SupplierCatalog;
