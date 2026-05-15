const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SupplierPRQuotes = sequelize.define('SupplierPRQuotes', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    prId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'pr_id',
        // references: {
        //     model: 'purchase_requests',
        //     key: 'id'
        // }
    },
    prItemId:{
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'pr_item_id',
        // references: {
        //     model: 'purchase_request_items',
        //     key: 'id'
        // }
    },
    supplierId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'supplier_id',
        // references: {
        //     model: 'suppliers',
        //     key: 'id'
        // }
    },
    quotePrice: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        field: 'quote_price'
    },
    gst:{
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        field: 'gst'
    },
    totalAmount:{
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        field: 'total_amount'
    },
    validUntil: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'valid_until'
    },
    description:{
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'description'
    },
    document: {   // ✅ NEW FIELD
        type: DataTypes.STRING,
        allowNull: true,
        field:'document'
    },
    status: {
        type: DataTypes.ENUM('UPLOADED', 'SELECTED', 'NEGOTIATION', 'APPROVED', 'REJECTED'),
        defaultValue: 'UPLOADED'
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
        defaultValue: DataTypes.NOW
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'updated_at',
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'supplier_pr_quotes',
    timestamps: true
});

module.exports = SupplierPRQuotes;