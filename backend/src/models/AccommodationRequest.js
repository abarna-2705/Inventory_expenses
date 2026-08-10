const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AccommodationRequest = sequelize.define('AccommodationRequest', {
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

    from: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: 'from_location',
    },

    to: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: 'to_location',
    },

    accImageDetail: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'acc_image_detail',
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

    accomLines: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
        field: 'accom_lines',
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
            'price_checking',
            'pending_finance',
            'pending_ceo',
            'pending_ticket_send',
            'confirmed',
            'approved',
            'returned',
            'rejected',
            'cancelled'
        ),
        allowNull: false,
        defaultValue: 'draft',
    },

    ticketDescription: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'ticket_description',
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

    confirmationDetails: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'confirmation_details',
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

    returned_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'returned_by',
    },

    returned_at: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'returned_at',
    },

    rejected_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'rejected_by',
    },

    rejected_at: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'rejected_at',
    },

    rejected_comments: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'rejected_comments',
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

    originalData: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'original_data',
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
}, {
    tableName: 'accommodation_requests',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
});

module.exports = AccommodationRequest;
