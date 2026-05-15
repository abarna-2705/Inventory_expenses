const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const RenewalPlan = sequelize.define('RenewalPlan', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    device_type: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'device_type'
    },
    asset_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'asset_id'
    },
    ho_asset_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'ho_asset_id'
    },
    asset_source: {
        type: DataTypes.ENUM('Asset', 'HOAssets'),
        allowNull: true,
        field: 'asset_source'
    },
    phone_no:{
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'phone_no'
    },
    category: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'category'
    },
    // Common fields
    plan_name: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'plan_name'
    },
    plan_type: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'plan_type'
    },
    plan_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        field: 'plan_amount'
    },
    plan_duration: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'plan_duration'
    },
    plan_description: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'plan_description'
    },
    custom_field: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'custom_field'
    },
    custom_field_label: {
        type: DataTypes.STRING(200),
        allowNull: true,
        field: 'custom_field_label',
        defaultValue: 'Custom Field'
    },
    expire_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        field: 'expire_date'
    },
    // SIM specific
    sim_name: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'sim_name'
    },
    // WiFi Router specific
    router_name: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'router_name'
    },
    router_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'router_id'
    },
    networking_company: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'networking_company'
    }
}, {
    tableName: 'renewalPlans',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    underscored: true
});

module.exports = RenewalPlan;
