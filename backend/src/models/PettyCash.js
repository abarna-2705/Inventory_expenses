const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const PettyCash = sequelize.define('PettyCash', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },

    voucherNumber: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'voucher_number'
    },

    type: {
        type: DataTypes.ENUM('credit', 'debit'),
        allowNull: false
    },

    transactionType: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'transaction_type'
    },

    amount: {
        type: DataTypes.DECIMAL(12,2),
        allowNull: false
    },

    category: {
        type: DataTypes.STRING(150),
        allowNull: true
    },

    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },

    paidTo: {
        type: DataTypes.STRING(150),
        allowNull: true,
        field: 'paid_to'
    },

    date: {
        type: DataTypes.DATE,
        allowNull: false
    },

    balance: {
        type: DataTypes.DECIMAL(12,2),
        defaultValue: 0
    },

    receiptAttachment: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'receipt_attachment'
    },

    approvalStatus: {
        type: DataTypes.ENUM('pending', 'approved', 'rejected'),
        defaultValue: 'pending',
        field: 'approval_status'
    },

    approvedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'approved_by'
    },

    approvedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'approved_at'
    },

    rejectionReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'rejection_reason'
    },

    createdBy: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'created_by'
    },

    remarks: {
        type: DataTypes.TEXT,
        allowNull: true
    }

}, {
    tableName: 'petty_cash',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

// Static method for voucher generation
PettyCash.generateVoucherNumber = async function () {
    const { Op } = require('sequelize');
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const prefix = `PV-${year}-${month}-`;

    const lastEntry = await this.findOne({
        where: {
            voucherNumber: {
                [Op.like]: `${prefix}%`
            }
        },
        order: [['voucherNumber', 'DESC']]
    });

    let sequence = 1;
    if (lastEntry) {
        const lastSeqStr = lastEntry.voucherNumber.split('-').pop();
        const lastSeq = parseInt(lastSeqStr, 10);
        if (!isNaN(lastSeq)) {
            sequence = lastSeq + 1;
        }
    }

    return `${prefix}${String(sequence).padStart(4, '0')}`;
};

module.exports = PettyCash;