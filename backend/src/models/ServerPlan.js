const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ServerPlan = sequelize.define('ServerPlan', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    hosting_server_name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'hosting_server_name'
    },
    server_plan: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'server_plan'
    },
    expire_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: 'expire_date'
    },
    plan_type: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'plan_type'
    },
    plan_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: 'plan_amount'
    },
    hosting_username: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'hosting_username'
    },
    hosting_password: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'hosting_password'
    }
}, {
    tableName: 'server_plans',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    underscored: true
});

module.exports = ServerPlan;
