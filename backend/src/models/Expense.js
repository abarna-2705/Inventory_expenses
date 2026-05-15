const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Expense = sequelize.define('Expense', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },

    title: {
        type: DataTypes.STRING(255),
        allowNull: false
    },

    city: {
        type: DataTypes.STRING(150),
        allowNull: true
    },

    visaNumber: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'visa_number'
    },

    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'user_id'
    },

    startDate: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'start_date'
    },

    endDate: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'end_date'
    },

    dailyExpenses: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'daily_expenses'
    },

    totalAmount: {
        type: DataTypes.DECIMAL(12,2),
        allowNull: false,
        defaultValue: 0,
        field: 'total_amount'
    },

    advancePaid: {
        type: DataTypes.DECIMAL(12,2),
        allowNull: true,
        defaultValue: 0,
        field: 'advance_paid'
    },

    balance: {
        type: DataTypes.DECIMAL(12,2),
        allowNull: true
    },

    status: {
        type: DataTypes.ENUM(
            'draft',
            'pending_manager',
            'pending_finance',
            'pending_ceo',
            'pending_payment',
            'approved',
            'on_hold',
            'returned',
            'rejected',
            'paid'
        ),
        defaultValue: 'draft'
    },

    approvedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'approved_by'
    },

    approvalDate: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'approval_date'
    },

    approvalComments: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'approval_comments'
    },

    managerApproval: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'manager_approval'
    },

    financeApproval: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'finance_approval'
    },

    ceoApproval: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'ceo_approval'
    },

    paymentCleared: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'payment_cleared'
    },

    returnComments: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'return_comments'
    },

    returnedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'returned_by'
    },

    returnedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'returned_at'
    },

    notes: {
        type: DataTypes.TEXT,
        allowNull: true
    },

    attachments: {
        type: DataTypes.JSON,
        allowNull: true
    },

    isDeleted: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_deleted'
    },

    deletedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'deleted_by'
    },

    deletedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'deleted_at'
    },

    deletedReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'deleted_reason'
    }

}, {
    tableName: 'expenses',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = Expense;