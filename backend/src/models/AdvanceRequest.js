const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AdvanceRequest = sequelize.define('AdvanceRequest', {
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

    department: {
        type: DataTypes.STRING(120),
        allowNull: false,
    },

    priority: {
        type: DataTypes.ENUM('Low', 'Medium', 'High', 'Urgent'),
        allowNull: false,
        defaultValue: 'Medium',
    },

    tripPurpose: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'trip_purpose',
    },

    location: {
        type: DataTypes.STRING(150),
        allowNull: true,
    },

    startDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: 'start_date',
    },

    endDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: 'end_date',
    },

    requiredDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        field: 'required_date',
    },

    justification: {
        type: DataTypes.TEXT,
        allowNull: true,
    },

    purposeLines: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
        field: 'purpose_lines',
    },

    totalAmount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        field: 'total_amount',
    },

    status: {
        type: DataTypes.ENUM(
            'draft',
            'pending_manager',
            'pending_finance',
            'pending_finance_staff',
            'pending_ceo',
            'pending_payment',
            'pending_ticket_send',
            'approved',
            'returned',
            'rejected',
            'cancelled'
        ),
        allowNull: false,
        defaultValue: 'draft',
    },

    managerApproval: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'manager_approval',
    },

    financeApproval: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'finance_approval',
    },

    ceoApproval: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'ceo_approval',
    },

    paymentCleared: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'payment_cleared',
    },

    approvalComments: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'approval_comments',
    },

    returnComments: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'return_comments',
    },

    rejectedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'rejected_by',
    },

    rejectedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'rejected_at',
    },

    returnedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'returned_by',
    },

    returnedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'returned_at',
    },

    isDeleted: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: 'is_deleted',
    },

    deletedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'deleted_by',
    },

    deletedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'deleted_at',
    },

    deletedReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'deleted_reason',
    },

    cancelReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'cancel_reason',
    },

    cancelledBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'cancelled_by',
    },

    cancelledAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'cancelled_at',
    },

    isExtension: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: 'is_extension',
    },

    topUpDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        field: 'top_up_date',
    },

    topUpEntries: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
        field: 'top_up_entries',
    },

    originalStartDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        field: 'original_start_date',
    },

    originalEndDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        field: 'original_end_date',
    },

    originalRequestCode: {
        type: DataTypes.STRING(60),
        allowNull: true,
        field: 'original_request_code',
    },

    originalAmount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        field: 'original_amount',
    },

    originalPaymentImage: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'original_payment_image',
    },

    paymentHistory: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'payment_history',
    },
}, {
    tableName: 'advance_requests',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
});

module.exports = AdvanceRequest;
