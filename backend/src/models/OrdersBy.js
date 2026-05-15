const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const OrdersBy = sequelize.define(
    'OrdersBy',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        businessName: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
            field: 'business_name',
        },
        address: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'address',
        },
        city: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'city',
        },
        state: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'state',
        },
        pincode: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'pincode',
            validate: {
                is: /^[1-9][0-9]{5}$/
            }
        },
        country: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'country',
            defaultValue: 'India'
        },
        phone: {
            type: DataTypes.STRING(20),
            allowNull: false,
            validate: {
                is: /^[+]?[1-9]\d{0,15}$/
            }
        },
        email: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
            field: 'email',
        },
        logoFile: {
            type: DataTypes.STRING,
            allowNull: true,
            field: 'logo_file'
        },
        gstin: {
            type: DataTypes.STRING(20),
            field: 'gstin',
            validate: {
                is: {
                    args: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
                    msg: "Invalid GSTIN format"
                }
            }
        },
        pan: {
            type: DataTypes.STRING(15),
            field: 'pan',
            validate: {
                is: {
                    args: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
                    msg: "Invalid PAN format"
                }
            }
        }
    },
    {
        tableName: 'orders_by',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    });



module.exports = OrdersBy;