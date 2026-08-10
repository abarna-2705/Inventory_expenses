const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ExpensePermissionRequest = sequelize.define('ExpensePermissionRequest', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    requestCode: {
        type: DataTypes.STRING(60),
        allowNull: true,
        field: 'request_code',
    },
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'user_id',
    },
    reason: {
        type: DataTypes.TEXT,
        allowNull: false,
    },
    requestedModule: {
        type: DataTypes.ENUM('INVENTORY', 'EXPENSES'),
        allowNull: false,
        defaultValue: 'EXPENSES',
        field: 'requested_module',
    },
    status: {
        type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        allowNull: false,
        defaultValue: 'PENDING',
    },
    approvedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'approved_by',
    },
    approvedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'approved_at',
    },
    rejectionReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'rejection_reason',
    },
    adminComments: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'admin_comments',
    }
}, {
    tableName: 'expense_permission_requests',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
});

module.exports = ExpensePermissionRequest;
