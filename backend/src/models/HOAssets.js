const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const HOAssets = sequelize.define('HOAssets', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    assets_type: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'assets_type'
    },
    assigned_to: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'assigned_to'
    },

    department: {
        type: DataTypes.INTEGER,
        allowNull: false
    },

    categoryId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'category_id'
    },

    location: {
        type: DataTypes.STRING(200),
        field: 'location'
    },
    assets_code: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: 'assets_code'
    },
    model: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'model'
    },
    mobile_number: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'mobile_number'
    },
    sim_name: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'sim_name'
    },
    assets_document: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'assets_document'
    },
    billing_document: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'billing_document'
    },
    warranty_document: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'warranty_document'
    },
    brand: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'brand'
    },
    status: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: 'status'
    },
    assigned_by: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'assigned_by'
    },
    purchase_date: {
        type: DataTypes.DATE(),
        allowNull: false,
        field: 'purchase_date'
    },
    purchased_by: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'purchased_by'
    },
    purchase_cost: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: 'purchase_cost'
    },
    vendor_supplier: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'vendor_supplier'
    },
    warranty_details: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: 'warranty_details',
    },
    warranty_end_date: {
        type: DataTypes.DATE(),
        allowNull: true,
        field: 'warranty_end_date'
    },
    warranty_start_date: {
        type: DataTypes.DATE(),
        allowNull: true,
        field: 'warranty_start_date'
    },
    daysDifference: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'daysDifference'
    },
    createdBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'created_by'
    }
}, {
    tableName: 'ho_assets_details',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = HOAssets;