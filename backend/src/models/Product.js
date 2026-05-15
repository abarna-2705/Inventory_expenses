const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Products = sequelize.define(
  'Products',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    prdNumber: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      field: 'prd_number'
    },

    pr_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      // references: {
      //   model: 'purchase_requests',   // table name
      //   key: 'id',
      // },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },

    po_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      // references: {
      //   model: 'purchase_orders',
      //   key: 'id',
      // },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },

    po_item_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      // references: {
      //   model: 'purchase_order_items',
      //   key: 'id',
      // },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },

    received_qty: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },

    status: {
      type: DataTypes.ENUM('REJECTED', 'DELIVERED', 'PENDING', 'RECEIVED'),
      defaultValue: 'PENDING',
    },

    product_image: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    delivered_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      // references: {
      //   model: 'new_users',
      //   key: 'id',
      // },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    },

    delivered_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    rejected_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      // references: {
      //   model: 'new_users',
      //   key: 'id',
      // },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    },

    rejected_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    rejected_reason: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    tableName: 'products',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

module.exports = Products;