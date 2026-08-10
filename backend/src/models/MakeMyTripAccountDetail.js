const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const MakeMyTripAccountDetail = sequelize.define('MakeMyTripAccountDetail', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    fullName: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'full_name',
    },
    totalAmount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        field: 'total_amount',
    },
    rechargeDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: 'recharge_date',
    },
    rechargeScreenshotPath: {
        type: DataTypes.STRING(500),
        allowNull: true,
        field: 'recharge_screenshot_path',
    },
    createdBy: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'created_by',
    },
    updatedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'updated_by',
    },
}, {
    tableName: 'make_my_trip_account_details',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
});

module.exports = MakeMyTripAccountDetail;