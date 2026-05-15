const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const QuoteNegotiationHistory = sequelize.define('QuoteNegotiationHistory', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    quoteId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'quote_id',
        // references: {
        //     model: 'supplier_pr_quotes',
        //     key: 'id'
        // }
    },
    oldPrice: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        field: 'old_price'
    },
    newPrice: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        field: 'new_price'
    },
    updatedBy: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'updated_by',
        // references: {
        //     model: 'new_users',
        //     key: 'id'
        // }
    },
    updatedByRole: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'updated_by_role'
    },
    remarks: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'quote_negotiation_history',
    timestamps: false
});

module.exports = QuoteNegotiationHistory;
