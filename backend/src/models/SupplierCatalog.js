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
}, {
  tableName: 'supplier_catalog',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = SupplierCatalog;
