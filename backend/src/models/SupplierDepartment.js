const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { fields } = require('../utils/supplierProfileUpload');

const SupplierDepartment = sequelize.define('SupplierDepartment', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        unique: true
    },
    dept_name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        field:"dept_name"
    },
    code: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        field:"code"
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true,
        field:"description"
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field:"is_active"
    }
}, {
    tableName: 'supplierDepartment',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = SupplierDepartment;