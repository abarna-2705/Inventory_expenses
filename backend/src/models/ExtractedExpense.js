const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const ExtractedExpense = sequelize.define('ExtractedExpense', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    createdBy: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'created_by'
    },
    category: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    merchant: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    date: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    totalAmount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
        field: 'total_amount'
    },
    batchId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'batch_id'
    },
    totalClaim: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
        field: 'total_claim'
    },
    advancePaid: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
        field: 'advance_paid'
    },
    netAmount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
        field: 'net_amount'
    },
    importedSettlement: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
        field: 'imported_settlement'
    },
    tripPurpose: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'trip_purpose'
    },
    cityLocation: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'city_location'
    },
    startDate: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'start_date'
    },
    endDate: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'end_date'
    },
    extractedData: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'extracted_data'
    },
    renewal_data: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'renewal_data'
    },
    wifi_plan: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'wifi_plan'
    },
    imagePath: {
        type: DataTypes.STRING(500),
        allowNull: true,
        field: 'image_path'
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

    billSent: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'Not Sent',
        field: 'bill_sent'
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
    tableName: 'extracted_expenses',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = ExtractedExpense;
