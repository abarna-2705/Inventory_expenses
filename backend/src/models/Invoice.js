const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Invoice = sequelize.define(
  'Invoice',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    invoiceNumber: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: 'invoice_number',
      comment: 'Unique invoice identifier'
    },
    poId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      // references: {
      //   model: 'purchase_orders',
      //   key: 'id',
      // },
      field: 'po_id',
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Associated purchase order'
    },
    supplier_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      // references: {
      //   model: 'suppliers',
      //   key: 'id',
      // },
      field: 'supplier_id',
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Associated supplier'
    },
    supplierName: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'supplier_name',
      comment: 'Manually typed supplier name when no supplier_id (no PO case)'
    },
    invoiceAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
      field: 'invoice_amount',
      comment: 'Manually entered invoice amount when there is no linked PO'
    },
    gstRate: {
      type: DataTypes.JSON,
      allowNull: true,
      field: "gst_rate",
      comment: "GST rates of all invoice items"
    },
    invoiceDate: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'invoice_date',
      comment: 'Invoice date'
    },
    fileName: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'file_name',
      comment: 'Original file name'
    },
    fileType: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'file_type',
      comment: 'File extension (pdf, jpg, png, etc.)'
    },
    fileSize: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'file_size',
      comment: 'File size in bytes'
    },
    filePath: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'file_path',
      comment: 'Path to stored file'
    },
    approvedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      // references: {
      //   model: 'new_users',
      //   key: 'id',
      // },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      field: 'approved_by'
    },
    approvedAt: {
      type: DataTypes.DATE,
      field: 'approved_at'
    },
    description: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Invoice description or notes',
      field: 'description'
    },
    invoiceDescription: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'invoice_description',
      comment: 'Invoice description'
    },
    status: {
      type: DataTypes.ENUM('PENDING', 'APPROVED', 'PROCESSED', 'ARCHIVED'),
      defaultValue: 'PENDING',
      comment: 'Invoice status',
      field: 'status'
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      comment: 'Record creation timestamp',
      field: 'created_at'
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      comment: 'Record update timestamp',
      field: 'updated_at'
    },
  },
  {
    tableName: 'Invoice',
    timestamps: true,
    underscored: true,
    freezeTableName: true,
  }
);

// NOTE: Associations are defined in src/models/index.js to avoid circular dependencies

module.exports = Invoice;
